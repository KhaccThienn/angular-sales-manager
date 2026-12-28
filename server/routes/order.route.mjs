import { create, updateStatus } from '../controller/order.controller.mjs';

export const orderRoutes = [
  { method: 'POST', path: /^\/api\/orders$/, handle: create, status: 201 },
  { method: 'PATCH', path: /^\/api\/orders\/(?<id>[^/]+)\/status$/, handle: updateStatus },
];
