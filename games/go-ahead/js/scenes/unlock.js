"use strict";

// ===== 場面: 広告を見てステージを開く（仕様は docs/detail/ads.md）。ステージ選択で、広告で開くステージを選んだときに開く =====
// 使うもの: CONFIG・DATA・scene と menuCursor（state.js）・save と writeSave と adGroup（core/save.js）・platform（core/platform.js）・goSelect（scenes/select.js）・ui/

const unlock = { first: 0, last: 0, msg: "" };   // first〜last: 広告で開くステージの番号。msg: 結果の一言（data/text.json の文の名前）

function openUnlock(i) {
  const g = adGroup(i);
  Object.assign(unlock, { first: g.first, last: g.last, msg: "" });
  scene = "unlock";
  menuCursor = 0;
}

function unlockItems() { return [{ id: "watch", label: platform.busy ? "…" : t("unlock.watch") }, { id: "back", label: t("unlock.back") }]; }

function chooseUnlock(i) {
  if (platform.busy) return;
  if (unlockItems()[i].id === "back") { goSelect(); juice.play("back"); return; }
  juice.play("offer_choose");
  platform.rewarded(ok => {
    if (!ok) { unlock.msg = "unlock.failed"; juice.play("locked"); return; }
    save.adOpened = Math.max(save.adOpened, unlock.last + 1 - CONFIG.FREE_STAGES);
    writeSave();
    juice.play("stage_open");
    goSelect();
    menuCursor = unlock.first;
  });
}

const unlockScene = {
  update(dt) {
    if (input.justPressed("menu") && !platform.busy) { goSelect(); juice.play("back"); return; }
    moveCursor(unlockItems().length);
    if (input.justPressed("action")) chooseUnlock(menuCursor);
  },
  draw(ctx) {
    const cx = CONFIG.WIDTH / 2;
    ctx.fillStyle = col("0"); ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    text(ctx, t("unlock.title"), cx, 70, { size: 14, bold: true, align: "center", color: "2", outline: 3 });
    text(ctx, t(unlock.first === unlock.last ? "unlock.one" : "unlock.two", { a: unlock.first + 1, b: unlock.last + 1 }), cx, 88, { size: 8, align: "center", outline: 2 });
    for (let i = unlock.first; i <= unlock.last; i++) {
      const st = DATA.stages[i];
      text(ctx, t("unlock.stage_line", { n: i + 1, stage: loc(st, "name"), boss: loc(st.boss, "name") }), cx, 106 + (i - unlock.first) * 11, { size: 7, align: "center", color: "d", outline: 2 });
    }
    unlockItems().forEach((item, i) => {
      const r = unlockItemRect(i), on = menuCursor === i;
      drawPanel(ctx, r, on ? "2" : "e");
      text(ctx, item.label, r.x + r.w / 2, r.y + 15, { size: 8, bold: on, align: "center", color: on ? "2" : "1" });
    });
    if (unlock.msg) text(ctx, t(unlock.msg), cx, 226, { size: 7, align: "center", color: "c", outline: 2 });
    juice.draw(ctx);
  },
  tap(x, y) {
    unlockItems().forEach((_, i) => { if (inRect(x, y, unlockItemRect(i))) { menuCursor = i; chooseUnlock(i); } });
  },
};
