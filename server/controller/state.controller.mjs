import { readFileSync } from 'node:fs';
import { transaction } from '../config/connect.mjs';
import { replaceData } from '../database/seed.mjs';
import { snapshot, updateState } from '../models/state.model.mjs';

export function health({ db }) {
  db.prepare('SELECT 1 FROM products LIMIT 1').get();
  return { status: 'ok' };
}

export function state({ db }) {
  return transaction(db, () => snapshot(db), 'BEGIN');
}

export function reset({ db, seedFile }) {
  const seed = JSON.parse(readFileSync(seedFile, 'utf8'));
  return updateState(db, () => replaceData(db, seed));
}
