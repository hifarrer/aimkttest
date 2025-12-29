// ===== State Management =====
const state = {
  selectedImages: [],
  listings: [],
  currentFilter: 'all'
};

// ===== DOM Elements =====
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('file-input');
const previewArea = document.getElementById('preview-area');
const previewGrid = document.getElementById('preview-grid');
const clearPreviewBtn = document.getElementById('clear-preview');
const analyzeBtn = document.getElementById('analyze-btn');
const loadingState = document.getElementById('loading-state');
const listingsGrid = document.getElementById('listings-grid');
const emptyState = document.getElementById('empty-state');
const modal = document.getElementById('listing-modal');
const toast = document.getElementById('toast');
const filterTabs = document.querySelectorAll('.filter-tab');

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', () => {
  initDropzone();
  initModal();
  initFilters();
  loadListings();
});

// ===== Dropzone Functionality =====
function initDropzone() {
  // Click to upload
  dropzone.addEventListener('click', () => fileInput.click());
  
  // File input change
  fileInput.addEventListener('change', handleFileSelect);
  
  // Drag and drop events
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('drag-over');
  });
  
  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('drag-over');
  });
  
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    handleFiles(files);
  });
  
  // Clear preview
  clearPreviewBtn.addEventListener('click', clearPreview);
  
  // Analyze button
  analyzeBtn.addEventListener('click', analyzeImages);
}

function handleFileSelect(e) {
  const files = Array.from(e.target.files);
  handleFiles(files);
  fileInput.value = ''; // Reset input
}

function handleFiles(files) {
  if (files.length === 0) return;
  
  // Validate files
  const validFiles = files.filter(file => {
    if (!file.type.startsWith('image/')) {
      showToast('Only image files are allowed', 'error');
      return false;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('File size must be under 10MB', 'error');
      return false;
    }
    return true;
  });
  
  // Convert to base64 and add to state
  validFiles.forEach(file => {
    const reader = new FileReader();
    reader.onload = (e) => {
      state.selectedImages.push(e.target.result);
      updatePreview();
    };
    reader.readAsDataURL(file);
  });
}

function updatePreview() {
  if (state.selectedImages.length === 0) {
    previewArea.classList.add('hidden');
    dropzone.classList.remove('hidden');
    return;
  }
  
  dropzone.classList.add('hidden');
  previewArea.classList.remove('hidden');
  
  previewGrid.innerHTML = state.selectedImages.map((img, index) => `
    <div class="preview-item">
      <img src="${img}" alt="Preview ${index + 1}">
      <button class="preview-remove" onclick="removeImage(${index})">&times;</button>
    </div>
  `).join('');
}

function removeImage(index) {
  state.selectedImages.splice(index, 1);
  updatePreview();
}

function clearPreview() {
  state.selectedImages = [];
  updatePreview();
}

// ===== AI Analysis =====
async function analyzeImages() {
  if (state.selectedImages.length === 0) {
    showToast('Please add at least one image', 'error');
    return;
  }
  
  // Show loading state
  previewArea.classList.add('hidden');
  loadingState.classList.remove('hidden');
  
  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        images: state.selectedImages
      })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to analyze images');
    }
    
    // Success! Add to listings
    state.listings.unshift(data.listing);
    renderListings();
    
    // Clear state and show success
    state.selectedImages = [];
    showToast('Listing created successfully!', 'success');
    
    // Scroll to new listing
    setTimeout(() => {
      const firstCard = document.querySelector('.listing-card');
      if (firstCard) {
        firstCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstCard.style.animation = 'pulse 0.5s ease';
      }
    }, 100);
    
  } catch (error) {
    console.error('Analysis error:', error);
    showToast(error.message || 'Failed to analyze images', 'error');
    // Return to preview state
    previewArea.classList.remove('hidden');
  } finally {
    loadingState.classList.add('hidden');
    if (state.selectedImages.length === 0) {
      dropzone.classList.remove('hidden');
    }
  }
}

// ===== Listings =====
async function loadListings() {
  try {
    const response = await fetch('/api/listings');
    const data = await response.json();
    state.listings = data.listings || [];
    renderListings();
  } catch (error) {
    console.error('Failed to load listings:', error);
  }
}

