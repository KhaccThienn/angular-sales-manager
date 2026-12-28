import { remove, save } from '../controller/category.controller.mjs';

export const categoryRoutes = [
  { method: 'POST', path: /^\/api\/categories$/, handle: save },
  { method: 'DELETE', path: /^\/api\/categories\/(?<name>[^/]+)$/, handle: remove },
];
