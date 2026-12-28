import { transaction } from '../config/connect.mjs';
import { listCart } from './cart.model.mjs';
import { listCategories } from './category.model.mjs';
import { listOrders } from './order.model.mjs';
import { listProducts } from './product.model.mjs';

export function snapshot(db) {
  return {
    products: listProducts(db),
    orders: listOrders(db),
    categories: listCategories(db),
    cart: listCart(db),
  };
}

export function updateState(db, change) {
  return transaction(db, () => {
    change();
    return snapshot(db);
  });
}
