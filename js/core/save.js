// SaveSystem の移植（DOM 非依存。保存先は差し替え可能、既定は localStorage）
//
// セーブデータの形（version 2）:
//   {
//     "version": 2,
//     "savedAt": "2026-12-05T12:34:56.000Z",   // 保存日時（ISO 8601）
//     "day": 12,                                // 再開する日（その日の最初から始まる）
//     "stats": { "social_skill": 10, ... },     // game.json の stats の key ごとの値
//     "flags": [2, 91]                          // 立っているフラグ番号（昇順）
//   }
// version 1（初期の HTML5 版）は { day, stats, activeFlags } で、読み込み時に 2 へ変換する。
import { GAME } from './gamedata.js';

export const SAVE_VERSION = 2;

/** @typedef {{version: number, savedAt: string, day: number, stats: Object<string, number>, flags: number[]}} SaveData */

/** ゲームの状態から保存データを作る */
export function createSave({ day, stats, flags }, now = new Date()) {
  return normalize({ version: SAVE_VERSION, savedAt: now.toISOString(), day, stats, flags });
}

/** 古い版の変換と値の検査。おかしなデータなら null */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  let data = raw;
  if (data.version == null) data = { version: 1, ...data };
  if (data.version === 1) {
    data = { version: 2, savedAt: data.savedAt ?? null, day: data.day, stats: data.stats, flags: data.activeFlags };
  }
  if (data.version !== SAVE_VERSION) return null;
  const day = Number.parseInt(data.day, 10);
  if (!(day >= 1 && day <= GAME.lastDate)) return null;
  const stats = Object.fromEntries(GAME.stats.map(({ key }) => [key, Number(data.stats?.[key]) || 0]));
  const flags = [...new Set((Array.isArray(data.flags) ? data.flags : [])
    .map((f) => Number.parseInt(f, 10)).filter((f) => Number.isInteger(f)))].sort((a, b) => a - b);
  return { version: SAVE_VERSION, savedAt: data.savedAt ?? null, day, stats, flags };
}

export class SaveStore {
  constructor(storage = globalThis.localStorage, key = GAME.save.key) {
    this.storage = storage;
    this.key = key;
  }
  /** @param {SaveData} data */
  save(data) { this.storage.setItem(this.key, JSON.stringify(data)); }
  /** @returns {SaveData|null} */
  load() {
    try {
      const json = this.storage.getItem(this.key);
      return json ? normalize(JSON.parse(json)) : null;
    } catch (e) {
      console.error('[SaveSystem] Load failed', e);
      return null;
    }
  }
  remove() { this.storage.removeItem(this.key); }
}
