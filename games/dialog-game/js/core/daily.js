// DailyEventHandler の移植：1日の進行を Queue で管理する（DOM 非依存。表示は view に任せる）
//
// view に必要なもの:
//   setDate(day, { banner })                日付表示（banner: 日付切り替えの演出をするか）
//   showMenu([{ dialog, label, image }], onSelect) / hideMenu()
//   setNextVisible(bool)
import { GAME } from './gamedata.js';
import { loadSchedule } from './data.js';

const DIALOG = 'dialog';

// エンディングを選ぶ。endings を上から順に見て、最初に当てはまる 1 つ。
//   stat: その能力が一番高い（同じ値で並んだら、上にあるほう）
//   flag: そのフラグが立っている
export function chooseEnding(endings, stats, flags) {
  const values = Object.values(stats ?? {}).map(Number);
  const max = values.length ? Math.max(...values) : 0;
  return endings.find((e) => (e.stat ? Number(stats?.[e.stat]) === max : !!e.flag && flags.isOn(Number(e.flag))));
}
const SHOW_MENU = 'menu';

export class DailyEventHandler {
  constructor({ view, dialogue, flags, abilities, onError, onGameEnd }) {
    this.view = view;
    this.dialogue = dialogue;
    this.flags = flags;
    this.abilities = abilities;
    this.onError = onError;
    this.onGameEnd = onGameEnd;
    this.date = 1;
    this.queue = [];
    this.stopped = false;
    dialogue.onFinish = () => this.runNextStep();
  }

  async init() {
    this.days = new Map((await loadSchedule()).map((d) => [d.day, d]));
  }

  start() {
    this.startDay(1);
  }

  // セーブデータからの再開にも使う
  startDay(date) {
    this.stopped = false;
    this.date = date;
    this.view.setDate(date, { banner: true });
    this.view.hideMenu();
    if (date >= GAME.lastDate) { this.beginEndingDay(); return; }
    this.buildQueue(date, { withMenu: date !== 1 }); // 初日はメニューなし
    this.runNextStep();
  }

  // morning → （メニュー）→ afternoon の順に積む
  buildQueue(date, { withMenu }) {
    this.queue = [];
    const today = this.days.get(date);
    if (!today) console.warn(`schedule.json に day ${date} がありません`);
    for (const ev of today?.morning ?? []) this.queue.push({ kind: DIALOG, ...ev });
    if (withMenu) this.queue.push({ kind: SHOW_MENU });
    for (const ev of today?.afternoon ?? []) this.queue.push({ kind: DIALOG, ...ev });
  }

  runNextStep() {
    if (this.stopped) return;
    while (this.queue.length > 0) {
      const step = this.queue.shift();
      if (step.kind === SHOW_MENU) {
        this.view.setNextVisible(false);
        this.view.showMenu(GAME.menu, (dialog) => this.onMenuSelected(dialog));
        return;
      }
      if (!this.flags.isConditionMet(step.condition)) continue;
      if (!step.dialog) continue;
      this.view.hideMenu();
      this.startDialog(step.dialog);
      return;
    }
    this.finishDay();
  }

  startDialog(name, opts) {
    this.dialogue.start(name, opts).catch(this.onError);
  }

  onMenuSelected(dialog) {
    this.view.hideMenu();
    if (!dialog) { this.runNextStep(); return; }
    this.startDialog(dialog);
  }

  // Unity 版は「翌日へ進めてからゲームオーバー判定 → gameOver 会話で上書き」なので、
  // ここでは先に判定して翌日の会話を始めないようにしている（見える結果は同じ）
  finishDay() {
    if (this.flags.isGameOver()) { this.gameOver(); return; }
    this.moveToNextDay();
  }

  moveToNextDay() {
    this.date++;
    this.view.setDate(this.date, { banner: this.date <= GAME.lastDate });
    if (this.date < GAME.lastDate) {
      this.buildQueue(this.date, { withMenu: true });
      this.runNextStep();
    } else if (this.date === GAME.lastDate) {
      this.beginEndingDay();
    } else {
      this.pause();
    }
  }

  beginEndingDay() {
    this.queue = [];
    const ending = chooseEnding(GAME.endings, this.abilities.stats, this.flags)?.dialog;
    if (ending) this.queue.push({ kind: DIALOG, dialog: ending, condition: 0 });
    this.runNextStep();
  }

  gameOver() {
    this.date++;
    this.view.setDate(this.date, { banner: false });
    this.stopped = true;
    this.queue = [];
    this.view.hideMenu();
    // Unity 版の notifyFinish: false 相当。読み終えたら終了画面を出す
    this.startDialog(GAME.gameOverDialog, { onFinish: () => this.onGameEnd() });
  }

  pause() {
    this.stopped = true;
    this.queue = [];
    this.view.hideMenu();
    this.view.setNextVisible(false);
    this.onGameEnd();
  }
}
