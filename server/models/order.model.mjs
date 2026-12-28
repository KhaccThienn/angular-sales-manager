import { randomUUID } from 'node:crypto';
import { StoreError } from './store-error.mjs';

const statuses = ['Mới', 'Đang xử lý', 'Đang giao', 'Hoàn thành', 'Đã hủy'];

export function listOrders(db) {
  const orders = db
    .prepare(
      `
    SELECT id, customer, phone, created_at AS createdAt, item_count AS itemCount, total, status
    FROM orders ORDER BY rowid DESC
  `,
    )
    .all();
  const lines = db
    .prepare(
      `
    SELECT order_id AS orderId, product_id AS productId, quantity, name, sku, price
    FROM order_items ORDER BY rowid
  `,
    )
    .all();
  const byId = new Map(orders.map((order) => [order.id, order]));
  for (const { orderId, ...line } of lines) {
    const order = byId.get(orderId);
    (order.lines ??= []).push(line);
  }
  for (const order of orders) {
    if (order.phone === null) delete order.phone;
  }
  return orders;
}

export function insertOrder(db, order) {
  db.prepare(
    `
    INSERT INTO orders (id, customer, phone, created_at, item_count, total, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    order.id,
    order.customer,
    order.phone ?? null,
    order.createdAt,
    order.itemCount,
    order.total,
    order.status,
  );
  const insertLine = db.prepare(`
    INSERT INTO order_items (order_id, product_id, quantity, name, sku, price)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const line of order.lines ?? []) {
    insertLine.run(order.id, line.productId, line.quantity, line.name, line.sku, line.price);
  }
}

export function checkout(db, { customer, phone }) {
  const buyer = typeof customer === 'string' ? customer.trim() : '';
  const contact = typeof phone === 'string' ? phone.trim() : '';
  if (buyer.length < 2 || buyer.length > 100 || !/^\+?[0-9]{8,15}$/.test(contact)) {
    throw new StoreError('Nhập tên khách hàng và số điện thoại hợp lệ.');
  }
  const cart = db
    .prepare(
      `
    SELECT p.id AS productId, c.quantity, p.name, p.sku, p.price, p.stock, p.status
    FROM cart_items c JOIN products p ON p.id = c.product_id ORDER BY c.rowid
  `,
    )
    .all();
  if (!cart.length) throw new StoreError('Giỏ hàng đang trống.', 409);
  if (cart.some((line) => line.status === 'Ngừng bán' || line.stock < line.quantity)) {
    throw new StoreError('Kiểm tra lại số lượng và các sản phẩm còn bán trong giỏ.', 409);
  }

  const lines = cart.map(({ productId, quantity, name, sku, price }) => ({
    productId,
    quantity,
    name,
    sku,
    price,
  }));
  let id = `DH-${randomUUID().slice(0, 8).toUpperCase()}`;
  const existingOrder = db.prepare('SELECT 1 FROM orders WHERE id = ?');
  while (existingOrder.get(id)) id = `DH-${randomUUID().slice(0, 8).toUpperCase()}`;
  const order = {
    id,
    customer: buyer,
    phone: contact,
    createdAt: new Date().toISOString(),
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    total: lines.reduce((sum, line) => sum + line.quantity * line.price, 0),
    status: 'Mới',
    lines,
  };
  insertOrder(db, order);
  const deduct = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
  for (const { quantity, productId } of lines) deduct.run(quantity, productId);
  db.exec('DELETE FROM cart_items');
  return order;
}

export function updateOrderStatus(db, id, status) {
  if (!statuses.includes(status)) throw new StoreError('Trạng thái đơn không hợp lệ.');
  const order = db.prepare('SELECT status FROM orders WHERE id = ?').get(id);
  if (!order) throw new StoreError('Không tìm thấy đơn hàng.', 404);
  if (order.status === status) return;
  const lines = db
    .prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?')
    .all(id);
  if (order.status === 'Đã hủy' && lines.length) {
    throw new StoreError('Đơn đã hủy và đã trả lại tồn kho. Hãy đặt đơn mới.', 409);
  }
  if (status === 'Đã hủy') {
    const restore = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
    for (const { product_id, quantity } of lines) restore.run(quantity, product_id);
  }
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
}
