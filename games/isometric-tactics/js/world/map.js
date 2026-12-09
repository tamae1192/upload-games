"use strict";

// ===== マップ（マスの高さ・通れるか・上に置く物）と道を探す処理。Godot では TileMapLayer と AStarGrid2D =====
// 使うもの: CONFIG・makeRng と hash と shade と clamp と dist（core/util.js）
// マップの作り方はステージの map（stages/stages.js）に書く。同じ種からは毎回同じ形になる

const MATERIALS = {
  grass: { top: "k", side: "g" },
  dirt:  { top: "i", side: "g" },
  stone: { top: "l", side: "f" },
  floor: { top: "d", side: "e" },
};

function buildMap(def) {
  const rng = makeRng(def.seed);
  const map = { w: def.w, h: def.h, maxH: 0, tiles: [] };
  for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
    map.tiles.push({ x, y, h: 0, mat: "grass", block: false, deco: null });
  }
  // 丘: 中心ほど高い段々
  for (const hl of def.hills || []) eachTile(map, (t) => {
    const k = 1 - dist(t.x, t.y, hl.x, hl.y) / hl.r;
    if (k > 0) t.h = Math.max(t.h, Math.ceil(hl.h * Math.min(1, k * 1.6)));
  });
  // 四角い台・床（高さと材質をそろえる）
  for (const p of def.plateaus || []) eachRect(map, p, t => { t.h = p.h; if (p.mat) t.mat = p.mat; });
  // 壁（四角の外周。厚さ thick マス）。gates の所は開ける
  for (const w of def.walls || []) {
    const k = (w.thick || 1) - 1;
    eachRect(map, w, t => {
      if (t.x <= w.x0 + k || t.x >= w.x1 - k || t.y <= w.y0 + k || t.y >= w.y1 - k) { t.h = w.h; t.mat = "stone"; }
    });
    for (const g of w.gates || []) eachRect(map, g, t => { t.h = g.h || 0; t.mat = "dirt"; });
  }
  for (const s of def.stairs || []) eachRect(map, s, t => { t.h = s.h; t.mat = "stone"; });
  for (const r of def.roads || []) eachRect(map, r, t => { t.mat = "dirt"; });
  // 木と岩（clear の円の中には置かない）
  const free = t => t.mat === "grass" && !t.deco && !(def.clear || []).some(c => dist(t.x, t.y, c.x, c.y) < c.r);
  for (const [deco, n] of [["tree", def.trees || 0], ["rock", def.rocks || 0]]) {
    for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
      const t = tileAt(map, Math.floor(rng() * def.w), Math.floor(rng() * def.h));
      if (free(t)) { t.deco = deco; t.block = true; i++; }
    }
  }
  // 色は最初に決めておく（毎フレーム計算しない）
  for (const t of map.tiles) {
    const m = MATERIALS[t.mat], v = (hash(t.x * 131 + t.y * 17 + def.seed) - 0.5) * 0.1;
    t.colTop = shade(m.top, clamp(t.h * 0.05 + v, -0.5, 0.5));
    t.colLeft = shade(m.side, -0.15 + v);
    t.colRight = shade(m.side, -0.4 + v);
    map.maxH = Math.max(map.maxH, t.h);
  }
  map.decos = map.tiles.filter(t => t.deco);   // 木と岩（奥から順に描くため別に持つ）
  return map;
}

function eachTile(map, fn) { for (const t of map.tiles) fn(t); }
function eachRect(map, r, fn) {
  for (let y = Math.max(0, r.y0); y <= Math.min(map.h - 1, r.y1); y++)
    for (let x = Math.max(0, r.x0); x <= Math.min(map.w - 1, r.x1); x++) fn(tileAt(map, x, y));
}
function tileAt(map, x, y) {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
  return map.tiles[y * map.w + x];
}
function heightAt(map, x, y) { const t = tileAt(map, Math.round(x), Math.round(y)); return t ? t.h : 0; }

// a から となりの b へ 1 歩で行けるか（斜めは、角を削らないように両側も通れること）
function canStep(map, ax, ay, bx, by) {
  const a = tileAt(map, ax, ay), b = tileAt(map, bx, by);
  if (!a || !b || b.block || Math.abs(b.h - a.h) > CONFIG.CLIMB_MAX) return false;
  if (ax !== bx && ay !== by) {
    const c = tileAt(map, bx, ay), d = tileAt(map, ax, by);
    if (!c || !d || c.block || d.block) return false;
    if (Math.abs(c.h - a.h) > CONFIG.CLIMB_MAX || Math.abs(d.h - a.h) > CONFIG.CLIMB_MAX) return false;
  }
  return true;
}
// 1 歩にかかる時間の重さ（登りは遅い）
function stepCost(map, ax, ay, bx, by) {
  const up = tileAt(map, bx, by).h > tileAt(map, ax, ay).h;
  return (ax !== bx && ay !== by ? Math.SQRT2 : 1) * (up ? CONFIG.CLIMB_SLOW : 1);
}

const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// A*: (sx, sy) から (gx, gy) までのマスの並び（出発のマスは含まない）。行けなければ null
function findPath(map, sx, sy, gx, gy) {
  if (sx === gx && sy === gy) return [];
  const goal = tileAt(map, gx, gy);
  if (!goal || goal.block) return null;
  const W = map.w, N = map.w * map.h, start = sy * W + sx, end = gy * W + gx;
  const g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heur = i => { const dx = Math.abs(i % W - gx), dy = Math.abs(Math.floor(i / W) - gy); return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy); };
  const heap = [];   // [f, index] の小さい順
  const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } }
    return top;
  };
  g[start] = 0; push(heur(start), start);
  while (heap.length) {
    const [, i] = pop();
    if (closed[i]) continue;
    if (i === end) break;
    closed[i] = 1;
    const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of DIRS8) {
      const nx = x + dx, ny = y + dy;
      if (!canStep(map, x, y, nx, ny)) continue;
      const j = ny * W + nx, ng = g[i] + stepCost(map, x, y, nx, ny);
      if (ng < g[j]) { g[j] = ng; from[j] = i; push(ng + heur(j), j); }
    }
  }
  if (from[end] < 0) return null;
  const path = [];
  for (let i = end; i !== start; i = from[i]) path.push({ x: i % W, y: Math.floor(i / W) });
  return path.reverse();
}
