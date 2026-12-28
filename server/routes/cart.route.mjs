import { setQuantity } from '../controller/cart.controller.mjs';

export const cartRoutes = [
  { method: 'POST', path: /^\/api\/cart\/(?<productId>\d+)$/, handle: setQuantity },
];
