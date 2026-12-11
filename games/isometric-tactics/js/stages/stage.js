"use strict";

// ===== ステージを始める・進める（会話のきっかけ・増援・勝ち負け）。Godot では stage.gd（バトルのシーンのルート） =====
// 使うもの: CONFIG・STAGES（stages/stages.js）・game と cam と scene（state.js）・buildMap と tileAt（world/map.js）
//           ・terrain（world/map_view.js）・minimap（world/minimap.js）・lookAt（world/iso.js）・spawnUnit（units/unit.js）・juice・save（core/save.js）・awardExp（progression/level.js）
//           ・startTalk と startJoin（scenes/talk.js、実行時だけ）・showResult（scenes/result.js、実行時だけ）

function resetStage(i) {
  const st = STAGES[i];
  Object.assign(game, {
    stageIndex: i, stage: st, map: buildMap(st.map), units: [], shots: [], blasts: [], traps: [],
    selection: [], paused: false, t: 0, kills: 0, firedEvents: new Set(), talk: null, result: null, resultT: 0,
    marker: null, aim: null, music: st.music, report: null, revived: false, reviveMsg: "",
  });
  for (const row of st.units) placeUnit(row);
  terrain.build(game.map);
  minimap.build(game.map);
  juice.clear();
  const hero = game.units.find(u => u.hero);
  cam.zoom = CONFIG.ZOOM_START;
  lookAt(hero.x, hero.y, 0);
}

// 置く所が木や岩なら、どけてから置く
function placeUnit([id, team, x, y, opts]) {
  const t = tileAt(game.map, x, y);
  if (t.block) { t.block = false; t.deco = null; game.map.decos = game.map.decos.filter(d => d !== t); }
  return spawnUnit(id, team, x, y, opts);
}

function startStage(i) {
  resetStage(i);
  const intro = () => startTalk(game.stage.intro, () => { scene = "battle"; });
  // 仲間が加わるステージは、最初にそのキャラの紹介
  if (game.stage.join) startJoin(game.stage.join, intro); else intro();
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
    if (ev.talk) startTalk(ev.talk, () => { scene = "battle"; });
  });
  // 勝ち負け
  const hero = game.units.find(u => u.hero);
  if (st.lose === "hero" && hero.dead) { game.result = "gameover"; return; }
  const won = st.win === "boss"
    ? game.units.some(u => u.tag === "boss" && u.dead)
    : game.units.every(u => u.team !== "enemy" || u.dead) && st.events.every((ev, idx) => !ev.spawn || game.firedEvents.has(idx));
  if (won) { game.result = "clear"; game.music = null; }
}

function eventReady(w) {
  if (w.kills != null) return game.kills >= w.kills;
  if (w.time != null) return game.t >= w.time;
  if (w.near) {
    const target = game.units.find(u => u.tag === w.near && !u.dead);
    return !!target && game.units.some(u => !u.dead && u.team !== "enemy" && dist(u.x, u.y, target.x, target.y) <= w.r);
  }
  return false;
}

function finishStage() {
  if (game.result === "clear") {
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
