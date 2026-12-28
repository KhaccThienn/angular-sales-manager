import { deleteCategory, saveCategory } from '../models/category.model.mjs';
import { updateState } from '../models/state.model.mjs';

export function save({ db, body }) {
  return updateState(db, () => saveCategory(db, body));
}

export function remove({ db, params }) {
  return updateState(db, () => deleteCategory(db, params.name));
}
