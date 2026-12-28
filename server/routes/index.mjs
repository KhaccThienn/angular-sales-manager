import { StoreError } from '../models/store-error.mjs';
import { cartRoutes } from './cart.route.mjs';
import { categoryRoutes } from './category.route.mjs';
import { orderRoutes } from './order.route.mjs';
import { productRoutes } from './product.route.mjs';
import { stateRoutes } from './state.route.mjs';

const routes = [...stateRoutes, ...categoryRoutes, ...productRoutes, ...cartRoutes, ...orderRoutes];

export async function dispatchApi(request, pathname, context) {
  for (const route of routes) {
    if (request.method !== route.method) continue;
    const match = route.path.exec(pathname);
    if (!match) continue;
    const params = Object.fromEntries(
      Object.entries(match.groups ?? {}).map(([name, value]) => [name, decodeURIComponent(value)]),
    );
    const body = ['POST', 'PUT', 'PATCH'].includes(request.method) ? await readJson(request) : {};
    return { status: route.status ?? 200, data: route.handle({ ...context, params, body }) };
  }
  throw new StoreError('Không tìm thấy API.', 404);
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 1_000_000) {
      request.resume();
      throw new StoreError('Dữ liệu gửi lên quá lớn.', 413);
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {
    throw new StoreError('JSON không hợp lệ.');
  }
  throw new StoreError('Dữ liệu gửi lên phải là một đối tượng JSON.');
}
