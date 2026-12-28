import { create, remove, update } from '../controller/product.controller.mjs';

export const productRoutes = [
  { method: 'POST', path: /^\/api\/products$/, handle: create, status: 201 },
  { method: 'PUT', path: /^\/api\/products\/(?<id>\d+)$/, handle: update },
  { method: 'DELETE', path: /^\/api\/products\/(?<id>\d+)$/, handle: remove },
];
