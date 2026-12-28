CREATE TABLE categories (
  name TEXT PRIMARY KEY NOT NULL,
  description TEXT NOT NULL
) STRICT;

CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL REFERENCES categories(name) ON UPDATE CASCADE,
  price REAL NOT NULL CHECK (price >= 1000),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  status TEXT NOT NULL CHECK (status IN ('Đang bán', 'Sắp hết', 'Ngừng bán')),
  description TEXT NOT NULL,
  position INTEGER NOT NULL
) STRICT;
CREATE INDEX products_category ON products(category);

CREATE TABLE cart_items (
  product_id INTEGER NOT NULL UNIQUE REFERENCES products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0)
) STRICT;

CREATE TABLE orders (
  id TEXT PRIMARY KEY NOT NULL,
  customer TEXT NOT NULL,
  phone TEXT,
  created_at TEXT NOT NULL,
  item_count INTEGER NOT NULL CHECK (item_count > 0),
  total REAL NOT NULL CHECK (total >= 0),
  status TEXT NOT NULL CHECK (status IN ('Mới', 'Đang xử lý', 'Đang giao', 'Hoàn thành', 'Đã hủy'))
) STRICT;

CREATE TABLE order_items (
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 1000),
  PRIMARY KEY (order_id, product_id)
) STRICT;
