"use strict";

// ===== 戦闘中の HUD（上の帯・顔アイコンの列・一時停止のボタン）。Godot では hud.tscn（CanvasLayer + Control） =====
// 使うもの: CONFIG・game（state.js）・drawPanel と drawButton と drawFace（ui/widgets.js）・minimap（world/minimap.js）
//           ・text と col と inRect（core/util.js）

// モードの表示（文字・色）
const MODE_LABEL = { move: ["移動", "b"], attack: ["攻撃", "3"], idle: ["待機", "e"], spell: ["魔法", "b"], heal: ["回復", "c"] };

const hud = {
  // 顔アイコンの並び（味方 → ゲスト）
  faceUnits() { return game.units.filter(u => (u.team === "ally" || u.team === "guest") && !u.mob); },   // モブ（同じ職業の名無し）は出さない
  faceRect(i) {
    const S = CONFIG.FACE_SIZE;
    return { x: CONFIG.FACE_X, y: CONFIG.FACE_Y + i * (S + CONFIG.FACE_GAP + 4), w: S, h: S + 4 };
  },
  pauseRect() { return { x: CONFIG.WIDTH - 66, y: 3, w: 48, h: 13 }; },
  exitRect() { return { x: CONFIG.WIDTH - 66 - CONFIG.EXIT_BTN_GAP - 72, y: 3, w: 72, h: 13 }; },   // 停止のボタンの左に、少し間を空けて
  // 「ステージ選択に戻りますか？」の窓のボタン（0: はい・1: いいえ）
  quitRect(j) { return { x: CONFIG.WIDTH / 2 - 62 + j * 66, y: 150, w: 58, h: 19 }; },
  // 技のボタン（左下）。その職業（キャラ）を選んでいるときだけ出る: マキビシ（シーフ）・回転剣（リオ）・魔法（メイジ）・回復（ヒーラー）
  skillButtons() {
    const list = [];
    const thieves = game.selection.filter(canPlaceTrap);
    if (thieves.length) {
      const left = thieves.reduce((n, u) => n + u.traps, 0), ready = thieves.filter(u => u.traps > 0);
      const wait = ready.length ? Math.min(...ready.map(u => u.skillCd)) : 0;
      // 残りの数を出す。待ち時間の間は秒数。無くなったら押せない
      list.push({ icon: "skill_caltrops", label: !left ? "マキビシ 0" : wait > 0 ? L("マキビシ {0} ({1})", left, Math.ceil(wait)) : L("マキビシ {0} [Q]", left), wait: !left ? 1 : wait / CONFIG.TRAP_CD, fn: useSkill });
    }
    const spinners = game.selection.filter(canSpin);
    if (spinners.length) {
      const wait = Math.min(...spinners.map(u => u.skillCd));
      list.push({ icon: "skill_spin", label: wait > 0 ? L("回転剣 ({0})", Math.ceil(wait)) : "回転剣 [Q]", wait: wait / CONFIG.SPIN_CD, fn: useSkill });
    }
    if (magicUnits().length) list.push({ icon: "skill_magic", label: game.aim === "magic" ? "魔法: 場所を選ぶ" : "魔法 [E]", on: game.aim === "magic", fn: () => toggleAim("magic") });
    if (healerUnits().length) list.push({ icon: "skill_heal", label: game.aim === "heal" ? "回復: 味方を選ぶ" : "回復 [R]", on: game.aim === "heal", fn: () => toggleAim("heal") });
    const y = Math.min(CONFIG.HEIGHT - 34, this.helpY() - 26);   // 操作案内の上に置く（指のときは案内が下の帯の分だけ上がる）
    return list.map((b, i) => Object.assign(b, { r: { x: 6 + i * 94, y, w: 90, h: 19 } }));
  },
  // 下の操作案内の文字の高さ（下の線）。指のときは画面の下の端の帯（TOUCH_EDGE_W）の上に出す
  helpY() { return CONFIG.HEIGHT - (input.touch ? CONFIG.TOUCH_EDGE_W + 2 : 5); },
  // スマホのボタン（指で遊んでいるときだけ）。画面の四辺の真ん中に細い帯（カメラの上下左右）、全体地図の上に拡大・縮小、右上（一時停止のボタンの下）に「選択を外す」
  // hold: 押している間ずっと効く行動（up・down・left・right・zoom_in・zoom_out）、fn: 押したとき
  touchButtons() {
    if (!input.touch) return [];
    const W = CONFIG.WIDTH, H = CONFIG.HEIGHT, B = CONFIG.TOUCH_BTN, E = CONFIG.TOUCH_EDGE_W;
    const lw = W * CONFIG.TOUCH_EDGE_LEN, top = CONFIG.TOPBAR_H, lh = (H - top) * CONFIG.TOUCH_EDGE_LEN, cy = (top + H) / 2;
    const xr = W - CONFIG.MINI_MARGIN, y1 = H - CONFIG.MINI_MARGIN - CONFIG.MINI_H - 6 - B;
    const list = [
      { label: "▲", size: 6, hold: "up", r: { x: (W - lw) / 2, y: top, w: lw, h: E } },
      { label: "▼", size: 6, hold: "down", r: { x: (W - lw) / 2, y: H - E, w: lw, h: E } },
      { label: "◀", size: 6, hold: "left", r: { x: 0, y: cy - lh / 2, w: E, h: lh } },
      { label: "▶", size: 6, hold: "right", r: { x: W - E, y: cy - lh / 2, w: E, h: lh } },
      { label: "＋", hold: "zoom_in", r: { x: xr - 2 * B - 2, y: y1, w: B, h: B } }, { label: "－", hold: "zoom_out", r: { x: xr - B, y: y1, w: B, h: B } },
    ];
    if (game.aim || game.selection.length) list.push({ label: game.aim ? "✕ 狙いをやめる" : "✕ 選択を外す", size: 7, alpha: CONFIG.TOUCH_CANCEL_ALPHA, fn: cancelOrder, r: { x: xr - 70, y: CONFIG.TOPBAR_H + 4, w: 70, h: 18 } });
    return list;
  },
  // 指がそのボタンの上で押されたままか
  touchDown(b) { const d = input.drag; return !!d && inRect(d.x0, d.y0, b.r) && inRect(d.x1, d.y1, b.r); },
  // スマホのボタンを押している間: カメラを動かす・拡大縮小する（updateCamera の前に呼ぶ）
  updateTouch(realDt) {
    input.virtual.clear();
    for (const b of this.touchButtons()) {
      if (!b.hold || !this.touchDown(b)) continue;
      if (b.hold === "zoom_in" || b.hold === "zoom_out") input.wheel += (b.hold === "zoom_in" ? -1 : 1) * CONFIG.TOUCH_ZOOM_SPEED / CONFIG.ZOOM_WHEEL * realDt;
      else input.virtual.add(b.hold);
    }
  },
  // その位置が HUD の上か（カメラを端で動かさない・マップを押したことにしない）
  blocked(x, y) {
    if (game.quitAsk) return true;
    if (y < CONFIG.TOPBAR_H) return inRect(x, y, this.pauseRect()) || inRect(x, y, this.exitRect());
    if (this.skillButtons().some(b => inRect(x, y, b.r))) return true;
    if (this.touchButtons().some(b => inRect(x, y, b.r))) return true;
    if (this.faceUnits().some((u, i) => inRect(x, y, this.faceRect(i)))) return true;
    const r = minimap.rect;
    return !!r && x >= r.x - 3 && x <= r.x + r.w + 3 && y >= r.y - 3 && y <= r.y + r.h + 3;
  },
  // 押した所が HUD なら処理して true
  tap(x, y) {
    if (inRect(x, y, this.pauseRect())) { togglePause(); return true; }
    if (inRect(x, y, this.exitRect())) { openQuit(); return true; }
    for (const b of this.skillButtons()) if (inRect(x, y, b.r)) { b.fn(); return true; }
    for (const b of this.touchButtons()) if (inRect(x, y, b.r)) { if (b.fn) b.fn(); return true; }
    const list = this.faceUnits();
    for (let i = 0; i < list.length; i++) {
      if (!inRect(x, y, this.faceRect(i))) continue;
      const u = list[i];
      lookAt(u.x, u.y, tileAt(game.map, u.tx, u.ty).h, true);
      if (u.team === "ally" && !u.dead) selectUnit(u);   // 顔アイコンは 1 人だけを選ぶ
      return true;
    }
    return minimap.tap(x, y);
  },
  // マウスの下の敵（とゲスト）の名前・職業・特性（ROSTER の role）
  drawUnitInfo(ctx) {
    const m = input.mouse;
    if (!m.inside || this.blocked(m.x, m.y)) return;
    const u = pickUnit(m.x, m.y, o => o.team !== "ally");
    if (!u) return;
    const r = ROSTER[u.id], k = CONFIG.KINDS[u.kind];
    const line1 = L("{0}（{1}）", L(u.name), L(k.name)), line2 = L(r.role || "");
    ctx.font = "bold 7px sans-serif"; const w1 = ctx.measureText(line1).width;
    ctx.font = "6px sans-serif"; const w2 = ctx.measureText(line2).width;
    const w = Math.max(w1, w2) + 12, box = { x: clamp(m.x + 8, 2, CONFIG.WIDTH - w - 2), y: clamp(m.y + 10, CONFIG.TOPBAR_H, CONFIG.HEIGHT - 30), w, h: 24 };
    drawPanel(ctx, box, false, u.team === "enemy" ? "7" : "8");
    drawSprite(ctx, "icon_" + u.kind, box.x + 4, box.y + 4);
    text(ctx, line1, box.x + 11, box.y + 9, { size: 7, bold: true, color: u.boss ? "2" : "1" });
    text(ctx, line2, box.x + 6, box.y + 19, { size: 6, color: "d" });
  },
  draw(ctx) {
    const W = CONFIG.WIDTH, st = game.stage;
    // 上の帯
    ctx.fillStyle = "rgba(10,10,20,0.7)"; ctx.fillRect(0, 0, W, CONFIG.TOPBAR_H);
    text(ctx, st.name, 6, 12, { size: 8, bold: true, color: "2" });
    ctx.font = "bold 8px sans-serif";   // 勝ちの条件は、ステージの名前のすぐ右（言葉で名前の長さが変わる）
    text(ctx, L("勝利: {0}", L(st.winText)), Math.max(62, 6 + ctx.measureText(L(st.name)).width + 10), 12, { size: 7, color: "1" });
    drawButton(ctx, this.pauseRect(), game.paused ? "▶ 再開" : "Ⅱ 停止", { size: 7, on: game.paused });
    drawButton(ctx, this.exitRect(), "◀ マップステージ", { size: 7 });
    // 顔アイコン
    this.faceUnits().forEach((u, i) => {
      const r = this.faceRect(i), S = CONFIG.FACE_SIZE;
      drawPanel(ctx, { x: r.x - 2, y: r.y - 2, w: r.w + 4, h: r.h + 4 }, isSelected(u));
      drawFace(ctx, ROSTER[u.id] ? u.id : "rio", r.x, r.y, S, u.dead);
      ctx.fillStyle = col("0"); ctx.fillRect(r.x, r.y + S + 1, S, 3);
      ctx.fillStyle = col(u.hp / u.maxHp > 0.3 ? "5" : "3"); ctx.fillRect(r.x, r.y + S + 1, S * u.hp / u.maxHp, 3);
      if (u.cast) { ctx.fillStyle = col("b"); ctx.fillRect(r.x, r.y + S, S * (1 - u.cast.t / u.cast.max), 1); }
      text(ctx, u.name, r.x + S + 5, r.y + 9, { size: 7, bold: true, outline: 2, color: u.dead ? "e" : "1" });
      if (u.lv) { ctx.font = "bold 7px sans-serif"; text(ctx, `Lv${u.lv}`, r.x + S + 8 + ctx.measureText(L(u.name)).width, r.y + 9, { size: 6, bold: true, outline: 2, color: "2" }); }
      text(ctx, u.team === "guest" ? "自動" : CONFIG.KINDS[u.kind].name, r.x + S + 5, r.y + 18, { size: 6, outline: 2, color: u.team === "guest" ? "5" : "d" });
      const mode = !u.dead && u.team === "ally" && MODE_LABEL[u.mode];
      if (mode) text(ctx, mode[0], r.x + S + 5 + ctx.measureText(L(CONFIG.KINDS[u.kind].name)).width + 3, r.y + 18, { size: 6, bold: true, outline: 2, color: mode[1] });
      if (u.hero) text(ctx, "★", r.x + S - 3, r.y + 7, { size: 7, outline: 2, color: "2", align: "center" });
      if (!input.touch && u.team === "ally" && i < 9) text(ctx, String(i + 1), r.x + 1, r.y + S - 1, { size: 6, bold: true, outline: 2, color: "1" });   // 1〜9 のキーで選べる印
    });
    minimap.draw(ctx);
    // 技のボタン: 待ち時間の間は暗く、残りを帯で出す
    for (const b of this.skillButtons()) {
      drawButton(ctx, b.r, "", { disabled: b.wait > 0, on: b.on });
      // 左に技の絵（選ぶ間は跳ねる・待ちの間は薄く）、右に名前
      const hop = b.on ? Math.abs(Math.sin(performance.now() / 150)) * 1.5 : 0;
      if (b.wait > 0) ctx.globalAlpha = 0.4;
      drawSprite(ctx, b.icon, b.r.x + 3, b.r.y + 3 - hop);
      ctx.globalAlpha = 1;
      text(ctx, b.label, b.r.x + 19, b.r.y + b.r.h / 2 + 0.5, { size: 7, bold: true, baseline: "middle", color: b.wait > 0 ? "e" : "1" });
      if (b.wait > 0) { ctx.fillStyle = col("c"); ctx.fillRect(b.r.x + 3, b.r.y + b.r.h - 3, (b.r.w - 6) * (1 - b.wait), 1.5); }
    }
    if (game.aim === "magic") text(ctx, "魔法を落とす場所を選ぶ（遠ければ届く所まで歩く）・もう一度ボタンでやめる", W / 2, 46, { size: 8, bold: true, align: "center", outline: 3, color: "b" });
    if (game.aim === "heal") text(ctx, "治す味方を選ぶ（寄っていって治す）・もう一度ボタンでやめる", W / 2, 46, { size: 8, bold: true, align: "center", outline: 3, color: "c" });
    // スマホのボタン: ふだんは薄く（TOUCH_ALPHA。✕ だけ TOUCH_CANCEL_ALPHA）、押している間は濃く
    for (const b of this.touchButtons()) {
      ctx.globalAlpha = this.touchDown(b) ? Math.max(CONFIG.TOUCH_ALPHA_DOWN, b.alpha || 0) : (b.alpha || CONFIG.TOUCH_ALPHA);
      drawButton(ctx, b.r, b.label, { size: b.size || 9 });
      ctx.globalAlpha = 1;
    }
    this.drawUnitInfo(ctx);
    keyText(ctx, input.touch ? "味方を選ぶ（ドラッグでまとめて）→ マスで移動・敵で狙う ／ 画面の端: 見る所を動かす"
      : "味方を選ぶ（ドラッグ・[1]〜[9] で軍団）→ マスで移動・敵で狙う ／ [Esc] 選択を外す ／ [Space] 一時停止 ／ ホイール: 拡大 ／ [WASD]・画面の端・地図: 視点",
      6, this.helpY(), { size: 6, outline: 2, color: "d" });
    if (game.paused) {
      text(ctx, "一時停止中 ― 移動先を選べます", W / 2, 34, { size: 9, bold: true, align: "center", outline: 3, color: "2" });
    }
  },
};
