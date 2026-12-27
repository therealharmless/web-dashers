import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const levelPath = path.join(root, "assets/levels/22.txt");
const results = [];

function check(name, pass, detail = "") {
  results.push({ name, pass: !!pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${detail ? " :: " + detail : ""}`);
}

function decodeLevelFile() {
  const gz = fs.readFileSync(levelPath, "utf8").trim();
  return zlib.gunzipSync(Buffer.from(gz, "base64")).toString("utf8");
}

function encodeLevelRaw(raw) {
  return zlib.gzipSync(Buffer.from(raw, "utf8")).toString("base64");
}

function triggerString(id, x, y, props) {
  const pairs = [];
  for (const [key, value] of Object.entries(props)) pairs.push(`${key},${value}`);
  return `1,${id},2,${x},3,${y},${pairs.join(",")}`;
}

const REMOVED_IDS = new Set([3006, 3007, 3008, 3009, 3010, 3011, 3012, 3013, 3014, 3015, 3017, 3018, 3019, 3020, 3021, 3023, 3024]);

function stripStartPositions(raw) {
  return raw.split(";").filter(part => {
    const match = /^1,(\d+),/.exec(part);
    return !(match && Number(match[1]) === 31);
  }).join(";");
}

function buildSyntheticRaw(realRaw) {
  const kept = realRaw.split(";").filter(part => {
    const match = /^1,(\d+),/.exec(part);
    return !(match && (REMOVED_IDS.has(Number(match[1])) || Number(match[1]) === 31));
  });
  const y = 1100;
  const triggers = [
    triggerString(3007, 17450, y, {
      57: 901, 51: 387, 222: 900, 538: -1, 270: 45, 242: 0, 243: 2,
      282: 0, 263: 1, 264: 1, 10: 0.5
    }),
    triggerString(3012, 17460, y, { 51: 901, 10: 0, 270: -30 }),
    triggerString(3008, 17450, y, {
      57: 902, 51: 391, 222: 900, 538: -1, 233: 0.5, 235: 1.5, 242: 0, 243: 2,
      282: 0, 263: 1, 264: 1, 10: 0.5
    }),
    triggerString(3013, 17460, y, { 51: 902, 10: 0, 233: 1.25, 235: 0.8 }),
    triggerString(3009, 17450, y, {
      57: 904, 51: 387, 222: 1400, 538: -1, 286: 0.25, 275: 0.75,
      282: 0, 263: 1, 264: 1, 10: 0.5
    }),
    triggerString(3014, 17460, y, { 51: 904, 10: 0, 286: 0.6, 275: 0.4 }),
    triggerString(3010, 17450, y, {
      57: 903, 51: 488, 222: 1200, 538: -1, 260: 0, 265: 0.5, 278: 1,
      49: "120a1a1a0a0", 282: 0, 263: 1, 264: 1, 10: 0.5
    }),
    triggerString(3015, 17460, y, { 51: 903, 10: 0, 265: 0.8, 278: 1, 49: "60a1a1a0a0" }),
    triggerString(3021, 17450, y, {
      57: 489, 217: 0, 344: 4, 222: 300, 242: 0, 243: 2, 265: 1,
      278: 1, 49: "120a1a1a0a0", 10: 0.5
    }),
    triggerString(3024, 18500, y, { 51: 0 })
  ];
  return `${kept.filter(Boolean).join(";")};${triggers.join(";")};`;
}

function buildStopRespawnRaw(realRaw, mode) {
  const base = mode === "editor" ? stripStartPositions(realRaw) : realRaw;
  const kept = base.split(";").filter(Boolean);
  const y = 1100;
  const triggers = [
    // Self-spawn loop in group 9300: Spawn and Move triggers in group 9300.
    triggerString(1268, 18000, y, { 57: 9300, 51: 9300, 62: 1, 63: 0.1 }),
    triggerString(901, 18000, y + 60, { 57: 9300, 51: 387, 62: 1, 10: 1, 28: 1, 29: 0 }),
    triggerString(1268, 18000, y + 120, { 51: 9300 }),
    triggerString(1616, 18050, y, { 51: 9300 }),
    triggerString(1268, 18100, y + 120, { 51: 9300 }),
    triggerString(1616, 18150, y, { 51: 9300 }),
    // Loop in group 9301 with stop group 9302 carried on its triggers.
    triggerString(1268, 18200, y, { 57: "9301.9302", 51: 9301, 62: 1, 63: 0.1 }),
    triggerString(901, 18200, y + 60, { 57: "9301.9302", 51: 387, 62: 1, 10: 1, 28: 1, 29: 0 }),
    triggerString(1268, 18200, y + 120, { 51: 9301 }),
    triggerString(1616, 18230, y, { 51: 9302 }),
    triggerString(1268, 18260, y + 120, { 51: 9301 })
  ];
  return `${kept.join(";")};${triggers.join(";")};`;
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".fnt": "text/plain",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav"
};

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        let rel = decodeURIComponent(url.pathname);
        if (rel === "/") rel = "/index.html";
        const file = path.resolve(root, "." + rel);
        if (!file.startsWith(root)) {
          res.writeHead(403);
          res.end("Forbidden");
          return;
        }
        if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        res.writeHead(200, {
          "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
          "Cache-Control": "no-store"
        });
        fs.createReadStream(file).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function launchLevel(page, levelString, mode) {
  await page.evaluate(({ levelString, mode }) => {
    const gs = window._gameScene;
    Object.defineProperty(window, "noClip", {
      configurable: true,
      get() { return true; },
      set() {}
    });
    const id = `trigger_test_${mode}_${Date.now()}`;
    window.__triggerTestId = id;
    window.__triggerTestMode = mode;
    window.__triggerTestCreated = false;
    const onCreated = () => {
      if (window.currentlevel && window.currentlevel[2] !== id) return;
      window.__triggerTestCreated = true;
    };
    gs.events.on("create", onCreated);
    window.__triggerTestCreatedHandler = onCreated;
    gs._startCreatedLevel({
      levelName: "Trigger Test",
      createdId: id,
      levelString,
      songId: -1,
      songOffset: 0
    }, mode === "editor");
  }, { levelString, mode });

  await page.waitForFunction(() => {
    const gs = window._gameScene;
    return !!(window.__triggerTestCreated && gs && gs._level && gs._level._sections && gs._level._sections.length);
  }, null, { timeout: 45000 });
  await page.evaluate(() => {
    const gs = window._gameScene;
    if (window.__triggerTestCreatedHandler) {
      gs.events.off("create", window.__triggerTestCreatedHandler);
      window.__triggerTestCreatedHandler = null;
    }
  });
  if (mode === "editor") {
    await page.evaluate(() => {
      const gs = window._gameScene;
      if (gs._levelEditor && !gs._editorPlaytestActive) gs._levelEditor._startEditorPlaytest();
    });
    await page.waitForFunction(() => {
      const gs = window._gameScene;
      return !!(gs && gs._editorPlaytestActive);
    }, null, { timeout: 30000 });
  } else {
    await page.waitForFunction(() => {
      const gs = window._gameScene;
      return !!(gs && gs._level && gs._slideIn === false);
    }, null, { timeout: 30000 });
  }
  await page.waitForTimeout(250);
}

async function teleport(page, x, waitMs = 900) {
  await page.evaluate((worldX) => {
    const gs = window._gameScene;
    gs._playerWorldX = worldX;
  }, x);
  await page.waitForTimeout(waitMs);
}

async function holdPlayerNear(page, x, y, ms) {
  const end = Date.now() + ms;
  let firstSample = null;
  let lastSample = null;
  while (Date.now() < end) {
    lastSample = await page.evaluate(({ x, y }) => {
      const gs = window._gameScene;
      gs._playerWorldX = x;
      if (gs._state) {
        gs._state.y = y;
        gs._state.lastY = y;
        gs._state.yVelocity = 0;
      }
      const lv = gs._level;
      const anim = (lv._activeKeyframeAnimations || [])[0] || null;
      return {
        animCount: (lv._activeKeyframeAnimations || []).length,
        elapsed: anim ? anim.elapsed : null,
        done: anim ? anim.done : null,
        touchSpawnSize: lv._touchSpawnTriggerActivated?.size || 0
      };
    }, { x, y });
    if (!firstSample) firstSample = lastSample;
    await page.waitForTimeout(50);
  }
  return { firstSample, lastSample };
}

async function openTriggerPopup(page, id, group = null) {
  return page.evaluate(({ id, group }) => {
    const gs = window._gameScene;
    const ed = gs._levelEditor;
    const rawObjs = window.levelObjects || [];
    const obj = rawObjs.find(o => {
      if (!o || String(o.id) !== String(id) || !o._raw) return false;
      if (!group) return true;
      return String(o._raw[57] ?? o._raw["57"] ?? "").split(".").includes(String(group));
    });
    if (!obj) return { error: "object not found" };
    ed._openEditorGeneralTriggerOptionsPopup(obj);
    const popup = gs._editorObjectOptionsPopup;
    if (!popup) return { error: "popup missing" };
    const labels = [];
    const walk = (item, ox, oy) => {
      if (!item) return;
      const nx = ox + (Number(item.x) || 0);
      const ny = oy + (Number(item.y) || 0);
      if (typeof item.text === "string" && item.text) {
        labels.push({ text: item.text, x: nx, y: ny, width: Number(item.width) || 0, height: Number(item.height) || 0 });
      }
      if (Array.isArray(item.list)) for (const child of item.list) walk(child, nx, ny);
    };
    walk(popup, 0, 0);
    const sw = typeof screenWidth === "number" ? screenWidth : 1138;
    const sh = typeof screenHeight === "number" ? screenHeight : 640;
    const canvas = document.querySelector("canvas");
    const rect = canvas.getBoundingClientRect();
    const toClient = (gx, gy) => ({
      x: rect.left + (gx * rect.width) / sw,
      y: rect.top + (gy * rect.height) / sh
    });
    const titleLabel = labels.find(l => ["Area Tint", "Enter Tint", "Edit Area Tint", "Keyframe Point", "Keyframe Animation"].includes(l.text));
    const useHsv = labels.find(l => l.text === "Use HSV");
    const hsv = labels.find(l => l.text === "HSV");
    const allInside = labels.every(l => l.x >= 0 && l.y >= 0 && l.x <= sw && l.y <= sh);
    return {
      title: titleLabel?.text || "",
      labels: labels.map(l => l.text),
      allInside,
      useHsvPoint: useHsv ? toClient(useHsv.x + Math.min(useHsv.width, 160) / 2, useHsv.y) : null,
      hsvPoint: hsv ? toClient(hsv.x, hsv.y + 56) : null
    };
  }, { id, group });
}

async function replacePopupText(page, point, text) {
  if (!point) return false;
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(80);
  for (let i = 0; i < 24; i++) await page.keyboard.press("Backspace");
  await page.keyboard.type(text, { delay: 10 });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  return true;
}

async function takePopupScreenshot(page, file) {
  await page.evaluate(() => {
    const canvas = document.getElementById("wd-fx-canvas");
    if (canvas) canvas.style.visibility = "hidden";
  });
  await page.screenshot({ path: file });
  await page.evaluate(() => {
    const canvas = document.getElementById("wd-fx-canvas");
    if (canvas) canvas.style.visibility = "";
  });
}

async function runRealChecks(page, mode, shotsDir) {
  const raw = decodeLevelFile();
  const real = encodeLevelRaw(mode === "editor" ? stripStartPositions(raw) : raw);
  await launchLevel(page, real, mode);
  await teleport(page, 32000, 1100);

  const parsed = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const edits = lv._areaTriggers.filter(t => t.kind >= 3011 && t.kind <= 3015);
    const edit = edits.find(t => t.kind === 3011);
    const active = (lv._activeAreaEffects || []).find(e => e.kind === 3006 && e.targetGroup === 330);
    return {
      areaMoveCount: lv._areaTriggers.filter(t => t.kind === 3006).length,
      areaTintCount: lv._areaTriggers.filter(t => t.kind === 3010).length,
      editCount: edits.length,
      edit: edit ? { groupId: edit.groupId, useEid: edit.useEid, duration: edit.duration, moveDistance: edit.fields?.moveDistance, rotation: edit.fields?.rotation, missingNa: edit.fields && Object.prototype.hasOwnProperty.call(edit.fields, "length") } : null,
      active: active ? { moveDistance: active.moveDistance, relative: active.relative, edits: active._eeAreaEdits } : null,
      guide: lv._cameraGuides?.[304] || null
    };
  });
  check(`[${mode}] real Dash parses 3 Area Move and 1 Edit Area Move`,
    parsed.areaMoveCount === 3 && parsed.areaTintCount === 2 && parsed.editCount === 1 && parsed.edit?.groupId === 333 && parsed.edit?.useEid === false && parsed.edit?.duration === 0.4 && parsed.edit?.moveDistance === 1400 && !parsed.edit?.missingNa,
    JSON.stringify(parsed.edit));
  check(`[${mode}] real Edit Area Move edits real relative Area Move`,
    parsed.active && Math.abs(parsed.active.moveDistance - 1400) < 0.01 && parsed.active.relative === true && !parsed.active.edits,
    JSON.stringify(parsed.active));

  const formula = await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    const TH = typeof T !== "undefined" ? T : 640;
    const eff = (lv._activeAreaEffects || []).find(e => e.kind === 3006 && e.targetGroup === 330);
    const guide = lv._cameraGuides?.[304];
    if (!eff || !guide) return { error: "missing effect or guide", eff: !!eff, guide: !!guide };
    const cm = lv._colorManager || gs._colorManager;
    const camX = Number(gs._cameraX || 0);
    const sw = typeof screenWidth === "number" ? screenWidth : 1138;
    const zoom = Math.max(0.05, Number(gs._camZoom) || 1);
    const halfW = (sw / zoom) / 2 + 200;
    const cx = guide.x + (eff.offset || 0);
    const cy = TH - guide.baseY + (eff.offsetY || 0);
    const sprites = lv._getUniqueGroupSprites(eff.targetGroup);
    const modFront = eff.twoDir ? -Math.abs(eff.modFront) : eff.modFront;
    let checked = 0, bad = 0, nonzero = 0, sample = null;
    for (const spr of sprites) {
      if (!spr || !spr.active) continue;
      const sx = spr._eeWorldX;
      if (!Number.isFinite(sx) || sx < camX + sw / 2 - halfW || sx > camX + sw / 2 + halfW) continue;
      const sy = TH - spr._eeBaseY;
      const dxc = sx - cx, dyc = sy - cy;
      const dist = Math.sqrt(dxc * dxc + dyc * dyc);
      const d = dist;
      const ratio = d / eff.length;
      const dz = Number(eff.deadzone) || 0;
      let v = (dz === 0 || dz >= 1) ? (ratio >= 1 ? 1 : ratio <= 0 ? 0 : ratio) : ((ratio - dz) / (1 - dz));
      v = v >= 1 ? 1 : v <= 0 ? 0 : v;
      if (eff.inbound) v = 1 - v;
      if (v >= 1) continue;
      const eased = Easing.sample(eff.easeType || 0, eff.easeRate > 0 ? eff.easeRate : 2, v);
      const k = 1 - eased;
      const mag = (eff.moveDistance || 0) * k;
      const expDx = dist > 0 ? dxc / dist * mag : 0;
      const expDy = dist > 0 ? dyc / dist * mag : 0;
      const prev = spr._eeAreaVisPrev;
      if (!prev || !spr._eeAreaVisActive) {
        if (Math.abs(expDx) > 0.5 || Math.abs(expDy) > 0.5) bad++;
        continue;
      }
      const actDx = spr.x - prev.x;
      const actDy = -(spr.y - prev.y);
      checked++;
      if (Math.abs(expDx) > 0.5 || Math.abs(expDy) > 0.5) nonzero++;
      if (Math.abs(actDx - expDx) > 0.5 || Math.abs(actDy - expDy) > 0.5) {
        bad++;
        if (!sample) sample = { sx, sy, v, expDx, expDy, actDx, actDy };
      }
    }
    return { checked, nonzero, bad, sample, moveDistance: eff.moveDistance };
  });
  check(`[${mode}] real Edit Area Move offsets on group 330 match formula`,
    !formula.error && formula.checked > 0 && formula.nonzero > 0 && formula.bad === 0,
    JSON.stringify(formula));

  if (shotsDir) {
    await page.screenshot({ path: path.join(shotsDir, `real_${mode}.png`) });
  }
}

async function runSpawnLoopChecks(page, mode, shotsDir) {
  const raw = decodeLevelFile();
  const real = encodeLevelRaw(mode === "editor" ? stripStartPositions(raw) : raw);
  await launchLevel(page, real, mode);

  const parsed = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const spawns = lv._spawnTriggers || [];
    const sorted = spawns.every((t, i) => i === 0 || spawns[i - 1].x <= t.x);
    const loopSpawns = spawns.filter(t => lv._triggerHasGroup(t, 402));
    const loopMoves = (lv._moveTriggers || []).filter(t => lv._triggerHasGroup(t, 402));
    const stop = (lv._stopTriggers || []).find(t => t.targetGroup === 402);
    return {
      total: spawns.length,
      sorted,
      loopSpawns: loopSpawns.map(t => ({ x: t.x, target: t.targetGroup, spawnTriggered: t.spawnTriggered, delay: t.delay })),
      loopMoves: loopMoves.map(t => ({ x: t.x, target: t.targetGroup, duration: t.duration, offsetY: t.offsetY })),
      stop: stop ? { x: stop.x, targetGroup: stop.targetGroup } : null,
      stoppedCount: lv._stoppedTriggerGroups?.size || 0
    };
  });
  const loopSpawnsOk = parsed.loopSpawns.length === 4 &&
    parsed.loopSpawns.filter(t => !t.spawnTriggered).map(t => `${t.x}:${t.target}`).sort().join(",") === "37050:400,37050:401" &&
    parsed.loopSpawns.filter(t => t.spawnTriggered).map(t => `${t.x}:${t.target}:${t.delay}`).sort().join(",") === "37228:401:0,37712:400:0";
  const loopMovesOk = parsed.loopMoves.length === 4 &&
    parsed.loopMoves.map(t => `${t.x}:${t.target}:${t.duration}:${t.offsetY}`).sort().join(",") === "37050:29:0.1:-12,37050:30:0.5:-12,37146:29:0.1:12,37382:30:0.5:12";
  check(`[${mode}] real Dash spawn triggers are sorted and the x 37050 loop is parsed with its Stop 402`,
    parsed.sorted && loopSpawnsOk && loopMovesOk && !!parsed.stop && Math.abs(parsed.stop.x - 39870) < 1 && parsed.stoppedCount === 0,
    JSON.stringify(parsed));

  await page.evaluate(() => {
    const lv = window._gameScene._level;
    window.__spawnLoopProbe = { total: 0, byTick: [] };
    const orig = lv._activateSpawnedGroup.bind(lv);
    lv._activateSpawnedGroup = function (...args) {
      const probe = window.__spawnLoopProbe;
      probe.total++;
      const tick = this._scene?._physicsTick || 0;
      const last = probe.byTick[probe.byTick.length - 1];
      if (last && last.tick === tick) last.n++;
      else probe.byTick.push({ tick, n: 1 });
      return orig(...args);
    };
  });
  const holdAt = async (x, ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await page.evaluate((worldX) => {
        window._gameScene._playerWorldX = worldX;
      }, x);
      await page.waitForTimeout(40);
    }
  };

  await holdAt(37060, 700);
  await page.evaluate(() => {
    window.__spawnLoopProbe.byTick = [];
    window.__spawnLoopProbe.start = window.__spawnLoopProbe.total;
  });
  await holdAt(37060, 600);
  const running = await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    const loopTweens = (lv._activeMoveTweens || []).filter(t => t && t.trig && (t.trig.groups || []).includes(402));
    const probe = window.__spawnLoopProbe;
    return {
      x: gs._playerWorldX,
      loopTweens: loopTweens.length,
      group29: loopTweens.filter(t => t.trig.targetGroup === 29).length,
      group30: loopTweens.filter(t => t.trig.targetGroup === 30).length,
      allTweens: (lv._activeMoveTweens || []).length,
      activations: probe.total - probe.start,
      maxPerTick: probe.byTick.reduce((m, e) => Math.max(m, e.n), 0),
      ticks: probe.byTick.length,
      stopped: [...(lv._stoppedTriggerGroups || [])],
      pendingLoop: (lv._activeSpawnDelays || []).filter(p => p.targetGroup === 400 || p.targetGroup === 401).length
    };
  });
  check(`[${mode}] real Dash spawn loop at x 37050 runs once per tick without tween pileup`,
    running.loopTweens > 0 && running.group29 > 0 && running.group30 > 0 &&
    running.allTweens < 1200 && running.activations > 0 && running.maxPerTick > 0 && running.maxPerTick <= 4 &&
    !running.stopped.includes(402) && running.pendingLoop <= 2,
    JSON.stringify(running));

  await holdAt(39950, 500);
  const stopStart = await page.evaluate(() => window.__spawnLoopProbe.total);
  await holdAt(39950, 400);
  const stopped = await page.evaluate((startTotal) => {
    const lv = window._gameScene._level;
    const loopTweens = (lv._activeMoveTweens || []).filter(t => t && t.trig && (t.trig.groups || []).includes(402));
    return {
      loopTweens: loopTweens.length,
      stopped: [...(lv._stoppedTriggerGroups || [])],
      activationsAfter: window.__spawnLoopProbe.total - startTotal,
      pendingLoop: (lv._activeSpawnDelays || []).filter(p => p.targetGroup === 400 || p.targetGroup === 401).length
    };
  }, stopStart);
  check(`[${mode}] real Stop 1616 at x 39870 stops the group 402 spawn loop`,
    stopped.loopTweens === 0 && stopped.stopped.includes(402) && stopped.activationsAfter === 0 && stopped.pendingLoop === 0,
    JSON.stringify(stopped));

  await page.evaluate((mode) => {
    const gs = window._gameScene;
    gs._playerWorldX = 0;
    if (gs._state) {
      gs._state.y = 30;
      gs._state.lastY = 30;
      gs._state.yVelocity = 0;
    }
    if (mode === "normal") gs._restartLevel();
    else gs._levelEditor._resetEditorPlaytestLevelState();
  }, mode);
  await page.waitForTimeout(200);
  const reset = await page.evaluate(() => {
    const lv = window._gameScene._level;
    return {
      stopped: (lv._stoppedTriggerGroups || []).size,
      spawnIdx: lv._spawnTriggerIdx,
      pending: (lv._activeSpawnDelays || []).length,
      loopTweens: (lv._activeMoveTweens || []).filter(t => t && t.trig && (t.trig.groups || []).includes(402)).length
    };
  });
  check(`[${mode}] spawn loop reset clears Stop and pending spawns`,
    reset.stopped === 0 && reset.spawnIdx === 0 && reset.pending === 0 && reset.loopTweens === 0,
    JSON.stringify(reset));

  if (shotsDir) {
    await page.screenshot({ path: path.join(shotsDir, `spawnloop_${mode}.png`) });
  }
}

async function runRealStopChecks(page, mode, shotsDir) {
  const raw = decodeLevelFile();
  const real = encodeLevelRaw(mode === "editor" ? stripStartPositions(raw) : raw);
  await launchLevel(page, real, mode);

  const parsed = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const stops = (lv._stopTriggers || []).map(t => ({
      x: t.x,
      target: t.targetGroup,
      spawn: !!t.spawnTriggered,
      touch: !!t.touchTriggered,
      groups: (t.groups || []).slice().sort((a, b) => a - b)
    })).sort((a, b) => a.x - b.x);
    const lists = [
      lv._spawnTriggers, lv._moveTriggers, lv._rotateTriggers, lv._scaleTriggers, lv._alphaTriggers,
      lv._stopTriggers, lv._pulseTriggers, lv._areaTriggers, lv._keyframeTriggers, lv._touchTriggers,
      lv._pickupTriggers, lv._itemCompareTriggers, lv._gradientTriggers, lv._customEnterTriggers
    ].filter(Array.isArray);
    const guard = stops.map(stop => {
      const carriers = lists.flat().filter(t => t && Array.isArray(t.groups) && t.groups.includes(stop.target));
      const carrierGroups = new Set();
      for (const c of carriers) for (const g of c.groups || []) carrierGroups.add(g);
      const laterSpawns = (lv._spawnTriggers || []).filter(s => {
        if (!s || s.spawnTriggered || s.x <= stop.x + 1) return false;
        const tg = Number(s.targetGroup) || 0;
        return carrierGroups.has(tg);
      });
      return { x: stop.x, target: stop.target, carriers: carriers.length, laterSpawns: laterSpawns.length };
    });
    return { stops, guard };
  });
  const stopSig = parsed.stops.map(s => `${Math.round(s.x)}:${s.target}:${s.touch ? "t" : "f"}:${s.spawn ? 1 : 0}:${s.groups.length ? s.groups.join(".") : "-"}`).join(",");
  const expStops = "4050:36:t:0:-,5850:275:f:0:-,6450:543:f:1:540.545,13950:36:f:0:-,16890:293:f:0:-,30582:535:f:1:534,31290:394:t:0:-,31470:378:f:0:-,31530:535:f:0:-,39270:489:f:0:-,39870:402:f:0:-,42810:490:f:1:491";
  const noLaterSpawns = parsed.guard.every(g => g.laterSpawns === 0);
  check(`[${mode}] real Dash parses 12 sorted Stop 1616 triggers and no stopped group needs a later spawn`,
    parsed.stops.length === 12 && stopSig === expStops && noLaterSpawns,
    JSON.stringify({ stopSig, guard: parsed.guard }));

  const run = await page.evaluate(({ mode }) => {
    const gs = window._gameScene;
    const lv = gs._level;
    const loop = gs.game.loop;
    loop.stop();
    const fired = [];
    const counts = () => ({
      move: (lv._activeMoveTweens || []).length,
      rotate: (lv._activeRotateTweens || []).length,
      scale: (lv._activeScaleTweens || []).length,
      followY: (lv._activeFollowPlayerYTweens || []).length,
      follow: (lv._activeFollowTweens || []).length,
      gradient: (lv._activeGradients || []).length,
      area: (lv._activeAreaEffects || []).length
    });
    const matchCounts = (g) => {
      const has = (t) => t && t.trig && (t.trig.targetGroup === g || lv._triggerHasGroup(t.trig, g));
      return {
        move: (lv._activeMoveTweens || []).filter(has).length,
        rotate: (lv._activeRotateTweens || []).filter(has).length,
        scale: (lv._activeScaleTweens || []).filter(has).length,
        followY: (lv._activeFollowPlayerYTweens || []).filter(has).length,
        follow: (lv._activeFollowTweens || []).filter(has).length,
        gradient: (lv._activeGradients || []).filter(e => lv._triggerHasGroup(e, g)).length,
        area: (lv._activeAreaEffects || []).filter(e => lv._triggerHasGroup(e, g)).length
      };
    };
    let act490 = 0;
    const origAct = lv._activateSpawnedGroup.bind(lv);
    lv._activateSpawnedGroup = function (groupId, colorManager) {
      if (Number(groupId) === 490) act490++;
      return origAct(groupId, colorManager);
    };
    const origStop = lv._executeStopTrigger.bind(lv);
    lv._executeStopTrigger = function (trig) {
      const before = counts();
      const beforeMatch = matchCounts(trig.targetGroup);
      origStop(trig);
      const after = counts();
      const afterMatch = matchCounts(trig.targetGroup);
      fired.push({
        x: trig.x, target: trig.targetGroup, own: (trig.groups || []).slice(),
        spawn: !!trig.spawnTriggered, touch: !!trig.touchTriggered,
        playerX: Math.round(gs._playerWorldX), playerY: Math.round(gs._state?.y ?? 0),
        before, beforeMatch, after, afterMatch,
        stopped: [...(lv._stoppedTriggerGroups || [])]
      });
    };
    const out = {
      fired, steps: 0, lastX: 0, held: 0, won: false, endReq: false, dead: false, playtest: true,
      act490AtStop: null, act490End: null, pending490End: null, pendingLoopEnd: null, tail: []
    };
    let stop490 = false;
    let post = 0;
    try {
      for (let i = 0; i < 1600; i++) {
        const x0 = gs._playerWorldX;
        const st = gs._state || {};
        if (x0 >= 3900 && x0 <= 4120) { st.y = 1110; st.lastY = 1110; st.yVelocity = 0; }
        else if (x0 >= 6250 && x0 <= 6480) { st.y = 390; st.lastY = 390; st.yVelocity = 0; }
        else if (x0 >= 30450 && x0 <= 31320) { st.y = 1230; st.lastY = 1230; st.yVelocity = 0; }
        if (x0 >= 42812 && !stop490) {
          gs._playerWorldX = 42820;
          st.y = 30; st.lastY = 30; st.yVelocity = 0;
          out.held++;
        }
        if (stop490) post++;
        gs.update(performance.now(), 250);
        out.steps = i + 1;
        out.lastX = gs._playerWorldX;
        if (!stop490 && fired.some(f => f.target === 490)) {
          stop490 = true;
          out.act490AtStop = act490;
        }
        if (stop490 && post <= 6) {
          out.tail.push({
            post, act490,
            pending490: (lv._activeSpawnDelays || []).filter(p => p.targetGroup === 490).length,
            stopped490: (lv._stoppedTriggerGroups || []).has(490)
          });
        }
        if (gs._levelWon || lv.endLevelRequested || st.isDead || (mode === "editor" && !gs._editorPlaytestActive && i > 2)) {
          out.won = !!gs._levelWon;
          out.endReq = !!lv.endLevelRequested;
          out.dead = !!st.isDead;
          out.playtest = !!gs._editorPlaytestActive;
          break;
        }
      }
    } finally {
      try {
        if (mode === "normal" && (gs._levelWon || lv.endLevelRequested)) gs._restartLevel();
      } catch (err) {}
      loop.wake();
      if (typeof loop.resetDelta === "function") loop.resetDelta();
    }
    out.act490End = act490;
    out.pending490End = (lv._activeSpawnDelays || []).filter(p => p.targetGroup === 490).length;
    out.pendingLoopEnd = (lv._activeSpawnDelays || []).filter(p => p.targetGroup === 400 || p.targetGroup === 401).length;
    out.stoppedEnd = [...(lv._stoppedTriggerGroups || [])];
    return out;
  }, { mode });

  const firedSig = run.fired.map(f => `${Math.round(f.x)}:${f.target}`).join(",");
  const expFired = "4050:36,5850:275,6450:543,13950:36,16890:293,31290:394,31470:378,31530:535,39270:489,39870:402,42810:490";
  const afterClean = run.fired.every(f =>
    f.afterMatch.move === 0 && f.afterMatch.rotate === 0 && f.afterMatch.scale === 0 &&
    f.afterMatch.followY === 0 && f.afterMatch.follow === 0 &&
    f.afterMatch.gradient === 0 && f.afterMatch.area === 0 &&
    f.stopped.includes(f.target));
  const onlyOwnStopped = run.fired.every(f =>
    f.before.move - f.after.move === f.beforeMatch.move &&
    f.before.rotate - f.after.rotate === f.beforeMatch.rotate &&
    f.before.scale - f.after.scale === f.beforeMatch.scale &&
    f.before.followY - f.after.followY === f.beforeMatch.followY &&
    f.before.follow - f.after.follow === f.beforeMatch.follow &&
    f.before.gradient - f.after.gradient === f.beforeMatch.gradient &&
    f.before.area - f.after.area === f.beforeMatch.area);
  const activeStops = [4050, 5850, 6450, 39870].every(x => {
    const f = run.fired.find(e => Math.abs(e.x - x) < 1);
    return !!f && f.beforeMatch.move > 0 && f.afterMatch.move === 0;
  }) && (() => {
    const f = run.fired.find(e => Math.abs(e.x - 16890) < 1);
    return !!f && f.beforeMatch.gradient > 0 && f.afterMatch.gradient === 0;
  })() && (() => {
    const f = run.fired.find(e => Math.abs(e.x - 39270) < 1);
    return !!f && f.beforeMatch.area > 0 && f.afterMatch.area === 0;
  })();
  const stop490 = run.fired.find(f => Math.abs(f.x - 42810) < 1 && f.target === 490);
  const tailOk = run.tail.length >= 3 && run.tail[0].stopped490 &&
    run.tail[run.tail.length - 1].pending490 === 0 &&
    run.tail.filter(s => s.post >= 2).every(s => s.act490 === run.act490End && s.pending490 === 0);
  const stop490Ok = !!stop490 && stop490.spawn && stop490.own.includes(491) && run.act490AtStop !== null &&
    run.act490End - run.act490AtStop <= 1 && run.pending490End === 0 && tailOk;
  check(`[${mode}] real Dash Stops stop only their own active effects and Stop 490 ends the 490 spawn loop`,
    firedSig === expFired && afterClean && onlyOwnStopped && activeStops && stop490Ok,
    JSON.stringify({ firedSig, afterClean, onlyOwnStopped, activeStops, stop490Ok, act490AtStop: run.act490AtStop, act490End: run.act490End, pending490End: run.pending490End, tail: run.tail, fired: run.fired.map(f => ({ x: f.x, target: f.target, own: f.own, before: f.before, beforeMatch: f.beforeMatch, after: f.after, afterMatch: f.afterMatch })) }));

  const endModeOk = mode === "normal"
    ? run.won === true && run.endReq === true && run.dead === false && run.lastX > 43700
    : run.playtest === false && run.dead === false && run.lastX > 43700;
  check(`[${mode}] real Dash still reaches the End after the other Stop triggers fire`,
    endModeOk && run.pendingLoopEnd === 0 && !run.dead,
    JSON.stringify({ won: run.won, endReq: run.endReq, dead: run.dead, playtest: run.playtest, lastX: run.lastX, steps: run.steps, held: run.held, pendingLoopEnd: run.pendingLoopEnd, stoppedEnd: run.stoppedEnd }));

  if (shotsDir) {
    await page.screenshot({ path: path.join(shotsDir, `realstops_${mode}.png`) });
  }
}

async function runStopRespawnChecks(page, mode, shotsDir) {
  const respawn = encodeLevelRaw(buildStopRespawnRaw(decodeLevelFile(), mode));
  await launchLevel(page, respawn, mode);

  await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    const counts = { 9300: 0, 9301: 0 };
    const origAct = lv._activateSpawnedGroup.bind(lv);
    lv._activateSpawnedGroup = function (groupId, colorManager) {
      const g = Number(groupId);
      if (g === 9300 || g === 9301) counts[g]++;
      return origAct(groupId, colorManager);
    };
    window.__stopRespawnSample = () => ({
      act9300: counts[9300],
      act9301: counts[9301],
      stopped9300: (lv._stoppedTriggerGroups || new Set()).has(9300),
      stopped9302: (lv._stoppedTriggerGroups || new Set()).has(9302),
      pending9300: (lv._activeSpawnDelays || []).filter(p => p.targetGroup === 9300).length,
      pending9301: (lv._activeSpawnDelays || []).filter(p => p.targetGroup === 9301).length,
      move9300: (lv._activeMoveTweens || []).filter(t => t?.trig && (t.trig.groups || []).includes(9300)).length,
      move9301: (lv._activeMoveTweens || []).filter(t => t?.trig && (t.trig.groups || []).includes(9301)).length
    });
    window.__stopRespawnHold = (x, ms) => new Promise(resolve => {
      const samples = [];
      const pin = () => {
        gs._playerWorldX = x;
        const st = gs._state;
        if (st) {
          st.y = 600;
          st.lastY = 600;
          st.yVelocity = 0;
        }
      };
      pin();
      const pinTimer = setInterval(pin, 16);
      const sampleTimer = setInterval(() => samples.push(window.__stopRespawnSample()), 100);
      setTimeout(() => {
        clearInterval(pinTimer);
        clearInterval(sampleTimer);
        pin();
        samples.push(window.__stopRespawnSample());
        resolve(samples);
      }, ms);
    });
  });
  const hold = (x, ms) => page.evaluate(({ x, ms }) => window.__stopRespawnHold(x, ms), { x, ms });
  const p = {};
  let error = null;
  try {
    p.run1 = await hold(36010, 800);
    p.stop1 = await hold(36110, 800);
    p.restart1 = await hold(36210, 800);
    p.stop2 = await hold(36320, 800);
    p.run2 = await hold(36420, 800);
    p.stop3 = await hold(36480, 800);
    p.restart2 = await hold(36560, 800);
  } catch (err) {
    error = String(err && err.stack || err);
  }
  const last = list => (Array.isArray(list) && list.length ? list[list.length - 1] : {});
  const frozenTail = list => Array.isArray(list) && list.length >= 4 && list.slice(-3).every(s => s.act9300 === list[list.length - 1].act9300);
  const frozenTail9301 = list => Array.isArray(list) && list.length >= 4 && list.slice(-3).every(s => s.act9301 === list[list.length - 1].act9301);

  const run1End = last(p.run1);
  const stop1End = last(p.stop1);
  const run1Ok = run1End.act9300 >= (p.run1?.[0]?.act9300 || 0) + 3 && run1End.move9300 > 0 && !run1End.stopped9300;
  const stop1Ok = stop1End.stopped9300 === true && stop1End.pending9300 === 0 && stop1End.move9300 === 0 &&
    stop1End.act9300 <= run1End.act9300 + 2 && frozenTail(p.stop1);
  check(`[${mode}] synthetic Stop 1616 stops a spawn loop and clears its pending spawn`,
    !error && run1Ok && stop1Ok,
    JSON.stringify({ error, run1Ok, stop1Ok, run1: { first: p.run1?.[0], last: run1End }, stop1: { first: p.stop1?.[0], last: stop1End } }));

  const restart1End = last(p.restart1);
  const restart1Ok = restart1End.stopped9300 === false && restart1End.act9300 >= stop1End.act9300 + 3 &&
    restart1End.move9300 > 0 && restart1End.pending9300 <= 1;
  check(`[${mode}] spawning the stopped loop group again restarts it after Stop`,
    !error && restart1Ok,
    JSON.stringify({ restart1Ok, restart1: { first: p.restart1?.[0], last: restart1End } }));

  const stop2End = last(p.stop2);
  const stop2Ok = stop2End.stopped9300 === true && stop2End.pending9300 === 0 && stop2End.move9300 === 0 &&
    stop2End.act9300 <= restart1End.act9300 + 2 && frozenTail(p.stop2);
  check(`[${mode}] the restarted spawn loop can be stopped again`,
    !error && stop2Ok,
    JSON.stringify({ stop2Ok, stop2: { first: p.stop2?.[0], last: stop2End } }));

  const run2End = last(p.run2);
  const run2Ok = run2End.act9301 >= (p.run2?.[0]?.act9301 || 0) + 3 && run2End.move9301 > 0 && !run2End.stopped9302;
  const stop3End = last(p.stop3);
  const stop3Ok = stop3End.stopped9302 === true && stop3End.pending9301 === 0 && stop3End.move9301 === 0 &&
    stop3End.act9301 <= run2End.act9301 + 2 && frozenTail9301(p.stop3);
  check(`[${mode}] synthetic Stop 1616 stops a loop when its stop group is on the loop triggers`,
    !error && run2Ok && stop3Ok,
    JSON.stringify({ error, run2Ok, stop3Ok, run2: { first: p.run2?.[0], last: run2End }, stop3: { first: p.stop3?.[0], last: stop3End } }));

  const restart2End = last(p.restart2);
  const restart2Ok = restart2End.stopped9302 === false && restart2End.act9301 >= stop3End.act9301 + 3 &&
    restart2End.move9301 > 0 && restart2End.pending9301 <= 1;
  check(`[${mode}] spawning a loop member group clears the carried stop and restarts the loop`,
    !error && restart2Ok,
    JSON.stringify({ restart2Ok, restart2: { first: p.restart2?.[0], last: restart2End } }));

  if (shotsDir) {
    await page.screenshot({ path: path.join(shotsDir, `stoprespawn_${mode}.png`) });
  }
}

async function runKeyframeChecks(page, mode, shotsDir) {
  const raw = decodeLevelFile();
  const real = encodeLevelRaw(mode === "editor" ? stripStartPositions(raw) : raw);
  await launchLevel(page, real, mode);

  const parsed = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const points = lv._keyframePoints || [];
    const triggers = lv._keyframeTriggers || [];
    const animPoints = lv._getKeyframeAnimationPoints(518);
    const trig = triggers.find(t => t.animationGroup === 518);
    const timeline = trig && animPoints.length ? lv._buildKeyframeTimeline(animPoints, trig) : null;
    return {
      pointCount: points.length,
      triggerCount: triggers.length,
      animPointCount: animPoints.length,
      orders: animPoints.map(p => p.orderIndex),
      refOnly: animPoints.map(p => !!p.refOnly),
      curves: animPoints.map(p => !!p.curve),
      timeModes: animPoints.map(p => p.timeMode),
      previewArt: animPoints.map(p => !!p.previewArt),
      previewGroups: animPoints.map(p => p.groupId),
      trig: trig ? {
        animationGroup: trig.animationGroup,
        targetGroup: trig.targetGroup,
        parentGroup: trig.parentGroup,
        spawnTriggered: trig.spawnTriggered,
        groups: trig.groups,
        mods: [trig.timeMod, trig.posXMod, trig.posYMod, trig.rotationMod, trig.scaleXMod, trig.scaleYMod]
      } : null,
      fallback: trig ? lv._getKeyframeTargetGroup(trig, animPoints) : null,
      duration: timeline ? timeline.totalDuration : null,
      spans: timeline ? timeline.spans.map(s => ({ start: s.startIdx, end: s.endIdx, duration: s.duration, segments: s.segments.length })) : null
    };
  });
  check(`[${mode}] real Dash parses 10 keyframe points and 3033 defaults to group 514`,
    parsed.pointCount === 10 && parsed.triggerCount === 1 && parsed.animPointCount === 10 &&
    parsed.orders.join(",") === "0,1,2,3,4,5,6,7,8,9" &&
    parsed.refOnly.map(v => v ? 1 : 0).join(",") === "0,1,1,1,1,1,1,1,1,1" &&
    parsed.curves.every(Boolean) && parsed.timeModes.every(m => m === 1) &&
    parsed.previewArt.every(Boolean) && parsed.previewGroups.every(g => g === 514) &&
    parsed.trig?.animationGroup === 518 && parsed.trig?.targetGroup === 0 && parsed.trig?.parentGroup === 0 &&
    parsed.trig?.spawnTriggered === true && parsed.trig?.groups?.includes(515) &&
    parsed.trig?.mods?.every(v => v === 1) && parsed.fallback === 514 &&
    Math.abs(parsed.duration - 4.5) < 1e-6 && parsed.spans?.length === 1 &&
    parsed.spans[0].start === 0 && parsed.spans[0].end === 9 && parsed.spans[0].segments === 9 && Math.abs(parsed.spans[0].duration - 4.5) < 1e-6,
    JSON.stringify(parsed));

  await page.evaluate(() => {
    const lv = window._gameScene._level;
    const sprites = lv._getUniqueGroupSprites(514).filter(s => s && s.active);
    window.__kfInit = sprites.map(s => ({
      x: s._eeInitialWorldX !== undefined ? s._eeInitialWorldX : (s._origWorldX ?? s._eeWorldX),
      baseY: s._eeInitialBaseY !== undefined ? s._eeInitialBaseY : (s._origBaseY ?? s._eeBaseY),
      scaleX: s._eeInitialScaleX !== undefined ? s._eeInitialScaleX : s.scaleX,
      scaleY: s._eeInitialScaleY !== undefined ? s._eeInitialScaleY : s.scaleY
    }));
  });

  const spawnStart = await holdPlayerNear(page, 31110, 1230, 400);
  const early = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const anim = (lv._activeKeyframeAnimations || [])[0] || null;
    const kf = lv._groupKeyframeTransforms?.[514] || null;
    const sc = lv._groupScales?.[514] || null;
    const sprites = lv._getUniqueGroupSprites(514).filter(s => s && s.active);
    return {
      animCount: (lv._activeKeyframeAnimations || []).length,
      targetGroup: anim?.targetGroup,
      animationGroup: anim?.animationGroup,
      points: anim?.timeline?.points?.length,
      elapsed: anim?.elapsed,
      done: anim?.done,
      total: anim?.timeline?.totalDuration,
      kf: kf ? { dx: kf.dx, dy: kf.dy, scaleX: kf.scaleX, scaleY: kf.scaleY } : null,
      groupScale: sc ? { sx: sc.sx, sy: sc.sy } : null,
      scaleTweenCount: (lv._activeScaleTweens || []).filter(t => t.trig?.targetGroup === 514).length,
      spriteCount: sprites.length,
      alpha: sprites.map(s => s.alpha)
    };
  });
  check(`[${mode}] real Dash touch Spawn 1268 starts 3033 keyframe animation on group 514`,
    spawnStart.lastSample?.animCount === 1 && spawnStart.lastSample?.touchSpawnSize > 0 &&
    early.animCount === 1 && early.targetGroup === 514 && early.animationGroup === 518 && early.points === 10 &&
    early.elapsed > 0.05 && early.elapsed < 2 && early.done === false && Math.abs(early.total - 4.5) < 1e-6 &&
    early.spriteCount > 0 && !!early.kf && Math.hypot(early.kf.dx, early.kf.dy) > 0.5 &&
    !!early.groupScale && Math.abs(early.groupScale.sx - 1) > 0.01,
    JSON.stringify({ spawnStart: spawnStart.lastSample, early }));

  await holdPlayerNear(page, 31110, 1230, 700);
  const mid = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const anim = (lv._activeKeyframeAnimations || [])[0] || null;
    const sprites = lv._getUniqueGroupSprites(514).filter(s => s && s.active);
    const init = window.__kfInit || [];
    const kf = lv._groupKeyframeTransforms?.[514] || null;
    const sc = lv._groupScales?.[514] || null;
    const offsets = sprites.map((s, i) => ({
      dx: (s._eeWorldX ?? 0) - (init[i]?.x ?? 0),
      dy: (s._eeBaseY ?? 0) - (init[i]?.baseY ?? 0),
      ratioX: s.scaleX / (init[i]?.scaleX || 1),
      ratioY: s.scaleY / (init[i]?.scaleY || 1)
    }));
    return {
      elapsed: anim?.elapsed,
      done: anim?.done,
      kf: kf ? { dx: kf.dx, dy: kf.dy, rotationRad: kf.rotationRad, scaleX: kf.scaleX, scaleY: kf.scaleY } : null,
      groupScale: sc ? { sx: sc.sx, sy: sc.sy } : null,
      center: lv._getGroupCenter(514),
      init,
      scaleTweenCount: (lv._activeScaleTweens || []).filter(t => t.trig?.targetGroup === 514).length,
      offsets,
      spriteCount: sprites.length
    };
  });
  const midExpectedX = mid.groupScale && mid.kf ? mid.groupScale.sx * mid.kf.scaleX : null;
  const midExpectedY = mid.groupScale && mid.kf ? mid.groupScale.sy * mid.kf.scaleY : null;
  const midPredDx = mid.center && mid.groupScale && mid.kf ? mid.init.map(p => mid.kf.dx + (p.x + mid.kf.dx - mid.center.cx) * (mid.groupScale.sx - 1)) : [];
  const midPredDy = mid.center && mid.groupScale && mid.kf ? mid.init.map(p => mid.kf.dy + (p.baseY + mid.kf.dy - mid.center.cy) * (mid.groupScale.sy - 1)) : [];
  const midPosOk = mid.offsets.length === midPredDx.length && mid.offsets.every((o, i) => Math.abs(o.dx - midPredDx[i]) < 0.05 && Math.abs(o.dy - midPredDy[i]) < 0.05);
  const midScaleOk = mid.offsets.every(o => Math.abs(o.ratioX - midExpectedX) < 0.01 && Math.abs(o.ratioY - midExpectedY) < 0.01);
  check(`[${mode}] real keyframe motion composes with real group 514 scale trigger`,
    !!mid.kf && !!mid.groupScale && mid.elapsed > 0.8 && mid.elapsed < 3 && mid.done === false &&
    Math.hypot(mid.kf.dx, mid.kf.dy) > 2 && Math.abs(mid.groupScale.sx - 1) > 0.05 &&
    mid.spriteCount > 0 && mid.offsets.length === mid.spriteCount && midPosOk && midScaleOk,
    JSON.stringify({ mid, midExpectedX, midExpectedY, midPredDx, midPredDy, midPosOk, midScaleOk }));
  if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `keyframe_${mode}_mid.png`) });

  await holdPlayerNear(page, 31110, 1230, 6500);
  const end = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const TH = typeof T !== "undefined" ? T : 460;
    const anim = (lv._activeKeyframeAnimations || [])[0] || null;
    const sprites = lv._getUniqueGroupSprites(514).filter(s => s && s.active);
    const init = window.__kfInit || [];
    const kf = lv._groupKeyframeTransforms?.[514] || null;
    const sc = lv._groupScales?.[514] || null;
    return {
      elapsed: anim?.elapsed,
      total: anim?.timeline?.totalDuration,
      done: anim?.done,
      kf: kf ? { dx: kf.dx, dy: kf.dy, scaleX: kf.scaleX, scaleY: kf.scaleY } : null,
      groupScale: sc ? { sx: sc.sx, sy: sc.sy } : null,
      center: lv._getGroupCenter(514),
      init,
      sprites: sprites.map((s, i) => ({
        worldX: s._eeWorldX,
        worldY: TH - s._eeBaseY,
        dx: (s._eeWorldX ?? 0) - (init[i]?.x ?? 0),
        dy: (s._eeBaseY ?? 0) - (init[i]?.baseY ?? 0),
        ratioX: s.scaleX / (init[i]?.scaleX || 1),
        ratioY: s.scaleY / (init[i]?.scaleY || 1),
        alpha: s.alpha
      })),
      spriteCount: sprites.length
    };
  });
  const endExpectedX = end.groupScale && end.kf ? end.groupScale.sx * end.kf.scaleX : null;
  const endExpectedY = end.groupScale && end.kf ? end.groupScale.sy * end.kf.scaleY : null;
  const endPredWorldX = end.center && end.groupScale && end.kf ? end.init.map(p => end.center.cx + (p.x + end.kf.dx - end.center.cx) * end.groupScale.sx) : [];
  const endPredWorldY = end.center && end.groupScale && end.kf ? end.init.map(p => (typeof T !== "undefined" ? T : 460) - (end.center.cy + (p.baseY + end.kf.dy - end.center.cy) * end.groupScale.sy)) : [];
  const endPosOk = end.sprites.length === endPredWorldX.length && end.sprites.every((s, i) => Math.abs(s.worldX - endPredWorldX[i]) < 1.5 && Math.abs(s.worldY - endPredWorldY[i]) < 1.5);
  const endScaleOk = end.sprites.every(s => Math.abs(s.ratioX - endExpectedX) < 0.01 && Math.abs(s.ratioY - endExpectedY) < 0.01);
  check(`[${mode}] real keyframe animation ends at keyframe 9 with scale composed`,
    end.done === true && end.elapsed >= 4.49 && Math.abs(end.total - 4.5) < 1e-6 && end.spriteCount > 0 && !!end.kf && !!end.groupScale &&
    Math.abs(end.kf.dx - 392.8) < 0.5 && Math.abs(end.kf.dy - 119.366) < 0.5 &&
    Math.abs(end.groupScale.sx - 1) > 0.05 && endPosOk && endScaleOk &&
    end.sprites.every(s => s.alpha > 0.95),
    JSON.stringify({ end, endExpectedX, endExpectedY, endPredWorldX, endPredWorldY, endPosOk, endScaleOk }));
  if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `keyframe_${mode}_end.png`) });

  await page.evaluate((mode) => {
    const gs = window._gameScene;
    gs._playerWorldX = 0;
    if (gs._state) {
      gs._state.y = 30;
      gs._state.lastY = 30;
      gs._state.yVelocity = 0;
    }
    if (mode === "normal") gs._restartLevel();
    else gs._levelEditor._resetEditorPlaytestLevelState();
  }, mode);
  await page.waitForTimeout(200);
  const reset = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const sprites = lv._getUniqueGroupSprites(514).filter(s => s && s.active);
    const init = window.__kfInit || [];
    const moved = sprites.map((s, i) => ({
      dx: Math.abs((s._eeWorldX ?? 0) - (init[i]?.x ?? 0)),
      dy: Math.abs((s._eeBaseY ?? 0) - (init[i]?.baseY ?? 0)),
      sx: Math.abs(s.scaleX - (init[i]?.scaleX ?? 1)),
      sy: Math.abs(s.scaleY - (init[i]?.scaleY ?? 1))
    }));
    return {
      animCount: (lv._activeKeyframeAnimations || []).length,
      kfKeys: Object.keys(lv._groupKeyframeTransforms || {}).length,
      touched: lv._touchKeyframeTriggerActivated?.size || 0,
      spriteCount: sprites.length,
      badSprites: moved.filter(m => m.dx > 0.5 || m.dy > 0.5 || m.sx > 0.01 || m.sy > 0.01).length,
      sample: moved[0]
    };
  });
  const retriggerHold = await holdPlayerNear(page, 31110, 1230, 400);
  const retrigger = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const anim = (lv._activeKeyframeAnimations || [])[0] || null;
    const kf = lv._groupKeyframeTransforms?.[514] || null;
    return {
      animCount: (lv._activeKeyframeAnimations || []).length,
      elapsed: anim?.elapsed,
      done: anim?.done,
      total: anim?.timeline?.totalDuration,
      kfDx: kf?.dx,
      kfDy: kf?.dy,
      sample: null
    };
  });
  check(`[${mode}] keyframe reset restores group 514 and real 1268 / 3033 run again`,
    reset.animCount === 0 && reset.kfKeys === 0 && reset.touched === 0 && reset.spriteCount > 0 && reset.badSprites === 0 &&
    retriggerHold.lastSample?.animCount === 1 && retrigger.animCount === 1 && retrigger.elapsed > 0.05 && retrigger.elapsed < 2 &&
    retrigger.done === false && Math.abs(retrigger.total - 4.5) < 1e-6 && Math.hypot(retrigger.kfDx || 0, retrigger.kfDy || 0) > 0.5,
    JSON.stringify({ reset, retrigger: { ...retrigger, sample: retriggerHold.lastSample } }));

  const math = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const mk = (x, y, o = {}) => ({
      x, y, baseY: 460 - y, orderIndex: 0, duration: 1, refOnly: false, curve: false, timeMode: 1,
      easingType: 0, easingRate: 2, rotation: 0, scaleX: 1, scaleY: 1, cwCcw: 0, x360: 0,
      previewArt: false, groupId: 0, spawnGroup: 0, spawnDelay: 0, prox: false, closeLoop: false, ...o
    });
    const baseTrig = { timeMod: 1, posXMod: 1, posYMod: 1, rotationMod: 1, scaleXMod: 1, scaleYMod: 1 };
    const curvePts = [
      mk(100, 100, { orderIndex: 0, duration: 2, curve: true, timeMode: 1, easingType: 0 }),
      mk(200, 100, { orderIndex: 1, duration: 0.5, curve: true, refOnly: true, timeMode: 1 }),
      mk(200, 200, { orderIndex: 2, duration: 0.5, curve: true, timeMode: 1 })
    ];
    const linearPts = curvePts.map(p => ({ ...p, curve: false }));
    const tlC = lv._buildKeyframeTimeline(curvePts, baseTrig);
    const tlL = lv._buildKeyframeTimeline(linearPts, baseTrig);
    const halfC = lv._sampleKeyframeTimeline(tlC, 0.5);
    const halfL = lv._sampleKeyframeTimeline(tlL, 0.5);
    const endC = lv._sampleKeyframeTimeline(tlC, 2);
    const distPts = [
      mk(0, 0, { orderIndex: 0, duration: 2, timeMode: 2 }),
      mk(10, 0, { orderIndex: 1, duration: 0.5, timeMode: 2, refOnly: true }),
      mk(110, 0, { orderIndex: 2, duration: 0.5, timeMode: 2 })
    ];
    const evenPts = distPts.map(p => ({ ...p, timeMode: 1 }));
    const tlD = lv._buildKeyframeTimeline(distPts, baseTrig);
    const tlE = lv._buildKeyframeTimeline(evenPts, baseTrig);
    const halfD = lv._sampleKeyframeTimeline(tlD, 1);
    const halfE = lv._sampleKeyframeTimeline(tlE, 1);
    const rotPts = [
      mk(0, 0, { orderIndex: 0, duration: 1, timeMode: 0, rotation: 0 }),
      mk(10, 0, { orderIndex: 1, duration: 1, timeMode: 0, rotation: 90, scaleX: 2, scaleY: 3, x360: 1, cwCcw: 1 })
    ];
    const tlR = lv._buildKeyframeTimeline(rotPts, baseTrig);
    const endR = lv._sampleKeyframeTimeline(tlR, 1);
    const modTrig = { timeMod: 2, posXMod: 2, posYMod: 0, rotationMod: 2, scaleXMod: 3, scaleYMod: 0.5 };
    const tlM = lv._buildKeyframeTimeline(rotPts, modTrig);
    const endM = lv._sampleKeyframeTimeline(tlM, 2);
    const flipPts = [
      mk(0, 0, { orderIndex: 0, duration: 1, timeMode: 0 }),
      mk(10, 0, { orderIndex: 1, duration: 1, timeMode: 0, rotation: 90, scaleX: -2, scaleY: -3 })
    ];
    const endFlip = lv._sampleKeyframeTimeline(lv._buildKeyframeTimeline(flipPts, baseTrig), 1);
    const shortestPts = [
      mk(0, 0, { orderIndex: 0, duration: 1, timeMode: 0, rotation: 0 }),
      mk(10, 0, { orderIndex: 1, duration: 1, timeMode: 0, rotation: 270 })
    ];
    const endShort = lv._sampleKeyframeTimeline(lv._buildKeyframeTimeline(shortestPts, baseTrig), 1);
    const refEasePts = [
      mk(0, 0, { orderIndex: 0, duration: 1, timeMode: 0, easingType: 2, easingRate: 2 }),
      mk(50, 0, { orderIndex: 1, duration: 1, refOnly: true, timeMode: 0 }),
      mk(100, 0, { orderIndex: 2, duration: 1, timeMode: 0 })
    ];
    const tlRefEase = lv._buildKeyframeTimeline(refEasePts, baseTrig);
    const refEaseMid = lv._sampleKeyframeTimeline(tlRefEase, 1);
    const probe = lv._buildNaturalCubicSpline([0, 1, 2.5, 3], [0, 100, 40, 120]);
    const probeValues = [0.5, 1.5, 2.75, 4].map(t => probe.at(t));
    const realTrig = lv._keyframeTriggers.find(t => t.animationGroup === 518);
    const realPts = lv._getKeyframeAnimationPoints(518);
    const realTl = realTrig ? lv._buildKeyframeTimeline(realPts, realTrig) : null;
    const realGolden = realTl ? [0, 0.5, 1.5, 3, 4.5].map(t => {
      const s = lv._sampleKeyframeTimeline(realTl, t);
      return [t, Number(s.dx.toFixed(6)), Number(s.dy.toFixed(6))];
    }) : [];
    return {
      curveDuration: tlC.totalDuration,
      curveSpans: tlC.spans.length,
      distDuration: tlD.totalDuration,
      distSpans: tlD.spans.length,
      halfCurve: { dx: halfC.dx, dy: halfC.dy },
      halfLinear: { dx: halfL.dx, dy: halfL.dy },
      endCurve: { dx: endC.dx, dy: endC.dy },
      halfDist: { dx: halfD.dx, dy: halfD.dy },
      halfEven: { dx: halfE.dx, dy: halfE.dy },
      rotEnd: { dx: endR.dx, dy: endR.dy, rotationRad: endR.rotationRad, scaleX: endR.scaleX, scaleY: endR.scaleY },
      modDuration: tlM.totalDuration,
      modEnd: { dx: endM.dx, dy: endM.dy, rotationRad: endM.rotationRad, scaleX: endM.scaleX, scaleY: endM.scaleY },
      flipEnd: { dx: endFlip.dx, rotationRad: endFlip.rotationRad, scaleX: endFlip.scaleX, scaleY: endFlip.scaleY },
      shortestEnd: { dx: endShort.dx, rotationRad: endShort.rotationRad },
      refEase: { duration: tlRefEase.totalDuration, midDx: refEaseMid.dx },
      probeValues,
      realGolden
    };
  });
  check(`[${mode}] synthetic keyframe curve, Even/Dist and modifier math`,
    Math.abs(math.curveDuration - 2) < 1e-6 && math.curveSpans === 1 &&
    Math.abs(math.distDuration - 2) < 1e-6 && math.distSpans === 1 &&
    Math.abs(math.halfCurve.dx - 59.375) < 1e-3 && Math.abs(math.halfCurve.dy - 9.375) < 1e-3 &&
    Math.abs(math.halfLinear.dx - 50) < 1e-3 && Math.abs(math.halfLinear.dy) < 1e-3 &&
    Math.abs(math.endCurve.dx - 100) < 1e-3 && Math.abs(math.endCurve.dy + 100) < 1e-3 &&
    Math.abs(math.halfDist.dx - 55) < 1e-3 && Math.abs(math.halfEven.dx - 10) < 1e-3 &&
    Math.abs(math.halfDist.dy) < 1e-3 && Math.abs(math.halfEven.dy) < 1e-3 &&
    Math.abs(math.rotEnd.dx - 10) < 1e-6 && Math.abs(math.rotEnd.rotationRad - 450 * Math.PI / 180) < 1e-4 &&
    Math.abs(math.rotEnd.scaleX - 2) < 1e-6 && Math.abs(math.rotEnd.scaleY - 3) < 1e-6 &&
    Math.abs(math.modDuration - 2) < 1e-6 && Math.abs(math.modEnd.dx - 20) < 1e-6 && Math.abs(math.modEnd.dy) < 1e-6 &&
    Math.abs(math.modEnd.rotationRad - 540 * Math.PI / 180) < 1e-4 &&
    Math.abs(math.modEnd.scaleX - 4) < 1e-6 && Math.abs(math.modEnd.scaleY - 2) < 1e-6 &&
    Math.abs(math.flipEnd.dx - 10) < 1e-6 && Math.abs(math.flipEnd.rotationRad + Math.PI / 2) < 1e-4 &&
    Math.abs(math.flipEnd.scaleX - 2) < 1e-6 && Math.abs(math.flipEnd.scaleY - 3) < 1e-6 &&
    Math.abs(math.shortestEnd.rotationRad + Math.PI / 2) < 1e-4 &&
    Math.abs(math.refEase.duration - 2) < 1e-6 && Math.abs(math.refEase.midDx - 25) < 1e-6 &&
    Math.abs(math.probeValues[0] - 68.16901408450705) < 1e-4 &&
    Math.abs(math.probeValues[1] - 74.92957746478874) < 1e-4 &&
    Math.abs(math.probeValues[2] - 73.60915492957747) < 1e-4 &&
    Math.abs(math.probeValues[3] - 211.83098591549296) < 1e-4,
    JSON.stringify(math));
  const goldenExpected = [[0, 0, 0], [0.5, 8.402303, 88.354527], [1.5, 378.649889, 296.951456], [3, 277.273562, 118.650469], [4.5, 392.8, 119.366]];
  const goldenOk = math.realGolden?.length === goldenExpected.length && goldenExpected.every((row, i) =>
    math.realGolden[i][0] === row[0] && Math.abs(math.realGolden[i][1] - row[1]) < 1e-4 && Math.abs(math.realGolden[i][2] - row[2]) < 1e-4);
  check(`[${mode}] golden keyframe samples match Geometry Dash spline math`, goldenOk, JSON.stringify({ actual: math.realGolden, expected: goldenExpected }));

  if (mode === "editor") {
    await page.evaluate(() => {
      const gs = window._gameScene;
      if (!gs._editorPlaytestPaused) gs._levelEditor._toggleEditorPlaytestPause();
    });
    await page.waitForTimeout(100);
    const popup3033 = await openTriggerPopup(page, 3033);
    const popup3032 = await openTriggerPopup(page, 3032, 518);
    check(`[${mode}] Keyframe Animation and Keyframe Point popups show their fields`,
      popup3033.title === "Keyframe Animation" &&
      ["Animation Group", "Target Group", "Parent Group", "Time Mod", "Pos X Mod", "Pos Y Mod", "Rotation Mod", "Scale X Mod", "Scale Y Mod", "Timeline", "OK"].every(label => popup3033.labels?.includes(label)) &&
      popup3033.allInside && popup3032.title === "Keyframe Point" &&
      ["Order", "Duration", "Easing", "Ease Rate", "Time Mode 0T/1E/2D", "Ref Only", "Curve", "Close Loop", "Preview Art", "Preview Group", "X360", "CW 0/1/2 CCW", "Spawn Group", "Spawn Delay", "OK"].every(label => popup3032.labels?.includes(label)) &&
      popup3032.allInside,
      JSON.stringify({ popup3033, popup3032 }));
    await page.evaluate(() => window._gameScene._levelEditor._closeEditorObjectOptionsPopup());
    const live = await page.evaluate(() => {
      const gs = window._gameScene;
      const lv = gs._level;
      const ed = gs._levelEditor;
      const rawObjs = window.levelObjects || [];
      const raw3033 = rawObjs.find(o => o && String(o.id) === "3033");
      const rawPoint = rawObjs.find(o => o && String(o.id) === "3032" && String(o._raw?.[374] ?? o._raw?.["374"] ?? "0") === "4");
      const trig = lv._keyframeTriggers.find(t => t.animationGroup === 518);
      const point = lv._keyframePoints.find(p => p.uid === rawPoint?._eeObjectId) || lv._keyframePoints.find(p => p.orderIndex === 4);
      const out = {};
      ed._setEditorTriggerRawNumber(raw3033, 520, 0.5, true);
      out.timeMod = { raw: raw3033?._raw?.[520], parsed: trig?.timeMod };
      ed._setEditorTriggerRawNumber(raw3033, 520, 1, true);
      ed._setEditorTriggerRawNumber(rawPoint, 10, 2.25, true);
      out.duration = { raw: rawPoint?._raw?.[10], parsed: point?.duration };
      ed._setEditorTriggerRawNumber(rawPoint, 10, 0.5, true);
      ed._setEditorTriggerTargetGroup(raw3033, 514);
      out.target = { raw: raw3033?._raw?.[51], parsed: trig?.targetGroup };
      ed._setEditorTriggerTargetGroup(raw3033, 0);
      ed._setEditorTriggerSpawnTriggered(raw3033, false);
      out.spawnOff = trig?.spawnTriggered;
      ed._setEditorTriggerSpawnTriggered(raw3033, true);
      out.spawnOn = trig?.spawnTriggered;
      ed._setEditorTriggerBool(rawPoint, 378, false);
      out.curveOff = point?.curve;
      ed._setEditorTriggerBool(rawPoint, 378, true);
      out.curveOn = point?.curve;
      return out;
    });
    check(`[${mode}] keyframe popup edits update parsed triggers live`,
      live.timeMod?.raw === "0.5" && live.timeMod?.parsed === 0.5 &&
      live.duration?.raw === "2.25" && live.duration?.parsed === 2.25 &&
      live.target?.parsed === 514 && live.spawnOff === false && live.spawnOn === true &&
      live.curveOff === false && live.curveOn === true,
      JSON.stringify(live));
    const timelineOpen = await page.evaluate(() => {
      const gs = window._gameScene;
      const ed = gs._levelEditor;
      const raw3033 = (window.levelObjects || []).find(o => o && String(o.id) === "3033");
      ed._openEditorKeyframeTimelinePanel(raw3033);
      const initial = ed._keyframeTimelineGetState();
      ed._keyframeTimelineSetTime(1.0);
      const scrub = ed._keyframeTimelineGetState();
      ed._keyframeTimelineSetTime(0);
      ed._keyframeTimelineSelect(2);
      const beforeState = ed._keyframeTimelineGetState();
      const beforeOrders = beforeState.points.map(p => p.orderIndex).join(",");
      const beforeUids = beforeState.points.map(p => p.uid).join(",");
      const beforeX2 = beforeState.points[2].x;
      const beforeX3 = beforeState.points[3].x;
      const movedUp = ed._keyframeTimelineMove(1);
      const afterMove = ed._keyframeTimelineGetState();
      const movedBack = ed._keyframeTimelineMove(-1);
      const afterBack = ed._keyframeTimelineGetState();
      const afterBackOrders = afterBack.points.map(p => p.orderIndex).join(",");
      const afterBackUids = afterBack.points.map(p => p.uid).join(",");
      const afterMoveUids = afterMove.points.map(p => p.uid).join(",");
      const afterMoveX2 = afterMove.points[2].x;
      const afterMoveSelected = afterMove.selectedIndex;
      const auto = ed._keyframeTimelineAutoGroup();
      const afterAuto = ed._keyframeTimelineGetState();
      const rawPoints = (window.levelObjects || []).filter(o => o && String(o.id) === "3032");
      const autoRaw = rawPoints.map(o => ({
        order: String(o._raw?.[374] ?? ""), anim: String(o._raw?.[373] ?? ""),
        g57: String(o._raw?.[57] ?? ""), g51: String(o._raw?.[51] ?? "")
      }));
      const autoParsed = (gs._level._keyframePoints || []).map(p => ({ order: p.orderIndex, anim: p.animId, groups: p.groups || [], groupId: p.groupId }));
      return {
        initial, scrub, beforeOrders, beforeUids, beforeX2, beforeX3, movedUp, afterMoveUids, afterMoveX2, afterMoveSelected,
        movedBack, afterBackOrders, afterBackUids, auto, afterAutoCount: afterAuto.pointCount, autoRaw, autoParsed,
        help: initial.help, previewSamples: initial.previewSampleCount
      };
    });
    const initialOk = timelineOpen.initial?.title === "Keyframe Timeline" && timelineOpen.initial?.pointCount === 10 &&
      Math.abs(timelineOpen.initial?.totalDuration - 4.5) < 1e-6 && timelineOpen.previewSamples > 32 &&
      timelineOpen.initial?.help?.includes("57") && timelineOpen.initial?.help?.includes("373") && timelineOpen.initial?.help?.includes("374");
    const scrubOk = timelineOpen.scrub?.time === 1 && timelineOpen.scrub?.selectedIndex === 0 &&
      timelineOpen.initial.points.every((p, i) => p.orderIndex === i);
    const moveOk = timelineOpen.movedUp === true && timelineOpen.movedBack === true &&
      timelineOpen.beforeOrders === "0,1,2,3,4,5,6,7,8,9" &&
      timelineOpen.beforeUids !== timelineOpen.afterMoveUids &&
      timelineOpen.afterMoveSelected === 3 && timelineOpen.afterMoveX2 === timelineOpen.beforeX3 &&
      timelineOpen.afterBackOrders === timelineOpen.beforeOrders && timelineOpen.afterBackUids === timelineOpen.beforeUids;
    const autoOk = timelineOpen.auto?.count === 10 && timelineOpen.autoRaw?.length === 10 &&
      timelineOpen.autoRaw.every((o, i) => o.order === String(i) && o.g57 === (i === 0 ? "518" : "") && o.anim === timelineOpen.autoRaw[0].anim && o.g51 === "514") &&
      timelineOpen.autoParsed?.length === 10 && timelineOpen.autoParsed.every((p, i) => p.order === i && p.anim === timelineOpen.autoParsed[0].anim && p.groupId === 514) &&
      timelineOpen.autoParsed[0].groups.includes(518);
    check(`[${mode}] Keyframe Timeline panel scrubs, reorders and auto-groups points with help text`,
      initialOk && scrubOk && moveOk && autoOk, JSON.stringify({ timelineOpen, initialOk, scrubOk, moveOk, autoOk }));

    const addDelete = await page.evaluate(() => {
      const gs = window._gameScene;
      const ed = gs._levelEditor;
      const lv = gs._level;
      const beforeCount = ed._keyframeTimelineGetState()?.pointCount;
      const added = ed._keyframeTimelineAddPoint();
      const afterAddState = ed._keyframeTimelineGetState();
      const newRaw = (window.levelObjects || []).filter(o => o && String(o.id) === "3032").map(o => ({
        order: String(o._raw?.[374] ?? ""), anim: String(o._raw?.[373] ?? ""), x: o.x, g51: String(o._raw?.[51] ?? "")
      }));
      const addedPointCount = (lv._keyframePoints || []).length;
      const pageForwardAtEnd = ed._keyframeTimelineSetPage(1);
      const pageBack = ed._keyframeTimelineSetPage(-1);
      const afterPageBack = ed._keyframeTimelineGetState();
      const pageForward = ed._keyframeTimelineSetPage(1);
      const afterPageForward = ed._keyframeTimelineGetState();
      const deleted = ed._keyframeTimelineDeletePoint();
      const afterDeleteState = ed._keyframeTimelineGetState();
      const afterDeleteAnimCount = (lv._keyframePoints || []).filter(p => p.animId === 0).length;
      ed._keyframeTimelineSetTime(0);
      ed._keyframeTimelineTogglePlay();
      return {
        beforeCount, added, afterAddState, newRaw, addedPointCount,
        pageForwardAtEnd, pageBack, afterPageBack, pageForward, afterPageForward,
        deleted, afterDeleteState, afterDeleteAnimCount
      };
    });
    await page.waitForTimeout(180);
    const playState = await page.evaluate(() => {
      const ed = window._gameScene._levelEditor;
      const state = ed._keyframeTimelineGetState();
      const playing = state?.playing;
      ed._keyframeTimelineTogglePlay();
      return { time: state?.time, playing, total: state?.totalDuration };
    });
    check(`[${mode}] Keyframe Timeline adds, deletes and plays points`,
      addDelete.beforeCount === 10 && addDelete.added === true && addDelete.afterAddState?.pointCount === 11 &&
      addDelete.afterAddState?.selectedIndex === 10 && addDelete.afterAddState.points[10]?.orderIndex === 10 &&
      addDelete.addDeletePointCheck === undefined && addDelete.newRaw.length === 11 && addDelete.newRaw.some(r => r.order === "10" && r.x) &&
      addDelete.addedPointCount === 11 && addDelete.pageForwardAtEnd === false && addDelete.pageBack === true &&
      addDelete.afterPageBack?.page === 0 && addDelete.afterPageBack?.selectedIndex === 0 &&
      addDelete.pageForward === true && addDelete.afterPageForward?.page === 1 && addDelete.afterPageForward?.selectedIndex === 10 &&
      addDelete.deleted === true && addDelete.afterDeleteState?.pointCount === 10 &&
      addDelete.afterDeleteAnimCount === 10 &&
      playState.playing === true && playState.time > 0.05 && playState.time < playState.total,
      JSON.stringify({ addDelete, playState }));
    await page.evaluate(() => {
      const gs = window._gameScene;
      gs._levelEditor._closeEditorObjectOptionsPopup();
      if (gs._editorPlaytestPaused) gs._levelEditor._toggleEditorPlaytestPause();
    });
  }
}

async function runKeyframeGameplayChecks(page, mode, shotsDir) {
  const raw = decodeLevelFile();
  const base = mode === "editor" ? stripStartPositions(raw) : raw;
  const parts = base.split(";").filter(Boolean);
  parts.push("1,1,2,17750,3,520,57,9200,21,1,20,0,24,0,25,0,32,1,61,0");
  parts.push(triggerString(3032, 17700, 550, { 373: 9101, 374: 0, 51: 9200, 378: 0, 379: 0, 380: 1, 10: 2, 30: 0, 85: 2, 57: 9101 }));
  parts.push(triggerString(3032, 17800, 500, { 373: 9101, 374: 1, 51: 9200, 378: 0, 379: 0, 380: 1, 10: 2, 30: 0, 85: 2 }));
  parts.push(triggerString(3033, 17400, 550, { 76: 9101, 51: 9200, 520: 1, 521: 1, 545: 1, 522: 1, 523: 1, 546: 1 }));
  await launchLevel(page, encodeLevelRaw(`${parts.join(";")};`), mode);

  const init = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const cols = lv._getUniqueGroupColliders(9200);
    const sprites = lv._getUniqueGroupSprites(9200);
    return {
      colCount: cols.length,
      spriteCount: sprites.length,
      cols: cols.map(c => ({ x: c.x, y: c.y, baseX: c._baseX, baseY: c._baseY, sec: c._eeCollisionSectionIndex }))
    };
  });
  check(`[${mode}] synthetic gameplay keyframe target has a real collider group`,
    init.colCount > 0 && init.spriteCount > 0, JSON.stringify(init));

  await teleport(page, 35600, 1000, 900);
  const mid = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const anim = (lv._activeKeyframeAnimations || [])[0] || null;
    const kf = lv._groupKeyframeTransforms?.[9200] || null;
    const cols = lv._getUniqueGroupColliders(9200);
    return {
      animCount: (lv._activeKeyframeAnimations || []).length,
      targetGroup: anim?.targetGroup,
      elapsed: anim?.elapsed,
      total: anim?.timeline?.totalDuration,
      done: anim?.done,
      kf: kf ? { dx: kf.dx, dy: kf.dy } : null,
      cols: cols.map(c => ({ x: c.x, y: c.y, baseX: c._baseX, baseY: c._baseY, sec: c._eeCollisionSectionIndex }))
    };
  });
  const midColsOk = !!mid.kf && mid.cols.length === init.cols.length && mid.cols.every((c, i) =>
    Math.abs((c.x - init.cols[i].x) - mid.kf.dx) < 0.05 && Math.abs((c.y - init.cols[i].y) + mid.kf.dy) < 0.05);
  check(`[${mode}] keyframe animation moves target colliders`,
    mid.animCount === 1 && mid.targetGroup === 9200 && Math.abs(mid.total - 2) < 1e-6 &&
    mid.elapsed > 0.4 && mid.elapsed < 1.7 && mid.done === false && !!mid.kf && mid.kf.dx > 20 && mid.kf.dy > 10 && midColsOk,
    JSON.stringify({ mid, init, midColsOk }));

  let pause = null;
  if (mode === "editor") {
    await page.evaluate(() => window._gameScene._levelEditor._toggleEditorPlaytestPause());
    await page.waitForTimeout(120);
    const p1 = await page.evaluate(() => {
      const lv = window._gameScene._level;
      const anim = (lv._activeKeyframeAnimations || [])[0] || null;
      const kf = lv._groupKeyframeTransforms?.[9200] || null;
      const col = lv._getUniqueGroupColliders(9200)[0] || null;
      return { elapsed: anim?.elapsed, dx: kf?.dx, colX: col?.x, paused: window._gameScene._editorPlaytestPaused };
    });
    await page.waitForTimeout(320);
    const p2 = await page.evaluate(() => {
      const lv = window._gameScene._level;
      const anim = (lv._activeKeyframeAnimations || [])[0] || null;
      const kf = lv._groupKeyframeTransforms?.[9200] || null;
      const col = lv._getUniqueGroupColliders(9200)[0] || null;
      return { elapsed: anim?.elapsed, dx: kf?.dx, colX: col?.x, paused: window._gameScene._editorPlaytestPaused };
    });
    await page.evaluate(() => window._gameScene._levelEditor._toggleEditorPlaytestPause());
    await page.waitForTimeout(350);
    const p3 = await page.evaluate(() => {
      const lv = window._gameScene._level;
      const anim = (lv._activeKeyframeAnimations || [])[0] || null;
      const kf = lv._groupKeyframeTransforms?.[9200] || null;
      const col = lv._getUniqueGroupColliders(9200)[0] || null;
      return { elapsed: anim?.elapsed, dx: kf?.dx, colX: col?.x, paused: window._gameScene._editorPlaytestPaused };
    });
    pause = { p1, p2, p3 };
    const held = Math.abs(p1.elapsed - p2.elapsed) < 1e-6 && Math.abs(p1.dx - p2.dx) < 1e-6 && Math.abs(p1.colX - p2.colX) < 1e-6;
    const resumed = p3.elapsed > p2.elapsed + 0.15 && p3.dx > p2.dx + 0.5 && p3.paused === false;
    check(`[${mode}] keyframe animation freezes while playtest is paused and resumes`, held && resumed && p1.paused === true && p2.paused === true, JSON.stringify({ pause, held, resumed }));
  }

  await page.waitForTimeout(1700);
  const end = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const anim = (lv._activeKeyframeAnimations || [])[0] || null;
    const kf = lv._groupKeyframeTransforms?.[9200] || null;
    const cols = lv._getUniqueGroupColliders(9200);
    const outCols = cols.map(c => {
      const nearby = lv.getNearbySectionObjects(c.x);
      return {
        x: c.x, y: c.y, baseX: c._baseX, baseY: c._baseY, sec: c._eeCollisionSectionIndex,
        expectedSec: Math.max(0, Math.floor(c.x / 400)), inSection: nearby.includes(c)
      };
    });
    return {
      elapsed: anim?.elapsed,
      total: anim?.timeline?.totalDuration,
      done: anim?.done,
      settled: lv._keyframeAnimationsSettled === true,
      kf: kf ? { dx: kf.dx, dy: kf.dy } : null,
      cols: outCols
    };
  });
  const endColsOk = !!end.kf && end.cols.length === init.cols.length && end.cols.every((c, i) =>
    Math.abs((c.x - init.cols[i].x) - end.kf.dx) < 0.05 && Math.abs((c.y - init.cols[i].y) + end.kf.dy) < 0.05 &&
    c.sec === c.expectedSec && c.inSection);
  check(`[${mode}] keyframe animation ends on target colliders and refreshes collision sections`,
    end.done === true && Math.abs(end.elapsed - 2) < 1e-6 && Math.abs(end.kf?.dx - 200) < 1e-4 && Math.abs(end.kf?.dy - 100) < 1e-4 &&
    endColsOk && end.cols.some((c, i) => c.sec !== init.cols[i].sec),
    JSON.stringify({ end, init, endColsOk }));

  const settledCalls = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const original = lv._applyGroupTransforms.bind(lv);
    let calls = 0;
    lv._applyGroupTransforms = (groups) => { calls++; return original(groups); };
    for (let i = 0; i < 8; i++) lv.stepKeyframeAnimations(0.016);
    lv._applyGroupTransforms = original;
    return { calls, settled: lv._keyframeAnimationsSettled === true };
  });
  check(`[${mode}] finished keyframe animation does no extra group refresh work`,
    settledCalls.calls === 0 && settledCalls.settled === true, JSON.stringify(settledCalls));

  if (mode === "normal") {
    await page.evaluate(() => window._gameScene._restartLevel());
  } else {
    await page.evaluate(() => window._gameScene._levelEditor._stopEditorPlaytest());
  }
  await page.waitForTimeout(200);
  const stopped = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const cols = lv._getUniqueGroupColliders(9200);
    return {
      animCount: (lv._activeKeyframeAnimations || []).length,
      kfKeys: Object.keys(lv._groupKeyframeTransforms || {}).length,
      cols: cols.map(c => ({ x: c.x, y: c.y }))
    };
  });
  const restored = stopped.cols.length === init.cols.length && stopped.cols.every((c, i) =>
    Math.abs(c.x - init.cols[i].x) < 0.5 && Math.abs(c.y - init.cols[i].y) < 0.5);
  if (mode === "editor") {
    await page.evaluate(() => window._gameScene._levelEditor._startEditorPlaytest());
    await page.waitForTimeout(250);
  }
  await teleport(page, 35600, 1000, 700);
  const retrigger = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const anim = (lv._activeKeyframeAnimations || [])[0] || null;
    const kf = lv._groupKeyframeTransforms?.[9200] || null;
    return {
      animCount: (lv._activeKeyframeAnimations || []).length,
      elapsed: anim?.elapsed,
      done: anim?.done,
      dx: kf?.dx,
      dy: kf?.dy
    };
  });
  check(`[${mode}] keyframe collider animation resets on ${mode === "editor" ? "playtest stop" : "restart"} and runs again`,
    stopped.animCount === 0 && stopped.kfKeys === 0 && restored &&
    retrigger.animCount === 1 && retrigger.elapsed > 0.1 && retrigger.done === false && Math.hypot(retrigger.dx || 0, retrigger.dy || 0) > 10,
    JSON.stringify({ stopped, init, restored, retrigger }));

  if (mode === "normal") {
    const perf = await page.evaluate(() => {
      const lv = window._gameScene._level;
      const pts = (lv._keyframePoints || []).filter(p => p.animId === 0).sort((a, b) => a.orderIndex - b.orderIndex);
      const trig = (lv._keyframeTriggers || []).find(t => t.animationGroup === 518) || lv._keyframeTriggers?.[0] || {};
      const buildRuns = 200;
      let t0 = performance.now();
      let tl = null;
      for (let i = 0; i < buildRuns; i++) tl = lv._buildKeyframeTimeline(pts, trig);
      const buildMsAvg = (performance.now() - t0) / buildRuns;
      const total = tl.totalDuration || 0;
      const sampleRuns = 20000;
      t0 = performance.now();
      let pose = null;
      for (let i = 0; i < sampleRuns; i++) pose = lv._sampleKeyframeTimeline(tl, ((i % 450) / 100) * (total / 4.5));
      const sampleUsAvg = ((performance.now() - t0) * 1000) / sampleRuns;
      const savedActive = lv._activeKeyframeAnimations;
      const savedTransforms = lv._groupKeyframeTransforms;
      const savedSettled = lv._keyframeAnimationsSettled;
      const active = [];
      for (let i = 0; i < 30; i++) {
        active.push({ trig: { uid: i + 1 }, animationGroup: 518, animationId: 0, targetGroup: 9200, parentGroup: 0, timeline: { ...tl, loop: true }, elapsed: i * 0.01, done: false, pose: null, spawned: new Set() });
      }
      lv._activeKeyframeAnimations = active;
      lv._groupKeyframeTransforms = {};
      lv._keyframeAnimationsSettled = false;
      const frameRuns = 60;
      t0 = performance.now();
      for (let i = 0; i < frameRuns; i++) lv.stepKeyframeAnimations(1 / 60);
      const activeStepMsAvg = (performance.now() - t0) / frameRuns;
      for (const anim of active) { anim.elapsed = total; anim.done = true; }
      lv.stepKeyframeAnimations(0.016);
      const settledFlag = lv._keyframeAnimationsSettled === true;
      const settledRuns = 5000;
      t0 = performance.now();
      for (let i = 0; i < settledRuns; i++) lv.stepKeyframeAnimations(1 / 60);
      const settledStepUsAvg = ((performance.now() - t0) * 1000) / settledRuns;
      lv._activeKeyframeAnimations = savedActive;
      lv._groupKeyframeTransforms = savedTransforms;
      lv._keyframeAnimationsSettled = savedSettled;
      lv.resetKeyframeTriggers();
      return {
        points: pts.length, total, buildMsAvg, sampleUsAvg, activeAnims: 30, frameRuns,
        activeStepMsAvg, settledFlag, settledStepUsAvg, poseDx: pose?.dx
      };
    });
    console.log(`KEYFRAME_PERF ${JSON.stringify(perf)}`);
    check(`[${mode}] keyframe performance benchmark reports finite timings`,
      Number.isFinite(perf.buildMsAvg) && perf.buildMsAvg > 0 && perf.buildMsAvg < 500 &&
      Number.isFinite(perf.sampleUsAvg) && perf.sampleUsAvg > 0 && perf.sampleUsAvg < 1000 &&
      Number.isFinite(perf.activeStepMsAvg) && perf.activeStepMsAvg > 0 && perf.activeStepMsAvg < 500 &&
      perf.settledFlag === true && Number.isFinite(perf.settledStepUsAvg) && perf.settledStepUsAvg < 100,
      JSON.stringify(perf));
  }
  if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `keyframe_gameplay_${mode}.png`) });
}

function keyframeBlock(x, y, group) {
  return `1,1,2,${x},3,${y},57,${group},21,1,20,0,24,0,25,0,32,1,61,0`;
}

function stripRawObjectIds(raw, ids) {
  return raw.split(";").filter(part => {
    const match = /^1,(\d+),/.exec(part);
    return !(match && ids.has(Number(match[1])));
  }).join(";");
}

async function placePlayerForContact(page, x, y) {
  await page.evaluate(({ x, y }) => {
    Object.defineProperty(window, "noClip", { configurable: true, writable: true, value: false });
    const gs = window._gameScene;
    const state = gs._state;
    gs._playerWorldX = x;
    state.y = y;
    state.lastY = y;
    state.yVelocity = 0;
    state.onGround = true;
    state.onCeiling = false;
    state.isDead = false;
    state.isJumping = false;
    state.canJump = true;
    state.queuedHold = false;
    state.upKeyDown = false;
    state.diedThisFrame = false;
    if (gs._player) {
      gs._player.p.isDead = false;
      gs._player._lastCollisionWorldX = x;
      gs._player._lastCollisionWorldY = y;
      gs._player._prevSlopeObj = null;
      gs._player._slopeRiding = false;
      gs._player._slopeExitGrace = 0;
    }
  }, { x, y });
}

async function readContactState(page, animGroup, group) {
  return page.evaluate(({ animGroup, group }) => {
    const gs = window._gameScene;
    const lv = gs._level;
    const anim = (lv._activeKeyframeAnimations || []).find(a => a && a.animationGroup === animGroup) || null;
    const cols = lv._getUniqueGroupColliders(group);
    const col = cols[0] || null;
    const kf = lv._groupKeyframeTransforms?.[group] || null;
    return {
      animCount: (lv._activeKeyframeAnimations || []).length,
      elapsed: anim ? anim.elapsed : null,
      total: anim?.timeline?.totalDuration ?? null,
      done: anim ? anim.done : null,
      targetGroup: anim?.targetGroup ?? null,
      kf: kf ? { dx: kf.dx, dy: kf.dy } : null,
      colCount: cols.length,
      colX: col?.x ?? null,
      colY: col?.y ?? null,
      playerX: gs._playerWorldX,
      playerY: gs._state.y,
      onGround: !!gs._state.onGround,
      dead: !!gs._state.isDead,
      editorActive: !!gs._editorPlaytestActive
    };
  }, { animGroup, group });
}

async function runKeyframeContactChecks(page, mode, shotsDir) {
  const raw = decodeLevelFile();
  const base = stripRawObjectIds(mode === "editor" ? stripStartPositions(raw) : raw, new Set([1935, 3032, 3033]));
  const parts = base.split(";").filter(Boolean);
  for (let rx = 17650; rx <= 18350; rx += 15) parts.push(keyframeBlock(rx, 4000, 9201));
  parts.push(triggerString(3032, 17670, 4000, { 373: 9202, 374: 0, 51: 9201, 378: 0, 379: 0, 380: 1, 10: 0.9, 30: 0, 85: 2, 57: 9202 }));
  parts.push(triggerString(3032, 17670, 4060, { 373: 9202, 374: 1, 51: 9201, 378: 0, 379: 0, 380: 1, 10: 0.9, 30: 0, 85: 2 }));
  parts.push(triggerString(3033, 17668, 4000, { 76: 9202, 51: 9201, 520: 1, 521: 1, 545: 1, 522: 1, 523: 1, 546: 1 }));
  for (let rx = 19950; rx <= 20550; rx += 15) parts.push(keyframeBlock(rx, 4000, 9204));
  parts.push(keyframeBlock(20250, 4067.5, 9203));
  parts.push(triggerString(3032, 20010, 4067.5, { 373: 9206, 374: 0, 51: 9203, 378: 0, 379: 0, 380: 1, 10: 1.2, 30: 0, 85: 2, 57: 9206 }));
  parts.push(triggerString(3032, 20010, 4015, { 373: 9206, 374: 1, 51: 9203, 378: 0, 379: 0, 380: 1, 10: 1.2, 30: 0, 85: 2 }));
  parts.push(triggerString(3033, 20000, 4000, { 76: 9206, 51: 9203, 520: 1, 521: 1, 545: 1, 522: 1, 523: 1, 546: 1 }));
  await launchLevel(page, encodeLevelRaw(`${parts.join(";")};`), mode);

  const init = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const aCols = lv._getUniqueGroupColliders(9201);
    const bCols = lv._getUniqueGroupColliders(9204);
    const blockCols = lv._getUniqueGroupColliders(9203);
    return {
      aCount: aCols.length,
      aY: aCols[0]?.y ?? null,
      bCount: bCols.length,
      bY: bCols[0]?.y ?? null,
      block: blockCols[0] ? { x: blockCols[0].x, y: blockCols[0].y } : null
    };
  });

  await placePlayerForContact(page, 35340, 8060);
  const waitAnimElapsed = async (animGroup, minElapsed) => {
    await page.waitForFunction(({ animGroup, minElapsed }) => {
      const lv = window._gameScene?._level;
      const anim = (lv?._activeKeyframeAnimations || []).find(a => a && a.animationGroup === animGroup);
      return !!anim && anim.elapsed >= minElapsed;
    }, { animGroup, minElapsed }, { timeout: 8000 });
  };
  await waitAnimElapsed(9202, 0.2);
  const a1 = await readContactState(page, 9202, 9201);
  await waitAnimElapsed(9202, 0.55);
  const a2 = await readContactState(page, 9202, 9201);
  await page.waitForFunction(({ animGroup }) => {
    const lv = window._gameScene?._level;
    const anim = (lv?._activeKeyframeAnimations || []).find(a => a && a.animationGroup === animGroup);
    return !!anim && anim.done === true;
  }, { animGroup: 9202 }, { timeout: 8000 });
  await page.waitForTimeout(120);
  const a3 = await readContactState(page, 9202, 9201);

  const initStandingY = init.aY + 60;
  const a1Ok = a1.done === false && a1.elapsed >= 0.15 && a1.elapsed <= 0.5 && a1.targetGroup === 9201 &&
    !!a1.kf && a1.kf.dy < -5 && a1.kf.dy > -70 &&
    Math.abs((a1.colY - init.aY) + a1.kf.dy) < 0.75 &&
    Math.abs(a1.playerY - (a1.colY + 60)) < 4 && a1.onGround === true && a1.dead === false &&
    a1.playerX > 35340 + 30;
  const a2Ok = a2.done === false && a2.elapsed >= 0.5 && a2.elapsed <= 0.85 && !!a2.kf && a2.kf.dy < -50 &&
    Math.abs((a2.colY - init.aY) + a2.kf.dy) < 0.75 &&
    Math.abs(a2.playerY - (a2.colY + 60)) < 4 && a2.onGround === true && a2.dead === false &&
    a2.playerY > a1.playerY + 15 && a2.playerX > a1.playerX + 20;
  const a3Ok = a3.done === true && !!a3.kf && Math.abs(a3.kf.dy + 120) < 0.01 &&
    Math.abs((a3.colY - init.aY) - 120) < 0.75 &&
    Math.abs(a3.playerY - (a3.colY + 60)) < 4 && a3.onGround === true && a3.dead === false &&
    Math.abs(a3.playerY - initStandingY - 120) < 4;
  check(`[${mode}] player rides a keyframe-moved collider`,
    init.aCount > 0 && init.aY === 8000 && a1Ok && a2Ok && a3Ok,
    JSON.stringify({ init, a1, a2, a3, a1Ok, a2Ok, a3Ok }));

  await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    window.__kfDeath = null;
    if (!lv.__kfDeathHooked) {
      const orig = typeof lv.triggerOnDeath === "function" ? lv.triggerOnDeath.bind(lv) : null;
      lv.__kfDeathHooked = true;
      lv.triggerOnDeath = function (...args) {
        try {
          const anim = (lv._activeKeyframeAnimations || []).find(a => a && a.animationGroup === 9206) || null;
          const cols = lv._getUniqueGroupColliders(9203);
          const col = cols[0] || null;
          const kf = lv._groupKeyframeTransforms?.[9203] || null;
          window.__kfDeath = {
            playerX: Number(gs._playerWorldX),
            playerY: Number(gs._state.y),
            isDead: !!gs._state.isDead,
            active: !!gs._editorPlaytestActive,
            elapsed: anim ? anim.elapsed : null,
            total: anim?.timeline?.totalDuration ?? null,
            done: anim ? anim.done : null,
            targetGroup: anim?.targetGroup ?? null,
            kf: kf ? { dx: kf.dx, dy: kf.dy } : null,
            col: col ? { x: col.x, y: col.y } : null,
            animCount: (lv._activeKeyframeAnimations || []).length
          };
        } catch (err) {
          window.__kfDeath = { error: String(err) };
        }
        if (orig) return orig(...args);
      };
    }
  });
  await placePlayerForContact(page, 40000, 8060);
  await page.waitForFunction(() => !!window.__kfDeath, null, { timeout: 8000 }).catch(() => null);
  const death = await page.evaluate(() => window.__kfDeath);
  await page.waitForTimeout(80);
  const afterDeath = await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    const col = lv._getUniqueGroupColliders(9203)[0] || null;
    return {
      colY: col?.y ?? null,
      animCount: (lv._activeKeyframeAnimations || []).length,
      editorActive: !!gs._editorPlaytestActive,
      dead: !!gs._state.isDead
    };
  });
  const leftEdgeX = 40500 - 30;
  const deathOk = !!death && !death.error && death.isDead === true && death.targetGroup === 9203 &&
    Number.isFinite(death.elapsed) && Math.abs(death.total - 1.2) < 1e-6 &&
    death.elapsed > 0.55 && death.elapsed < death.total - 0.05 && death.done === false &&
    !!death.kf && Math.abs(death.kf.dx) < 1e-6 && death.kf.dy > 40 && death.kf.dy < 100 &&
    !!death.col && Math.abs(death.col.x - 40500) < 0.05 && !!init.block &&
    Math.abs((death.col.y - init.block.y) + death.kf.dy) < 0.75 &&
    death.col.y < init.block.y - 25 && death.col.y > 8030.5 &&
    Math.abs(death.playerX - (leftEdgeX - 9)) < 18 &&
    Math.abs(death.playerY - 8060) < 5 &&
    init.bCount > 0 && init.block.y - 30 > 8060 + 9 + 5 &&
    (mode !== "editor" || (death.active === true && afterDeath.editorActive === false && afterDeath.animCount === 0 && Math.abs(afterDeath.colY - init.block.y) < 0.5));
  check(`[${mode}] player dies on contact with a block dropped by keyframes while it moves`,
    deathOk, JSON.stringify({ init, death, afterDeath, leftEdgeX, deathOk }));
}

async function runKeyframeCameraGuideChecks(page, mode, shotsDir) {
  const raw = decodeLevelFile();
  const base = stripRawObjectIds(mode === "editor" ? stripStartPositions(raw) : raw, new Set([1913, 1914, 2015, 2062, 1935, 3032, 3033]));
  const parts = base.split(";").filter(Boolean);
  parts.push(triggerString(2016, 17750, 1000, { 57: 9300 }));
  parts.push(triggerString(1914, 17790, 1000, { 71: 9300 }));
  parts.push(triggerString(3032, 17890, 1000, { 373: 9301, 374: 0, 51: 9300, 378: 0, 379: 0, 380: 1, 10: 1, 30: 0, 85: 2, 57: 9301 }));
  parts.push(triggerString(3032, 17965, 960, { 373: 9301, 374: 1, 51: 9300, 378: 0, 379: 0, 380: 1, 10: 1, 30: 0, 85: 2 }));
  parts.push(triggerString(3033, 17890, 1000, { 76: 9301, 51: 9300, 520: 1, 521: 1, 545: 1, 522: 1, 523: 1, 546: 1 }));
  await launchLevel(page, encodeLevelRaw(`${parts.join(";")};`), mode);

  await page.evaluate(() => {
    const gs = window._gameScene;
    const x = 35600;
    gs._playerWorldX = x;
    gs._state.y = 7000;
    gs._state.lastY = 7000;
    gs._state.yVelocity = 0;
    gs._state.onGround = false;
    if (gs._player) {
      gs._player._lastCollisionWorldX = x;
      gs._player._lastCollisionWorldY = 7000;
    }
  });
  const readCamState = () => page.evaluate(({ animGroup, group }) => {
    const gs = window._gameScene;
    const lv = gs._level;
    const anim = (lv._activeKeyframeAnimations || []).find(a => a && a.animationGroup === animGroup) || null;
    const rawGuide = lv._cameraGuides?.[group] || null;
    const center = lv._getCameraGroupCenter ? lv._getCameraGroupCenter(group) : null;
    const kf = lv._groupKeyframeTransforms?.[group] || null;
    const sw = typeof screenWidth === "number" ? screenWidth : 1138;
    const sh = typeof screenHeight === "number" ? screenHeight : 640;
    return {
      animCount: (lv._activeKeyframeAnimations || []).length,
      elapsed: anim ? anim.elapsed : null,
      total: anim?.timeline?.totalDuration ?? null,
      done: anim ? anim.done : null,
      targetGroup: anim?.targetGroup ?? null,
      kf: kf ? { dx: kf.dx, dy: kf.dy } : null,
      guideRaw: rawGuide ? { x: rawGuide.x, baseY: rawGuide.baseY, groups: rawGuide.groups || null } : null,
      center: center ? { x: center.x, baseY: center.baseY } : null,
      camX: gs._cameraX,
      camY: gs._cameraY,
      screenW: sw,
      screenH: sh,
      staticX: !!gs._camStaticX,
      staticY: !!gs._camStaticY,
      playerX: gs._playerWorldX
    };
  }, { animGroup: 9301, group: 9300 });
  const centered = (s) => {
    if (!s || !s.center) return false;
    const yWorld = mode === "editor" ? (s.camY + s.screenH / 2) : (s.screenH / 2 - s.camY);
    return Math.abs((s.camX + s.screenW / 2) - s.center.x) < 2 &&
      Math.abs(yWorld - s.center.baseY) < 2;
  };

  await page.waitForFunction(({ mode }) => {
    const gs = window._gameScene;
    const lv = gs?._level;
    if (!gs || !lv) return false;
    const center = lv._getCameraGroupCenter?.(9300);
    if (!center) return false;
    const sw = typeof screenWidth === "number" ? screenWidth : 1138;
    const sh = typeof screenHeight === "number" ? screenHeight : 640;
    const yWorld = mode === "editor" ? (gs._cameraY + sh / 2) : (sh / 2 - gs._cameraY);
    const anim = (lv._activeKeyframeAnimations || []).find(a => a && a.animationGroup === 9301);
    return !!gs._camStaticX && !!gs._camStaticY && !anim &&
      Math.abs((gs._cameraX + sw / 2) - center.x) < 2 &&
      Math.abs(yWorld - center.baseY) < 2;
  }, { mode }, { timeout: 5000 });
  const baseline = await readCamState();
  await page.waitForFunction(() => {
    const lv = window._gameScene?._level;
    const anim = (lv?._activeKeyframeAnimations || []).find(a => a && a.animationGroup === 9301);
    return !!anim && anim.elapsed >= 0.35 && anim.done === false;
  }, null, { timeout: 5000 });
  const mid = await readCamState();
  await page.waitForFunction(() => {
    const lv = window._gameScene?._level;
    const anim = (lv?._activeKeyframeAnimations || []).find(a => a && a.animationGroup === 9301);
    return !!anim && anim.done === true;
  }, null, { timeout: 5000 });
  await page.waitForTimeout(120);
  const fin = await readCamState();

  const baseGuideOk = !!baseline.guideRaw && Math.abs(baseline.guideRaw.x - 35500) < 0.01 && Math.abs(baseline.guideRaw.baseY + 1540) < 0.01 &&
    Array.isArray(baseline.guideRaw.groups) && baseline.guideRaw.groups.includes(9300);
  const baseCenterOk = !!baseline.center && Math.abs(baseline.center.x - 35500) < 0.01 && Math.abs(baseline.center.baseY + 1540) < 0.01;
  const midKfOk = !!mid.kf && mid.kf.dx > 10 && mid.kf.dx < 140 && mid.kf.dy > 5 && mid.kf.dy < 75 &&
    !!mid.center && Math.abs(mid.center.x - (35500 + mid.kf.dx)) < 0.6 &&
    Math.abs(mid.center.baseY - (-1540 + mid.kf.dy)) < 0.6 && mid.done === false && mid.targetGroup === 9300;
  const finKfOk = fin.done === true && !!fin.kf && Math.abs(fin.kf.dx - 150) < 0.01 && Math.abs(fin.kf.dy - 80) < 0.01 &&
    !!fin.center && Math.abs(fin.center.x - 35650) < 0.01 && Math.abs(fin.center.baseY + 1460) < 0.01;
  const camShiftX = fin.camX - baseline.camX;
  const camShiftY = fin.camY - baseline.camY;
  const expectedCamShiftY = mode === "editor" ? 80 : -80;
  const camMoveOk = centered(baseline) && centered(mid) && centered(fin) &&
    Math.abs(camShiftX - 150) < 2 && Math.abs(camShiftY - expectedCamShiftY) < 2;
  const rawGuideStable = !!fin.guideRaw && Math.abs(fin.guideRaw.x - 35500) < 0.01 && Math.abs(fin.guideRaw.baseY + 1540) < 0.01;
  check(`[${mode}] keyframe-moved camera guide moves the static camera`,
    baseline.staticX && baseline.staticY && baseGuideOk && baseCenterOk && midKfOk && finKfOk && camMoveOk && rawGuideStable,
    JSON.stringify({ baseline, mid, fin, centered: [centered(baseline), centered(mid), centered(fin)], camShiftX, camShiftY, expectedCamShiftY }));
}

async function runKeyframeCameraGuideTransformChecks(page, mode, shotsDir) {
  const raw = decodeLevelFile();
  const STRIP = new Set([1913, 1914, 2015, 2062, 1935, 3032, 3033, 1346, 2067, 3006, 3007, 3008, 3009, 3010, 3011, 3012, 3013, 3014, 3015, 3024]);
  const base = stripRawObjectIds(mode === "editor" ? stripStartPositions(raw) : raw, STRIP);
  const parts = base.split(";").filter(Boolean);
  const specs = [
    { kind: "keyframe scale", baseX: 18000 },
    { kind: "keyframe rotation", baseX: 18600 },
    { kind: "scale trigger", baseX: 19200 },
    { kind: "rotate trigger", baseX: 19800 },
    { kind: "area move", baseX: 20400 }
  ];
  const rigs = specs.map((spec, i) => {
    const baseX = spec.baseX;
    return {
      ...spec,
      guideGroup: 9300 + i,
      pivotGroup: 9310 + i,
      animGroup: 9340 + i,
      guideX: baseX * 2,
      guideBaseY: 460 - 1000 * 2,
      pivotX: (baseX + 50) * 2,
      pivotBaseY: 460 - 1100 * 2,
      playerX: baseX * 2 + 100,
      fireX: baseX * 2 + 400
    };
  });
  const point = (rig, x, y, order, extra = {}) => triggerString(3032, x, y, {
    373: rig.animGroup, 374: order, 51: rig.guideGroup, 378: 0, 379: 0, 380: 1, 10: 1, 30: 0, 85: 2,
    ...(order === 0 ? { 57: rig.animGroup } : {}), ...extra
  });
  for (const rig of rigs) {
    const bx = rig.baseX;
    parts.push(triggerString(2016, bx, 1000, { 57: rig.guideGroup }));
    parts.push(triggerString(1914, bx + 40, 1000, { 71: rig.guideGroup }));
    parts.push(keyframeBlock(bx + 50, 1100, rig.pivotGroup));
    const kfTrig = { 76: rig.animGroup, 51: rig.guideGroup, 520: 1, 521: 1, 545: 1, 522: 1, 523: 1, 546: 1 };
    if (rig.kind === "keyframe scale" || rig.kind === "keyframe rotation") kfTrig[71] = rig.pivotGroup;
    parts.push(triggerString(3033, bx + 140, 1000, kfTrig));
    parts.push(point(rig, bx + 140, 1000, 0));
    const second = rig.kind === "keyframe scale" ? { 128: 2, 129: 2 } : rig.kind === "keyframe rotation" ? { 6: 90 } : {};
    parts.push(point(rig, bx + 215, 960, 1, second));
    if (rig.kind === "scale trigger") {
      parts.push(triggerString(2067, bx + 180, 1000, { 51: rig.guideGroup, 71: rig.pivotGroup, 150: 2, 151: 2, 10: 0.5, 30: 0, 85: 2 }));
    } else if (rig.kind === "rotate trigger") {
      parts.push(triggerString(1346, bx + 180, 1000, { 51: rig.guideGroup, 71: rig.pivotGroup, 68: 90, 69: 0, 70: 0, 10: 0.5, 30: 0, 85: 2 }));
    } else if (rig.kind === "area move") {
      parts.push(triggerString(3006, bx - 50, 1000, { 51: rig.guideGroup, 71: rig.pivotGroup, 222: 500, 218: 60, 231: 90, 242: 0, 243: 2, 263: 1, 264: 1, 282: 0, 225: 0, 220: 0, 252: 0, 538: 0 }));
    }
  }
  await launchLevel(page, encodeLevelRaw(`${parts.join(";")};`), mode);

  const readState = (rig) => page.evaluate(({ guideGroup, pivotGroup, animGroup }) => {
    const gs = window._gameScene;
    const lv = gs._level;
    const anim = (lv._activeKeyframeAnimations || []).find(a => a && a.animationGroup === animGroup) || null;
    const rawGuide = lv._cameraGuides?.[guideGroup] || null;
    const guideCenter = lv._getCameraGuideCenter ? lv._getCameraGuideCenter(guideGroup) : null;
    const center = lv._getCameraGroupCenter ? lv._getCameraGroupCenter(guideGroup) : null;
    const kf = lv._groupKeyframeTransforms?.[guideGroup] || null;
    const sc = lv._groupScales?.[guideGroup] || null;
    const rot = lv._groupRotations?.[guideGroup] || null;
    const area = (lv._activeAreaEffects || []).filter(e => e && Number(e.kind) === 3006 && Number(e.targetGroup) === guideGroup).map(e => ({
      length: Number(e.length), moveDistance: Number(e.moveDistance), moveAngle: Number(e.moveAngle),
      centerGroup: Number(e.centerGroup), centerSpecial: Number(e.centerSpecial)
    }));
    const pivot = lv._getGroupCenter ? lv._getGroupCenter(pivotGroup) : null;
    const sw = typeof screenWidth === "number" ? screenWidth : 1138;
    const sh = typeof screenHeight === "number" ? screenHeight : 640;
    return {
      animCount: (lv._activeKeyframeAnimations || []).length,
      elapsed: anim ? anim.elapsed : null,
      total: anim?.timeline?.totalDuration ?? null,
      done: anim ? anim.done : null,
      targetGroup: anim?.targetGroup ?? null,
      kf: kf ? {
        dx: Number(kf.dx) || 0, dy: Number(kf.dy) || 0,
        rotationRad: Number(kf.rotationRad) || 0,
        scaleX: Number.isFinite(kf.scaleX) ? kf.scaleX : 1,
        scaleY: Number.isFinite(kf.scaleY) ? kf.scaleY : 1,
        centerGroupId: Number(kf.centerGroupId) || 0
      } : null,
      groupScale: sc ? { sx: Number.isFinite(sc.sx) ? sc.sx : 1, sy: Number.isFinite(sc.sy) ? sc.sy : 1, centerGroupId: Number(sc.centerGroupId) || 0 } : null,
      groupRot: rot ? { totalRad: Number(rot.totalRad) || 0, centerGroupId: Number(rot.centerGroupId) || 0 } : null,
      area,
      pivot: pivot ? { cx: pivot.cx, cy: pivot.cy } : null,
      guideRaw: rawGuide ? { x: rawGuide.x, baseY: rawGuide.baseY, groups: rawGuide.groups || null } : null,
      guideCenter: guideCenter ? { x: guideCenter.x, baseY: guideCenter.baseY } : null,
      center: center ? { x: center.x, baseY: center.baseY } : null,
      camX: gs._cameraX,
      camY: gs._cameraY,
      screenW: sw,
      screenH: sh,
      staticX: !!gs._camStaticX,
      staticY: !!gs._camStaticY
    };
  }, { guideGroup: rig.guideGroup, pivotGroup: rig.pivotGroup, animGroup: rig.animGroup });

  const expectedCenter = (rig, state) => {
    let x = rig.guideX;
    let baseY = rig.guideBaseY;
    const kf = state.kf;
    if (kf) {
      x += kf.dx;
      baseY += kf.dy;
    }
    const px = rig.pivotX, py = rig.pivotBaseY;
    const scales = [];
    if (kf && kf.centerGroupId === rig.pivotGroup && (kf.scaleX !== 1 || kf.scaleY !== 1)) scales.push([kf.scaleX, kf.scaleY]);
    if (state.groupScale && state.groupScale.centerGroupId === rig.pivotGroup && (state.groupScale.sx !== 1 || state.groupScale.sy !== 1)) {
      scales.push([state.groupScale.sx, state.groupScale.sy]);
    }
    for (const [sx, sy] of scales) {
      x = px + (x - px) * sx;
      baseY = py + (baseY - py) * sy;
    }
    const rotations = [];
    if (kf && kf.centerGroupId === rig.pivotGroup && Math.abs(kf.rotationRad) > 1e-12) rotations.push(kf.rotationRad);
    if (state.groupRot && state.groupRot.centerGroupId === rig.pivotGroup && Math.abs(state.groupRot.totalRad) > 1e-12) rotations.push(state.groupRot.totalRad);
    for (const r of rotations) {
      const dx = x - px, dy = baseY - py;
      const c = Math.cos(r), s = Math.sin(r);
      x = px + dx * c - dy * s;
      baseY = py + dx * s + dy * c;
    }
    for (const eff of state.area || []) {
      const cx = rig.pivotX;
      const cy = 460 - rig.pivotBaseY;
      const sx = x, sy = 460 - baseY;
      const d = Math.hypot(sx - cx, sy - cy);
      const v = Math.max(0, Math.min(1, d / eff.length));
      const k = 1 - v;
      const rad = ((eff.moveAngle || 0) - 90) * Math.PI / 180;
      x += Math.cos(rad) * eff.moveDistance * k;
      baseY -= Math.sin(rad) * eff.moveDistance * k;
    }
    return { x, baseY };
  };

  const pinPlayer = (rig, x) => page.evaluate(({ x, y }) => {
    clearInterval(window.__guideHoldTimer);
    const gs = window._gameScene;
    const pin = () => {
      gs._playerWorldX = x;
      if (gs._state) {
        gs._state.y = y;
        gs._state.lastY = y;
        gs._state.yVelocity = 0;
      }
    };
    pin();
    window.__guideHoldTimer = setInterval(pin, 25);
  }, { x, y: 7000 });

  for (const rig of rigs) {
    await pinPlayer(rig, rig.playerX);
    await page.waitForFunction(({ guideGroup, animGroup, kind }) => {
      const gs = window._gameScene;
      const lv = gs?._level;
      if (!gs || !lv) return false;
      if (!gs._camStaticX || !gs._camStaticY) return false;
      const center = lv._getCameraGroupCenter?.(guideGroup);
      if (!center) return false;
      if (kind === "area move") {
        if (!(lv._activeAreaEffects || []).some(e => e && Number(e.kind) === 3006 && Number(e.targetGroup) === guideGroup)) return false;
      } else if ((lv._activeKeyframeAnimations || []).some(a => a && a.animationGroup === animGroup)) {
        return false;
      }
      const sw = typeof screenWidth === "number" ? screenWidth : 1138;
      const sh = typeof screenHeight === "number" ? screenHeight : 640;
      const yWorld = window.__triggerTestMode === "editor" ? (gs._cameraY + sh / 2) : (sh / 2 - gs._cameraY);
      return Math.abs((gs._cameraX + sw / 2) - center.x) < 2 && Math.abs(yWorld - center.baseY) < 2;
    }, { guideGroup: rig.guideGroup, animGroup: rig.animGroup, kind: rig.kind }, { timeout: 6000 });
    const baseline = await readState(rig);
    await pinPlayer(rig, rig.fireX);
    if (rig.kind === "scale trigger") {
      await page.waitForFunction(({ group }) => {
        const s = window._gameScene?._level?._groupScales?.[group];
        return !!s && s.sx > 1.3 && s.sx < 1.9;
      }, { group: rig.guideGroup }, { timeout: 6000 });
    } else if (rig.kind === "rotate trigger") {
      await page.waitForFunction(({ group }) => {
        const r = window._gameScene?._level?._groupRotations?.[group];
        return !!r && r.totalRad > 0.5 && r.totalRad < 1.3;
      }, { group: rig.guideGroup }, { timeout: 6000 });
    } else {
      await page.waitForFunction(({ animGroup }) => {
        const lv = window._gameScene?._level;
        const anim = (lv?._activeKeyframeAnimations || []).find(a => a && a.animationGroup === animGroup);
        return !!anim && anim.elapsed >= 0.35 && anim.done === false;
      }, { animGroup: rig.animGroup }, { timeout: 6000 });
    }
    const mid = await readState(rig);
    await page.waitForFunction(({ animGroup, guideGroup, kind }) => {
      const lv = window._gameScene?._level;
      const anim = (lv?._activeKeyframeAnimations || []).find(a => a && a.animationGroup === animGroup);
      if (!anim || anim.done !== true) return false;
      if (kind === "scale trigger") {
        const s = lv._groupScales?.[guideGroup];
        return !!s && Math.abs(s.sx - 2) < 1e-6 && Math.abs(s.sy - 2) < 1e-6;
      }
      if (kind === "rotate trigger") {
        const r = lv._groupRotations?.[guideGroup];
        return !!r && Math.abs(r.totalRad - Math.PI / 2) < 1e-4;
      }
      return true;
    }, { animGroup: rig.animGroup, guideGroup: rig.guideGroup, kind: rig.kind }, { timeout: 8000 });
    await page.waitForTimeout(120);
    const fin = await readState(rig);
    await page.evaluate(() => {
      clearInterval(window.__guideHoldTimer);
      window.__guideHoldTimer = null;
    });

    const baseExp = expectedCenter(rig, baseline);
    const midExp = expectedCenter(rig, mid);
    const finExp = expectedCenter(rig, fin);
    const isKfScale = rig.kind === "keyframe scale";
    const isKfRot = rig.kind === "keyframe rotation";
    const isArea = rig.kind === "area move";
    const centered = (s) => {
      if (!s || !s.center) return false;
      const yWorld = mode === "editor" ? (s.camY + s.screenH / 2) : (s.screenH / 2 - s.camY);
      return Math.abs((s.camX + s.screenW / 2) - s.center.x) < 2 && Math.abs(yWorld - s.center.baseY) < 2;
    };
    const near = (actual, expected, tol = 0.5) => !!actual && Math.abs(actual.x - expected.x) < tol && Math.abs(actual.baseY - expected.baseY) < tol;
    const guideOk = (s) => !!s.guideRaw && Math.abs(s.guideRaw.x - rig.guideX) < 0.01 && Math.abs(s.guideRaw.baseY - rig.guideBaseY) < 0.01 &&
      Array.isArray(s.guideRaw.groups) && s.guideRaw.groups.includes(rig.guideGroup);
    const centerMatch = (s) => !!s.guideCenter && !!s.center && Math.abs(s.guideCenter.x - s.center.x) < 0.01 && Math.abs(s.guideCenter.baseY - s.center.baseY) < 0.01;
    const pivotOk = !!baseline.pivot && Math.abs(baseline.pivot.cx - rig.pivotX) < 0.01 && Math.abs(baseline.pivot.cy - rig.pivotBaseY) < 0.01;
    const baselineOk = guideOk(baseline) && centered(baseline) && centerMatch(baseline) && near(baseline.center, baseExp);
    const midOk = centered(mid) && centerMatch(mid) && near(mid.center, midExp);
    const finOk = centered(fin) && centerMatch(fin) && near(fin.center, finExp) && guideOk(fin);
    const kfOk = !!fin.kf && fin.done === true && Math.abs(fin.total - 1) < 1e-6 && fin.targetGroup === rig.guideGroup &&
      Math.abs(fin.kf.dx - 150) < 0.01 && Math.abs(fin.kf.dy - 80) < 0.01;
    const kfScaleOk = isKfScale
      ? Math.abs(fin.kf.scaleX - 2) < 1e-6 && Math.abs(fin.kf.scaleY - 2) < 1e-6 && fin.kf.centerGroupId === rig.pivotGroup
      : Math.abs(fin.kf.scaleX - 1) < 1e-6 && Math.abs(fin.kf.scaleY - 1) < 1e-6 &&
        fin.kf.centerGroupId === (isKfRot ? rig.pivotGroup : 0);
    const kfRotOk = isKfRot
      ? Math.abs(fin.kf.rotationRad - Math.PI / 2) < 1e-4 && fin.kf.centerGroupId === rig.pivotGroup
      : Math.abs(fin.kf.rotationRad) < 1e-6;
    const trigOk = rig.kind === "scale trigger"
      ? !!fin.groupScale && fin.groupScale.sx === 2 && fin.groupScale.sy === 2 && fin.groupScale.centerGroupId === rig.pivotGroup
      : rig.kind === "rotate trigger"
        ? !!fin.groupRot && Math.abs(fin.groupRot.totalRad - Math.PI / 2) < 1e-4 && fin.groupRot.centerGroupId === rig.pivotGroup
        : isArea
          ? fin.area.length === 1 && Math.abs(fin.area[0].moveDistance - 120) < 0.01 && Math.abs(fin.area[0].moveAngle - 90) < 0.01 &&
            Math.abs(fin.area[0].length - 1000) < 0.01 && fin.area[0].centerGroup === rig.pivotGroup
          : true;
    const midProgressOk = isKfScale
      ? (!!mid.kf && mid.done === false && mid.kf.scaleX > 1.1 && mid.kf.scaleX < 1.95 && mid.kf.centerGroupId === rig.pivotGroup)
      : isKfRot
        ? (!!mid.kf && mid.done === false && mid.kf.rotationRad > 0.3 && mid.kf.rotationRad < 1.45 && mid.kf.centerGroupId === rig.pivotGroup)
        : rig.kind === "scale trigger"
          ? (!!mid.groupScale && mid.groupScale.sx > 1.1 && mid.groupScale.sx < 1.95 && mid.done === false)
          : rig.kind === "rotate trigger"
            ? (!!mid.groupRot && mid.groupRot.totalRad > 0.25 && mid.groupRot.totalRad < 1.45 && mid.done === false)
            : (isArea && mid.done === false && mid.elapsed > 0.3 && mid.elapsed < 0.9);
    const camShiftX = fin.camX - baseline.camX;
    const camShiftY = fin.camY - baseline.camY;
    const expShiftX = finExp.x - baseExp.x;
    const expShiftY = mode === "editor" ? (finExp.baseY - baseExp.baseY) : -(finExp.baseY - baseExp.baseY);
    const camShiftOk = Math.abs(camShiftX - expShiftX) < 2 && Math.abs(camShiftY - expShiftY) < 2;
    check(`[${mode}] keyframe camera guide handles ${rig.kind}`,
      pivotOk && baselineOk && midOk && finOk && midProgressOk && kfOk && kfScaleOk && kfRotOk && trigOk && camShiftOk,
      JSON.stringify({ rig, baseline, mid, fin, baseExp, midExp, finExp, camShiftX, camShiftY, expShiftX, expShiftY, midProgressOk, kfOk, kfScaleOk, kfRotOk, trigOk }));
  }
}

function fullKeyframePoseCheck(pose) {
  if (!pose || !pose.kf || !pose.sc || !pose.center) return { posOk: false, scaleOk: false, expectedX: null, expectedY: null };
  const expectedX = pose.sc.sx * pose.kf.scaleX;
  const expectedY = pose.sc.sy * pose.kf.scaleY;
  const predDx = pose.init.map(p => pose.kf.dx + (p.x + pose.kf.dx - pose.center.cx) * (pose.sc.sx - 1));
  const predDy = pose.init.map(p => pose.kf.dy + (p.baseY + pose.kf.dy - pose.center.cy) * (pose.sc.sy - 1));
  const posOk = pose.offsets.length === pose.init.length && pose.offsets.every((o, i) =>
    Math.abs(o.dx - predDx[i]) < 0.05 && Math.abs(o.dy - predDy[i]) < 0.05);
  const scaleOk = pose.offsets.length === pose.init.length && pose.offsets.every(o => {
    const em = Number.isFinite(o.em) && o.em > 0 ? o.em : 1;
    return Math.abs(o.rx - expectedX * em) < 0.01 && Math.abs(o.ry - expectedY * em) < 0.01;
  });
  return { posOk, scaleOk, expectedX, expectedY };
}

async function runFullLevelKeyframeChecks(page, mode, shotsDir) {
  const raw = decodeLevelFile();
  const real = encodeLevelRaw(mode === "editor" ? stripStartPositions(raw) : raw);
  await launchLevel(page, real, mode);

  await page.evaluate(() => {
    const lv = window._gameScene._level;
    const sprites = lv._getUniqueGroupSprites(514).filter(s => s && s.active);
    window.__kfFullInit = sprites.map(s => ({
      x: s._eeInitialWorldX !== undefined ? s._eeInitialWorldX : (s._origWorldX ?? s._eeWorldX),
      baseY: s._eeInitialBaseY !== undefined ? s._eeInitialBaseY : (s._origBaseY ?? s._eeBaseY),
      scaleX: s._eeInitialScaleX !== undefined ? s._eeInitialScaleX : s.scaleX,
      scaleY: s._eeInitialScaleY !== undefined ? s._eeInitialScaleY : s.scaleY
    }));
  });

  const run = await page.evaluate(({ mode }) => {
    const gs = window._gameScene;
    const lv = gs._level;
    const init = window.__kfFullInit || [];
    const loop = gs.game.loop;
    loop.stop();
    window.speedHack = 1;
    const startX = gs._playerWorldX;
    const startY = gs._state?.y;
    const spriteCount = lv._getUniqueGroupSprites(514).filter(s => s && s.active).length;
    const endTrigger = (lv._endTriggers || []).find(t => Math.abs(t.x - 43706) < 1) || null;
    const readPose = () => {
      const anim = (lv._activeKeyframeAnimations || []).find(a => a && a.animationGroup === 518) || null;
      if (!anim) return null;
      const kf = lv._groupKeyframeTransforms?.["514"] || null;
      const sc = lv._groupScales?.["514"] || null;
      const center = lv._getGroupCenter(514);
      const sprites = lv._getUniqueGroupSprites(514).filter(s => s && s.active);
      return {
        elapsed: anim.elapsed,
        done: !!anim.done,
        total: anim.timeline?.totalDuration,
        target: anim.targetGroup,
        animGroup: anim.animationGroup,
        points: anim.timeline?.points?.length,
        kf: kf ? { dx: kf.dx, dy: kf.dy, scaleX: kf.scaleX, scaleY: kf.scaleY } : null,
        sc: sc ? { sx: sc.sx, sy: sc.sy } : null,
        center: center ? { cx: center.cx, cy: center.cy } : null,
        init,
        spriteCount: sprites.length,
        offsets: sprites.map((s, i) => ({
          dx: (s._eeWorldX ?? 0) - (init[i]?.x ?? 0),
          dy: (s._eeBaseY ?? 0) - (init[i]?.baseY ?? 0),
          rx: s.scaleX / (init[i]?.scaleX || 1),
          ry: s.scaleY / (init[i]?.scaleY || 1),
          em: Number.isFinite(s._eeEffectMult) ? s._eeEffectMult : 1,
          alpha: s.alpha
        }))
      };
    };
    const readStartFire = () => ((lv._groupSprites && lv._groupSprites[44]) || [])
      .filter(s => s && typeof s.frame?.name === "string" && s.frame.name.startsWith("gj22_anim_28"))
      .map(s => ({
        frame: s.frame.name,
        waiting: !!s._animWaiting,
        idx: s._animIdx,
        interval: s._animInterval,
        inAnim: window._animatedSprites.includes(s)
      }));
    const out = {
      startX, startY, spriteCount, initCount: init.length,
      endTrigger: endTrigger ? { x: endTrigger.x, y: endTrigger.y } : null,
      steps: 0, animStart: null, midPose: null, midX: null, endPose: null, endX: null,
      laterStatic: null, laterZoom: null, died: false, diedBeforeAnim: false, stop: null,
      startFire: { before: null, started: null, advanced: null }
    };
    try {
      for (let i = 0; i < 1400; i++) {
        const x0 = gs._playerWorldX;
        const st = gs._state || {};
        const animNow = (lv._activeKeyframeAnimations || []).some(a => a && a.animationGroup === 518);
        const nearSpawn = x0 >= 30700 && x0 <= 31200 && !animNow;
        if (nearSpawn) {
          st.y = 1230;
          st.lastY = 1230;
          st.yVelocity = 0;
        }
        const deltaMs = nearSpawn || (x0 > 30700 && x0 < 31400) ? 1000 / 60 : 250;
        gs.update(performance.now(), deltaMs);
        out.steps = i + 1;
        const x = gs._playerWorldX;
        if (!out.startFire.before && x < 700) {
          out.startFire.before = { x, sprites: readStartFire() };
        }
        if (out.startFire.before && !out.startFire.advanced && x > 760 && x < 1400) {
          const fire = readStartFire();
          if (!out.startFire.started && fire.length && fire.every(f => !f.waiting && f.inAnim)) {
            out.startFire.started = { x, sprites: fire };
          }
          if (!out.startFire.advanced && fire.some(f => f.idx > 0)) {
            out.startFire.advanced = { x, sprites: fire };
          }
        }
        const anim = (lv._activeKeyframeAnimations || []).find(a => a && a.animationGroup === 518) || null;
        if (st.isDead) {
          out.died = true;
          if (!out.animStart) out.diedBeforeAnim = true;
        }
        if (anim && !out.animStart) {
          out.animStart = {
            step: i, x, y: st.y, elapsed: anim.elapsed, total: anim.timeline?.totalDuration,
            target: anim.targetGroup, animGroup: anim.animationGroup, points: anim.timeline?.points?.length,
            spawnHits: lv._touchSpawnTriggerActivated?.size || 0,
            animCount: (lv._activeKeyframeAnimations || []).length
          };
        }
        if (anim && !anim.done && anim.elapsed > 1.0 && !out.midPose) {
          out.midPose = readPose();
          out.midX = x;
        }
        if (anim && anim.done && !out.endPose) {
          out.endPose = readPose();
          out.endX = x;
        }
        if (!out.laterStatic && gs._camStaticY && gs._camStaticY.groupId === 338) {
          out.laterStatic = { step: i, x, groupId: gs._camStaticY.groupId };
        }
        const zoomNow = gs._camZoomTween ? gs._camZoomTween.to : gs._camZoom;
        if (!out.laterZoom && x > 37400 && Math.abs(zoomNow - 0.7) < 0.011) {
          out.laterZoom = { step: i, x, zoom: zoomNow, tween: !!gs._camZoomTween };
        }
        if (gs._levelWon || lv.endLevelRequested || st.isDead || (mode === "editor" && !gs._editorPlaytestActive && i > 2)) {
          out.stop = { step: i, x, y: st.y, won: !!gs._levelWon, endReq: !!lv.endLevelRequested, dead: !!st.isDead, playtest: !!gs._editorPlaytestActive };
          break;
        }
      }
    } finally {
      try {
        if (mode === "normal" && (gs._levelWon || lv.endLevelRequested)) gs._restartLevel();
      } catch (err) {}
      loop.wake();
      if (typeof loop.resetDelta === "function") loop.resetDelta();
    }
    return out;
  }, { mode });

  const midCheck = fullKeyframePoseCheck(run.midPose);
  const endCheck = fullKeyframePoseCheck(run.endPose);
  check(`[${mode}] full-level keyframe run starts at the level start and fires real Spawn 1268`,
    run.startX < 500 && Math.abs((run.startY ?? 0) - 30) < 5 && run.spriteCount === 12 && run.initCount === 12 &&
    !!run.endTrigger && Math.abs(run.endTrigger.x - 43706) < 1 &&
    !!run.animStart && run.animStart.spawnHits > 0 && run.animStart.target === 514 && run.animStart.animGroup === 518 &&
    run.animStart.points === 10 && Math.abs(run.animStart.total - 4.5) < 1e-6 && run.animStart.elapsed < 0.1 &&
    run.animStart.animCount === 1 && run.animStart.x > 30000 && Math.abs(run.animStart.x - 31110) <= 60 &&
    run.animStart.y > 1150 && run.animStart.step > 100 && !run.diedBeforeAnim,
    JSON.stringify({ startX: run.startX, startY: run.startY, spriteCount: run.spriteCount, endTrigger: run.endTrigger, animStart: run.animStart, diedBeforeAnim: run.diedBeforeAnim }));

  check(`[${mode}] full-level keyframe run plays the keyframe mid-motion while the player moves forward`,
    !!run.midPose && run.midPose.done === false && run.midPose.elapsed > 0.9 && run.midPose.elapsed < 3 &&
    run.midX > run.animStart.x + 500 && !!run.midPose.kf && Math.hypot(run.midPose.kf.dx, run.midPose.kf.dy) > 2 &&
    !!run.midPose.sc && Math.abs(run.midPose.sc.sx - 1) > 0.05 && run.midPose.spriteCount === 12 &&
    midCheck.posOk && midCheck.scaleOk,
    JSON.stringify({ midX: run.midX, animStartX: run.animStart?.x, elapsed: run.midPose?.elapsed, kf: run.midPose?.kf, sc: run.midPose?.sc, enterScaled: run.midPose?.offsets?.filter(o => Math.abs(o.em - 1) > 0.01).map(o => o.em), ...midCheck }));

  check(`[${mode}] full-level keyframe run finishes the real 4.5 s animation at keyframe 9`,
    !!run.endPose && run.endPose.done === true && run.endPose.elapsed >= 4.49 && Math.abs(run.endPose.total - 4.5) < 1e-6 &&
    !!run.endPose.kf && Math.abs(run.endPose.kf.dx - 392.8) < 0.5 && Math.abs(run.endPose.kf.dy - 119.366) < 0.5 &&
    !!run.endPose.sc && Math.abs(run.endPose.sc.sx - 0.2) < 0.01 && Math.abs(run.endPose.sc.sy - 0.2) < 0.01 &&
    run.endPose.spriteCount === 12 && endCheck.posOk && endCheck.scaleOk && Math.abs(endCheck.expectedX - 0.2) < 0.01 &&
    run.endX > run.animStart.x + 2000 && run.endPose.offsets.every(o => o.alpha < 0.05),
    JSON.stringify({ endX: run.endX, animStartX: run.animStart?.x, elapsed: run.endPose?.elapsed, kf: run.endPose?.kf, sc: run.endPose?.sc, alpha: run.endPose?.offsets?.map(o => o.alpha), ...endCheck }));

  check(`[${mode}] full-level keyframe run still fires real later camera triggers`,
    !!run.laterStatic && run.laterStatic.x > run.endX && Math.abs(run.laterStatic.x - 35550) < 400 &&
    !!run.laterZoom && run.laterZoom.x > run.endX && Math.abs(run.laterZoom.x - 37470) < 400 && run.laterZoom.zoom === 0.7,
    JSON.stringify({ laterStatic: run.laterStatic, laterZoom: run.laterZoom, endX: run.endX }));

  const sf = run.startFire || {};
  const sfBefore = sf.before?.sprites || [];
  const sfStarted = sf.started?.sprites || [];
  const sfAdvanced = sf.advanced?.sprites || [];
  check(`[${mode}] start-of-Dash fireball 2047 waits on its quiet frame for Animate trigger 1585 at the red orb, then plays`,
    !!sf.before && sfBefore.length === 2 && sfBefore.some(f => f.frame === "gj22_anim_28_011.png") && sfBefore.some(f => f.frame === "gj22_anim_28_color_011.png") &&
    sfBefore.every(f => f.waiting && !f.inAnim && f.idx === 0 && Math.abs(f.interval - 125) < 0.01) &&
    !!sf.started && sf.started.x > 750 && sf.started.x < 1050 &&
    sfStarted.length === 2 && sfStarted.every(f => !f.waiting && f.inAnim) &&
    sfStarted.some(f => f.frame === "gj22_anim_28_001.png") && sfStarted.some(f => f.frame === "gj22_anim_28_color_001.png") &&
    !!sf.advanced && sfAdvanced.some(f => /^gj22_anim_28_\d+\.png$/.test(f.frame) && f.idx > 0),
    JSON.stringify({ before: sf.before, started: sf.started, advanced: sf.advanced }));

  const stoppedAtEnd = !!run.stop && run.stop.x >= 43700 && run.stop.x <= 43900 && !run.died && !run.stop.dead;
  const endModeOk = mode === "normal"
    ? run.stop?.won === true && run.stop?.endReq === true
    : run.stop?.playtest === false;
  check(`[${mode}] full-level keyframe run reaches the real End trigger 3600 and ends the level`,
    stoppedAtEnd && endModeOk && !!run.endTrigger && Math.abs(run.endTrigger.x - 43706) < 1 && run.endPose?.done === true,
    JSON.stringify({ stop: run.stop, endTrigger: run.endTrigger, died: run.died, steps: run.steps }));

  if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `full_level_${mode}.png`) });
}

async function runSyntheticChecks(page, mode, shotsDir) {
  const synthetic = encodeLevelRaw(buildSyntheticRaw(decodeLevelFile()));
  await launchLevel(page, synthetic, mode);
  await teleport(page, 35600, 1000);

  const parsed = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const out = {};
    for (const trig of lv._areaTriggers) {
      if (trig.isEditArea) out[`edit${trig.kind}`] = { groupId: trig.groupId, duration: trig.duration, fields: trig.fields };
      else if (trig.kind >= 3006 && trig.kind <= 3010) out[`area${trig.kind}:${trig.groups?.[0] || 0}`] = { kind: trig.kind, groups: trig.groups, fields: { hsvMode: trig.hsvMode, hsv: trig.hsv, scaleX: trig.scaleX, scaleY: trig.scaleY } };
    }
    out.enter = lv._customEnterTriggers.filter(t => t.kind === 3021).map(t => ({ hsvMode: t.hsvMode, hsv: t.hsv, tint: t.tint, length: t.length, channel: t.channel }));
    out.stop = lv._areaTriggers.filter(t => t.kind === 3024).map(t => t.effectId);
    return out;
  });
  check(`[${mode}] synthetic Edit Area and HSV triggers parse`,
    parsed.edit3012?.groupId === 901 && parsed.edit3012?.fields?.rotation === -30 &&
    parsed.edit3013?.fields?.scaleX === 1.25 && parsed.edit3013?.fields?.scaleY === 0.8 &&
    parsed.edit3014?.fields?.fromOpacity === 0.6 && parsed.edit3014?.fields?.toOpacity === 0.4 &&
    parsed.edit3015?.fields?.tint === 0.8 && parsed.edit3015?.fields?.hsvMode === true && parsed.edit3015?.fields?.hsv?.h === 60 &&
    parsed.enter[0]?.hsvMode === true && parsed.enter[0]?.hsv?.h === 120 && parsed.stop.length === 1,
    JSON.stringify({ edit3012: parsed.edit3012, edit3013: parsed.edit3013, edit3014: parsed.edit3014, edit3015: parsed.edit3015, enter: parsed.enter, stop: parsed.stop }));

  const rotation = await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    const TH = typeof T !== "undefined" ? T : 640;
    const eff = (lv._activeAreaEffects || []).find(e => e.kind === 3007 && e.groups?.includes(901));
    if (!eff) return { error: "no active rotate effect" };
    const cx = Number(gs._playerWorldX) || 0;
    const cy = Number(gs._state?.y) || 0;
    const sprites = lv._getUniqueGroupSprites(387);
    let checked = 0, bad = 0, nonzero = 0, sample = null;
    for (const spr of sprites) {
      if (!spr || !spr.active || !spr._eeAreaVisActive) continue;
      const prev = spr._eeAreaVisPrev;
      if (!prev) continue;
      const sx = spr._eeWorldX, sy = TH - spr._eeBaseY;
      const d = Math.hypot(sx - cx, sy - cy);
      const v = Math.min(1, d / eff.length);
      const eased = Easing.sample(eff.easeType || 0, eff.easeRate > 0 ? eff.easeRate : 2, v);
      const k = 1 - eased;
      const exp = (prev.rotation || 0) + (eff.rotation * k) * Math.PI / 180;
      checked++;
      if (Math.abs(eff.rotation * k) > 1e-6) nonzero++;
      if (Math.abs((spr.rotation || 0) - exp) > 1e-4) { bad++; if (!sample) sample = { v, k, exp, actual: spr.rotation, rotation: eff.rotation }; }
    }
    return { checked, bad, nonzero, rotation: eff.rotation, sample };
  });
  check(`[${mode}] synthetic 3012 edits Area Rotate to -30 deg`,
    !rotation.error && rotation.rotation === -30 && rotation.checked > 0 && rotation.nonzero > 0 && rotation.bad === 0,
    JSON.stringify(rotation));

  const scale = await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    const TH = typeof T !== "undefined" ? T : 640;
    const eff = (lv._activeAreaEffects || []).find(e => e.kind === 3008 && e.groups?.includes(902));
    if (!eff) return { error: "no active scale effect" };
    const cx = Number(gs._playerWorldX) || 0;
    const cy = Number(gs._state?.y) || 0;
    const sprites = lv._getUniqueGroupSprites(391);
    let checked = 0, bad = 0, nonzero = 0, sample = null;
    for (const spr of sprites) {
      if (!spr || !spr.active || !spr._eeAreaVisActive) continue;
      const prev = spr._eeAreaVisPrev;
      if (!prev) continue;
      const sx = spr._eeWorldX, sy = TH - spr._eeBaseY;
      const d = Math.hypot(sx - cx, sy - cy);
      const v = Math.min(1, d / eff.length);
      const eased = Easing.sample(eff.easeType || 0, eff.easeRate > 0 ? eff.easeRate : 2, v);
      const k = 1 - eased;
      const expX = prev.scaleX * (1 + (eff.scaleX - 1) * k);
      const expY = prev.scaleY * (1 + (eff.scaleY - 1) * k);
      checked++;
      if (Math.abs(expX - prev.scaleX) > 1e-6 || Math.abs(expY - prev.scaleY) > 1e-6) nonzero++;
      if (Math.abs(spr.scaleX - expX) > 1e-4 || Math.abs(spr.scaleY - expY) > 1e-4) { bad++; if (!sample) sample = { v, expX, expY, actualX: spr.scaleX, actualY: spr.scaleY, eff: [eff.scaleX, eff.scaleY] }; }
    }
    return { checked, bad, nonzero, scales: [eff.scaleX, eff.scaleY], sample };
  });
  check(`[${mode}] synthetic 3013 edits Area Scale to 1.25 x 0.8`,
    !scale.error && scale.scales[0] === 1.25 && scale.scales[1] === 0.8 && scale.checked > 0 && scale.nonzero > 0 && scale.bad === 0,
    JSON.stringify(scale));

  const fade = await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    const TH = typeof T !== "undefined" ? T : 640;
    const eff = (lv._activeAreaEffects || []).find(e => e.kind === 3009 && e.groups?.includes(904));
    if (!eff) return { error: "no active fade effect" };
    const cx = Number(gs._playerWorldX) || 0;
    const cy = Number(gs._state?.y) || 0;
    const sprites = lv._getUniqueGroupSprites(387);
    let checked = 0, bad = 0, nonzero = 0, sample = null;
    for (const spr of sprites) {
      if (!spr || !spr.active || !spr._eeAreaVisActive) continue;
      const prev = spr._eeAreaVisPrev;
      if (!prev) continue;
      const sx = spr._eeWorldX, sy = TH - spr._eeBaseY;
      const d = Math.hypot(sx - cx, sy - cy);
      const v = Math.min(1, d / eff.length);
      const opacity = eff.fromOpacity + (eff.toOpacity - eff.fromOpacity) * v;
      const exp = prev.alpha * opacity;
      checked++;
      if (Math.abs(exp - prev.alpha) > 1e-5) nonzero++;
      if (Math.abs((spr.alpha ?? 1) - exp) > 1e-4) { bad++; if (!sample) sample = { v, exp, actual: spr.alpha, prev: prev.alpha, f: [eff.fromOpacity, eff.toOpacity] }; }
    }
    return { checked, bad, nonzero, fades: [eff.fromOpacity, eff.toOpacity], sample };
  });
  check(`[${mode}] synthetic 3014 edits Area Fade to 0.6 -> 0.4`,
    !fade.error && Math.abs(fade.fades[0] - 0.6) < 1e-6 && Math.abs(fade.fades[1] - 0.4) < 1e-6 && fade.checked > 0 && fade.nonzero > 0 && fade.bad === 0,
    JSON.stringify(fade));

  const areaTint = await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    const TH = typeof T !== "undefined" ? T : 640;
    const eff = (lv._activeAreaEffects || []).find(e => e.kind === 3010 && e.groups?.includes(903));
    if (!eff) return { error: "no active HSV area tint" };
    if (!eff.hsvMode || !eff.hsv) return { error: "HSV mode missing", hsvMode: eff.hsvMode, hsv: eff.hsv };
    const cx = Number(gs._playerWorldX) || 0;
    const cy = Number(gs._state?.y) || 0;
    const sprites = lv._getUniqueGroupSprites(488);
    let checked = 0, bad = 0, nonzero = 0, sample = null;
    for (const spr of sprites) {
      if (!spr || !spr.active) continue;
      const base = spr._eeAreaBaseTint;
      if (base === undefined) continue;
      const sx = spr._eeWorldX, sy = TH - spr._eeBaseY;
      const d = Math.hypot(sx - cx, sy - cy);
      const v = Math.min(1, d / eff.length);
      const eased = Easing.sample(eff.easeType || 0, eff.easeRate > 0 ? eff.easeRate : 2, v);
      const share = Math.max(0, Math.min(1, (eff.tint || 0) * (1 - eased)));
      const br = (base >> 16) & 255, bg = (base >> 8) & 255, bb = base & 255;
      const target = applyChannelHsv({ r: br, g: bg, b: bb }, eff.hsv);
      const r = Math.round(br + (target.r - br) * share);
      const g = Math.round(bg + (target.g - bg) * share);
      const b = Math.round(bb + (target.b - bb) * share);
      const exp = (((r & 255) << 16) | ((g & 255) << 8) | (b & 255)) >>> 0;
      const actual = ((spr.tintTopLeft ?? 0xffffff) >>> 0) & 0xffffff;
      checked++;
      if (share > 0 && exp !== base) nonzero++;
      if (share > 0.01 && Math.abs(((actual >> 16) & 255) - r) > 2) { bad++; if (!sample) sample = { share, base, exp, actual, hsv: eff.hsv }; }
      else if (share > 0.01 && (Math.abs(((actual >> 8) & 255) - g) > 2 || Math.abs((actual & 255) - b) > 2)) { bad++; if (!sample) sample = { share, base, exp, actual, hsv: eff.hsv }; }
    }
    return { checked, bad, nonzero, tint: eff.tint, hsv: eff.hsv, sample };
  });
  check(`[${mode}] synthetic 3015 edits HSV Area Tint on group 488`,
    !areaTint.error && areaTint.checked > 0 && areaTint.nonzero > 0 && areaTint.bad === 0 && areaTint.hsv?.h === 60 && Math.abs(areaTint.tint - 0.8) < 1e-6,
    JSON.stringify(areaTint));

  const enterTint = await page.evaluate(() => {
    const gs = window._gameScene;
    const lv = gs._level;
    const sw = typeof screenWidth === "number" ? screenWidth : 1138;
    const left = Number(gs._cameraX || 0);
    const right = left + sw;
    const center = left + sw / 2;
    const lists = lv._customEnterEffects;
    if (!lists) return { error: "no custom enter effects" };
    let activeEntries = 0;
    for (const side of [0, 1]) {
      for (const list of lists[side] || []) {
        if (Array.isArray(list)) activeEntries += list.filter(t => t && t.kind === 3021).length;
      }
    }
    let checked = 0, bad = 0, nonzero = 0, sample = null;
    for (const section of lv._sections) {
      if (!Array.isArray(section)) continue;
      for (const spr of section) {
        if (!spr || !spr.active || !spr._eeEnterTinted || spr._eeEnterChannel !== 4) continue;
        const worldX = spr._eeWorldX;
        if (worldX < left - 140 || worldX > right + 140) continue;
        const side = worldX > center ? 1 : 0;
        const list = lists[side]?.[4];
        const eff = Array.isArray(list) ? list.find(t => t && t.kind === 3021 && t.hsvMode) : null;
        if (!eff || !eff.hsv) continue;
        const edge = side === 1 ? right : left;
        const tDir = side === 1 ? -1 : 1;
        let t = tDir * (worldX - (edge + (eff.offset || 0))) / eff.length;
        const dz = eff.deadzone || 0;
        if (dz !== 0 && dz !== 1) t = (t - dz) / (1 - dz);
        if (!(t < 1)) continue;
        if (t < 0) t = 0;
        const share = Math.max(0, Math.min(1, (eff.tint || 0) * (1 - t)));
        if (share <= 0.01) continue;
        const base = spr._eeEnterBaseTint;
        if (base === undefined) continue;
        const br = (base >> 16) & 255, bg = (base >> 8) & 255, bb = base & 255;
        const target = applyChannelHsv({ r: br, g: bg, b: bb }, eff.hsv);
        const r = Math.round(br + (target.r - br) * share);
        const g = Math.round(bg + (target.g - bg) * share);
        const b = Math.round(bb + (target.b - bb) * share);
        const actual = ((spr.tintTopLeft ?? 0xffffff) >>> 0) & 0xffffff;
        checked++;
        if (r !== br || g !== bg || b !== bb) nonzero++;
        if (Math.abs(((actual >> 16) & 255) - r) > 2 || Math.abs(((actual >> 8) & 255) - g) > 2 || Math.abs((actual & 255) - b) > 2) {
          bad++;
          if (!sample) sample = { side, t, share, base, actual, exp: [r, g, b], hsv: eff.hsv };
        }
      }
    }
    return { activeEntries, checked, nonzero, bad, sample };
  });
  check(`[${mode}] synthetic HSV Enter Tint on channel 4 sprites matches formula`,
    !enterTint.error && enterTint.activeEntries > 0 && enterTint.checked > 0 && enterTint.nonzero > 0 && enterTint.bad === 0,
    JSON.stringify(enterTint));

  if (shotsDir) {
    await page.screenshot({ path: path.join(shotsDir, `synth_${mode}.png`) });
  }

  if (mode === "editor") {
    const live = await page.evaluate(() => {
      const gs = window._gameScene;
      const lv = gs._level;
      const ed = gs._levelEditor;
      const rawObjs = window.levelObjects || [];
      const findObj = (id, group) => rawObjs.find(o => {
        if (!o || String(o.id) !== String(id) || !o._raw) return false;
        return !group || String(o._raw[57] ?? o._raw["57"] ?? "").split(".").includes(String(group));
      });
      const obj3009 = findObj(3009, 904);
      const obj3021 = findObj(3021, 489);
      const obj3012 = findObj(3012);
      const obj3007 = findObj(3007, 901);
      const trigger3009 = lv._areaTriggers.find(t => t.kind === 3009 && t.groups?.includes(904));
      const active3009 = lv._activeAreaEffects.find(e => e.kind === 3009 && e.groups?.includes(904));
      const enterActiveList = lv._customEnterEffects?.[0]?.[4] || lv._customEnterEffects?.[1]?.[4] || [];
      const enterTrigActive = lv._customEnterTriggers.find(t => t.kind === 3021);
      const enterActive = enterActiveList.find(t => t && t.kind === 3021) || null;
      const before = {
        activeTo: active3009?.toOpacity,
        parsedTo: trigger3009?.toOpacity,
        enterActiveTint: enterActive?.tint,
        enterParsedTint: enterTrigActive?.tint,
        editRotation: lv._areaTriggers.find(t => t.kind === 3012)?.fields?.rotation,
        areaXy: lv._areaTriggers.find(t => t.kind === 3007 && t.groups?.includes(901))?.xyMode,
        areaActiveXy: lv._activeAreaEffects.find(e => e.kind === 3007 && e.groups?.includes(901))?.xyMode
      };
      if (obj3009) ed._setEditorTriggerRawNumber(obj3009, 275, 0.33, true);
      const afterTo = { active: active3009?.toOpacity, parsed: trigger3009?.toOpacity };
      if (obj3021) ed._setEditorTriggerRawNumber(obj3021, 265, 0.5, true);
      const afterEnterTint = { active: enterActive?.tint, parsed: enterTrigActive?.tint };
      if (obj3012) ed._setEditorTriggerRawNumber(obj3012, 270, -15, true);
      const afterEditRot = lv._areaTriggers.find(t => t.kind === 3012)?.fields?.rotation;
      if (obj3007) ed._setEditorTriggerBool(obj3007, 241, true);
      const afterAreaBool = {
        parsed: lv._areaTriggers.find(t => t.kind === 3007 && t.groups?.includes(901))?.xyMode,
        active: lv._activeAreaEffects.find(e => e.kind === 3007 && e.groups?.includes(901))?.xyMode
      };
      if (obj3007) ed._setEditorTriggerBool(obj3007, 241, false);
      if (obj3012) ed._setEditorTriggerRawNumber(obj3012, 270, -30, true);
      if (obj3021) ed._setEditorTriggerRawNumber(obj3021, 265, 1, true);
      if (obj3009) ed._setEditorTriggerRawNumber(obj3009, 275, 0.75, true);
      return { before, afterTo, afterEnterTint, afterEditRot, afterAreaBool };
    });
    check(`[${mode}] editor field edits update parsed and active triggers live`,
      live.before?.enterActiveTint === 1 && live.afterTo.active === 0.33 && live.afterTo.parsed === 0.33 &&
      live.afterEnterTint.active === 0.5 && live.afterEnterTint.parsed === 0.5 &&
      live.afterEditRot === -15 && live.afterAreaBool.parsed === true && live.afterAreaBool.active === true,
      JSON.stringify(live));

    await page.evaluate(() => {
      const gs = window._gameScene;
      if (!gs._editorPlaytestPaused) gs._levelEditor._toggleEditorPlaytestPause();
    });
    await page.waitForTimeout(100);

    const popup3010 = await openTriggerPopup(page, 3010);
    check(`[${mode}] Area Tint popup shows Use HSV and HSV text field`,
      popup3010.title === "Area Tint" && popup3010.labels?.includes("Use HSV") && popup3010.labels?.includes("HSV") &&
      popup3010.labels?.includes("OK") && popup3010.allInside && !!popup3010.useHsvPoint && !!popup3010.hsvPoint,
      JSON.stringify(popup3010));
    if (shotsDir) await takePopupScreenshot(page, path.join(shotsDir, `popup_3010_${mode}.png`));
    await replacePopupText(page, popup3010.hsvPoint, "30a0.5a0.75a1a0");
    const typed3010 = await page.evaluate(() => {
      const lv = window._gameScene._level;
      const raw = (window.levelObjects || []).find(o => o && String(o.id) === "3010");
      const parsed = lv._areaTriggers.find(t => t.kind === 3010 && t.targetGroup === 488);
      const active = lv._activeAreaEffects.find(e => e.kind === 3010 && e.targetGroup === 488);
      return { raw49: raw?._raw?.[49] ?? raw?._raw?.["49"], parsed: parsed?.hsv, active: active?.hsv };
    });
    check(`[${mode}] typing in Area Tint HSV field updates raw, parsed and active HSV`,
      typed3010.raw49 === "30a0.5a0.75a1a0" && typed3010.parsed?.h === 30 && typed3010.parsed?.s === 0.5 && typed3010.parsed?.v === 0.75 && typed3010.parsed?.sAdd === true && typed3010.parsed?.vAdd === false &&
      typed3010.active?.h === 30 && typed3010.active?.s === 0.5 && typed3010.active?.v === 0.75 && typed3010.active?.sAdd === true,
      JSON.stringify(typed3010));
    await page.mouse.click(popup3010.useHsvPoint.x, popup3010.useHsvPoint.y);
    await page.waitForTimeout(80);
    const off3010 = await page.evaluate(() => {
      const lv = window._gameScene._level;
      const raw = (window.levelObjects || []).find(o => o && String(o.id) === "3010");
      return {
        raw278: raw?._raw?.[278] ?? raw?._raw?.["278"],
        raw49: raw?._raw?.[49] ?? raw?._raw?.["49"],
        parsedMode: lv._areaTriggers.find(t => t.kind === 3010 && t.targetGroup === 488)?.hsvMode,
        activeMode: lv._activeAreaEffects.find(e => e.kind === 3010 && e.targetGroup === 488)?.hsvMode
      };
    });
    await page.mouse.click(popup3010.useHsvPoint.x, popup3010.useHsvPoint.y);
    await page.waitForTimeout(80);
    const on3010 = await page.evaluate(() => {
      const lv = window._gameScene._level;
      const raw = (window.levelObjects || []).find(o => o && String(o.id) === "3010");
      return {
        raw278: raw?._raw?.[278] ?? raw?._raw?.["278"],
        raw49: raw?._raw?.[49] ?? raw?._raw?.["49"],
        parsedMode: lv._areaTriggers.find(t => t.kind === 3010 && t.targetGroup === 488)?.hsvMode,
        activeMode: lv._activeAreaEffects.find(e => e.kind === 3010 && e.targetGroup === 488)?.hsvMode,
        parsedH: lv._areaTriggers.find(t => t.kind === 3010 && t.targetGroup === 488)?.hsv?.h,
        activeH: lv._activeAreaEffects.find(e => e.kind === 3010 && e.targetGroup === 488)?.hsv?.h
      };
    });
    check(`[${mode}] Area Tint Use HSV toggle updates raw, parsed and active mode`,
      off3010.raw278 === "0" && off3010.parsedMode === false && off3010.activeMode === false && off3010.raw49 === "30a0.5a0.75a1a0" &&
      on3010.raw278 === "1" && on3010.parsedMode === true && on3010.activeMode === true && on3010.parsedH === 30 && on3010.activeH === 30,
      JSON.stringify({ off3010, on3010 }));
    await page.evaluate(() => window._gameScene._levelEditor._closeEditorObjectOptionsPopup());

    const popup3021 = await openTriggerPopup(page, 3021);
    check(`[${mode}] Enter Tint popup shows Use HSV and HSV text field`,
      popup3021.title === "Enter Tint" && popup3021.labels?.includes("Use HSV") && popup3021.labels?.includes("HSV") &&
      popup3021.labels?.includes("OK") && popup3021.allInside && !!popup3021.useHsvPoint && !!popup3021.hsvPoint,
      JSON.stringify(popup3021));
    if (shotsDir) await takePopupScreenshot(page, path.join(shotsDir, `popup_3021_${mode}.png`));
    await replacePopupText(page, popup3021.hsvPoint, "240a1a0.5a0a1");
    const typed3021 = await page.evaluate(() => {
      const lv = window._gameScene._level;
      const raw = (window.levelObjects || []).find(o => o && String(o.id) === "3021");
      const parsed = lv._customEnterTriggers.find(t => t.kind === 3021);
      let active = null;
      for (const side of lv._customEnterEffects || []) {
        for (const list of side || []) {
          if (Array.isArray(list)) active = active || list.find(t => t && t.kind === 3021);
        }
      }
      return { raw49: raw?._raw?.[49] ?? raw?._raw?.["49"], parsed: parsed?.hsv, active: active?.hsv };
    });
    check(`[${mode}] typing in Enter Tint HSV field updates raw, parsed and active HSV`,
      typed3021.raw49 === "240a1a0.5a0a1" && typed3021.parsed?.h === 240 && typed3021.parsed?.s === 1 && typed3021.parsed?.v === 0.5 && typed3021.parsed?.sAdd === false && typed3021.parsed?.vAdd === true &&
      typed3021.active?.h === 240 && typed3021.active?.v === 0.5 && typed3021.active?.vAdd === true,
      JSON.stringify(typed3021));
    await page.mouse.click(popup3021.useHsvPoint.x, popup3021.useHsvPoint.y);
    await page.waitForTimeout(80);
    const off3021 = await page.evaluate(() => {
      const raw = (window.levelObjects || []).find(o => o && String(o.id) === "3021");
      return {
        raw278: raw?._raw?.[278] ?? raw?._raw?.["278"],
        parsedMode: window._gameScene._level._customEnterTriggers.find(t => t.kind === 3021)?.hsvMode
      };
    });
    await page.mouse.click(popup3021.useHsvPoint.x, popup3021.useHsvPoint.y);
    await page.waitForTimeout(80);
    const on3021 = await page.evaluate(() => {
      const raw = (window.levelObjects || []).find(o => o && String(o.id) === "3021");
      const parsed = window._gameScene._level._customEnterTriggers.find(t => t.kind === 3021);
      return {
        raw278: raw?._raw?.[278] ?? raw?._raw?.["278"],
        raw49: raw?._raw?.[49] ?? raw?._raw?.["49"],
        parsedMode: parsed?.hsvMode,
        parsedH: parsed?.hsv?.h
      };
    });
    check(`[${mode}] Enter Tint Use HSV toggle updates raw and parsed mode`,
      off3021.raw278 === "0" && off3021.parsedMode === false &&
      on3021.raw278 === "1" && on3021.parsedMode === true && on3021.raw49 === "240a1a0.5a0a1" && on3021.parsedH === 240,
      JSON.stringify({ off3021, on3021 }));
    await page.evaluate(() => window._gameScene._levelEditor._closeEditorObjectOptionsPopup());

    const popup3015 = await openTriggerPopup(page, 3015);
    check(`[${mode}] Edit Area Tint popup shows Use HSV and HSV text field`,
      popup3015.title === "Edit Area Tint" && popup3015.labels?.includes("Use HSV") && popup3015.labels?.includes("HSV") &&
      popup3015.labels?.includes("OK") && popup3015.allInside && !!popup3015.useHsvPoint && !!popup3015.hsvPoint,
      JSON.stringify(popup3015));
    if (shotsDir) await takePopupScreenshot(page, path.join(shotsDir, `popup_3015_${mode}.png`));
    await replacePopupText(page, popup3015.hsvPoint, "180a0.25a0.5a0a1");
    const typed3015 = await page.evaluate(() => {
      const lv = window._gameScene._level;
      const raw = (window.levelObjects || []).find(o => o && String(o.id) === "3015");
      const parsed = lv._areaTriggers.find(t => t.kind === 3015);
      return { raw49: raw?._raw?.[49] ?? raw?._raw?.["49"], hsv: parsed?.fields?.hsv, mode: parsed?.fields?.hsvMode };
    });
    check(`[${mode}] typing in Edit Area Tint HSV field updates raw and parsed HSV`,
      typed3015.raw49 === "180a0.25a0.5a0a1" && typed3015.hsv?.h === 180 && typed3015.hsv?.s === 0.25 && typed3015.hsv?.v === 0.5 && typed3015.hsv?.sAdd === false && typed3015.hsv?.vAdd === true && typed3015.mode === true,
      JSON.stringify(typed3015));
    await page.mouse.click(popup3015.useHsvPoint.x, popup3015.useHsvPoint.y);
    await page.waitForTimeout(80);
    const off3015 = await page.evaluate(() => {
      const parsed = window._gameScene._level._areaTriggers.find(t => t.kind === 3015);
      return { mode: parsed?.fields?.hsvMode };
    });
    await page.mouse.click(popup3015.useHsvPoint.x, popup3015.useHsvPoint.y);
    await page.waitForTimeout(80);
    const on3015 = await page.evaluate(() => {
      const parsed = window._gameScene._level._areaTriggers.find(t => t.kind === 3015);
      return { mode: parsed?.fields?.hsvMode, h: parsed?.fields?.hsv?.h };
    });
    check(`[${mode}] Edit Area Tint Use HSV toggle updates parsed mode`,
      off3015.mode === false && on3015.mode === true && on3015.h === 180,
      JSON.stringify({ off3015, on3015 }));
    await page.evaluate(() => window._gameScene._levelEditor._closeEditorObjectOptionsPopup());

    const hsvHelpers = await page.evaluate(() => {
      const gs = window._gameScene;
      const lv = gs._level;
      const ed = gs._levelEditor;
      const raw = (window.levelObjects || []).find(o => o && String(o.id) === "3010");
      const before = raw?._raw?.[49] ?? raw?._raw?.["49"];
      const invalid = ed._setEditorTriggerHsvText(raw, "not-hsv");
      const afterInvalid = raw?._raw?.[49] ?? raw?._raw?.["49"];
      delete raw?._raw?.[49];
      delete raw?._raw?.["49"];
      ed._setEditorTriggerBool(raw, 278, false);
      ed._setEditorTriggerBool(raw, 278, true);
      const parsed = lv._areaTriggers.find(t => t.kind === 3010 && t.targetGroup === 488);
      const active = lv._activeAreaEffects.find(e => e.kind === 3010 && e.targetGroup === 488);
      return {
        invalid, before, afterInvalid,
        raw49: raw?._raw?.[49] ?? raw?._raw?.["49"],
        parsedMode: parsed?.hsvMode, activeMode: active?.hsvMode,
        parsedHsv: parsed?.hsv, activeHsv: active?.hsv
      };
    });
    check(`[${mode}] HSV field rejects bad text and Use HSV fills a default HSV value`,
      hsvHelpers.invalid === false && hsvHelpers.afterInvalid === hsvHelpers.before &&
      hsvHelpers.raw49 === "0a1a1a0a0" && hsvHelpers.parsedMode === true && hsvHelpers.activeMode === true &&
      hsvHelpers.parsedHsv?.h === 0 && hsvHelpers.parsedHsv?.s === 1 && hsvHelpers.parsedHsv?.v === 1 &&
      hsvHelpers.activeHsv?.h === 0 && hsvHelpers.activeHsv?.s === 1 && hsvHelpers.activeHsv?.v === 1,
      JSON.stringify(hsvHelpers));
    await page.evaluate(() => {
      const gs = window._gameScene;
      if (gs._editorPlaytestPaused) gs._levelEditor._toggleEditorPlaytestPause();
    });
    await page.waitForTimeout(100);
  }

  await teleport(page, 37100, 600);
  const stopped = await page.evaluate(() => {
    const lv = window._gameScene._level;
    const groups = [330, 387, 391, 488];
    const out = { effects: (lv._activeAreaEffects || []).length, visualSet: lv._areaVisualSprites?.size || 0, tintSet: lv._areaTintedSprites?.size || 0, groups: {} };
    for (const gid of groups) {
      const sprites = lv._getAllGroupSprites(gid);
      let badPos = 0, badFlags = 0;
      for (const spr of sprites) {
        if (!spr || !spr.active) continue;
        const entry = spr._eeAreaVisPrev;
        if (entry) continue;
        if (Math.abs(spr.x - spr._eeWorldX) > 0.01 || Math.abs(spr.y - spr._eeBaseY) > 0.01) badPos++;
        if (spr._eeAreaVisActive || spr._eeAreaTinted) badFlags++;
      }
      out.groups[gid] = { count: sprites.length, badPos, badFlags };
    }
    return out;
  });
  check(`[${mode}] synthetic Area Stop clears effects and restores sprites`,
    stopped.effects === 0 && stopped.visualSet === 0 && stopped.tintSet === 0 &&
    Object.values(stopped.groups).every(g => g.badPos === 0 && g.badFlags === 0),
    JSON.stringify(stopped));

  if (shotsDir) {
    await page.screenshot({ path: path.join(shotsDir, `stopped_${mode}.png`) });
  }
}

async function main() {
  const keepShots = process.env.KEEP_SHOTS === "1";
  const shotsDir = keepShots ? fs.mkdtempSync(path.join(process.env.TEMP || process.env.TMP || "/tmp", "wd-trigger-shots-")) : null;
  const server = await startServer();
  const port = server.address().port;
  let browser;
  const pageErrors = [];
  try {
    browser = await chromium.launch({ headless: true, channel: process.env.CHROME_CHANNEL || "chrome" });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.on("pageerror", err => pageErrors.push(String(err)));
    await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForFunction(() => !!window._gameScene && !!window._gameScene.scene, null, { timeout: 60000 });
    await page.waitForTimeout(1500);

    for (const mode of ["normal", "editor"]) {
      await runRealChecks(page, mode, shotsDir);
      await runSpawnLoopChecks(page, mode, shotsDir);
      await runRealStopChecks(page, mode, shotsDir);
      await runStopRespawnChecks(page, mode, shotsDir);
      await runSyntheticChecks(page, mode, shotsDir);
      await runKeyframeChecks(page, mode, shotsDir);
      await runKeyframeGameplayChecks(page, mode, shotsDir);
      await runKeyframeContactChecks(page, mode, shotsDir);
      await runKeyframeCameraGuideChecks(page, mode, shotsDir);
      await runKeyframeCameraGuideTransformChecks(page, mode, shotsDir);
    }
    for (const mode of ["normal", "editor"]) {
      await runFullLevelKeyframeChecks(page, mode, shotsDir);
    }
  } catch (err) {
    check("test runner", false, String(err && err.stack || err));
  } finally {
    if (browser) await browser.close().catch(() => {});
    await new Promise(resolve => server.close(resolve));
  }
  if (pageErrors.length) check("no page errors", false, pageErrors.slice(0, 3).join(" | "));
  else check("no page errors", true);
  if (shotsDir) console.log(`SCREENSHOTS ${shotsDir}`);
  const failed = results.filter(r => !r.pass);
  console.log(`SUMMARY total=${results.length} pass=${results.length - failed.length} fail=${failed.length}`);
  process.exit(failed.length ? 1 : 0);
}

main();
