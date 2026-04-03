const express = require('express');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const fs = require('fs');

const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-key-change-in-production';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Multer setup for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only images allowed'));
  }
});

// Auth middleware
const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ─── PUBLIC ROUTES ────────────────────────────────────────────────────────────

// Get all categories
app.get('/api/categories', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY name').all();
  res.json(categories);
});

// Get all products (with optional filters)
app.get('/api/products', (req, res) => {
  const { category, featured, search, sort } = req.query;
  let query = `
    SELECT p.*, c.name as category_name, c.slug as category_slug
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE 1=1
  `;
  const params = [];

  if (category) { query += ' AND c.slug = ?'; params.push(category); }
  if (featured === 'true') { query += ' AND p.featured = 1'; }
  if (search) { query += ' AND (p.name LIKE ? OR p.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

  if (sort === 'price_asc') query += ' ORDER BY p.price ASC';
  else if (sort === 'price_desc') query += ' ORDER BY p.price DESC';
  else if (sort === 'newest') query += ' ORDER BY p.created_at DESC';
  else query += ' ORDER BY p.featured DESC, p.created_at DESC';

  const products = db.prepare(query).all(...params);
  res.json(products);
});

// Get single product
app.get('/api/products/:id', (req, res) => {
  const product = db.prepare(`
    SELECT p.*, c.name as category_name, c.slug as category_slug
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.id = ?
  `).get(req.params.id);

  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json(product);
});

// ─── ADMIN ROUTES ─────────────────────────────────────────────────────────────

// Admin login
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);

  if (!admin || !bcrypt.compareSync(password, admin.password)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token, username: admin.username });
});

// Verify token
app.get('/api/admin/verify', authenticate, (req, res) => {
  res.json({ valid: true, admin: req.admin });
});

// Create product
app.post('/api/admin/products', authenticate, upload.single('image'), (req, res) => {
  try {
    const { name, description, price, original_price, category_id, sizes, colors, badge, featured, stock } = req.body;
    const image = req.file ? `/uploads/${req.file.filename}` : req.body.image_url || '';

    const result = db.prepare(`
      INSERT INTO products (name, description, price, original_price, category_id, image, sizes, colors, badge, featured, stock)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(name, description, parseFloat(price), original_price ? parseFloat(original_price) : null,
      parseInt(category_id), image, sizes || '[]', colors || '[]', badge || null, featured ? 1 : 0, parseInt(stock) || 100);

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
    res.json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update product
app.put('/api/admin/products/:id', authenticate, upload.single('image'), (req, res) => {
  try {
    const { name, description, price, original_price, category_id, sizes, colors, badge, featured, stock, image_url } = req.body;
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const image = req.file ? `/uploads/${req.file.filename}` : (image_url || existing.image);

    db.prepare(`
      UPDATE products SET name=?, description=?, price=?, original_price=?, category_id=?,
      image=?, sizes=?, colors=?, badge=?, featured=?, stock=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).run(name, description, parseFloat(price), original_price ? parseFloat(original_price) : null,
      parseInt(category_id), image, sizes || '[]', colors || '[]', badge || null, featured ? 1 : 0,
      parseInt(stock) || 100, req.params.id);

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    res.json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete product
app.delete('/api/admin/products/:id', authenticate, (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  // Delete uploaded image if exists
  if (product.image && product.image.startsWith('/uploads/')) {
    const imgPath = path.join(__dirname, product.image);
    if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
  }

  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Change admin password
app.put('/api/admin/password', authenticate, (req, res) => {
  const { current_password, new_password } = req.body;
  const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.admin.id);

  if (!bcrypt.compareSync(current_password, admin.password)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }

  const hash = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE admins SET password = ? WHERE id = ?').run(hash, req.admin.id);
  res.json({ success: true });
});

// Stats for admin dashboard
app.get('/api/admin/stats', authenticate, (req, res) => {
  const totalProducts = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
  const totalCategories = db.prepare('SELECT COUNT(*) as c FROM categories').get().c;
  const featured = db.prepare('SELECT COUNT(*) as c FROM products WHERE featured = 1').get().c;
  const avgPrice = db.prepare('SELECT AVG(price) as avg FROM products').get().avg;
  res.json({ totalProducts, totalCategories, featured, avgPrice: avgPrice?.toFixed(2) || 0 });
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🚀 Server running at http://localhost:${PORT}`);
  console.log(`🛍️  Shop → http://localhost:${PORT}`);
  console.log(`🔐 Admin → http://localhost:${PORT}/admin.html\n`);
});