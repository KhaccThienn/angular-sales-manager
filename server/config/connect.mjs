import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { replaceData } from '../database/seed.mjs';

export const defaultSeedFile = new URL('../database/seed.json', import.meta.url);
const legacyStoreFile = new URL('../data/store.json', import.meta.url);
const schemaFile = new URL('../database/database.sql', import.meta.url);
const schemaVersion = 1;

function readInitialData(seedFile, legacyFile) {
  try {
    return JSON.parse(readFileSync(legacyFile, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return JSON.parse(readFileSync(seedFile, 'utf8'));
  }
}

export function transaction(db, work, begin = 'BEGIN IMMEDIATE') {
  db.exec(begin);
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function connect(
  dataFile,
  { seedFile = defaultSeedFile, legacyFile = legacyStoreFile } = {},
) {
  if (dataFile !== ':memory:') mkdirSync(dirname(dataFile), { recursive: true });
  const db = new DatabaseSync(dataFile);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    transaction(db, () => {
      const { user_version: version } = db.prepare('PRAGMA user_version').get();
      if (version === schemaVersion) return;
      if (version !== 0) throw new Error(`Phiên bản SQLite không được hỗ trợ: ${version}`);
      db.exec(readFileSync(schemaFile, 'utf8'));
      replaceData(db, readInitialData(seedFile, legacyFile));
      db.exec('PRAGMA user_version = 1;');
    });
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
