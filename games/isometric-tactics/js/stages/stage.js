"use strict";

// ===== ステージを始める・進める（会話のきっかけ・増援・勝ち負け）。Godot では stage.gd（バトルのシーンのルート） =====
// 使うもの: CONFIG・STAGES（stages/stages.js）・game と cam と scene（state.js）・buildMap と tileAt（world/map.js）
//           ・terrain（world/map_view.js）・minimap（world/minimap.js）・lookAt（world/iso.js）・spawnUnit（units/unit.js）・juice・save（core/save.js）・awardExp（progression/level.js）・placeChests（items/chest.js）・giveItem（items/items.js）
//           ・startTalk と startJoin（scenes/talk.js、実行時だけ）・showResult（scenes/result.js、実行時だけ）

function resetStage(i) {
  const st = STAGES[i];
  Object.assign(game, {
    stageIndex: i, stage: st, map: buildMap(st.map), units: [], shots: [], blasts: [], traps: [], spins: [],
    selection: [], paused: false, quitAsk: false, t: 0, kills: 0, firedEvents: new Set(), talk: null, result: null, resultT: 0,
    marker: null, aim: null, music: st.music, report: null, revived: false, reviveMsg: "", gotItems: [],
  });
  for (const row of st.units) if (!(row[4] && row[4].late)) placeUnit(row);   // late の者は、きっかけ（join）で現れる
  for (const u of game.units) faceNearestFoe(u);   // 全員を置いてから、いちばん近い相手のほうを向く
  placeChests(i);   // 宝箱（items/chest.js）
  terrain.build(game.map);
  minimap.build(game.map);
  juice.clear();
  const hero = game.units.find(u => u.hero);
  cam.zoom = CONFIG.ZOOM_START;
  lookAt(hero.x, hero.y, 0);
}

// 置く所が木や岩なら、どけてから置く。途中で現れる者（増援・仲間）は、いちばん近い相手のほうを向く
function placeUnit([id, team, x, y, opts]) {
  const t = tileAt(game.map, x, y);
  if (t.block) { t.block = false; t.deco = null; game.map.decos = game.map.decos.filter(d => d !== t); }
  const u = spawnUnit(id, team, x, y, opts);
  faceNearestFoe(u);
  return u;
}
// いちばん近い相手（味方なら敵、敵なら味方）のほうを向く。向きを決めてある者（opts.facing）と、相手がいないときはそのまま
function faceNearestFoe(u) {
  if (u.fixedFacing) return;
  let best = null, bd = Infinity;
  for (const o of game.units) {
    if (o.dead || (o.team === "enemy") === (u.team === "enemy")) continue;
    const d = Math.hypot(o.x - u.x, o.y - u.y);
    if (d < bd) { bd = d; best = o; }
  }
  if (best) faceToward(u, best.x, best.y);
}

function startStage(i) {
  resetStage(i);
  // 最初の会話のあと、すぐ戦場へ。仲間はきっかけ（events の join）で現れ、そのとき紹介を出す
  startTalk(game.stage.intro, () => { scene = "battle"; });
}

