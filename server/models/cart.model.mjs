import { StoreError } from './store-error.mjs';

export function listCart(db) {
  return db
    .prepare('SELECT product_id AS productId, quantity FROM cart_items ORDER BY rowid')
    .all();
}

export function setCartQuantity(db, productId, quantity) {
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new StoreError('Số lượng phải là số nguyên không âm.');
  }
  if (quantity === 0) {
    db.prepare('DELETE FROM cart_items WHERE product_id = ?').run(productId);
    return;
  }
  const product = db.prepare('SELECT stock, status FROM products WHERE id = ?').get(productId);
  if (!product || product.status === 'Ngừng bán' || quantity > product.stock) {
    throw new StoreError('Sản phẩm đã ngừng bán hoặc số lượng vượt tồn kho.', 409);
  }
  db.prepare(
    `
    INSERT INTO cart_items (product_id, quantity) VALUES (?, ?)
    ON CONFLICT(product_id) DO UPDATE SET quantity = excluded.quantity
  `,
  ).run(productId, quantity);
}
