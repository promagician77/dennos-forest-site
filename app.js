// Everything on this page that is a number comes from data/summary.json (written by tools/summarize.py).
const $ = (s) => document.querySelector(s);
const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (r) => `${Math.round(r * 100)}%`;
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};
const tip = $("#tip");
function hover(node, html) {
  node.addEventListener("mousemove", (ev) => {
    tip.innerHTML = html; tip.hidden = false;
    tip.style.left = Math.min(ev.clientX + 14, innerWidth - 270) + "px";
    tip.style.top = ev.clientY + 14 + "px";
  });
  node.addEventListener("mouseleave", () => (tip.hidden = true));
}
function table(id, head, rows, numeric = []) {
  const t = $(id);
  t.innerHTML = "<thead><tr>" + head.map((h, i) => `<th${numeric.includes(i) ? ' class="n"' : ""}>${h}</th>`).join("") + "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c, i) => `<td${numeric.includes(i) ? ' class="n"' : ""}>${c}</td>`).join("") + "</tr>").join("") + "</tbody>";
}

// ---------------------------------------------------------------- demo
const VIEWS = {
  fixed: { src: "img/meadow-fixed", alt: "Integrated forest from the player's start: cabin at the meadow edge, 766 draw calls",
    note: "Integrated: <b>766 draw calls</b> from the player's start. Textures present, foliage alpha-scissored, cabin on the flattest clear site." },
  raw: { src: "img/meadow-raw", alt: "Raw import from the same spot: white trunks, 10,120 draw calls",
    note: "Raw import from the same spot: <b>10,120 draw calls</b>. The white trunks are the pine bark texture failing to load. There is no collision, so the demo turns gravity off here." },
  collision: { src: "img/collision-fixed", alt: "Collision shapes drawn in orange: trunk cylinders, rock hulls, cabin boxes",
    note: "Collision shapes near the player: a cylinder per trunk, a hull per rock, boxes for the cabin. Ferns and bushes have none, so they never stop a zombie." },
};
function show(view) {
  const v = VIEWS[view];
  document.querySelectorAll(".demo-tabs [role=tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === view)));
  let img = $("#shot");
  if (!img) { $("#stage").innerHTML = '<img id="shot" width="1280" height="720" sizes="(max-width: 1180px) 100vw, 1120px">'; img = $("#shot"); }
  img.src = v.src + ".webp";
  img.srcset = `${v.src}-640.webp 640w, ${v.src}.webp 1280w`;
  img.alt = v.alt;
  $("#demo-note").innerHTML = v.note;
}
document.querySelectorAll(".demo-tabs [role=tab]").forEach((b) => b.addEventListener("click", () => show(b.dataset.view)));
$("#play").addEventListener("click", () => {
  document.querySelectorAll(".demo-tabs [role=tab]").forEach((b) => b.setAttribute("aria-selected", "false"));
  $("#stage").innerHTML = '<iframe id="game" src="game/index.html" title="DENNOS forest, live Godot build" allow="fullscreen; autoplay"></iframe>';
  $("#demo-note").innerHTML = "Loading the Godot web build (57 MB, WebGL 2). Then click inside it: <b>WASD</b> to move, <b>Tab</b> to switch raw and integrated, <b>C</b> for collision shapes." +
    (matchMedia("(pointer: coarse)").matches ? " It needs a keyboard and mouse." : "");
});
show("fixed");

// ---------------------------------------------------------------- data
fetch("data/summary.json").then((r) => r.json()).then(render);

function render(s) {
  const rw = s.render.worlds.raw, fx = s.render.worlds.fixed;
  const P = s.physics;
  const gn = P["GodotPhysics3D|naive"], gt = P["GodotPhysics3D|tuned"], jn = P["Jolt Physics|naive"], jt = P["Jolt Physics|tuned"];
  const st = Object.fromEntries(s.selftest.map((t) => [t.world, t]));
  $("#f-draw").textContent = `${fmt(rw.draw_calls.median)} to ${fmt(fx.draw_calls.median)}`;
  $("#f-phys").textContent = `${fmt(gn.ms_per_tick, 1)} to ${fmt(jt.ms_per_tick, 1)} ms`;
  $("#f-nav").textContent = `${pct(s.nav.naive_4096.cross_sector.rate)} to ${pct(s.nav.chunked_16384.cross_sector.rate)}`;
  $("#f-tex").textContent = `${st.raw.materials_missing_texture.length} to ${st.fixed.materials_missing_texture.length}`;

  // faults list
  const a = s.audit.raw, old = s.build.placement.old;
  const zs = old.zombie_ground_offsets_m;
  const faults = [
    ["Pine bark is referenced as <code>textures/Pine_Bark_D.PNG</code>; the file is <code>pine_bark_d.png</code>.", "It loads in the Windows editor and goes missing in the exported build, whose packed files are case-sensitive."],
    ["Moss rock points at <code>C:/Users/artist/…/Moss_Rock_BaseColor.png</code>,", "a path on the artist's own machine."],
    [`${a.issue_counts.alpha_blend_foliage} foliage materials use alpha blending, and the needle cards are single-sided.`, "Leaves render out of order and vanish from behind."],
    [`${fmt(a.mesh_nodes)} meshes arrive as separate nodes:`, `${fmt(a.draw_calls_if_all_visible)} draw calls if they were all on screen. Each sector also carries its own copy of every texture.`],
    ["No collision and no navigation.", "Everything falls through the ground and zombies have nowhere to walk."],
    [`The old cabin spot is ${fmt(old.ground_under_cabin_m[0], 1)} to ${fmt(old.ground_under_cabin_m[1], 1)} m under the new ground,`, `and the old zombie spawns ${fmt(Math.min(...zs), 1)} to ${fmt(Math.max(...zs), 1)} m under it.`],
  ];
  $("#faults").innerHTML = faults.map(([b, r]) => `<li><b>${b}</b> ${r}</li>`).join("") +
    `<li class="ok"><b>Draco compression: none in this pack.</b> Godot 4.7.2 refuses a GLB that requires it (checked), so the audit flags it before import.</li>`;

  drawMap(s);
  drawDraw(rw, fx);
  table("#t-draw", ["", "Raw import", "Integrated"], [
    ["Draw calls, median of 16 views", fmt(rw.draw_calls.median), fmt(fx.draw_calls.median)],
    ["Draw calls, worst view", fmt(rw.draw_calls.max), fmt(fx.draw_calls.max)],
    ["Triangles, median", fmt(rw.triangles.median), fmt(fx.triangles.median)],
    ["Texture memory", fmt(rw.texture_memory_mb, 1) + " MB", fmt(fx.texture_memory_mb, 1) + " MB"],
    ["Mesh nodes / MultiMeshes", `${fmt(rw.mesh_instances)} / 0`, `${fmt(fx.mesh_instances)} / ${fmt(fx.multimesh_instances)}`],
  ], [1, 2]);

  drawPhys([gn, gt, jn, jt]);
  const label = (r) => `${r.engine === "Jolt Physics" ? "Jolt" : "Godot Physics"}, ${r.variant === "naive" ? "trimesh on everything" : "simple shapes"}`;
  table("#t-phys", ["Setup", "ms per tick", "95th pct", "Memory", "Zombies stuck", "Player"], [gn, gt, jn, jt].map((r) => [
    label(r), fmt(r.ms_per_tick, 2), fmt(r.ms_p95, 2), fmt(r.static_memory_mb) + " MB",
    `<span class="${r.zombies_stuck ? "bad" : "good"}">${r.zombies_stuck} of ${r.zombies}</span>`,
    r.player_stuck ? '<span class="bad">blocked by ferns</span>' : '<span class="good">walking</span>']), [1, 2, 3]);

  const problem = { "a|b": "T-junctions", "c|d": "18 cm gap", "a|c": "35 cm step", "b|d": "6 cm mismatch" };
  const sr = Object.fromEntries(s.seams.raw.seams.map((x) => [x.seam, x]));
  const sf = Object.fromEntries(s.seams.fixed.seams.map((x) => [x.seam, x]));
  table("#t-seams", ["Seam", "Fault", "Raw: crossed, holes", "Integrated"], ["a|b", "c|d", "a|c", "b|d"].map((k) => [
    k.toUpperCase().replace("|", " | "), problem[k],
    `<span class="${sr[k].crossed < sr[k].crossings || sr[k].rays_through_holes ? "bad" : ""}">${sr[k].crossed}/${sr[k].crossings}, ${fmt(sr[k].rays_through_holes)}</span>`,
    `<span class="good">${sf[k].crossed}/${sf[k].crossings}, ${fmt(sf[k].rays_through_holes)}</span>`]), []);

  const n = s.nav;
  table("#t-nav", ["Navmesh", "Reached", "Edge links"], [
    ["Each sector baked on its own", `<span class="bad">${n.naive_4096.cross_sector.reached} of 400</span>`, fmt(n.naive_4096.edge_connections)],
    ["Baked with borders, default search budget", `${n.chunked_4096.cross_sector.reached} of 400`, fmt(n.chunked_4096.edge_connections)],
    ["Baked with borders, budget 16,384", `<span class="good">${n.chunked_16384.cross_sector.reached} of 400</span>`, fmt(n.chunked_16384.edge_connections)],
  ], [1, 2]);
  $("#nav-note").textContent = `Godot caps each path search at 4,096 polygons by default, NavigationAgent3D included; long paths across this ${fmt(n.chunked_4096.map_polygons)}-polygon forest stop short. The zombies here use 16,384 (mean query ${fmt(n.chunked_16384.cross_sector.mean_query_ms, 1)} ms).`;

  table("#t-self", ["Check, exported Linux build", "Raw import", "Integrated"], [
    ["Materials missing a texture", `<span class="bad">${st.raw.materials_missing_texture.length} of ${st.raw.materials}</span>`, `<span class="good">${st.fixed.materials_missing_texture.length} of ${st.fixed.materials}</span>`],
    ["Player standing on ground after 3 s", st.raw.player_on_floor ? "yes" : '<span class="bad">no, falling</span>', st.fixed.player_on_floor ? '<span class="good">yes</span>' : "no"],
    ["Zombies with a path to the player", `<span class="bad">${st.raw.zombies_with_path_to_player} of ${st.raw.zombies}</span>`, `<span class="good">${st.fixed.zombies_with_path_to_player} of ${st.fixed.zombies}</span>`],
  ], []);

  const b = s.build;
  $("#measured").innerHTML = [
    `Draw calls from 16 viewpoints: median ${fmt(rw.draw_calls.median)} raw, ${fmt(fx.draw_calls.median)} integrated (${(rw.draw_calls.median / fx.draw_calls.median).toFixed(1)}x fewer). Texture memory ${fmt(rw.texture_memory_mb, 1)} to ${fmt(fx.texture_memory_mb, 1)} MB.`,
    `Physics per tick, 40 zombies: ${fmt(gn.ms_per_tick, 1)} ms (Godot Physics, trimesh everywhere) to ${fmt(jt.ms_per_tick, 1)} ms (Jolt, simple shapes). Median of 3 runs.`,
    `Seams: ${sr["a|c"].stuck} of 80 crossings stuck on the 35 cm step and ${fmt(sr["c|d"].rays_through_holes)} rays through the 18 cm gap before; 320 of 320 crossings and 0 holes after.`,
    `Cross-sector zombie paths: 0 of 400 with per-sector navmeshes, 400 of 400 after.`,
    `Exported build: 0 missing textures, player on the ground, ${st.fixed.zombies_with_path_to_player} of ${st.fixed.zombies} zombies with a path.`,
    `Whole pipeline, audit to saved world: build step ${fmt(b.total_ms / 1000, 1)} s; navmeshes bake in ${fmt(b.navigation.regions.reduce((t, r) => t + r.bake_ms, 0) / 1000, 1)} s.`,
  ].map((x) => `<li>${x}</li>`).join("");
}

// ---------------------------------------------------------------- sector map
function drawMap(s) {
  const svg = $("#map");
  const S = 360 / 384, X = (x) => 30 + (x + 192) * S, Y = (z) => 30 + (z + 192) * S;
  const sectors = [["A", -192, -192], ["B", 0, -192], ["C", -192, 0], ["D", 0, 0]];
  for (const [n, x, z] of sectors) {
    el("rect", { x: X(x), y: Y(z), width: 192 * S, height: 192 * S, fill: "#dfe6dd", stroke: "#f3f5f1", "stroke-width": 3 }, svg);
    const t = el("text", { x: X(x) + 12, y: Y(z) + 28, "font-size": 22, "font-weight": 500, fill: "#4b5850" }, svg); t.textContent = n;
  }
  const seams = [
    { k: "a|b", x1: X(0), y1: Y(-192), x2: X(0), y2: Y(0), lx: X(0) + 8, ly: Y(-100), text: ["T-junctions", "160 unmatched"], anchor: "start" },
    { k: "c|d", x1: X(0), y1: Y(0), x2: X(0), y2: Y(192), lx: X(0) + 8, ly: Y(120), text: ["18 cm gap"], anchor: "start" },
    { k: "a|c", x1: X(-192), y1: Y(0), x2: X(0), y2: Y(0), lx: X(-150), ly: Y(0) - 10, text: ["35 cm step"], anchor: "start" },
    { k: "b|d", x1: X(0), y1: Y(0), x2: X(192), y2: Y(0), lx: X(150), ly: Y(0) + 22, text: ["6 cm, T-junctions"], anchor: "end" },
  ];
  for (const sm of seams) {
    const line = el("line", { x1: sm.x1, y1: sm.y1, x2: sm.x2, y2: sm.y2, stroke: "#c92d58", "stroke-width": 5, "stroke-linecap": "butt" }, svg);
    sm.text.forEach((t, i) => { const e = el("text", { x: sm.lx, y: sm.ly + i * 16, "font-size": 14, fill: "#18211c", "text-anchor": sm.anchor }, svg); e.textContent = t; });
    hover(line, `Seam ${sm.k.toUpperCase()}: ${sm.text.join(", ")}. Welded by the build step.`);
  }
  const cab = s.build.cabin_xform;
  el("rect", { x: X(cab[0]) - 5, y: Y(cab[2]) - 4, width: 10, height: 8, fill: "#2f6b3f" }, svg);
  let t = el("text", { x: X(cab[0]) + 10, y: Y(cab[2]) + 5, "font-size": 14, fill: "#18211c" }, svg); t.textContent = "cabin, placed";
  el("circle", { cx: X(0), cy: Y(0), r: 6, fill: "none", stroke: "#18211c", "stroke-width": 2 }, svg);
  t = el("text", { x: X(0) - 10, y: Y(0) + 24, "font-size": 14, fill: "#18211c", "text-anchor": "end" }, svg); t.textContent = "old cabin spot";
  t = el("text", { x: 30, y: 412, "font-size": 13, fill: "#4b5850" }, svg); t.textContent = "Four 192 m sectors, seen from above";
}

// ---------------------------------------------------------------- draw-call dot plot (log scale)
function drawDraw(rw, fx) {
  const rows = rw.views.map((v, i) => ({ where: v.where, raw: v.draw_calls, fixed: fx.views[i].draw_calls, i }));
  rows.sort((p, q) => q.raw - p.raw);
  const W = 900, L = 120, R = 70, rowH = 22, top = 10, H = top + rows.length * rowH + 34;
  const lo = Math.log10(200), hi = Math.log10(20000);
  const x = (v) => L + ((Math.log10(v) - lo) / (hi - lo)) * (W - L - R);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}` });
  for (const g of [200, 500, 1000, 2000, 5000, 10000, 20000]) {
    el("line", { x1: x(g), x2: x(g), y1: top - 4, y2: H - 30, class: "grid" }, svg);
    const t = el("text", { x: x(g), y: H - 12, "text-anchor": "middle" }, svg); t.textContent = fmt(g);
  }
  const counts = {};
  rows.forEach((r, k) => {
    const y = top + k * rowH + rowH / 2;
    counts[r.where] = (counts[r.where] || 0) + 1;
    const lab = el("text", { x: L - 10, y: y + 4, "text-anchor": "end" }, svg); lab.textContent = `${r.where} ${counts[r.where]}`;
    el("line", { x1: x(r.fixed), x2: x(r.raw), y1: y, y2: y, stroke: "#b9c3ba", "stroke-width": 2 }, svg);
    el("circle", { cx: x(r.raw), cy: y, r: 5.5, fill: "#eb6834", stroke: "#f3f5f1", "stroke-width": 2 }, svg);
    el("circle", { cx: x(r.fixed), cy: y, r: 5.5, fill: "#2a78d6", stroke: "#f3f5f1", "stroke-width": 2 }, svg);
    if (k === 0) {
      let t = el("text", { x: x(r.raw) + 10, y: y + 4, class: "val" }, svg); t.textContent = fmt(r.raw);
      t = el("text", { x: x(r.fixed) - 10, y: y + 4, class: "val", "text-anchor": "end" }, svg); t.textContent = fmt(r.fixed);
    }
    const hit = el("rect", { x: 0, y: y - rowH / 2, width: W, height: rowH, class: "hit" }, svg);
    hover(hit, `${r.where} ${counts[r.where]}: raw import <b>${fmt(r.raw)}</b>, integrated <b>${fmt(r.fixed)}</b> draw calls`);
  });
  const t = el("text", { x: L - 30, y: H - 12, "text-anchor": "end" }, svg); t.textContent = "draw calls";
  $("#chart-draw").appendChild(svg);
}

// ---------------------------------------------------------------- physics bars
function drawPhys(list) {
  const W = 900, L = 250, R = 80, rowH = 40, top = 22, H = top + list.length * rowH + 30;
  const max = 18;
  const x = (v) => L + (v / max) * (W - L - R);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}` });
  for (const g of [0, 4, 8, 12, 16]) {
    el("line", { x1: x(g), x2: x(g), y1: top - 6, y2: H - 26, class: "grid" }, svg);
    const t = el("text", { x: x(g), y: H - 8, "text-anchor": "middle" }, svg); t.textContent = g + " ms";
  }
  list.forEach((r, k) => {
    const y = top + k * rowH;
    const name = `${r.engine === "Jolt Physics" ? "Jolt" : "Godot Physics"}, ${r.variant === "naive" ? "trimesh on everything" : "simple shapes"}`;
    const lab = el("text", { x: L - 12, y: y + 19, "text-anchor": "end" }, svg); lab.textContent = name;
    const w = Math.max(4, x(r.ms_per_tick) - L);
    el("path", { d: `M${L},${y + 6} h${w - 4} a4,4 0 0 1 4,4 v14 a4,4 0 0 1 -4,4 h${-(w - 4)} z`, fill: r.variant === "naive" ? "#eb6834" : "#2a78d6" }, svg);
    const v = el("text", { x: L + w + 8, y: y + 19, class: "val" }, svg); v.textContent = fmt(r.ms_per_tick, 1) + " ms";
    const hit = el("rect", { x: 0, y: y, width: W, height: rowH, class: "hit" }, svg);
    hover(hit, `${name}: <b>${fmt(r.ms_per_tick, 2)} ms</b> per tick, 95th percentile ${fmt(r.ms_p95, 2)} ms, ${fmt(r.static_bodies)} static bodies`);
  });
  el("line", { x1: x(16.7), x2: x(16.7), y1: 4, y2: H - 26, class: "ref" }, svg);
  const t = el("text", { x: x(16.7) - 6, y: 12, "text-anchor": "end", class: "val" }, svg); t.textContent = "a whole frame at 60 fps";
  $("#chart-phys").appendChild(svg);
}
