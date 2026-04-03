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

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  const icon = type === 'success' ? '✅' : '❌';
  t.innerHTML = `${icon} ${msg}`;
  t.className = `show ${type}`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.className = ''; }, 3500);
}

function tryParse(str, def) {
  try { return JSON.parse(str) || def; }
  catch { return typeof str === 'string' ? str.split(',').map(s => s.trim()).filter(Boolean) : def; }
}

// ─── COLORS MAP ───────────────────────────────────────────────────────────────
const colorMap = {
  black: '#111', white: '#f0f0f0', grey: '#888', gray: '#888',
  navy: '#1e3a5f', charcoal: '#36454f', olive: '#6b7c41',
  cream: '#f5f5dc', pink: '#f4a0b5', lavender: '#9b8fc7',
  khaki: '#c3b091', red: '#c0392b', blue: '#2980b9', green: '#27ae60'
};

// ─── LOAD PRODUCT ─────────────────────────────────────────────────────────────
const id = new URLSearchParams(window.location.search).get('id');
if (!id) window.location.href = '/';

async function loadProduct() {
  try {
    const res = await fetch(`/api/products/${id}`);
    if (!res.ok) { window.location.href = '/'; return; }
    const p = await res.json();
    renderProduct(p);
    document.title = `${p.name} — VLTG`;
    loadRelated(p.category_id, p.id);
  } catch (e) {
    document.getElementById('detailGrid').innerHTML = `<p style="color:var(--text-2); grid-column:1/-1;">Failed to load product. <a href="/">← Go back</a></p>`;
  }
}

function renderProduct(p) {
  const sizes = tryParse(p.sizes, []);
  const colors = tryParse(p.colors, []);
  const discount = p.original_price ? Math.round((1 - p.price / p.original_price) * 100) : 0;

  // Breadcrumb
  document.getElementById('breadCat').innerHTML = `<a href="/?cat=${p.category_slug}" style="transition:var(--transition);" onmouseover="this.style.color='var(--text)'" onmouseout="this.style.color=''">${p.category_name || 'Products'}</a>`;
  document.getElementById('breadName').textContent = p.name;

  const grid = document.getElementById('detailGrid');
  grid.innerHTML = `
    <div>
      <div class="detail-img-main">
        <img src="${p.image || 'https://via.placeholder.com/600x800/111/555?text=No+Image'}"
          alt="${p.name}"
          onerror="this.src='https://via.placeholder.com/600x800/111/555?text=No+Image'">
      </div>
    </div>

    <div class="detail-info">
      <div class="detail-category">${p.category_name || 'Product'}</div>
      <h1 class="detail-name">${p.name}</h1>

      <div class="detail-price-row">
        <span class="detail-price">$${Number(p.price).toFixed(2)}</span>
        ${p.original_price ? `<span class="detail-original">$${Number(p.original_price).toFixed(2)}</span>` : ''}
        ${discount > 0 ? `<span class="detail-save">Save ${discount}%</span>` : ''}
      </div>

      <p class="detail-desc">${p.description || 'Premium quality product crafted with care.'}</p>

      ${sizes.length ? `
        <div class="detail-section-label">Select Size</div>
        <div class="size-grid" id="sizeGrid">
          ${sizes.map((s, i) => `<button class="size-btn ${i === 0 ? 'selected' : ''}" onclick="selectSize(this)">${s}</button>`).join('')}
        </div>
      ` : ''}

      ${colors.length ? `
        <div class="detail-section-label">Color</div>
        <div class="color-grid" id="colorGrid">
          ${colors.map((c, i) => {
            const hex = colorMap[c.toLowerCase()] || '#888';
            return `<div class="color-swatch ${i === 0 ? 'selected' : ''}" style="background:${hex};" title="${c}" onclick="selectColor(this)"></div>`;
          }).join('')}
        </div>
      ` : ''}

      <button class="btn-add-cart" onclick="showToast('Added to cart! 🛍️', 'success')">
        Add to Cart — $${Number(p.price).toFixed(2)}
      </button>
      <button class="btn-ghost" style="width:100%; justify-content:center;" onclick="showToast('Saved to wishlist ❤️', 'success')">
        ♡ Add to Wishlist
      </button>

      <div class="detail-meta">
        ${p.badge ? `<div class="meta-row"><span class="meta-label">Status</span><span class="meta-value">${p.badge}</span></div>` : ''}
        <div class="meta-row"><span class="meta-label">Stock</span><span class="meta-value">${p.stock > 0 ? `${p.stock} available` : 'Out of stock'}</span></div>
        <div class="meta-row"><span class="meta-label">Category</span><span class="meta-value">${p.category_name || '—'}</span></div>
        <div class="meta-row"><span class="meta-label">Shipping</span><span class="meta-value">Free over $75</span></div>
        <div class="meta-row"><span class="meta-label">Returns</span><span class="meta-value">30-day free returns</span></div>
      </div>
    </div>
  `;
}

function selectSize(btn) {
  document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
}
function selectColor(el) {
  document.querySelectorAll('.color-swatch').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
}

async function loadRelated(catId, currentId) {
  try {
    const res = await fetch(`/api/products`);
    const all = await res.json();
    const related = all.filter(p => p.category_id === catId && p.id !== parseInt(currentId)).slice(0, 4);
    const grid = document.getElementById('relatedGrid');
    if (!related.length) { grid.parentElement.style.display = 'none'; return; }
    grid.innerHTML = related.map(p => `
      <div class="product-card" onclick="window.location.href='/product.html?id=${p.id}'">
        <div class="card-img">
          <img src="${p.image}" alt="${p.name}" loading="lazy"
            onerror="this.src='https://via.placeholder.com/400x600/111/555?text=No+Image'">
          ${p.badge ? `<div class="card-badge">${p.badge}</div>` : ''}
          <div class="card-quick-view">View Product →</div>
        </div>
        <div class="card-body">
          <div class="card-cat">${p.category_name}</div>
          <div class="card-name">${p.name}</div>
          <div class="card-price-row">
            <span class="card-price">$${Number(p.price).toFixed(2)}</span>
            ${p.original_price ? `<span class="card-original">$${Number(p.original_price).toFixed(2)}</span>` : ''}
          </div>
        </div>
      </div>
    `).join('');
  } catch {}
}

loadProduct();