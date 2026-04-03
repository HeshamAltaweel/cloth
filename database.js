const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new Database(path.join(__dirname, 'shop.db'));

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    original_price REAL,
    category_id INTEGER,
    image TEXT,
    images TEXT DEFAULT '[]',
    sizes TEXT DEFAULT '[]',
    colors TEXT DEFAULT '[]',
    badge TEXT,
    featured INTEGER DEFAULT 0,
    stock INTEGER DEFAULT 100,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );

  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Seed categories
const catCount = db.prepare('SELECT COUNT(*) as c FROM categories').get();
if (catCount.c === 0) {
  const insertCat = db.prepare('INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)');
  insertCat.run('Hoodies', 'hoodies', 'Premium hoodies for every season');
  insertCat.run('T-Shirts', 't-shirts', 'Classic and graphic tees');
  insertCat.run('Accessories', 'accessories', 'Complete your look');
  insertCat.run('Jackets', 'jackets', 'Outerwear for all occasions');
}

// Seed products
const prodCount = db.prepare('SELECT COUNT(*) as c FROM products').get();
if (prodCount.c === 0) {
  const insertProd = db.prepare(`
    INSERT INTO products (name, description, price, original_price, category_id, image, sizes, colors, badge, featured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProd.run('Shadow Oversized Hoodie', 'Ultra-soft 400gsm fleece with dropped shoulders. A statement piece for the bold.', 79.99, 109.99, 1, 'https://images.unsplash.com/photo-1556821840-3a63f15732ce?w=600', '["XS","S","M","L","XL","XXL"]', '["Black","Charcoal","Navy"]', 'BESTSELLER', 1);
  insertProd.run('Phantom Zip-Up Hoodie', 'Full-zip hoodie with kangaroo pocket. Premium heavyweight cotton blend.', 89.99, null, 1, 'https://images.unsplash.com/photo-1614975058789-41316d25e3f0?w=600', '["S","M","L","XL"]', '["Black","Grey","Olive"]', 'NEW', 1);
  insertProd.run('Void Pullover Hoodie', 'Minimalist pullover with embroidered logo. Relaxed fit, maximum comfort.', 64.99, 84.99, 1, 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=600', '["XS","S","M","L","XL"]', '["White","Cream","Black"]', 'SALE', 0);
  insertProd.run('Eclipse Cropped Hoodie', 'Cropped silhouette with ribbed cuffs. Perfect for layering.', 59.99, null, 1, 'https://images.unsplash.com/photo-1578681994506-b8f463449011?w=600', '["XS","S","M","L"]', '["Pink","Lavender","Black"]', null, 0);
  insertProd.run('Noir Graphic Tee', 'Premium cotton with distressed graphic print. Vintage washed finish.', 34.99, 49.99, 2, 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600', '["XS","S","M","L","XL"]', '["Black","White","Grey"]', 'SALE', 1);
  insertProd.run('Carbon Bomber Jacket', 'Technical nylon bomber with interior pockets and ribbed trim.', 149.99, null, 4, 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600', '["S","M","L","XL"]', '["Black","Olive","Navy"]', 'NEW', 1);
  insertProd.run('Stealth Beanie', 'Ribbed knit beanie with embroidered patch. One size fits all.', 24.99, null, 3, 'https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=600', '["One Size"]', '["Black","Grey","White","Navy"]', null, 0);
  insertProd.run('Ghost Cargo Pants', 'Relaxed fit cargo with multiple utility pockets. Durable twill fabric.', 94.99, 119.99, 3, 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=600', '["28","30","32","34","36"]', '["Black","Khaki","Olive"]', 'SALE', 0);
}

// Seed admin
const adminCount = db.prepare('SELECT COUNT(*) as c FROM admins').get();
if (adminCount.c === 0) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO admins (username, password) VALUES (?, ?)').run('admin', hash);
  console.log('✓ Admin created → username: admin | password: admin123');
}

module.exports = db;