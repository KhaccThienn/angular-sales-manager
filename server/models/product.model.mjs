import { resolveCategory } from './category.model.mjs';
import { StoreError } from './store-error.mjs';

const productFields = 'id, name, sku, category, price, stock, status, description';
const statuses = ['Đang bán', 'Sắp hết', 'Ngừng bán'];

export function listProducts(db) {
  return db.prepare(`SELECT ${productFields} FROM products ORDER BY position`).all();
}

function productValues(db, input, id = 0) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const sku = typeof input.sku === 'string' ? input.sku.trim().toUpperCase() : '';
  const category = typeof input.category === 'string' ? input.category.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  const { price, stock, status } = input;
  if (
    name.length < 3 ||
    name.length > 100 ||
    !/^[A-Z0-9-]{3,20}$/.test(sku) ||
    !category ||
    category.length > 50 ||
    !Number.isFinite(price) ||
    price < 1000 ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    stock > 100000 ||
    !statuses.includes(status) ||
    description.length > 240
  ) {
    throw new StoreError('Thông tin sản phẩm không hợp lệ.');
  }
  if (db.prepare('SELECT 1 FROM products WHERE sku = ? AND id <> ?').get(sku, id)) {
    throw new StoreError('Mã SKU đã được sử dụng.', 409);
  }
  return [name, sku, resolveCategory(db, category), price, stock, status, description];
}

export function addProduct(db, input) {
  db.prepare(
    `
    INSERT INTO products (id, name, sku, category, price, stock, status, description, position)
    VALUES (
      MAX(
        COALESCE((SELECT MAX(id) FROM products), 0),
        COALESCE((SELECT MAX(product_id) FROM order_items), 0)
      ) + 1,
      ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT MIN(position) FROM products), 0) - 1
    )
  `,
  ).run(...productValues(db, input));
}

export function updateProduct(db, id, input) {
  if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) {
    throw new StoreError('Không tìm thấy sản phẩm.', 404);
  }
  db.prepare(
    `
    UPDATE products SET name = ?, sku = ?, category = ?, price = ?, stock = ?, status = ?,
      description = ? WHERE id = ?
  `,
  ).run(...productValues(db, input, id), id);
}

export function deleteProduct(db, id) {
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
  if (!result.changes) throw new StoreError('Không tìm thấy sản phẩm.', 404);
}
