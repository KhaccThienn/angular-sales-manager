import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { defaultSeedFile } from './config/connect.mjs';
import { createSalesServer } from './server.mjs';

async function fixture(context) {
  const directory = await mkdtemp(join(tmpdir(), 'storeflow-'));
  const dataFile = join(directory, 'store.sqlite');
  const legacyFile = join(directory, 'store.json');
  const servers = [];
  const close = async () => {
    await Promise.all(
      servers.splice(0).map((server) => new Promise((resolve) => server.close(resolve))),
    );
  };
  context.after(async () => {
    await close();
    await rm(directory, { recursive: true, force: true });
  });
  return {
    dataFile,
    legacyFile,
    close,
    async start() {
      const server = createSalesServer({ dataFile, legacyFile });
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      servers.push(server);
      const base = `http://127.0.0.1:${server.address().port}`;
      return async (path, method = 'GET', body, status = 200) => {
        const response = await fetch(base + path, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await response.json();
        assert.equal(response.status, status, JSON.stringify(data));
        return data;
      };
    },
  };
}

const buyer = { customer: 'Hà Thanh Mai', phone: '0911223344' };
const newProduct = {
  name: 'Giá đỡ laptop',
  sku: 'VP-100',
  category: 'văn phòng/phụ kiện',
  price: 450000,
  stock: 10,
  status: 'Đang bán',
  description: 'Nhôm nguyên khối',
};

test('API quản lý danh mục, sản phẩm và lưu dữ liệu qua lần khởi động lại', async (context) => {
  const env = await fixture(context);
  let api = await env.start();
  assert.deepEqual(await api('/api/health'), { status: 'ok' });
  assert.equal((await api('/api/state')).products.length, 5);
  const name = 'Văn phòng/Phụ kiện';
  await api('/api/categories', 'POST', { name, description: 'Thiết bị làm việc' });
  const { products } = await api('/api/products', 'POST', newProduct, 201);
  const product = products[0];
  assert.equal(product.category, name);
  await api('/api/products', 'POST', newProduct, 409);
  const blocked = await api(
    `/api/categories/${encodeURIComponent(name)}`,
    'DELETE',
    undefined,
    409,
  );
  assert.match(blocked.error, /Chuyển sản phẩm/);
  await api('/api/categories', 'POST', { name: 'Văn phòng', previous: name });
  await env.close();

  api = await env.start();
  const loaded = await api('/api/state');
  assert.equal(loaded.products[0].name, newProduct.name);
  assert.equal(loaded.products[0].category, 'Văn phòng');
  await api(`/api/cart/${product.id}`, 'POST', { quantity: 2 });
  assert.deepEqual((await api(`/api/products/${product.id}`, 'DELETE')).cart, []);
  await api(`/api/categories/${encodeURIComponent('Văn phòng')}`, 'DELETE');
});

test('hai yêu cầu checkout chỉ lập một đơn và hủy lặp chỉ hoàn tồn một lần', async (context) => {
  const env = await fixture(context);
  const api = await env.start();
  const checkout = await env.start();
  await api('/api/cart/1', 'POST', { quantity: 2 });
  const requests = [api, checkout].map((call) =>
    call('/api/orders', 'POST', buyer, 201).catch((error) => {
      assert.equal(error.actual, 409);
      return null;
    }),
  );
  const results = (await Promise.all(requests)).filter(Boolean);
  assert.equal(results.length, 1);
  const [{ state, order }] = results;
  assert.equal(order.total, 1780000);
  assert.equal(order.lines[0].quantity, 2);
  assert.equal(state.products[0].stock, 22);
  assert.equal(state.orders.length, 6);
  assert.deepEqual(state.cart, []);

  const statusUrl = `/api/orders/${order.id}/status`;
  await api(statusUrl, 'PATCH', { status: 'Đã hủy' });
  const canceled = await api(statusUrl, 'PATCH', { status: 'Đã hủy' });
  assert.equal(canceled.products[0].stock, 24);
  await api(statusUrl, 'PATCH', { status: 'Mới' }, 409);
});

test('tồn kho không hợp lệ hoặc lỗi giữa transaction giữ nguyên đơn và giỏ', async (context) => {
  const env = await fixture(context);
  const api = await env.start();
  await api('/api/cart/1', 'POST', { quantity: 3 });
  const { products } = await api('/api/state');
  await api('/api/products/1', 'PUT', { ...products[0], stock: 1 });
  assert.match((await api('/api/orders', 'POST', buyer, 409)).error, /Kiểm tra lại số lượng/);
  await api('/api/products/1', 'PUT', products[0]);
  const db = new DatabaseSync(env.dataFile);
  try {
    db.exec(`
      CREATE TRIGGER reject_new_line BEFORE INSERT ON order_items
      BEGIN
        SELECT RAISE(ABORT, 'test: order line rejected');
      END;
    `);
    await api('/api/orders', 'POST', buyer, 500);
  } finally {
    db.close();
  }
  const state = await api('/api/state');
  assert.equal(state.orders.length, 5);
  assert.equal(state.products[0].stock, 24);
  assert.deepEqual(state.cart, [{ productId: 1, quantity: 3 }]);
});

test('nhập dữ liệu cũ đúng một lần và lưu chi tiết đơn trong SQLite', async (context) => {
  const env = await fixture(context);
  const legacy = JSON.parse(await readFile(defaultSeedFile, 'utf8'));
  legacy.products[0].stock = 19;
  legacy.cart.push({ productId: 1, quantity: 2 });
  const original = JSON.stringify(legacy);
  await writeFile(env.legacyFile, original);
  let api = await env.start();
  assert.equal((await api('/api/state')).products[0].stock, 19);
  const { order } = await api('/api/orders', 'POST', buyer, 201);
  await env.close();

  api = await env.start();
  const state = await api('/api/state');
  assert.equal(state.products[0].stock, 17);
  assert.equal(state.orders[0].id, order.id);
  assert.equal(await readFile(env.legacyFile, 'utf8'), original);
  const db = new DatabaseSync(env.dataFile, { readOnly: true });
  try {
    assert.equal(
      db.prepare('SELECT quantity FROM order_items WHERE order_id = ?').get(order.id).quantity,
      2,
    );
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally {
    db.close();
  }
  assert.equal((await api('/api/reset', 'POST')).products[0].stock, 24);
});