function renderListings() {
  const filteredListings = state.currentFilter === 'all' 
    ? state.listings 
    : state.listings.filter(l => l.category === state.currentFilter);
  
  if (filteredListings.length === 0) {
    listingsGrid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📦</div>
        <h3>${state.currentFilter === 'all' ? 'No listings yet' : 'No ' + state.currentFilter + ' listings'}</h3>
        <p>${state.currentFilter === 'all' ? 'Upload your first product to get started!' : 'Try a different category or add new items'}</p>
      </div>
    `;
    return;
  }
  
  listingsGrid.innerHTML = filteredListings.map(listing => `
    <article class="listing-card" onclick="openModal(${listing.id})">
      <div class="listing-image">
        <img src="${listing.images[0]}" alt="${listing.title}" loading="lazy">
        ${listing.condition === 'New' ? '<span class="listing-badge">New</span>' : ''}
        ${listing.images.length > 1 ? `
          <span class="listing-image-count">
            <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24">
              <path d="M4 16V4c0-1.1.9-2 2-2h12v2H6v12H4zm4 4c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2H10c-1.1 0-2 .9-2 2v12z"/>
            </svg>
            ${listing.images.length}
          </span>
        ` : ''}
      </div>
      <div class="listing-content">
        <div class="listing-category">${listing.category}</div>
        <h3 class="listing-title">${listing.title}</h3>
        <div class="listing-price">
          $${listing.suggestedPrice.low}
          <span class="listing-price-range">- $${listing.suggestedPrice.high}</span>
        </div>
        <div class="listing-meta">
          <span class="listing-condition ${listing.condition === 'New' ? 'new' : ''}">${listing.condition}</span>
          <span>${listing.views} views</span>
        </div>
      </div>
    </article>
  `).join('');
}

// ===== Modal =====
function initModal() {
  // Close on backdrop click
  modal.querySelector('.modal-backdrop').addEventListener('click', closeModal);
  
  // Close on X button
  modal.querySelector('.modal-close').addEventListener('click', closeModal);
  
  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
}

function openModal(listingId) {
  const listing = state.listings.find(l => l.id === listingId);
  if (!listing) return;
  
  // Populate modal
  document.getElementById('modal-main-image').src = listing.images[0];
  document.getElementById('modal-category').textContent = listing.category;
  document.getElementById('modal-title').textContent = listing.title;
  document.getElementById('modal-price').textContent = `$${listing.suggestedPrice.low} - $${listing.suggestedPrice.high}`;
  document.getElementById('modal-condition-value').textContent = listing.condition;
  document.getElementById('modal-views').textContent = `${listing.views} views`;
  document.getElementById('modal-watchers').textContent = `${listing.watchers} watchers`;
  document.getElementById('modal-description').textContent = listing.description;
  
  // Highlights
  const highlightsEl = document.getElementById('modal-highlights');
  highlightsEl.innerHTML = (listing.highlights || []).map(h => `
    <div class="modal-highlight-item">${h}</div>
  `).join('');
  
  // Tags
  const tagsEl = document.getElementById('modal-tags');
  tagsEl.innerHTML = (listing.tags || []).map(tag => `
    <span class="modal-tag">${tag}</span>
  `).join('');
  
  // Thumbnails
  const thumbsEl = document.getElementById('modal-thumbnails');
  thumbsEl.innerHTML = listing.images.map((img, i) => `
    <div class="gallery-thumb ${i === 0 ? 'active' : ''}" onclick="setModalImage('${img}', this)">
      <img src="${img}" alt="Thumbnail ${i + 1}">
    </div>
  `).join('');
  
  // Show modal
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function setModalImage(src, thumbEl) {
  document.getElementById('modal-main-image').src = src;
  document.querySelectorAll('.gallery-thumb').forEach(t => t.classList.remove('active'));
  thumbEl.classList.add('active');
}

function closeModal() {
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}

// ===== Filters =====
function initFilters() {
  filterTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      filterTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.currentFilter = tab.dataset.filter;
      renderListings();
    });
  });
}

// ===== Toast Notifications =====
function showToast(message, type = 'info') {
  const toastMsg = document.getElementById('toast-message');
  toastMsg.textContent = message;
  
  toast.className = 'toast';
  if (type === 'success') toast.classList.add('success');
  if (type === 'error') toast.classList.add('error');
  
  toast.classList.remove('hidden');
  
  // Auto hide after 3 seconds
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

// ===== CSS Animation for new listings =====
const style = document.createElement('style');
style.textContent = `
  @keyframes pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(54, 101, 243, 0.4); }
    50% { box-shadow: 0 0 0 15px rgba(54, 101, 243, 0); }
  }
`;
document.head.appendChild(style);

