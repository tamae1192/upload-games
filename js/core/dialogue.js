// DialogueViewer の移植（DOM 非依存。表示は view に任せる）
//
// view に必要なもの:
//   showLine({ text, left, right, back, balloon, center })  1 行を表示（画像がすべて空なら絵はそのまま）
//   showChoices([{ text, next }], onSelect) / hideChoices()
//   setNextVisible(bool)
//
// 行は id で引く。next（選択肢の next も）が存在しない id（0 など）なら会話終了。
import { loadDialog } from './data.js';

export class DialogueViewer {
  constructor({ view, effects }) {
    this.view = view;
    this.effects = effects;
    this.lines = new Map();
    this.current = null;
    this.finishOverride = null;
    this.onFinish = () => {};
  }

  // onFinish を渡すと、この会話の終了時だけ通常の onFinish（= 次の Step へ）の代わりに呼ぶ
  async start(name, { onFinish = null } = {}) {
    this.finishOverride = onFinish;
    if (!name) { this.finish(); return; }
    const lines = await loadDialog(name);
    this.lines = new Map(lines.map((l) => [l.id, l]));
    if (!lines.length) { this.finish(); return; }
    this.show(lines[0]);
  }

  show(line) {
    this.current = line;
    this.view.showLine({
      // 改行直後の空白で 2 段目がずれないように取り除く
      text: line.text.replace(/\n[ 　]+/g, '\n'),
      left: line.left, right: line.right, back: line.back, balloon: line.balloon, center: line.center,
    });

    if (line.choices.length) {
      this.view.showChoices(line.choices, (next) => this.goTo(next));
      this.view.setNextVisible(false);
    } else {
      this.view.hideChoices();
      this.view.setNextVisible(true);
    }

    this.effects.apply(line.effect);
  }

  next() { this.goTo(this.current?.next ?? 0); }
  select(next) { this.goTo(next); }

  goTo(id) {
    const line = this.lines.get(Number(id));
    if (line) this.show(line);
    else this.finish();
  }

  finish() {
    this.current = null;
    this.view.showLine({ text: '' });
    this.view.hideChoices();
    this.view.setNextVisible(false);
    (this.finishOverride ?? this.onFinish)();
  }
}
