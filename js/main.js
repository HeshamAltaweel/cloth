// ─── THEME ────────────────────────────────────────────────────────────────────
const html = document.documentElement;
const themeBtn = document.getElementById('themeToggle');
const saved = localStorage.getItem('theme') || 'dark';
html.dataset.theme = saved;
themeBtn.textContent = saved === 'dark' ? '🌙' : '☀️';
themeBtn.addEventListener('click', () => {
  const next = html.dataset.theme === 'dark' ? 'light' : 'dark';
  html.dataset.theme = next;
  localStorage.setItem('theme', next);
  themeBtn.textContent = next === 'dark' ? '🌙' : '☀️';
});

// ─── TOAST ────────────────────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  const icon = type === 'success' ? '✅' : '❌';
  t.innerHTML = `${icon} ${msg}`;
  t.className = `show ${type}`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.className = ''; }, 3500);
}

// ─── MARQUEE ──────────────────────────────────────────────────────────────────
const items = ['Free Shipping Over $75', 'New Drops Every Week', 'Premium 400GSM Fleece', 'Worldwide Delivery', 'Hassle-Free Returns', 'Limited Edition Pieces', 'Exclusive Members Only'];
const track = document.getElementById('marqueeTrack');
if (track) {
  const full = [...items, ...items];
  track.innerHTML = full.map(t => `<span class="marquee-item"><span class="marquee-dot"></span>${t}</span>`).join('');
}

// ─── URL PARAMS ───────────────────────────────────────────────────────────────
const urlParams = new URLSearchParams(window.location.search);
let currentCat = urlParams.get('cat') || 'all';
let currentSort = '';
let searchTerm = '';

// ─── FILTERS ──────────────────────────────────────────────────────────────────
document.querySelectorAll('.filter-pill').forEach(pill => {
  if (pill.dataset.filter === currentCat) pill.classList.add('active');
  else pill.classList.remove('active');

  pill.addEventListener('click', () => {
    document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    currentCat = pill.dataset.filter;
    loadProducts();
  });
});

document.querySelectorAll('.nav-link[data-cat]').forEach(link => {
  if (link.dataset.cat === currentCat) link.classList.add('active');
  else link.classList.remove('active');
  link.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    link.classList.add('active');
    currentCat = link.dataset.cat;
    document.querySelectorAll('.filter-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.filter === currentCat);
    });
    loadProducts();
    document.getElementById('products').scrollIntoView({ behavior: 'smooth' });
  });
});

const sortSel = document.getElementById('sortSelect');
if (sortSel) sortSel.addEventListener('change', () => { currentSort = sortSel.value; loadProducts(); });

let searchTimeout;
const searchInput = document.getElementById('searchInput');
if (searchInput) {
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => { searchTerm = searchInput.value.trim(); loadProducts(); }, 350);
  });
}

// ─── LOAD PRODUCTS ────────────────────────────────────────────────────────────
async function loadProducts() {
  const grid = document.getElementById('productGrid');
  if (!grid) return;

  // Show skeletons
  grid.innerHTML = Array(8).fill(`
    <div class="skeleton-card">
      <div class="skeleton skeleton-img" style="aspect-ratio:3/4;"></div>
      <div class="skeleton-body">
        <div class="skeleton skeleton-line short" style="height:12px;"></div>
        <div class="skeleton skeleton-line" style="height:18px;"></div>
        <div class="skeleton skeleton-line short" style="height:14px;"></div>
      </div>
    </div>
  `).join('');

  try {
    const params = new URLSearchParams();
    if (currentCat && currentCat !== 'all') params.set('category', currentCat);
    if (currentSort) params.set('sort', currentSort);
    if (searchTerm) params.set('search', searchTerm);

    const res = await fetch(`/api/products?${params}`);
    const products = await res.json();
    renderProducts(products);
  } catch (e) {
    grid.innerHTML = `<div class="empty-state">
      <div class="empty-state-icon">⚠️</div>
      <h3>Could not load products</h3>
      <p>Make sure the server is running.</p>
    </div>`;
  }
}