// 戦闘中、毎フレーム呼ぶ（止めている間・会話の間は呼ばない）
function updateStage(dt) {
  const st = game.stage;
  if (game.result) {
    game.resultT += dt;
    if (game.resultT >= CONFIG.CLEAR_WAIT_SEC) finishStage();
    return;
  }
  st.events.forEach((ev, idx) => {
    if (game.firedEvents.has(idx) || !eventReady(ev.when)) return;
    game.firedEvents.add(idx);
    for (const row of ev.spawn || []) {
      const u = placeUnit(row);
      juice.burst(isoX(u.x, u.y), isoY(u.x, u.y, tileAt(game.map, u.tx, u.ty).h), "7", 12);
    }
    if (ev.aggro) for (const u of game.units) if (u.tag === ev.aggro) { u.aggro = true; u.hold = false; }
    if (ev.music) game.music = ev.music;
    // 仲間が現れる: late の者を置き、会話のあとに紹介のカード（主人公なら置かずに紹介だけ）
    if (ev.join) {
      for (const row of st.units) if (row[0] === ev.join && row[4] && row[4].late) {
        const u = placeUnit(row);
        juice.burst(isoX(u.x, u.y), isoY(u.x, u.y, tileAt(game.map, u.tx, u.ty).h), "2", 16);
      }
      juice.sfx({ type: "triangle", freq: 523, freqEnd: 1047, dur: 0.25, vol: 0.08 });
    }
    const back = () => { scene = "battle"; };
    const after = ev.join ? () => startJoin(ev.join, back) : back;
    if (ev.talk) startTalk(ev.talk, after); else after();
  });
  // 勝ち負け
  const hero = game.units.find(u => u.hero);
  if (st.lose === "hero" && hero.dead) { game.result = "gameover"; return; }
  const won = st.win === "boss"
    ? game.units.some(u => u.tag === "boss" && u.dead)
    : game.units.every(u => u.team !== "enemy" || u.dead) && st.events.every((ev, idx) => !(ev.spawn || ev.join) || game.firedEvents.has(idx));   // 増援と仲間が出るまでは終わらない
  if (won) { game.result = "clear"; game.music = null; }
}

// きっかけ。書いた条件のどれか 1 つを満たせば起きる
function eventReady(w) {
  const mine = u => !u.dead && u.team !== "enemy";
  if (w.kills != null && game.kills >= w.kills) return true;
  if (w.time != null && game.t >= w.time) return true;
  if (w.near) {
    const target = game.units.find(u => u.tag === w.near && !u.dead);
    if (target && game.units.some(u => mine(u) && dist(u.x, u.y, target.x, target.y) <= w.r)) return true;
  }
  if (w.at && game.units.some(u => mine(u) && dist(u.x, u.y, w.at[0], w.at[1]) <= w.r)) return true;   // その場所まで歩いた
  return false;
}

function finishStage() {
  if (game.result === "clear") {
    // 手に入れた物: 開けた宝箱の中身と、初めてクリアした面の報酬（reward）。結果の画面に出す
    const first = save.cleared <= game.stageIndex, reward = game.stage.reward;
    game.gotItems = game.loot.map(l => l.item);
    for (const l of game.loot) { giveItem(l.item); if (!save.chests.includes(l.key)) save.chests.push(l.key); }
    if (first && reward) { giveItem(reward); game.gotItems.push(reward); }
    save.cleared = Math.max(save.cleared, game.stageIndex + 1);
    game.report = awardExp();   // 経験値を配って保存する（結果の画面に出す）
    juice.sfx({ type: "square", freq: 523, dur: 0.15, vol: 0.1 });
    juice.sfx({ type: "square", freq: 659, dur: 0.15, vol: 0.1, delay: 0.15 });
    juice.sfx({ type: "square", freq: 784, dur: 0.15, vol: 0.1, delay: 0.3 });
    juice.sfx({ type: "square", freq: 1047, dur: 0.5, vol: 0.1, delay: 0.45 });
    startTalk(game.stage.outro, () => showResult("clear"));
  } else {
    juice.sfx({ type: "triangle", freq: 330, freqEnd: 110, dur: 0.8, vol: 0.12 });
    showResult("gameover");
  }
}

function onUnitDied(u, by) {
  if (u.team === "enemy") game.kills++;
  // 倒した者に数える（経験値になる。progression/level.js）
  if (u.team === "enemy" && by && by.team !== "enemy") { by.kills++; if (u.boss) by.bossKills++; by.slain.push({ kind: u.kind, colors: u.colors, art: u.art, boss: !!u.boss }); }
  game.selection = game.selection.filter(o => o !== u);
  for (const o of game.units) { if (o.order === u) o.order = null; if (o.aiTarget === u) o.aiTarget = null; if (o.revenge === u) o.revenge = null; }
}

// 今のステージで鳴らす曲
function stageMusic() { return game.result ? null : game.music; }
