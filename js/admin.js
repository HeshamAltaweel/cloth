// ─── THEME ────────────────────────────────────────────────────────────────────
const html = document.documentElement;
const saved = localStorage.getItem('theme') || 'dark';
html.dataset.theme = saved;
document.getElementById('themeToggleAdmin').textContent = saved === 'dark' ? '🌙' : '☀️';
document.getElementById('themeToggleAdmin').addEventListener('click', () => {
  const next = html.dataset.theme === 'dark' ? 'light' : 'dark';
  html.dataset.theme = next;
  localStorage.setItem('theme', next);
  document.getElementById('themeToggleAdmin').textContent = next === 'dark' ? '🌙' : '☀️';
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

// ─── AUTH ─────────────────────────────────────────────────────────────────────
let token = localStorage.getItem('adminToken');

function setToken(t) { token = t; localStorage.setItem('adminToken', t); }
function clearToken() { token = null; localStorage.removeItem('adminToken'); }

async function init() {
  if (token) {
    const valid = await verifyToken();
    if (valid) { showApp(); return; }
  }
  showLogin();
}

async function verifyToken() {
  try {
    const res = await fetch('/api/admin/verify', { headers: { Authorization: `Bearer ${token}` } });
    return res.ok;
  } catch { return false; }
}

function showLogin() {
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('adminApp').style.display = 'none';
}

function showApp() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('adminApp').style.display = 'flex';
  loadDashboard();
  loadCategories();
}

// Login form
document.getElementById('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const errEl = document.getElementById('loginError');
  errEl.style.display = 'none';
  const btn = e.target.querySelector('button[type=submit]');
  btn.textContent = 'Signing in...';
  btn.disabled = true;

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: document.getElementById('loginUser').value,
        password: document.getElementById('loginPass').value
      })
    });
    const data = await res.json();
    if (res.ok) {
      setToken(data.token);
      document.getElementById('sidebarUser').textContent = data.username;
      showApp();
    } else {
      errEl.textContent = data.error || 'Invalid credentials';
      errEl.style.display = 'block';
    }
  } catch {
    errEl.textContent = 'Server error. Try again.';
    errEl.style.display = 'block';
  }
  btn.textContent = 'Sign In →';
  btn.disabled = false;
});

// Logout
document.getElementById('logoutBtn').addEventListener('click', () => {
  clearToken();
  showLogin();
  document.getElementById('loginUser').value = '';
  document.getElementById('loginPass').value = '';
});

// ─── PANELS ───────────────────────────────────────────────────────────────────
function switchPanel(name) {
  document.querySelectorAll('.panel').forEach(p => p.style.display = 'none');
  document.querySelectorAll('.sidebar-link').forEach(l => {
    l.classList.toggle('active', l.dataset.panel === name);
  });
  document.getElementById(`panel-${name}`).style.display = 'block';
  document.getElementById('panelTitle').textContent = {
    dashboard: 'Dashboard', products: 'Products', add: 'Add Product', settings: 'Settings'
  }[name] || name;

  if (name === 'products') loadAdminProducts();
  if (name === 'dashboard') loadDashboard();
}

document.querySelectorAll('.sidebar-link').forEach(btn => {
  btn.addEventListener('click', () => switchPanel(btn.dataset.panel));
});

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
async function loadDashboard() {
  try {
    const [statsRes, prodsRes] = await Promise.all([
      fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/api/products')
    ]);
    const stats = await statsRes.json();
    const products = await prodsRes.json();

    document.getElementById('statCards').innerHTML = `
      <div class="stat-card">
        <div class="stat-card-label">Total Products</div>
        <div class="stat-card-value accent">${stats.totalProducts}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-label">Categories</div>
        <div class="stat-card-value">${stats.totalCategories}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-label">Featured</div>
        <div class="stat-card-value">${stats.featured}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-label">Avg. Price</div>
        <div class="stat-card-value">$${stats.avgPrice}</div>
      </div>
    `;

    document.getElementById('dashProductList').innerHTML = `
      <table class="admin-table">
        <thead>
          <tr>
            <th>Image</th>
            <th>Product</th>
            <th>Price</th>
            <th>Category</th>
            <th>Badge</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${products.map(p => productRow(p)).join('')}
        </tbody>
      </table>
    `;
  } catch (e) {
    console.error(e);
  }
}

// ─── PRODUCTS LIST ────────────────────────────────────────────────────────────
let allProducts = [];

