import { setCartQuantity } from '../models/cart.model.mjs';
import { updateState } from '../models/state.model.mjs';

export function setQuantity({ db, body, params }) {
  return updateState(db, () => setCartQuantity(db, Number(params.productId), body.quantity));
}
