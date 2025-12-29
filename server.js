require('dotenv').config();
const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize OpenAI client (deferred to allow server to start without API key)
let openai = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });
}

// In-memory storage for listings
let listings = [];
let listingIdCounter = 1;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Analyze images and create listing
app.post('/api/analyze', async (req, res) => {
  try {
    // Check if API key is configured
    if (!openai) {
      return res.status(500).json({ 
        error: 'OpenAI API key not configured. Please add OPENAI_API_KEY to your .env file.' 
      });
    }

    const { images } = req.body;

    if (!images || !Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: 'Please provide at least one image' });
    }

    // Prepare images for OpenAI Vision API
    const imageMessages = images.map(img => ({
      type: 'image_url',
      image_url: {
        url: img.startsWith('data:') ? img : `data:image/jpeg;base64,${img}`,
        detail: 'high'
      }
    }));

    // Call OpenAI Vision API
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: `You are an expert product analyst for an e-commerce marketplace. Analyze product images and generate compelling, accurate listing information. Be specific and detailed in descriptions. Always respond with valid JSON.`
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Analyze these product image(s) and generate a marketplace listing. Respond with a JSON object containing:
              
{
  "title": "A compelling, descriptive product title (max 80 chars)",
  "description": "A detailed product description highlighting features, materials, condition, and selling points (150-300 words)",
  "category": "One of: Electronics, Fashion, Home & Garden, Sports & Outdoors, Toys & Games, Books & Media, Collectibles, Automotive, Health & Beauty, Other",
  "condition": "One of: New, Like New, Good, Fair, For Parts",
  "suggestedPrice": {
    "low": number (USD, reasonable low estimate),
    "high": number (USD, reasonable high estimate)
  },
  "tags": ["array", "of", "relevant", "search", "tags"],
  "brand": "Brand name if identifiable, or 'Unbranded'",
  "highlights": ["Key feature 1", "Key feature 2", "Key feature 3"]
}

Only respond with the JSON object, no additional text.`
            },
            ...imageMessages
          ]
        }
      ],
      max_tokens: 1000
    });

    // Parse the AI response
    const aiContent = response.choices[0].message.content;
    let productData;
    
    try {
      // Clean the response - remove markdown code blocks if present
      const cleanedContent = aiContent.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      productData = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error('Failed to parse AI response:', aiContent);
      return res.status(500).json({ error: 'Failed to parse AI response' });
    }

    // Create the listing
    const listing = {
      id: listingIdCounter++,
      ...productData,
      images: images,
      createdAt: new Date().toISOString(),
      views: Math.floor(Math.random() * 50) + 1, // Fake views for demo
      watchers: Math.floor(Math.random() * 10) // Fake watchers for demo
    };

    // Add to in-memory storage
    listings.unshift(listing);

    res.json({ success: true, listing });

  } catch (error) {
    console.error('Error analyzing image:', error);
    res.status(500).json({ 
      error: 'Failed to analyze image', 
      details: error.message 
    });
  }
});

// Get all listings
app.get('/api/listings', (req, res) => {
  res.json({ listings });
});

// Get single listing
app.get('/api/listings/:id', (req, res) => {
  const listing = listings.find(l => l.id === parseInt(req.params.id));
  if (!listing) {
    return res.status(404).json({ error: 'Listing not found' });
  }
  res.json({ listing });
});

// Delete listing
app.delete('/api/listings/:id', (req, res) => {
  const index = listings.findIndex(l => l.id === parseInt(req.params.id));
  if (index === -1) {
    return res.status(404).json({ error: 'Listing not found' });
  }
  listings.splice(index, 1);
  res.json({ success: true });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    listingsCount: listings.length,
    apiKeyConfigured: !!process.env.OPENAI_API_KEY
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🛒 AI Marketplace MVP running at http://localhost:${PORT}`);
  console.log(`📦 ${listings.length} listings in memory`);
  if (!process.env.OPENAI_API_KEY) {
    console.warn('\n⚠️  Warning: OPENAI_API_KEY not set. Create a .env file with your API key.');
  }
});

