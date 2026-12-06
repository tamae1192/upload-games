// エントリポイント：ゲームの進行（js/core）と表示（js/ui）をつなぐ。
// Unity のシーン配線（DailyEventHandler.WireEvents / SaveButtonHandler）に相当
import { GAME, getOverrides } from './core/gamedata.js';
import { Flags, Abilities, Effects } from './core/state.js';
import { DialogueViewer } from './core/dialogue.js';
import { DailyEventHandler } from './core/daily.js';
import { SaveStore, createSave } from './core/save.js';
import * as ui from './ui/view.js';
import * as sound from './ui/sound.js';

const $ = (id) => document.getElementById(id);

ui.fitStage();
ui.resolveStaticImages();
document.title = `${GAME.title} - HTML5`;
// デバッグ画面の編集を使っているときはタイトルに出す。単体 HTML ではデバッグ画面も単体版を開く
if (Object.keys(getOverrides()).length) $('override-note').classList.remove('hidden');
if (globalThis.__DEBUG_PAGE__) $('debug-link').href = globalThis.__DEBUG_PAGE__;
// デバッグ画面へのリンクは、遊ぶ人には見せない。URL に ?debug を付けたときだけ出す（games/index.html からも開ける）
if (new URLSearchParams(location.search).has('debug')) $('debug-link').classList.remove('hidden');

// ---- ゲームの状態 ----
const flags = new Flags();
const abilities = new Abilities(ui.setAbilities);
const effects = new Effects(abilities, flags);
// 選択肢・メニューを選んだときに効果音を鳴らす（表示の窓口をくるむ）
const view = {
  ...ui.view,
  showChoices: (options, onSelect) => ui.view.showChoices(options, (next) => { sound.playSe('select'); onSelect(next); }),
  showMenu: (items, onSelect) => ui.view.showMenu(items, (dialog) => { sound.playSe('menu'); onSelect(dialog); }),
};
const dialogue = new DialogueViewer({ view, effects });
const daily = new DailyEventHandler({
  view,
  dialogue,
  flags,
  onError: ui.showError,
  onGameEnd: () => ui.showEnd(true),
});
const saves = new SaveStore();

const ready = Promise.all([effects.init(), daily.init()]).catch((e) => { ui.showError(e); throw e; });

function newGame() {
  flags.setFromList([]);
  abilities.reset();
  ui.showEnd(false);
  ui.showScreen('main');
  sound.playBgm('main');
  daily.start();
}

$('start-button').addEventListener('click', () => ready.then(newGame));

// 確認用：?day=N でその日から、?play=会話名 でその会話だけを再生する
const params = new URLSearchParams(location.search);
if (params.has('day') || params.has('play')) {
  ready.then(() => {
    ui.showScreen('main');
    if (params.has('play')) daily.startDialog(params.get('play'));
    else daily.startDay(Number.parseInt(params.get('day'), 10) || 1);
  });
}

// ---- 操作 ----

// 次へ：文字送り中なら全文表示、そうでなければ次の行へ（Next ボタンが出ている時だけ）
function advance() {
  if (ui.isTyping()) { ui.completeTyping(); return; }
  if ($('next-button').classList.contains('hidden')) return;
  sound.playSe('next');
  try { dialogue.next(); } catch (e) { ui.showError(e); }
}
ui.bindKeyboard(advance);
$('next-button').addEventListener('click', advance);
$('balloon').addEventListener('click', advance);

$('save-button').addEventListener('click', () => {
  saves.save(createSave({ day: daily.date, stats: abilities.stats, flags: flags.toList() }));
  ui.toast(`day ${daily.date} をセーブしました`);
});

$('load-button').addEventListener('click', () => {
  const data = saves.load();
  if (!data) { ui.toast('セーブデータがありません'); return; }
  abilities.set(data.stats);
  flags.setFromList(data.flags);
  ui.showEnd(false);
  daily.startDay(data.day);
  ui.toast(`day ${data.day} をロードしました`);
});

$('reset-button').addEventListener('click', () => {
  if (!confirm('セーブデータを消して最初からやり直しますか？')) return;
  saves.remove();
  location.reload();
});

// タイトルへ戻る（?day= などの確認用パラメータも外す）
const goTitle = () => { location.href = location.pathname; };
$('restart-button').addEventListener('click', goTitle);
$('title-button').addEventListener('click', () => {
  if (!confirm('タイトルに戻りますか？\nセーブしていない進行は失われます。')) return;
  goTitle();
});

// 全体のエラーは画面に出す（データの書き間違いに気づけるように）
window.addEventListener('error', (e) => ui.showError(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => ui.showError(e.reason));
