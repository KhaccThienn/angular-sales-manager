import { addProduct, deleteProduct, updateProduct } from '../models/product.model.mjs';
import { updateState } from '../models/state.model.mjs';

export function create({ db, body }) {
  return updateState(db, () => addProduct(db, body));
}

export function update({ db, body, params }) {
  return updateState(db, () => updateProduct(db, Number(params.id), body));
}

export function remove({ db, params }) {
  return updateState(db, () => deleteProduct(db, Number(params.id)));
}
