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
    const titleLabel = labels.find(l => ["Area Tint", "Enter Tint", "Edit Area Tint"].includes(l.text));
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
      await runSyntheticChecks(page, mode, shotsDir);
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