function renderProducts(products) {
  const grid = document.getElementById('productGrid');
  if (!products.length) {
    grid.innerHTML = `<div class="empty-state">
      <div class="empty-state-icon">🔍</div>
      <h3>No products found</h3>
      <p>Try a different filter or search term.</p>
    </div>`;
    return;
  }
  grid.innerHTML = products.map(p => productCard(p)).join('');
}

function productCard(p, small = false) {
  const sizes = tryParse(p.sizes, []);
  const discount = p.original_price ? Math.round((1 - p.price / p.original_price) * 100) : 0;
  const badgeClass = p.badge === 'SALE' ? 'sale' : p.badge === 'NEW' ? 'new' : '';

  return `
    <div class="product-card" onclick="goProduct(${p.id})">
      <div class="card-img">
        <img src="${p.image || 'https://via.placeholder.com/400x600/111/555?text=No+Image'}"
          alt="${p.name}" loading="lazy"
          onerror="this.src='https://via.placeholder.com/400x600/111/555?text=No+Image'">
        ${p.badge ? `<div class="card-badge ${badgeClass}">${p.badge}</div>` : ''}
        <div class="card-quick-view">Quick View →</div>
      </div>
      <div class="card-body">
        <div class="card-cat">${p.category_name || 'Product'}</div>
        <div class="card-name">${p.name}</div>
        <div class="card-price-row">
          <span class="card-price">$${Number(p.price).toFixed(2)}</span>
          ${p.original_price ? `<span class="card-original">$${Number(p.original_price).toFixed(2)}</span>` : ''}
          ${discount > 0 ? `<span class="card-save">-${discount}%</span>` : ''}
        </div>
        ${sizes.length ? `<div class="card-sizes">${sizes.slice(0,5).map(s => `<span class="size-chip">${s}</span>`).join('')}</div>` : ''}
      </div>
    </div>
  `;
}

function goProduct(id) {
  window.location.href = `/product.html?id=${id}`;
}

// ─── HOODIES SPOTLIGHT ────────────────────────────────────────────────────────
async function loadSpotlight() {
  try {
    const res = await fetch('/api/products?category=hoodies');
    const hoodies = await res.json();

    const countEl = document.getElementById('hoodieCount');
    if (countEl) countEl.textContent = hoodies.length;

    const grid = document.getElementById('spotlightGrid');
    if (!grid) return;

    const featured = hoodies.slice(0, 3);
    if (!featured.length) { grid.parentElement.style.display = 'none'; return; }

    grid.innerHTML = featured.map((p, i) => `
      <div class="spotlight-card" onclick="goProduct(${p.id})" style="${i === 0 ? 'grid-row:span 2;' : ''}">
        <img src="${p.image}" alt="${p.name}" loading="lazy"
          onerror="this.src='https://via.placeholder.com/400x600/111/555?text=No+Image'">
        <div class="spotlight-card-overlay">
          <div class="spotlight-card-name">${p.name}</div>
          <div class="spotlight-card-price">$${Number(p.price).toFixed(2)}</div>
        </div>
      </div>
    `).join('');
  } catch {}
}

function tryParse(str, def) {
  try { return JSON.parse(str) || def; } catch { return typeof str === 'string' ? str.split(',').map(s => s.trim()).filter(Boolean) : def; }
}

// ─── HERO CTA ─────────────────────────────────────────────────────────────────
document.getElementById('hoodiesHeroCta')?.addEventListener('click', e => {
  e.preventDefault();
  currentCat = 'hoodies';
  document.querySelectorAll('.filter-pill').forEach(p => p.classList.toggle('active', p.dataset.filter === 'hoodies'));
  loadProducts();
  document.getElementById('products').scrollIntoView({ behavior: 'smooth' });
});
document.getElementById('shopHoodies')?.addEventListener('click', e => {
  e.preventDefault();
  currentCat = 'hoodies';
  document.querySelectorAll('.filter-pill').forEach(p => p.classList.toggle('active', p.dataset.filter === 'hoodies'));
  loadProducts();
  document.getElementById('products').scrollIntoView({ behavior: 'smooth' });
});

// ─── INIT ─────────────────────────────────────────────────────────────────────
loadProducts();
loadSpotlight();