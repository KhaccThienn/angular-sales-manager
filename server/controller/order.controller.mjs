import { transaction } from '../config/connect.mjs';
import { checkout, updateOrderStatus } from '../models/order.model.mjs';
import { snapshot, updateState } from '../models/state.model.mjs';

export function create({ db, body }) {
  return transaction(db, () => {
    const order = checkout(db, body);
    return { state: snapshot(db), order };
  });
}

export function updateStatus({ db, body, params }) {
  return updateState(db, () => updateOrderStatus(db, params.id, body.status));
}
