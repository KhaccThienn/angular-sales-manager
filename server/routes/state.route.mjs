import { health, reset, state } from '../controller/state.controller.mjs';

export const stateRoutes = [
  { method: 'GET', path: /^\/api\/health$/, handle: health },
  { method: 'GET', path: /^\/api\/state$/, handle: state },
  { method: 'POST', path: /^\/api\/reset$/, handle: reset },
];
