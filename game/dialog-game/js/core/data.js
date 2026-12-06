// 会話・日程・能力変動の読み込み（DOM 非依存）。形式は docs/20_会話.md 等を参照。
//   dialog/<name>.json : { lines: [{ id, next, text, left, right, back, balloon, center, choices: [{text, next}], effect }] }
//   schedule.json      : { days: [{ day, morning: [{dialog, condition}], afternoon: [...] }] }
//   effects.json       : { effects: [{ id, <stats の key>..., motivation, flag, flag_comment, comment }] }
// 省略された項目は "" / 0 / [] として扱う。
import { loadAssetText, parseJson, dialogPath, SCHEDULE_PATH, EFFECTS_PATH } from './gamedata.js';

const cache = new Map();

async function loadJson(path) {
  if (cache.has(path)) return cache.get(path);
  const data = parseJson(await loadAssetText(path), path);
  cache.set(path, data);
  return data;
}

const int = (v) => Number.parseInt(v, 10) || 0;
const str = (v) => (v == null ? '' : String(v));

export function completeLine(l) {
  return {
    id: int(l.id), next: int(l.next), text: str(l.text),
    left: str(l.left), right: str(l.right), back: str(l.back), balloon: str(l.balloon), center: str(l.center),
    choices: (l.choices ?? []).map((c) => ({ text: str(c.text), next: int(c.next) })),
    effect: int(l.effect),
  };
}

export async function loadDialog(name) {
  const path = dialogPath(name);
  const data = await loadJson(path);
  if (!Array.isArray(data.lines)) throw new Error(`${path}: "lines" がありません`);
  return data.lines.map(completeLine);
}

const completeEvent = (e) => ({ dialog: str(e.dialog), condition: int(e.condition) });

export async function loadSchedule() {
  const data = await loadJson(SCHEDULE_PATH);
  if (!Array.isArray(data.days)) throw new Error(`${SCHEDULE_PATH}: "days" がありません`);
  return data.days.map((d) => ({
    day: int(d.day),
    morning: (d.morning ?? []).map(completeEvent),
    afternoon: (d.afternoon ?? []).map(completeEvent),
  }));
}

export async function loadEffects() {
  const data = await loadJson(EFFECTS_PATH);
  if (!Array.isArray(data.effects)) throw new Error(`${EFFECTS_PATH}: "effects" がありません`);
  return data.effects;
}
