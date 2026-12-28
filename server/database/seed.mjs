import { insertOrder } from '../models/order.model.mjs';

export function replaceData(db, data) {
  if (!['categories', 'products', 'orders', 'cart'].every((key) => Array.isArray(data?.[key]))) {
    throw new Error('Dữ liệu cửa hàng phải có danh mục, sản phẩm, đơn hàng và giỏ hàng.');
  }

  db.exec('DELETE FROM orders; DELETE FROM products; DELETE FROM categories;');
  const insertCategory = db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)');
  const insertProduct = db.prepare(`
    INSERT INTO products (id, name, sku, category, price, stock, status, description, position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertCartItem = db.prepare('INSERT INTO cart_items (product_id, quantity) VALUES (?, ?)');
  const categoryNames = new Map();
  for (const { name, description } of data.categories) {
    insertCategory.run(name, description);
    categoryNames.set(name.toLocaleLowerCase('vi'), name);
  }
  for (const [position, product] of data.products.entries()) {
    const key = product.category.toLocaleLowerCase('vi');
    if (!categoryNames.has(key)) {
      insertCategory.run(product.category, '');
      categoryNames.set(key, product.category);
    }
    insertProduct.run(
      product.id,
      product.name,
      product.sku,
      categoryNames.get(key),
      product.price,
      product.stock,
      product.status,
      product.description,
      position,
    );
  }
  for (const order of data.orders.slice().reverse()) insertOrder(db, order);
  for (const entry of data.cart) insertCartItem.run(entry.productId, entry.quantity);
}