async function loadAdminProducts() {
  try {
    const res = await fetch('/api/products');
    allProducts = await res.json();
    renderAdminTable(allProducts);
  } catch {}
}

function renderAdminTable(products) {
  const container = document.getElementById('adminProductTable');
  if (!products.length) {
    container.innerHTML = `<p style="color:var(--text-2); padding:24px 0;">No products found.</p>`;
    return;
  }
  container.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>Image</th>
          <th>Product</th>
          <th>Price</th>
          <th>Category</th>
          <th>Badge</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>${products.map(p => productRow(p)).join('')}</tbody>
    </table>
  `;
}

function productRow(p) {
  const badgeColors = { BESTSELLER: 'badge-green', NEW: 'badge-green', SALE: 'badge-red', LIMITED: 'badge-blue' };
  return `
    <tr>
      <td><img class="table-img" src="${p.image || 'https://via.placeholder.com/100x100/111/555?text=?'}"
        alt="" onerror="this.src='https://via.placeholder.com/100x100/111/555?text=?'"></td>
      <td>
        <div class="table-name">${p.name}</div>
        <div class="table-cat">${p.category_name || '—'}</div>
      </td>
      <td>
        <strong>$${Number(p.price).toFixed(2)}</strong>
        ${p.original_price ? `<br><span style="font-size:12px;color:var(--text-3);text-decoration:line-through;">$${Number(p.original_price).toFixed(2)}</span>` : ''}
      </td>
      <td>${p.category_name || '—'}</td>
      <td>${p.badge ? `<span class="badge ${badgeColors[p.badge] || ''}">${p.badge}</span>` : '—'}</td>
      <td>
        <div class="table-actions">
          <button class="btn-edit" onclick="editProduct(${p.id})">Edit</button>
          <button class="btn-delete" onclick="deleteProduct(${p.id}, '${p.name.replace(/'/g, "\\'")}')">Delete</button>
        </div>
      </td>
    </tr>
  `;
}

// Admin search
document.getElementById('adminSearch')?.addEventListener('input', e => {
  const q = e.target.value.toLowerCase();
  const filtered = allProducts.filter(p => p.name.toLowerCase().includes(q) || (p.category_name || '').toLowerCase().includes(q));
  renderAdminTable(filtered);
});

// ─── CATEGORIES ───────────────────────────────────────────────────────────────
async function loadCategories() {
  try {
    const res = await fetch('/api/categories');
    const cats = await res.json();
    const sel = document.getElementById('pCategory');
    if (!sel) return;
    sel.innerHTML = '<option value="">Select category...</option>' +
      cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  } catch {}
}

// ─── PRODUCT FORM ─────────────────────────────────────────────────────────────
document.getElementById('productForm').addEventListener('submit', async e => {
  e.preventDefault();
  const errEl = document.getElementById('formError');
  errEl.style.display = 'none';
  const btn = document.getElementById('submitBtn');
  const isEdit = !!document.getElementById('editProductId').value;
  btn.textContent = isEdit ? 'Updating...' : 'Saving...';
  btn.disabled = true;

  const sizes = document.getElementById('pSizes').value
    .split(',').map(s => s.trim()).filter(Boolean);
  const colors = document.getElementById('pColors').value
    .split(',').map(s => s.trim()).filter(Boolean);

  const fd = new FormData();
  fd.append('name', document.getElementById('pName').value);
  fd.append('description', document.getElementById('pDesc').value);
  fd.append('price', document.getElementById('pPrice').value);
  fd.append('original_price', document.getElementById('pOriginal').value);
  fd.append('category_id', document.getElementById('pCategory').value);
  fd.append('stock', document.getElementById('pStock').value);
  fd.append('badge', document.getElementById('pBadge').value);
  fd.append('featured', document.getElementById('pFeatured').checked ? '1' : '0');
  fd.append('sizes', JSON.stringify(sizes));
  fd.append('colors', JSON.stringify(colors));
  fd.append('image_url', document.getElementById('pImageUrl').value);
  const imgFile = document.getElementById('pImage').files[0];
  if (imgFile) fd.append('image', imgFile);

  try {
    const editId = document.getElementById('editProductId').value;
    const url = editId ? `/api/admin/products/${editId}` : '/api/admin/products';
    const method = editId ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      body: fd
    });
    const data = await res.json();
    if (res.ok) {
      showToast(isEdit ? 'Product updated! ✨' : 'Product added! 🎉', 'success');
      resetForm();
      switchPanel('products');
    } else {
      errEl.textContent = data.error || 'Failed to save product';
      errEl.style.display = 'block';
    }
  } catch {
    errEl.textContent = 'Network error. Try again.';
    errEl.style.display = 'block';
  }
  btn.textContent = isEdit ? 'Update Product' : 'Save Product';
  btn.disabled = false;
});

async function editProduct(id) {
  try {
    const res = await fetch(`/api/products/${id}`);
    const p = await res.json();

    switchPanel('add');
    document.getElementById('panelTitle').textContent = 'Edit Product';
    document.getElementById('submitBtn').textContent = 'Update Product';
    document.getElementById('editProductId').value = p.id;
    document.getElementById('pName').value = p.name;
    document.getElementById('pDesc').value = p.description || '';
    document.getElementById('pPrice').value = p.price;
    document.getElementById('pOriginal').value = p.original_price || '';
    document.getElementById('pCategory').value = p.category_id;
    document.getElementById('pStock').value = p.stock;
    document.getElementById('pBadge').value = p.badge || '';
    document.getElementById('pFeatured').checked = !!p.featured;

    const sizes = tryParse(p.sizes, []);
    const colors = tryParse(p.colors, []);
    document.getElementById('pSizes').value = sizes.join(', ');
    document.getElementById('pColors').value = colors.join(', ');

    if (p.image) {
      document.getElementById('pImageUrl').value = p.image.startsWith('/uploads') ? '' : p.image;
      if (!p.image.startsWith('/uploads')) previewUrl({ value: p.image });
      else {
        const preview = document.getElementById('imgPreview');
        preview.src = p.image;
        preview.style.display = 'block';
        document.getElementById('imgPlaceholder').style.display = 'none';
      }
    }
  } catch (e) {
    showToast('Failed to load product', 'error');
  }
}

async function deleteProduct(id, name) {
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
  try {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      showToast('Product deleted.', 'success');
      loadAdminProducts();
      loadDashboard();
    } else {
      showToast('Failed to delete product.', 'error');
    }
  } catch {
    showToast('Network error.', 'error');
  }
}

function resetForm() {
  document.getElementById('editProductId').value = '';
  document.getElementById('productForm').reset();
  document.getElementById('submitBtn').textContent = 'Save Product';
  document.getElementById('imgPreview').style.display = 'none';
  document.getElementById('imgPreview').src = '';
  document.getElementById('imgPlaceholder').style.display = 'flex';
  document.getElementById('formError').style.display = 'none';
}

// ─── IMAGE PREVIEW ────────────────────────────────────────────────────────────
function previewImage(input) {
  if (!input.files[0]) return;
  const reader = new FileReader();
  reader.onload = e => {
    const preview = document.getElementById('imgPreview');
    preview.src = e.target.result;
    preview.style.display = 'block';
    document.getElementById('imgPlaceholder').style.display = 'none';
    document.getElementById('pImageUrl').value = '';
  };
  reader.readAsDataURL(input.files[0]);
}

function previewUrl(input) {
  const val = input.value.trim();
  if (!val) return;
  const preview = document.getElementById('imgPreview');
  preview.src = val;
  preview.style.display = 'block';
  document.getElementById('imgPlaceholder').style.display = 'none';
  document.getElementById('pImage').value = '';
}

// ─── PASSWORD FORM ────────────────────────────────────────────────────────────
document.getElementById('passwordForm').addEventListener('submit', async e => {
  e.preventDefault();
  const errEl = document.getElementById('passError');
  errEl.style.display = 'none';

  if (document.getElementById('newPass').value !== document.getElementById('confPass').value) {
    errEl.textContent = 'Passwords do not match.';
    errEl.style.display = 'block';
    return;
  }

  try {
    const res = await fetch('/api/admin/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        current_password: document.getElementById('currPass').value,
        new_password: document.getElementById('newPass').value
      })
    });
    if (res.ok) {
      showToast('Password updated! 🔐', 'success');
      document.getElementById('passwordForm').reset();
    } else {
      const d = await res.json();
      errEl.textContent = d.error || 'Failed to update password';
      errEl.style.display = 'block';
    }
  } catch {
    errEl.textContent = 'Network error.';
    errEl.style.display = 'block';
  }
});

function tryParse(str, def) {
  try { return JSON.parse(str) || def; }
  catch { return typeof str === 'string' ? str.split(',').map(s => s.trim()).filter(Boolean) : def; }
}

// ─── START ────────────────────────────────────────────────────────────────────
init();