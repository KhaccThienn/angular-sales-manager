import { StoreError } from './store-error.mjs';

export function listCategories(db) {
  return db.prepare('SELECT name, description FROM categories ORDER BY rowid').all();
}

function findByName(db, name) {
  const key = name.toLocaleLowerCase('vi');
  return listCategories(db).find((category) => category.name.toLocaleLowerCase('vi') === key);
}

export function resolveCategory(db, name) {
  const existing = findByName(db, name);
  if (existing) return existing.name;
  db.prepare("INSERT INTO categories (name, description) VALUES (?, '')").run(name);
  return name;
}

export function saveCategory(db, { name, description, previous }) {
  const label = typeof name === 'string' ? name.trim() : '';
  const detail = typeof description === 'string' ? description.trim() : '';
  if (!label || label.length > 50 || detail.length > 240) {
    throw new StoreError('Nhập tên danh mục từ 1 đến 50 ký tự và mô tả tối đa 240 ký tự.');
  }
  const existing = findByName(db, label);
  if (existing && existing.name !== previous) {
    throw new StoreError('Tên danh mục đã tồn tại.', 409);
  }
  if (!previous) {
    db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)').run(label, detail);
    return;
  }
  const result = db
    .prepare('UPDATE categories SET name = ?, description = ? WHERE name = ?')
    .run(label, detail, previous);
  if (!result.changes) throw new StoreError('Không tìm thấy danh mục.', 404);
}

export function deleteCategory(db, name) {
  if (db.prepare('SELECT 1 FROM products WHERE category = ? LIMIT 1').get(name)) {
    throw new StoreError('Chuyển sản phẩm sang danh mục khác trước khi xóa.', 409);
  }
  const result = db.prepare('DELETE FROM categories WHERE name = ?').run(name);
  if (!result.changes) throw new StoreError('Không tìm thấy danh mục.', 404);
}
