// FlagHandler / AbilityHandler / EffectHandler の移植（DOM 非依存。表示は onChange で外に任せる）
import { GAME } from './gamedata.js';
import { loadEffects } from './data.js';

// [key, label] の配列（game.json の stats）
export const STAT_KEYS = GAME.stats.map((s) => [s.key, s.label]);

export class Flags {
  constructor() { this.active = new Set(); }
  add(id) { this.active.add(id); }
  // 日程の条件：0 なら常に true
  isConditionMet(flag) { return !flag || this.active.has(flag); }
  isOn(id) { return this.active.has(id); }
  isGameOver() { return this.active.has(GAME.flags.gameOver); }
  toList() { return [...this.active].sort((a, b) => a - b); }
  setFromList(list) { this.active = new Set(list ?? []); }
}

export class Abilities {
  /** @param {(stats: object, delta: object|null) => void} [onChange] */
  constructor(onChange) {
    this.onChange = onChange;
    this.reset();
  }
  reset() {
    this.stats = Object.fromEntries(STAT_KEYS.map(([k]) => [k, 0]));
    this.onChange?.(this.stats, null);
  }
  set(stats) {
    for (const [k] of STAT_KEYS) this.stats[k] = Number(stats?.[k]) || 0;
    this.onChange?.(this.stats, null);
  }
  add(delta) {
    for (const [k] of STAT_KEYS) this.stats[k] += delta[k];
    this.onChange?.(this.stats, delta);
  }
}

export class Effects {
  constructor(abilities, flags) {
    this.abilities = abilities;
    this.flags = flags;
  }
  async init() {
    this.table = new Map((await loadEffects()).map((e) => [Number(e.id), e]));
  }
  // effect: 会話の行の effect（0 なら何もしない）
  apply(effect) {
    if (!effect) return null;
    const e = this.table.get(effect);
    if (!e) throw new Error(`effects.json: id=${effect} がありません`);
    const delta = {};
    for (const [k] of STAT_KEYS) delta[k] = Number.parseInt(e[k], 10) || 0;
    this.abilities.add(delta);
    if (e.flag) this.flags.add(Number(e.flag));
    return delta;
  }
}

// 能力の増減を吹き出しに出す文（「社交性が 5 ポイント上昇した！」を 1 行ずつ）。変わっていなければ ''
export function effectText(delta) {
  return STAT_KEYS.filter(([k]) => delta?.[k])
    .map(([k, label]) => `${label}が ${Math.abs(delta[k])} ポイント${delta[k] > 0 ? '上昇' : '減少'}した！`)
    .join('\n');
}
