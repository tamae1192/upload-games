// DialogueViewer の移植（DOM 非依存。表示は view に任せる）
//
// view に必要なもの:
//   showLine({ text, left, right, back, balloon, center })  1 行を表示（画像がすべて空なら絵はそのまま）
//   showChoices([{ text, next }], onSelect) / hideChoices()
//   setNextVisible(bool)
//
// 行は id で引く。next（選択肢の next も）が存在しない id（0 など）なら会話終了。
// 効果（effect）で能力が変わった行の次には、「〇〇が N ポイント上昇した！」をナレーションの吹き出しで 1 枚はさむ。
import { loadDialog } from './data.js';
import { effectText } from './state.js';

const IMAGE_KEYS = ['left', 'right', 'back', 'center'];

export class DialogueViewer {
  constructor({ view, effects }) {
    this.view = view;
    this.effects = effects;
    this.lines = new Map();
    this.current = null;
    this.pendingEffect = '';   // 次に進む前に出す、能力の増減の文
    this.lastImages = {};      // 最後に絵を指定した行の絵（増減の吹き出しで、立ち絵をそのまま残すため）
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
    if (IMAGE_KEYS.some((k) => line[k])) this.lastImages = Object.fromEntries(IMAGE_KEYS.map((k) => [k, line[k]]));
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

    this.pendingEffect = effectText(this.effects.apply(line.effect));
  }

  // 能力の増減の文を、ナレーションの吹き出しで出す。次へで id の行に進む
  showEffect(text, id) {
    this.current = { next: id, choices: [] };
    this.view.showLine({ text, ...this.lastImages, balloon: 'normal_b' });
    this.view.hideChoices();
    this.view.setNextVisible(true);
  }

  next() { this.goTo(this.current?.next ?? 0); }
  select(next) { this.goTo(next); }

  goTo(id) {
    if (this.pendingEffect) {
      const text = this.pendingEffect;
      this.pendingEffect = '';
      this.showEffect(text, id);
      return;
    }
    const line = this.lines.get(Number(id));
    if (line) this.show(line);
    else this.finish();
  }

  finish() {
    this.current = null;
    this.pendingEffect = '';
    this.view.showLine({ text: '' });
    this.view.hideChoices();
    this.view.setNextVisible(false);
    (this.finishOverride ?? this.onFinish)();
  }
}
