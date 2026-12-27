class Collider {
  constructor(objType, xPos, yPos, width, height, rotation = 0) {
    this.type = objType;
    this.x = xPos;
    this.y = yPos;
    this.w = width;
    this.h = height;
    this.activated = false;
    this.rotationDegrees = rotation;
    this.slopeAngleDeg = 0;
    this.slopeDir = 1;
    this.slopeIsFilled = false;
    this.slopeFlipY = false;
    this.hypoAx = 0; this.hypoAy = 0;
    this.hypoBx = 0; this.hypoBy = 0;
    this.rightAx = 0; this.rightAy = 0;
    this.slopeSolidBelow = true;
  }
  getSlopeSurfaceY(worldX) {
    if (this.type !== slopeType) return null;
    const ax = this.x + this.hypoAx, ay = this.y + this.hypoAy;
    const bx = this.x + this.hypoBx, by = this.y + this.hypoBy;
    const lo = ax <= bx ? { x: ax, y: ay } : { x: bx, y: by };
    const hi = ax <= bx ? { x: bx, y: by } : { x: ax, y: ay };
    if (hi.x - lo.x < 0.01) return null;
    if (worldX < lo.x || worldX > hi.x) return null;
    const t = (worldX - lo.x) / (hi.x - lo.x);
    return lo.y + t * (hi.y - lo.y);
  }
  getSlopeAngleRad() {
    if (this.type !== slopeType) return 0;
    return Math.atan2(this.hypoBy - this.hypoAy, this.hypoBx - this.hypoAx);
  }
  usesFloorLanding(gravityFlipped) {
    return this.isSolidBelowSurface(gravityFlipped);
  }
  isSolidBelowSurface(gravityFlipped) {
    return this.slopeSolidBelow !== gravityFlipped;
  }
  isSlopeSolidAt(worldX, worldY, gravityFlipped = false) {
    if (this.type !== slopeType) return false;
    const halfW = this.w / 2;
    const halfH = this.h / 2;
    const left = this.x - halfW;
    const right = this.x + halfW;
    const bboxBottom = this.y - halfH;
    const bboxTop = this.y + halfH;
    if (worldX < left || worldX > right || worldY < bboxBottom || worldY > bboxTop) {
      return false;
    }
    if (this.slopeIsFilled) {
      return true;
    }
    const surfaceY = this.getSlopeSurfaceY(worldX);
    if (surfaceY === null) return false;
    return this.isSolidBelowSurface(gravityFlipped) ? worldY < surfaceY : worldY > surfaceY;
  }
  getSlopeBackWallSide(gravityFlipped = false) {
    let leftWall = this.slopeDir > 0;
    if (!this.isSolidBelowSurface(gravityFlipped)) leftWall = !leftWall;
    return leftWall ? "left" : "right";
  }
}
const ldm_object = new Set([
  503,505,504,1888,1887,1012,1013,1011,1886,1762,1763,1761,1269,1760,1270,1271,1274,1272,1273,1764,1765,1766,1767,1769,1292,1758,1291,1293,1759,1051,1058,1060,1752,1050,1052,1059,1061
]);
 
function _decodeTextObjectString(value) {
  if (value === undefined || value === null) return "";
  const raw = String(value);
  if (raw === "") return "";
  try {
    if (!/^[A-Za-z0-9_-]+={0,2}$/.test(raw)) return raw;
    let base64 = raw.replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4 !== 0) base64 += "=";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (err) {
    return raw;
  }
}
 
function _encodeTextObjectString(value) {
  const bytes = new TextEncoder().encode(String(value ?? ""));
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
 
const LEGACY_COLOR_TRIGGER_CHANNELS = {
  105: 1004,
  221: 1,
  717: 2,
  718: 3,
  743: 4,
  744: 1003,
  899: 1,
  900: 1009,
  915: 1002
};

const LEGACY_19_COLOR_CHANNELS = {
  1: 1005,
  2: 1006,
  3: 1,
  4: 2,
  5: 1007,
  6: 3,
  7: 4,
  8: 1003
};

function parseObject(objectString) {
  let objectParts = objectString.split(",");
  let objectData = {};
  for (let index = 0; index + 1 < objectParts.length; index += 2) {
    let key = objectParts[index];
    let value = objectParts[index + 1];
    objectData[key] = value;
  }
  let objectId = parseInt(objectData[1] || "0", 10);
  const readScale = (raw) => {
    const value = parseFloat(raw);
    return Number.isFinite(value) && value !== 0 ? value : null;
  };
  const uniformScale = readScale(objectData[32]) ?? 1;
  const objectScaleX = readScale(objectData[128]) ?? uniformScale;
  const objectScaleY = readScale(objectData[129]) ?? uniformScale;
  let objectColor1 = parseInt(objectData[21] || "0", 10);
  let objectColor2 = parseInt(objectData[22] || "0", 10);
  const legacyColorId = LEGACY_19_COLOR_CHANNELS[parseInt(objectData[19] || "0", 10)];
  if (legacyColorId !== undefined) {
    objectColor1 = legacyColorId;
    objectColor2 = 0;
  }
  const rawGroupValues = [];
  const readFloat = (key, fallback) => {
    const value = parseFloat(objectData[key]);
    return Number.isFinite(value) ? value : fallback;
  };
  const addRawGroups = (rawValue) => {
    String(rawValue ?? "")
      .split(".")
      .map(value => parseInt(value, 10))
      .filter(value => Number.isFinite(value) && value > 0)
      .forEach(value => rawGroupValues.push(value));
  };
  addRawGroups(objectData[33]);
  addRawGroups(objectData[57]);
  const groupString = [...new Set(rawGroupValues)].join(".");

  const baseRotation = readFloat(6, 0);
  const rotationX = readFloat(131, baseRotation);
  const rotationY = readFloat(132, baseRotation);
  

  const warp = ((rotationY - rotationX) % 360 + 540) % 360 - 180;
  const rotation = rotationX + warp / 2;

  if (objectId === 0) {
    return null;
  } else {
    return {
      id: objectId,
      x: parseFloat(objectData[2] || "0"),
      y: parseFloat(objectData[3] || "0"),
      flipX: objectData[4] === "1",
      flipY: objectData[5] === "1",
      rot: rotation,
      scale: objectData[32] !== undefined ? uniformScale : (objectScaleX + objectScaleY) / 2,
      scaleX: objectScaleX,
      scaleY: objectScaleY,
      warp: warp,
      editorLayer: parseInt(objectData[20] || "0", 10),
      zLayer: parseInt(objectData[24] || "0", 10),
      zOrder: parseInt(objectData[25] || "0", 10),
      editorLayer2: parseInt(objectData[61] || "0", 10),
      groups: groupString,
      color1: objectColor1,
      color2: objectColor2,
      text: _decodeTextObjectString(objectData[31] ?? objectData["31"] ?? ""),
      gameMode: parseInt(objectData['kA2'] ?? '0', 10),
      miniMode: parseInt(objectData['kA3'] ?? '0', 10),
      speed: parseInt(objectData['kA4'] ?? '0', 10),
      dualMode: parseInt(objectData['kA8'] ?? '0', 10),
      mirrored: parseInt(objectData['kA28'] ?? '0', 10),
      flipGravity: '1' === (objectData['kA11'] ?? '0'),
      _raw: objectData
    };
  }
}
function parseLevel(levelString) {
  let decompressedString = null;
  try{
    decompressedString = function (compressedString) {
      let getBase64 = function (compressedString) {
        let lessCluttered = compressedString.replace(/\0/g, "").trim().replace(/-/g, "+").replace(/_/g, "/");
        while (lessCluttered.length % 4 != 0) {
          lessCluttered += "=";
        }
        return lessCluttered;
      }(compressedString.trim());
      let decryptedString = atob(getBase64);
      let rawBytes = new Uint8Array(decryptedString.length);
      for (let byteStr = 0; byteStr < decryptedString.length; byteStr++) {
        rawBytes[byteStr] = decryptedString.charCodeAt(byteStr);
      }
      let inflatedBytes = pako.inflate(rawBytes);
      return new TextDecoder().decode(inflatedBytes);
    }(levelString);
  } catch(InvalidCharacterError) {
    decompressedString = levelString;
  }
  let stringParts = decompressedString.split(";");
  let settings = stringParts.length > 0 ? stringParts[0] : "";
  let objects = [];
  for (let id = 1; id < stringParts.length; id++) {
    if (stringParts[id].length === 0) {
      continue;
    }
    let object = parseObject(stringParts[id]);
    if (object) {
      objects.push(object);
    }
  }
  return {
    settings: settings,
    objects: objects
  };
 
}
function getBackgroundTextureIndex(backgroundSetting) {
  const parsedBackgroundId = parseInt(String(backgroundSetting ?? "1"), 10);
  const gdBackgroundId = isNaN(parsedBackgroundId) || parsedBackgroundId <= 1 ? 1 : parsedBackgroundId;
  return gdBackgroundId - 1;
}
 
function getBackgroundDisplayId(backgroundSetting) {
  const parsedBackgroundId = parseInt(String(backgroundSetting ?? "1"), 10);
  const gdBackgroundId = isNaN(parsedBackgroundId) || parsedBackgroundId <= 1 ? 1 : parsedBackgroundId;
  return String(gdBackgroundId).padStart(2, "0");
}
 
function getGroundTextureId(groundSetting) {
  const parsedGroundId = parseInt(String(groundSetting ?? "1"), 10);
  const textureIndex = isNaN(parsedGroundId) || parsedGroundId <= 1 ? 0 : parsedGroundId - 1;
  return String(textureIndex).padStart(2, "0");
}
 
const PERSP_LINE_FRAME_OFFSET_Y = { block008_topcolor_15: -9.5 };
const PERSP_LINE_OBJECT_OFFSET_Y = { 507: 0, 508: 0 };
function hasInvisibleObjectVisual(objectDef) {
  if (!objectDef) return false;
  const hasInvisibleFrame = frame => typeof frame === "string"
    && (frame.startsWith("invis_") || frame.startsWith("invisibleOutline_"));
  return hasInvisibleFrame(objectDef.frame)
    || hasInvisibleFrame(objectDef.glow_frame)
    || (objectDef.children || []).some(child => hasInvisibleFrame(child?.frame));
}
const solidType = "solid";
const hazardType = "hazard";
const decoType = "deco";
const coinType = "coin";
const portalType = "portal";
const padType = "pad";
const ringType = "ring";
const triggerType = "trigger";
const speedType = "speed";
const slopeType = "slope";
const dBlockType = "dblock";
const sBlockType = "sblock";
const hBlockType = "hblock";
const J_BLOCK_OBJECT_ID = 1813;
const S_BLOCK_OBJECT_ID = 1829;
const H_BLOCK_OBJECT_ID = 1859;
const LETTER_BLOCK_IDS = new Set([J_BLOCK_OBJECT_ID, S_BLOCK_OBJECT_ID, H_BLOCK_OBJECT_ID]);
const _SLOPE_DATA = {
  289:{gw:1,gh:1,angle:45,sq:false,dir:1}, 291:{gw:2,gh:1,angle:22.5,sq:false,dir:-1},
  294:{gw:1,gh:1,angle:45,sq:false},295:{gw:2,gh:1,angle:22.5,sq:false},
  296:{gw:0.367,gh:0.433,angle:45,sq:true},297:{gw:0.967,gh:0.45,angle:45,sq:true},
  299:{gw:1,gh:1,angle:45,sq:false},301:{gw:2,gh:1,angle:22.5,sq:false},
  305:{gw:1,gh:1,angle:45,sq:false},307:{gw:2,gh:1,angle:22.5,sq:false},
  349:{gw:1,gh:1,angle:45,sq:false},351:{gw:2,gh:1,angle:22.5,sq:false},
  673:{gw:1,gh:1,angle:45,sq:false},674:{gw:2,gh:1,angle:22.5,sq:false},
  309:{gw:1,gh:1,angle:45,sq:false},311:{gw:2,gh:1,angle:22.5,sq:false},
  315:{gw:1,gh:1,angle:45,sq:false},317:{gw:2,gh:1,angle:22.5,sq:false},
  321:{gw:1,gh:1,angle:45,sq:false},323:{gw:2,gh:1,angle:22.5,sq:false},
  324:{gw:1,gh:1,angle:45,sq:true},325:{gw:1,gh:1,angle:45,sq:true},
  326:{gw:1,gh:1,angle:45,sq:false},327:{gw:2,gh:1,angle:22.5,sq:false},
  328:{gw:0.733,gh:0.733,angle:45,sq:true},329:{gw:1.433,gh:0.733,angle:22.5,sq:true},
  331:{gw:1,gh:1,angle:45,sq:false},333:{gw:2,gh:1,angle:22.5,sq:false},
  337:{gw:1,gh:1,angle:45,sq:false},339:{gw:2,gh:1,angle:22.5,sq:false},
  343:{gw:1,gh:1,angle:45,sq:false},345:{gw:2,gh:1,angle:22.5,sq:false},
  353:{gw:1,gh:1,angle:45,sq:false},355:{gw:2,gh:1,angle:22.5,sq:false},
  358:{gw:1,gh:1,angle:45,sq:true},
  363:{gw:1,gh:1,angle:45,sq:false},364:{gw:2,gh:1,angle:22.5,sq:false},
  366:{gw:1,gh:1,angle:45,sq:false},367:{gw:2,gh:1,angle:22.5,sq:false},
  371:{gw:1,gh:1,angle:45,sq:false},372:{gw:2,gh:1,angle:22.5,sq:false},
  483:{gw:1,gh:1,angle:45,sq:false},484:{gw:2,gh:1,angle:22.5,sq:false},
  492:{gw:1,gh:1,angle:45,sq:false},493:{gw:2,gh:1,angle:22.5,sq:false},
  651:{gw:1,gh:1,angle:45,sq:false},652:{gw:2,gh:1,angle:22.5,sq:false},
  665:{gw:1,gh:1,angle:45,sq:false},666:{gw:2,gh:1,angle:22.5,sq:false},
  681:{gw:1,gh:1,angle:45,sq:false},682:{gw:2,gh:1,angle:22.5,sq:false},
  683:{gw:1,gh:1,angle:45,sq:false},684:{gw:2,gh:1,angle:22.5,sq:false},
  685:{gw:0.85,gh:0.85,angle:45,sq:false},686:{gw:1.85,gh:0.933,angle:22.5,sq:false},
  687:{gw:1,gh:1,angle:45,sq:false},688:{gw:2,gh:1,angle:22.5,sq:false},
  689:{gw:1,gh:1,angle:45,sq:false},690:{gw:2,gh:1,angle:22.5,sq:false},
  691:{gw:1,gh:1,angle:45,sq:false},692:{gw:2,gh:1,angle:22.5,sq:false},
  693:{gw:1,gh:1,angle:45,sq:false},694:{gw:2,gh:1,angle:22.5,sq:false},
  695:{gw:1,gh:1,angle:45,sq:false},696:{gw:2,gh:1,angle:22.5,sq:false},
  697:{gw:1,gh:1,angle:45,sq:false},698:{gw:2,gh:1,angle:22.5,sq:false},
  699:{gw:0.85,gh:0.85,angle:45,sq:false},700:{gw:1.85,gh:0.933,angle:22.5,sq:false},
  701:{gw:1,gh:1,angle:45,sq:false},702:{gw:2,gh:1,angle:22.5,sq:false},
  703:{gw:1,gh:1,angle:45,sq:false},704:{gw:2,gh:1,angle:22.5,sq:false},
  705:{gw:0.767,gh:0.767,angle:45,sq:false},706:{gw:1.733,gh:0.883,angle:22.5,sq:false},
  707:{gw:1,gh:1,angle:45,sq:false},708:{gw:2,gh:1,angle:22.5,sq:false},
  709:{gw:1,gh:1,angle:45,sq:false},710:{gw:2,gh:1,angle:22.5,sq:false},
  711:{gw:1,gh:1,angle:45,sq:false},712:{gw:2,gh:1,angle:22.5,sq:false},
  713:{gw:1,gh:1,angle:45,sq:false},714:{gw:2,gh:1,angle:22.5,sq:false},
  715:{gw:1,gh:1,angle:45,sq:false},716:{gw:2,gh:1,angle:22.5,sq:false},
  726:{gw:1,gh:1,angle:45,sq:false},727:{gw:2,gh:1,angle:22.5,sq:false},
  728:{gw:1,gh:1,angle:45,sq:false},729:{gw:2,gh:1,angle:22.5,sq:false},
  730:{gw:1,gh:1,angle:45,sq:false},731:{gw:2,gh:1,angle:22.5,sq:false},
  732:{gw:1,gh:1,angle:45,sq:false},733:{gw:2,gh:1,angle:22.5,sq:false},
  762:{gw:0.617,gh:0.583,angle:45,sq:false},763:{gw:1.283,gh:0.6,angle:22.5,sq:false},
  764:{gw:1,gh:1,angle:45,sq:true},765:{gw:1,gh:1,angle:45,sq:true},766:{gw:1,gh:1,angle:45,sq:true},
  771:{gw:0.617,gh:0.583,angle:45,sq:false},772:{gw:1.283,gh:0.6,angle:22.5,sq:false},
  773:{gw:0.9,gh:0.817,angle:45,sq:true},774:{gw:1,gh:0.85,angle:45,sq:true},775:{gw:0.867,gh:0.35,angle:22.5,sq:true},
  826:{gw:1,gh:1,angle:45,sq:false},827:{gw:1,gh:1,angle:45,sq:false},
  828:{gw:2,gh:1,angle:22.5,sq:false},829:{gw:2,gh:1,angle:22.5,sq:false},
  830:{gw:1,gh:1,angle:45,sq:true},831:{gw:1,gh:1,angle:45,sq:true},832:{gw:1,gh:1,angle:45,sq:true},833:{gw:1,gh:1,angle:45,sq:true},
  877:{gw:1,gh:1,angle:45,sq:false},878:{gw:2,gh:1,angle:22.5,sq:false},
  886:{gw:1,gh:1,angle:45,sq:false},887:{gw:2,gh:1,angle:22.5,sq:false},
  888:{gw:1,gh:1,angle:45,sq:false},889:{gw:2,gh:1,angle:22.5,sq:false},
  895:{gw:1,gh:1,angle:45,sq:false},896:{gw:2,gh:1,angle:22.5,sq:false},
  960:{gw:0.617,gh:0.583,angle:45,sq:false},961:{gw:1.283,gh:0.6,angle:22.5,sq:false},
  964:{gw:1,gh:1,angle:45,sq:true},965:{gw:1,gh:1,angle:45,sq:true},966:{gw:1,gh:1,angle:45,sq:true},
  969:{gw:0.617,gh:0.583,angle:45,sq:false},970:{gw:1.283,gh:0.6,angle:22.5,sq:false},
  971:{gw:0.9,gh:0.817,angle:45,sq:true},972:{gw:1,gh:0.85,angle:45,sq:true},973:{gw:0.867,gh:0.35,angle:22.5,sq:true},
  1014:{gw:1,gh:1,angle:45,sq:false},1015:{gw:2,gh:1,angle:22.5,sq:false},
  1016:{gw:1,gh:1,angle:45,sq:true},1017:{gw:1.008,gh:1,angle:45,sq:true},1018:{gw:1,gh:0.517,angle:22.5,sq:true},
  1033:{gw:0.617,gh:0.583,angle:45,sq:false},1034:{gw:1.283,gh:0.6,angle:22.5,sq:false},
  1035:{gw:1,gh:1,angle:45,sq:true},1036:{gw:1,gh:1,angle:45,sq:true},
  1037:{gw:0.617,gh:0.583,angle:45,sq:false},1038:{gw:1.283,gh:0.6,angle:22.5,sq:false},
  1039:{gw:1,gh:1,angle:45,sq:true},1040:{gw:1,gh:1,angle:45,sq:true},
  1041:{gw:1,gh:1,angle:45,sq:false},1042:{gw:2,gh:1,angle:22.5,sq:false},
  1043:{gw:1,gh:1,angle:45,sq:false},1044:{gw:2,gh:1,angle:22.5,sq:false},
  1091:{gw:1,gh:1,angle:45,sq:false},1092:{gw:2,gh:1,angle:22.5,sq:false},
  1093:{gw:1,gh:1,angle:45,sq:true},1094:{gw:1,gh:1,angle:45,sq:true},1108:{gw:2,gh:1,angle:22.5,sq:false},
  1187:{gw:0.767,gh:0.767,angle:45,sq:false},1188:{gw:1.517,gh:0.767,angle:22.5,sq:false},
  1189:{gw:1,gh:1,angle:45,sq:true},1190:{gw:1,gh:1,angle:45,sq:true},
  1198:{gw:1,gh:1,angle:45,sq:false},1199:{gw:2,gh:1,angle:22.5,sq:false},
  1200:{gw:0.267,gh:0.267,angle:45,sq:true},1201:{gw:0.517,gh:0.267,angle:22.5,sq:true},
  1256:{gw:1,gh:1,angle:45,sq:false},1257:{gw:2,gh:1,angle:22.5,sq:false},
  1258:{gw:1,gh:1,angle:45,sq:false},1259:{gw:2,gh:1,angle:22.5,sq:false},
  1305:{gw:0.617,gh:0.583,angle:45,sq:false},1306:{gw:1.3,gh:0.6,angle:22.5,sq:false},
  1307:{gw:0.683,gh:0.6,angle:45,sq:true},1308:{gw:1,gh:0.617,angle:45,sq:true},1309:{gw:0.267,gh:0.117,angle:22.5,sq:true},
  1316:{gw:0.617,gh:0.583,angle:45,sq:false},1317:{gw:1.3,gh:0.6,angle:22.5,sq:false},
  1318:{gw:0.683,gh:0.6,angle:45,sq:true},1319:{gw:1,gh:0.617,angle:45,sq:true},1320:{gw:0.267,gh:0.117,angle:22.5,sq:true},
  1325:{gw:1,gh:1,angle:45,sq:true},1326:{gw:1,gh:1,angle:45,sq:true},
  1338:{gw:1,gh:1,angle:45,sq:false},1339:{gw:2,gh:1,angle:22.5,sq:false},
  1341:{gw:1,gh:1,angle:45,sq:false},1342:{gw:2,gh:1,angle:22.5,sq:false},
  1344:{gw:1,gh:1,angle:45,sq:false},1345:{gw:2,gh:1,angle:22.5,sq:false},
  1717:{gw:1,gh:1,angle:45,sq:false},1718:{gw:2,gh:1,angle:22.5,sq:false},
  1723:{gw:1,gh:1,angle:45,sq:false},1724:{gw:2,gh:1,angle:22.5,sq:false},
  1743:{gw:1,gh:1,angle:45,sq:false},1744:{gw:2,gh:1,angle:22.5,sq:false},
  1745:{gw:1,gh:1,angle:45,sq:false},1746:{gw:2,gh:1,angle:22.5,sq:false},
  1747:{gw:1,gh:1,angle:45,sq:false},1748:{gw:2,gh:1,angle:22.5,sq:false},
  1749:{gw:1,gh:1,angle:45,sq:false},1750:{gw:2,gh:1,angle:22.5,sq:false},
  1758:{gw:1,gh:1,angle:45,sq:false},1759:{gw:2,gh:1,angle:22.5,sq:false},
  1760:{gw:1,gh:1,angle:45,sq:false},1761:{gw:2,gh:1,angle:22.5,sq:false},
  1762:{gw:1,gh:1,angle:45,sq:false},1763:{gw:2,gh:1,angle:22.5,sq:false},
  1773:{gw:2,gh:1,angle:22.5,sq:false},1774:{gw:2,gh:1,angle:22.5,sq:false},
  1775:{gw:2,gh:1,angle:22.5,sq:false},1776:{gw:2,gh:1,angle:22.5,sq:false},
  1785:{gw:2,gh:1,angle:22.5,sq:false},1786:{gw:2,gh:1,angle:22.5,sq:false},
  1787:{gw:2,gh:1,angle:22.5,sq:false},1788:{gw:2,gh:1,angle:22.5,sq:false},
  1789:{gw:2,gh:1,angle:22.5,sq:false},1790:{gw:2,gh:1,angle:22.5,sq:false},
  1791:{gw:2,gh:1,angle:22.5,sq:false},1792:{gw:2,gh:1,angle:22.5,sq:false},
  1794:{gw:2,gh:1,angle:22.5,sq:false},1796:{gw:2,gh:1,angle:22.5,sq:false},
  1798:{gw:2,gh:1,angle:22.5,sq:false},1800:{gw:2,gh:1,angle:22.5,sq:false},
  1802:{gw:2,gh:1,angle:22.5,sq:false},1804:{gw:2,gh:1,angle:22.5,sq:false},
  1806:{gw:2,gh:1,angle:22.5,sq:false},1808:{gw:2,gh:1,angle:22.5,sq:false},
  1810:{gw:2,gh:1,angle:22.5,sq:false},
  1899:{gw:1,gh:1,angle:45,sq:false},1900:{gw:2,gh:1,angle:22.5,sq:false},
  1901:{gw:0.367,gh:0.433,angle:45,sq:true},1902:{gw:0.967,gh:0.45,angle:45,sq:true},
  1906:{gw:1,gh:1,angle:45,sq:false},1907:{gw:2,gh:1,angle:22.5,sq:false},
};
 
function _resolveSlopeDir(objectDef, flipX, objId) {
  const frames = [];
  if (objectDef) {
    if (objectDef.frame) frames.push(objectDef.frame);
    if (objectDef.children) {
      for (const child of objectDef.children) {
        if (child.frame) frames.push(child.frame);
      }
    }
  }
  const text = frames.join(" ");
  let dir = 1;

  /*
  if (/slope_02[^0-9]|slope_04|slope_06|slope_02[bcd]_|pit_0[14]_slope_02|plank_01_slope_02|slope_square_02|slope_square_04|slope_square_05/.test(text)) {
    dir = -1;
  }
  */
  
  if (flipX) dir = -dir;
  return dir;
}
 
function _resolveSlopeOrientation(objectDef, levelObj) {
  let dir = _resolveSlopeDir(objectDef, levelObj.flipX, levelObj.id);
  let flipY = !!levelObj.flipY;
  const rot90 = Math.round((((levelObj.rot || 0) % 360) + 360) % 360 / 90) % 4;
  if (rot90 === 1) {
    const nextDir = flipY ? 1 : -1;
    flipY = dir < 0;
    dir = nextDir;
  } else if (rot90 === 2) {
    dir = -dir;
    flipY = !flipY;
  } else if (rot90 === 3) {
    const nextDir = flipY ? -1 : 1;
    flipY = !(dir < 0);
    dir = nextDir;
  }
  return { dir, flipY };
}
 
function _gdSlopeType(flipX, flipY, rotationDegrees) {
  const rot = (parseInt(rotationDegrees, 10) || 0) % 360;
  const fx = !!flipX, fy = !!flipY;
  const r0 = rot === 0;
  const r180 = Math.abs(rot) === 180;
  const r90 = rot === 90 || rot === -270;
  const r270 = rot === -90 || rot === 270;
  if (!fx && !fy) return r0 ? 0 : r90 ? 4 : r180 ? 3 : r270 ? 5 : null;
  if (!fx && fy)  return r0 ? 1 : r90 ? 7 : r180 ? 2 : r270 ? 6 : null;
  if (fx && !fy)  return r0 ? 2 : r90 ? 6 : r180 ? 1 : r270 ? 7 : null;
  return            r0 ? 3 : r90 ? 5 : r180 ? 0 : r270 ? 4 : null;
}

function _gdSlopeSolidAbove(type) {
  return type !== null && type < 7 && ((0x6a >> type) & 1) !== 0;
}
function _gdSlopeWallOnLeft(type) {
  return type !== null && ((type - 2) >>> 0 < 3 || type === 6);
}

const _SLOPE_DECO_RANGES = [
  [681, 708], [713, 716], [730, 763], [771, 772], [826, 829], [877, 878],
  [888, 961], [969, 970], [1014, 1015], [1033, 1034], [1037, 1038],
  [1041, 1092], [1108, 1188], [1198, 1199], [1256, 1306], [1316, 1317],
  [1758, 1900]
];

function _isDecorationSlopeId(id) {
  const n = parseInt(id, 10);
  if (!Number.isFinite(n)) return false;
  for (const [lo, hi] of _SLOPE_DECO_RANGES) {
    if (n >= lo && n <= hi) return true;
  }
  return false;
}

function gdObjectScale(levelObj) {
  const uniform = Number(levelObj?.scale);
  const fallback = Number.isFinite(uniform) ? uniform : 1;
  const scaleX = Number(levelObj?.scaleX);
  const scaleY = Number(levelObj?.scaleY);
  return {
    x: Number.isFinite(scaleX) ? scaleX : fallback,
    y: Number.isFinite(scaleY) ? scaleY : fallback
  };
}

function gdObjectWarp(levelObj) {
  const warp = Number(levelObj?.warp);
  return Number.isFinite(warp) ? warp : 0;
}

function gdWarpAxes(rotationDeg, warpDeg) {
  const toRad = Math.PI / 180;
  return {
    rotX: (rotationDeg - warpDeg / 2) * toRad,
    rotY: (rotationDeg + warpDeg / 2) * toRad
  };
}

function gdTransformLocalPoint(x, y, rotationDeg, scaleX, scaleY, warpDeg) {
  const { rotX, rotY } = gdWarpAxes(rotationDeg, warpDeg);
  return {
    x: Math.cos(rotY) * scaleX * x - Math.sin(rotX) * scaleY * y,
    y: Math.sin(rotY) * scaleX * x + Math.cos(rotX) * scaleY * y
  };
}

const _gdWarpLinear = new Phaser.GameObjects.Components.TransformMatrix();
const _gdWarpParent = new Phaser.GameObjects.Components.TransformMatrix();

function _gdWarpParentMatrix(sprite, camera, parentMatrix) {
  const warp = sprite._gdWarp;
  const rotX = warp.rotationX;
  const rotY = warp.rotationY;

  _gdWarpLinear.setTransform(
    Math.cos(rotY) * warp.scaleX, Math.sin(rotY) * warp.scaleX,
    -Math.sin(rotX) * warp.scaleY, Math.cos(rotX) * warp.scaleY,
    0, 0
  );

  let originX = sprite.x;
  let originY = sprite.y;
  if (camera.roundPixels) {
    originX = Math.floor(originX);
    originY = Math.floor(originY);
  }

  if (parentMatrix) _gdWarpParent.copyFrom(parentMatrix);
  else _gdWarpParent.loadIdentity();

  _gdWarpParent.translate(originX, originY);
  _gdWarpParent.multiply(_gdWarpLinear, _gdWarpParent);
  _gdWarpParent.translate(-originX, -originY);
  return _gdWarpParent;
}

function gdApplyEffectScale(sprite, factor) {
  const nextX = factor * (sprite._eeBaseScaleX ?? 1);
  const nextY = factor * (sprite._eeBaseScaleY ?? 1);
  if (sprite.scaleX !== nextX || sprite.scaleY !== nextY) sprite.setScale(nextX, nextY);
}

function applyGDObjectTransform(sprite, rotationDeg, scaleX, scaleY, warpDeg) {
  if (!sprite) return sprite;

  if (!warpDeg) {
    if (rotationDeg) sprite.setAngle(rotationDeg);
    if (scaleX !== 1 || scaleY !== 1) sprite.setScale(scaleX, scaleY);
    sprite._eeBaseScaleX = scaleX;
    sprite._eeBaseScaleY = scaleY;
    return sprite;
  }

  sprite._eeBaseScaleX = 1;
  sprite._eeBaseScaleY = 1;

  const { rotX, rotY } = gdWarpAxes(rotationDeg, warpDeg);
  sprite._gdWarp = { rotationX: rotX, rotationY: rotY, scaleX: scaleX, scaleY: scaleY };

  if (sprite._gdWarpHooked) return sprite;
  sprite._gdWarpHooked = true;

  const drawWebGL = sprite.renderWebGL;
  const drawCanvas = sprite.renderCanvas;

  sprite.renderWebGL = function (renderer, src, camera, parentMatrix) {
    drawWebGL.call(this, renderer, src, camera, _gdWarpParentMatrix(src, camera, parentMatrix));
  };
  sprite.renderCanvas = function (renderer, src, camera, parentMatrix) {
    drawCanvas.call(this, renderer, src, camera, _gdWarpParentMatrix(src, camera, parentMatrix));
  };

  return sprite;
}

function rotateSlopePoint(localX, localY, rotDeg) {
  const theta = -rotDeg * Math.PI / 180;
  const cosT = Math.cos(theta), sinT = Math.sin(theta);
  return { x: localX * cosT - localY * sinT, y: localX * sinT + localY * cosT };
}

function _createSlopeCollider(levelObj, objectDef, worldX, worldY) {
  const slopeData = _SLOPE_DATA[levelObj.id];
  if (!slopeData) return null;
  if (slopeData.sq) return null;
  if (_isDecorationSlopeId(levelObj.id)) return null;
  const _scaleRaw = Number(levelObj.scale);
  const _scale = Number.isFinite(_scaleRaw) && _scaleRaw > 0 ? _scaleRaw : 1;
  const _scaleX = Math.abs(Number(levelObj.scaleX)) || _scale;
  const _scaleY = Math.abs(Number(levelObj.scaleY)) || _scale;
  const hw0 = (slopeData.gw * a * _scaleX) / 2;
  const hh0 = (slopeData.gh * a * _scaleY) / 2;
  let vRight = { x: hw0, y: -hh0 };
  let vLo = { x: -hw0, y: -hh0 };
  let vHi = { x: hw0, y: hh0 };
  const fx = levelObj.flipX ? -1 : 1;
  const fy = levelObj.flipY ? -1 : 1;
  const flip = pt => ({ x: pt.x * fx, y: pt.y * fy });
  vRight = flip(vRight); vLo = flip(vLo); vHi = flip(vHi);
  const rotDeg = levelObj.rot || 0;
  vRight = rotateSlopePoint(vRight.x, vRight.y, rotDeg);
  vLo = rotateSlopePoint(vLo.x, vLo.y, rotDeg);
  vHi = rotateSlopePoint(vHi.x, vHi.y, rotDeg);
  const snap = pt => ({ x: Math.round(pt.x * 1e6) / 1e6, y: Math.round(pt.y * 1e6) / 1e6 });
  vRight = snap(vRight); vLo = snap(vLo); vHi = snap(vHi);
  const xs = [vRight.x, vLo.x, vHi.x];
  const ys = [vRight.y, vLo.y, vHi.y];
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const collider = new Collider(slopeType, worldX, worldY, w, h, 0);
  collider.objid = levelObj.id;
  collider.hypoAx = vLo.x; collider.hypoAy = vLo.y;
  collider.hypoBx = vHi.x; collider.hypoBy = vHi.y;
  collider.rightAx = vRight.x; collider.rightAy = vRight.y;
  const hypoDx = vHi.x - vLo.x;
  collider.slopeSolidBelow = Math.abs(hypoDx) < 0.01
    ? vRight.x < vLo.x
    : vRight.y < (vLo.y + ((vRight.x - vLo.x) / hypoDx) * (vHi.y - vLo.y));
  const rot90 = Math.round(((rotDeg % 360) + 360) % 360 / 90) % 4;
  const steep = rot90 === 1 || rot90 === 3;
  collider.slopeAngleDeg = steep ? (90 - slopeData.angle) : slopeData.angle;
  const { dir } = _resolveSlopeOrientation(objectDef, levelObj);
  collider.slopeDir = dir;
  collider.slopeFlipY = !collider.slopeSolidBelow;
  collider.slopeIsFilled = slopeData.sq;
  collider.slopeType = _gdSlopeType(levelObj.flipX, levelObj.flipY, levelObj.rot);
  collider.gdSolidAbove = _gdSlopeSolidAbove(collider.slopeType);
  collider.gdWallOnLeft = _gdSlopeWallOnLeft(collider.slopeType);
  return collider;
}

const flyPortal = "fly";
const cubePortal = "cube";
const portalWaveType = "portal_wave";
const portalUfoType = "portal_ufo";
const allObjects = window.allobjects();
for (const [objId, objectDef] of Object.entries(allObjects || {})) {
  if (!objectDef || typeof objectDef !== "object") continue;
  const animFrames = objectDef.animFrames;
  if (Array.isArray(animFrames) && animFrames.length && objectDef.frame && !/_color_/.test(objectDef.frame)
    && animFrames.every(f => /_color_\d+\.png$/.test(f))) {
    const basePrefix = objectDef.frame.replace(/_\d+\.png$/, "");
    const colorPrefix = animFrames[0].replace(/_color_\d+\.png$/, "");
    if (basePrefix === colorPrefix) {
      const ownFrame = f => typeof f === "string" && f.startsWith(basePrefix + "_");
      objectDef.children = (objectDef.children || []).filter(c => !ownFrame(c && c.frame));
      objectDef.children.unshift({
        frame: animFrames[animFrames.length - 1],
        localDy: 0,
        tint: 65280,
        z: -1,
        animFrames: animFrames.slice(),
        animInterval: objectDef.animInterval
      });
      objectDef.animFrames = animFrames.map(f => f.replace(/_color_(\d+\.png)$/, "_$1"));
    }
  }
  if (objectDef.glow === true || (objectDef.glow_frame && objectDef.glow_frame !== "none")) {
    objectDef.glow = true;
  }
}
if (!allObjects[745]) {
  allObjects[745] = {
    "can_color": false,
    "default_base_color_channel": 0,
    "frame": "portal_16_front_001.png",
    "glow_frame": "portal_16_front_glow_001.png",
    "gridH": 2.866666555404663,
    "gridW": 1.1333333253860474,
    "spritesheet": "GJ_GameSheet02-uhd",
    "type": "portal",
    "z": 10,
    "portalParticle": true,
    "portalParticleColor": 0xffff00
  };
}
if (!allObjects[1331]) {
  allObjects[1331] = {
    "can_color": false,
    "default_base_color_channel": 0,
    "frame": "portal_17_front_001.png",
    "glow_frame": "portal_17_front_glow_001.png",
    "gridH": 2.866666555404663,
    "gridW": 1.1333333253860474,
    "spritesheet": "GJ_GameSheet02-uhd",
    "type": "portal",
    "z": 10,
    "portalParticle": true,
    "portalParticleColor": 0x00ffff
  };
}
const _speedPortalIds = [200, 201, 202, 203, 1334];
const _speedPortalParticleColors = {
  200: 0xffa500,
  201: 0x00bfff,
  202: 0x00ff00,
  203: 0xff00ff,
  1334: 0xff3333
};
for (const _spId of _speedPortalIds) {
  allObjects[_spId] = Object.assign({
    gridW: 1,
    gridH: 1,
  }, allObjects[_spId] || {}, {
    type: "speed",
    portalParticle: true,
    portalParticleColor: _speedPortalParticleColors[_spId]
  });
}

const GD_SPEED_PIXELS_PER_SECOND = {
  HALF: 502.38,
  ONE_TIMES: 623.16,
  TWO_TIMES: 774.84,
  THREE_TIMES: 936.0,
  FOUR_TIMES: 1152.0
};

function getSpeedPixelsPerSecondFromKey(speedKey) {
  const speedValues = [
    GD_SPEED_PIXELS_PER_SECOND.ONE_TIMES,
    GD_SPEED_PIXELS_PER_SECOND.HALF,
    GD_SPEED_PIXELS_PER_SECOND.TWO_TIMES,
    GD_SPEED_PIXELS_PER_SECOND.THREE_TIMES,
    GD_SPEED_PIXELS_PER_SECOND.FOUR_TIMES
  ];
  const parsed = parseInt(speedKey ?? 0, 10);
  return speedValues[parsed] ?? GD_SPEED_PIXELS_PER_SECOND.ONE_TIMES;
}

function getSpeedPixelsPerSecondForPortalId(id) {
  const speedMap = {
    200: GD_SPEED_PIXELS_PER_SECOND.HALF,
    201: GD_SPEED_PIXELS_PER_SECOND.ONE_TIMES,
    202: GD_SPEED_PIXELS_PER_SECOND.TWO_TIMES,
    203: GD_SPEED_PIXELS_PER_SECOND.THREE_TIMES,
    1334: GD_SPEED_PIXELS_PER_SECOND.FOUR_TIMES
  };
  return speedMap[parseInt(id ?? 0, 10)] ?? null;
}

function getSpeedPortalValueForId(id) {
  const speedMap = {
    200: SpeedPortal.HALF,
    201: SpeedPortal.ONE_TIMES,
    202: SpeedPortal.TWO_TIMES,
    203: SpeedPortal.THREE_TIMES,
    1334: SpeedPortal.FOUR_TIMES
  };
  return speedMap[parseInt(id ?? 0, 10)] ?? null;
}

function calculateSongOffsetForX(targetX, startSpeedKey = 0, sourceObjects = null) {
  const targetWorldX = Math.max(0, Number(targetX) || 0);
  const objects = Array.isArray(sourceObjects) ? sourceObjects : [];
  const speedEvents = [];

  for (const obj of objects) {
    if (!obj) continue;
    const speedPixelsPerSecond = getSpeedPixelsPerSecondForPortalId(obj.id);
    const raw = obj._raw || {};
    const isTimeWarp = Number(obj.id) === 1935 && String(raw[11]) !== "1" && String(raw[62]) !== "1";
    if (speedPixelsPerSecond === null && !isTimeWarp) continue;
    const rawX = Number(raw[2] ?? raw["2"] ?? obj.x ?? 0);
    if (!Number.isFinite(rawX)) continue;

    const worldX = rawX * 2;
    if (worldX < 0 || worldX > targetWorldX) continue;
    if (isTimeWarp) {
      const timeWarp = Number(raw[120] ?? 1);
      if (Number.isFinite(timeWarp)) speedEvents.push({ x: worldX, timeWarp: Math.max(0.1, Math.min(2, timeWarp)) });
    } else {
      speedEvents.push({ x: worldX, speedPixelsPerSecond });
    }
  }

  speedEvents.sort((a, b) => a.x - b.x);

  let currentX = 0;
  let currentPixelsPerSecond = getSpeedPixelsPerSecondFromKey(startSpeedKey);
  let offsetSeconds = 0;
  let timeWarp = 1;

  const addSegment = (nextX) => {
    const dx = Math.max(0, nextX - currentX);
    offsetSeconds += dx / Math.max(0.000001, currentPixelsPerSecond * timeWarp);
    currentX = nextX;
  };

  for (const event of speedEvents) {
    const nextX = Math.max(0, Math.min(targetWorldX, event.x));
    addSegment(nextX);
    if (event.timeWarp !== undefined) timeWarp = event.timeWarp;
    else currentPixelsPerSecond = event.speedPixelsPerSecond;
  }

  addSegment(targetWorldX);
  return Math.max(0, offsetSeconds);
}

window.calculateGeometryDashSongOffsetForX = calculateSongOffsetForX;

const objsWithGlow = [1, 2, 3, 4, 6, 7, 83, 84, 1332, 67, 8, 39, 103, 392, 35, 36, 40, 140, 141, 62, 65, 66, 68, 195, 196, 1022, 1594, 91, 122, 116, 118, 117, 119, 121, 162,];
for (let obj of objsWithGlow) {
  if (allObjects[obj]) {
    allObjects[obj].glow = true;
  }
}

window._animatedSprites = [];
window._animTimer = 0;
const SECRET_COIN_OBJECT_ID = 142;
const USER_COIN_OBJECT_ID = 1329;
const SECRET_COIN_MAX_PER_LEVEL = 3;
const SECRET_COIN_ANIM_FRAMES = [
  "secretCoin_b_01_001.png",
  "secretCoin_b_01_002.png",
  "secretCoin_b_01_003.png",
  "secretCoin_b_01_004.png"
];
const USER_COIN_ANIM_FRAMES = [
  "secretCoin_2_b_01_001.png",
  "secretCoin_2_b_01_002.png",
  "secretCoin_2_b_01_003.png",
  "secretCoin_2_b_01_004.png"
];
const GD_UNIT_TO_PIXELS = 2;
const SHAKE_MAX_STRENGTH = 100;
const SHAKE_MAX_OFFSET = SHAKE_MAX_STRENGTH * GD_UNIT_TO_PIXELS;
function getObjectFromId(id) {
  return allObjects[id] || null;
}

const EMPTY_TRIGGER_LIST = Object.freeze([]);
window.LevelObject = class LevelObject {
  constructor(scene, cameraXRef) {
    this._scene = scene;
    this._cameraXRef = cameraXRef;
    this.additiveContainer = scene.add.container(0, 0).setDepth(-1);
    this.container = scene.add.container(0, 0);
    this.topContainer = scene.add.container(0, 0).setDepth(13);
    this.objects = [];
    this.endXPos = 0;
    this._groundY = 0;
    this._ceilingY = null;
    this._portalFreeMode = false;
    this._flyGroundActive = false;
    this._groundAnimFrom = 0;
    this._groundAnimTo = 0;
    this._groundAnimTime = 0;
    this._groundAnimDuration = 0;
    this._groundAnimating = false;
    this._groundTargetValue = 0;
    this._flyFloorY = 0;
    this._flyCeilingY = null;
    this._flyVisualOnly = false;
    this._flyVisualFloorInset = 0;
    this._flyVisualCeilingInset = 0;
    this.flyCameraTarget = null;
    this._colorTriggers = [];
    this._timeWarpTriggers = [];
    this.resetTimeWarpTriggers();
    this._colorTriggerIdx = 0;
    this._touchColorTriggers = [];
    this._touchColorTriggerActivated = new Set();
    this._touchSpawnTriggerActivated = new Set();
    this._touchMoveTriggerActivated = new Set();
    this._touchAlphaTriggerActivated = new Set();
    this._audioScaleSprites = [];
    this._editorTriggerVisuals = [];
    this._orbSprites = [];
    this._audioPulseSprites = [];
    this._coinSprites = [];
    this._secretCoinRunCollected = new Set();
    this._secretCoinCompleted = new Set();
    this._secretCoinSlotCount = 0;
    this._userCoinRunCollected = new Set();
    this._userCoinCompleted = new Set();
    this._userCoinSlotCount = 0;
    this._sawSprites = [];
    this._glowSpriteKeys = new Set();
    this._enterEffectTriggers = [];
    this._enterEffectTriggerIdx = 0;
    this._touchEnterEffectTriggerActivated = new Set();
    this._activeEnterEffect = 0;
    this._activeExitEffect = 0;
    this._customEnterTriggers = [];
    this._customEnterTriggerIdx = 0;
    this._touchCustomEnterTriggerActivated = new Set();
    this._customEnterEffects = [Array.from({ length: 101 }, () => []), Array.from({ length: 101 }, () => [])];
    this._areaTriggers = [];
    this._areaTriggerIdx = 0;
    this._touchAreaTriggerActivated = new Set();
    this._activeAreaEffects = [];
    this._areaTintedSprites = new Set();
    this._areaVisualSprites = new Set();
    this._pendingAreaVisuals = null;
    this._moveTriggers = [];
    this._moveTriggerIdx = 0;
    this._activeMoveTweens = [];
    this._alphaTriggers = [];
    this._alphaTriggerIdx = 0;
    this._activeAlphaTweens = [];
    this._rotateTriggers = [];
    this._rotateTriggerIdx = 0;
    this._touchRotateTriggerActivated = new Set();
    this._activeRotateTweens = [];
    this._scaleTriggers = [];
    this._scaleTriggerIdx = 0;
    this._activeScaleTweens = [];
    this._touchScaleTriggerActivated = new Set();
    this._groupScales = {};
    this._keyframePoints = [];
    this._keyframeTriggers = [];
    this._keyframeTriggerIdx = 0;
    this._touchKeyframeTriggerActivated = new Set();
    this._activeKeyframeAnimations = [];
    this._groupKeyframeTransforms = {};
    this._zoomTriggers = [];
    this._staticCameraTriggers = [];
    this._gameplayRotateTriggers = [];
    this._shaderTriggers = [];
    this._gradientTriggers = [];
    this._activeGradients = [];
    this._gradientTriggerIdx = 0;
    this._activeShaderWaves = [];
    this._cameraRotateTriggers = [];
    this._cameraEdges = [];
    this._cameraGuides = {};
    this._optionsTriggers = [];
    this._optionsTriggerIdx = 0;
    this._touchOptionsTriggerActivated = new Set();
    this.player1ControlsDisabled = false;
    this.player2ControlsDisabled = false;
    this._bgTriggers = [];
    this._bgTriggerIdx = 0;
    this._touchBgTriggerActivated = new Set();
    this.pendingBgId = null;
    this._forceBlocks = [];
    this._stopTriggers = [];
    this._stopTriggerIdx = 0;
    this._touchStopTriggerActivated = new Set();
    this._stoppedTriggerGroups = new Set();
    this._stoppedGroupScopes = new Map();
    this._followPlayerYTriggers = [];
    this._followPlayerYTriggerIdx = 0;
    this._activeFollowPlayerYTweens = [];
    this._touchFollowPlayerYTriggerActivated = new Set();
    this._followTriggers = [];
    this._followTriggerIdx = 0;
    this._activeFollowTweens = [];
    this._touchFollowTriggerActivated = new Set();
    this._toggleTriggers = [];
    this._toggleTriggerIdx = 0;
    this._touchToggleTriggerActivated = new Set();
    this._animationTriggers = [];
    this._animationTriggerIdx = 0;
    this._touchAnimationTriggerActivated = new Set();
    this._groupToggledOff = {};
    this._shakeTriggers = [];
    this._shakeTriggerIdx = 0;
    this._touchShakeTriggerActivated = new Set();
    this._playerVisTriggers = [];
    this._playerVisTriggerIdx = 0;
    this._touchPlayerVisActivated = new Set();
    this.playerHidden = false;
    this._shakeState = null;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    this._beastSprites = [];
    this._onDeathTriggers = [];
    this._onDeathTriggerIdx = 0;
    this._armedOnDeathTriggers = [];
    this._touchOnDeathTriggerActivated = new Set();
    this._touchTriggers = [];
    this._touchTriggerIdx = 0;
    this._activeTouchTriggers = [];
    this._touchTouchTriggerActivated = new Set();
    this._pickupTriggers = [];
    this._pickupTriggerIdx = 0;
    this._touchPickupTriggerActivated = new Set();
    this._bgEffectTriggers = [];
    this._bgEffectTriggerIdx = 0;
    this._touchBgEffectTriggerActivated = new Set();
    this.bgEffectEnabled = true;
    this._ghostTrailTriggers = [];
    this._ghostTrailTriggerIdx = 0;
    this._touchGhostTrailTriggerActivated = new Set();
    this.ghostTrailEnabled = false;
    this._counterLabels = [];
    this.elapsedTime = 0;
    this._points = 0;
    this._particleObjects = [];
    this._randomTriggers = [];
    this._randomTriggerIdx = 0;
    this._touchRandomTriggerActivated = new Set();
    this._offsetTriggers = [];
    this._offsetTriggerIdx = 0;
    this._touchOffsetTriggerActivated = new Set();
    this._activeOffsetTweens = [];
    this.cameraOffsetX = 0;
    this.cameraOffsetY = 0;
    this._endTriggers = [];
    this._endTriggerIdx = 0;
    this._touchEndTriggerActivated = new Set();
    this.endLevelRequested = false;
    this._countTriggers = [];
    this._collisionBlocks = [];
    this._collisionTriggers = [];
    this._collisionTriggerIdx = 0;
    this._touchCollisionTriggerActivated = new Set();
    this._activeCollisionTriggers = [];
    this._countTriggerIdx = 0;
    this._activeCountTriggers = [];
    this._touchCountTriggerActivated = new Set();
    this._instantCountTriggers = [];
    this._instantCountTriggerIdx = 0;
    this._touchInstantCountTriggerActivated = new Set();
    this._itemEditTriggers = [];
    this._itemEditTriggerIdx = 0;
    this._touchItemEditTriggerActivated = new Set();
    this._itemCompareTriggers = [];
    this._itemCompareTriggerIdx = 0;
    this._touchItemCompareTriggerActivated = new Set();
    this._itemPersistTriggers = [];
    this._itemPersistTriggerIdx = 0;
    this._touchItemPersistTriggerActivated = new Set();
    this._persistentItemIds = new Set();
    this._itemCounts = {};
    this._pulseTriggers = [];
    this._pulseTriggerIdx = 0;
    this._touchPulseTriggerActivated = new Set();
    this._activePulses = [];
    this._spawnTriggers = [];
    this._spawnTriggerIdx = 0;
    this._activeSpawnDelays = [];
    this._colorChannelSprites = {};
    this._ground2Tint = 0xffffff;
    this._groupSprites = {};
    this._animWaitSprites = [];
    this._resetobject = {};
    this._resetremovedobject = {};
    this._groupOffsets = {};
    this._groupRotations = {};
    this._groupOpacity = {};
    this._groupColliders = {};
    this._sections = [];
    this.objectSprites = [];
    this._sectionContainers = [];
    this._flatDepth = false;
    this._flatContainers = null;
    this._flatNeedsSort = false;
    this._spawnOrderCounter = 0;
    this._collisionSections = [];
    this._nearbyBuffer = [];
    this._visMinSec = -1;
    this._visMaxSec = -1;
    this._groundStartScreenY = b(0);
    this._ceilingStartScreenY = 0;
    this._activeStartPosIndex = -1; 
    this._startPositions = [];
    this._debugIdTextsList = [];
    this._debugIdEntries = [];
    this._debugIdEntriesByIndex = new Map();
    this._debugIdTextByIndex = new Map();
    this._debugIdLastCameraX = null;
    this._debugIdLastScreenWidth = null;
    this._invisibleBlockEntries = [];
    this._activeInvisibleBlocks = new Set();
    this._buildGround();
  }
  getStartPositions() {
      return this._startPositions.slice().sort((a, b) => a.x - b.x);
  }

  _breakblock(linkedObjectId) {
    if (!Number.isInteger(linkedObjectId)) return false;

        const brokenCollider = (this.objects || []).find(collider => collider?._eeObjectId === linkedObjectId);
    const spriteList = this.objectSprites?.[linkedObjectId];
    if (brokenCollider && !window.enableLDM && !window.isEditor && !this._scene?._editorPlaytestActive) {
      const sourceSprite = spriteList?.find(sprite => sprite && !sprite._eeIsGlowSprite);
      const debriscolor = sourceSprite?.tintTopLeft ?? 0xffffff;
      const debrisX = brokenCollider.x;
      const debrisY = b(brokenCollider.y) + 5;
      const debrisCount = 6 + Math.floor(Math.random() * 5);
      const debris = this._scene.add.particles(debrisX, debrisY, "GJ_WebSheet", {
        frame: "square.png",
        lifespan: { min: 300, max: 450 },
        speed: 0,
        scale: { start: 0.89, end: 0 },
        alpha: { start: 0.9, end: 0 },
        gravityY: 850,
        tint: debriscolor,
        blendMode: Phaser.BlendModes.ADD,
        frequency: -1,
        maxParticles: 10,
        emitting: false,
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Rectangle(-8, -2, 16, 4)
        },
        emitCallback: particle => {
          const direction = Math.random() < 0.5 ? -1 : 1;
          const scale = 0.43 + Math.random() * 0.52;
          particle.y += (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random());
          particle.velocityX = direction * (55 + Math.random() * 90);
          particle.velocityY = -(70 + Math.random() * 90);
          particle.scaleX = scale;
          particle.scaleY = scale;
        }
      });
      debris.setDepth(14);
      debris._eeLayer = 2;
      debris._eeWorldX = debrisX;
      debris._eeBaseY = debrisY;
      this._addToSection(debris);
      debris.once("complete", () => debris.destroy());
      debris.explode(debrisCount);

      const innerDebrisCount = 10 + Math.floor(Math.random() * 5);
      this._spawnParticleBurst(
        debrisX,
        debrisY,
        debriscolor,
        brokenCollider.w,
        brokenCollider.h,
        innerDebrisCount
      );
    }

    if (Array.isArray(spriteList)) {
      for (const sprite of [...spriteList]) {
        if (!sprite) continue;
        if (sprite._eeDebugIdEntry) sprite._eeDebugIdEntry.removed = true;
        if (sprite._eeInvisibleBlockEntry) {
          sprite._eeInvisibleBlockEntry.removed = true;
          this._activeInvisibleBlocks.delete(sprite._eeInvisibleBlockEntry);
        }
        if (sprite._eeIsGlowSprite && Array.isArray(this._glowSprites)) {
          const glowIdx = this._glowSprites.indexOf(sprite);
          if (glowIdx !== -1) this._glowSprites.splice(glowIdx, 1);
        }
        if (typeof sprite.destroy === "function") {
          sprite.destroy();
        }
      }
      delete this.objectSprites[linkedObjectId];
    }
    const debugEntry = this._debugIdEntriesByIndex?.get(linkedObjectId);
    if (debugEntry) debugEntry.removed = true;
    this._debugIdTextByIndex?.delete(linkedObjectId);
    if (this._debugIdTextsList?.length) {
      this._debugIdTextsList = this._debugIdTextsList.filter(text => text?._eeObjectId !== linkedObjectId);
    }

    if (Array.isArray(this._glowSprites)) {
      for (const glow of [...this._glowSprites]) {
        if (glow && glow._eeObjectId === linkedObjectId) {
          if (typeof glow.destroy === "function") glow.destroy();
          const glowIdx = this._glowSprites.indexOf(glow);
          if (glowIdx !== -1) this._glowSprites.splice(glowIdx, 1);
        }
      }
    }

    if (this._glowSpriteKeys) {
      const remainingGlowKeys = new Set();
      for (const glow of this._glowSprites || []) {
        if (!glow || !glow.texture || !glow.frame) continue;
        const key = `${glow._eeWorldX ?? glow.x}:${glow._eeBaseY ?? glow.y}:${glow.texture.key}/${glow.frame.name || glow.frame.textureFrame || glow.frame.key || glow.frame}`;
        if (key) remainingGlowKeys.add(key);
      }
      this._glowSpriteKeys = remainingGlowKeys;
    }

    const collidersToRemove = [];
    for (const collider of this.objects || []) {
      if (collider && collider._eeObjectId === linkedObjectId) {
        collidersToRemove.push(collider);
      }
    }

    for (const collider of collidersToRemove) {
      if (!collider) continue;
      const sectionIndex = Number.isInteger(collider._eeCollisionSectionIndex) ? collider._eeCollisionSectionIndex : null;
      if (sectionIndex !== null && Array.isArray(this._collisionSections?.[sectionIndex])) {
        const section = this._collisionSections[sectionIndex];
        const idx = section.indexOf(collider);
        if (idx !== -1) section.splice(idx, 1);
      }

      const objectsIdx = this.objects.indexOf(collider);
      if (objectsIdx !== -1) this.objects.splice(objectsIdx, 1);

      const groupIds = Array.isArray(collider._eeGroups) ? collider._eeGroups : [];
      for (const groupId of groupIds) {
        const groupColliders = this._groupColliders?.[groupId];
        if (Array.isArray(groupColliders)) {
          const groupIdx = groupColliders.indexOf(collider);
          if (groupIdx !== -1) groupColliders.splice(groupIdx, 1);
          if (!groupColliders.length) delete this._groupColliders[groupId];
        }
      }
      this._groupLayoutVersion = (this._groupLayoutVersion || 0) + 1;
    }

    const restoreLevelObj = this._resetobject?.[linkedObjectId];
    if (restoreLevelObj) {
      this._resetremovedobject[linkedObjectId] = restoreLevelObj;
      delete this._resetobject[linkedObjectId];
    }

    return true;
  }

  _spawnParticleBurst(worldX, baseY, tint, width, height, count, options = {}) {
    if (window.enableLDM || window.isEditor || this._scene?._editorPlaytestActive) return null;

    const yJitter = options.yJitter ?? 2;
    const speedMin = options.speedMin ?? 65;
    const speedRange = options.speedRange ?? 65;
    const jumpBoost = options.jumpBoost ?? 25;
    const debris = this._scene.add.particles(worldX, baseY, "GJ_WebSheet", {
      frame: "square.png",
      lifespan: { min: 350, max: 500 },
      speed: 0,
      scale: { start: 0.7, end: 0 },
      alpha: { start: 0.8, end: 0 },
      gravityY: 650,
      tint,
      blendMode: Phaser.BlendModes.ADD,
      frequency: -1,
      maxParticles: count,
      emitting: false,
      emitZone: {
        type: "random",
        source: new Phaser.Geom.Rectangle(
          -Math.max(1, width) / 2,
          -Math.max(1, height) / 2,
          Math.max(1, width),
          Math.max(1, height)
        )
      },
      emitCallback: particle => {
        particle.y += (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * (yJitter - 1));
        const distance = Math.hypot(particle.x, particle.y) || 1;
        const speed = speedMin + Math.random() * speedRange;
        particle.velocityX = particle.x / distance * speed;
        particle.velocityY = particle.y / distance * speed - jumpBoost;
        const scale = 0.37 + Math.random() * 0.36;
        particle.scaleX = scale;
        particle.scaleY = scale;
      }
    });
    debris.setDepth(14);
    debris._eeLayer = 2;
    debris._eeWorldX = worldX;
    debris._eeBaseY = baseY;
    this._addToSection(debris);
    debris.once("complete", () => debris.destroy());
    debris.explode(count);
    return debris;
  }

  _resetremovedobjects() {
    if (!this._resetremovedobject || !Object.keys(this._resetremovedobject).length) {
      return;
    }

    const entries = Object.entries(this._resetremovedobject);
    this._resetremovedobject = {};
    for (const [, levelObj] of entries) {
      if (!levelObj) continue;
      if (parseInt(levelObj.id ?? 0, 10) !== 143) continue;
      this._spawnObject(levelObj);
    }
  }

  getSongOffsetForX(targetX, options = {}) {
      const sourceObjects = Array.isArray(options.sourceObjects)
        ? options.sourceObjects
        : (Array.isArray(window.levelObjects) ? window.levelObjects : (this._sourceLevelObjects || []));
      const startSpeedKey = options.startSpeedKey ?? window.settingsMap?.["kA4"] ?? 0;
      return calculateSongOffsetForX(targetX, startSpeedKey, sourceObjects);
  }

  _isTriggerSpawnTriggered(levelObj) {
    return String(levelObj?._raw?.[62] ?? levelObj?._raw?.["62"] ?? "0") === "1";
  }

  _getTeleportPortalYOffset(levelObj) {
    const raw = levelObj?._raw || {};
    const hasOffset = raw[54] !== undefined || raw["54"] !== undefined;
    const parsed = parseFloat(hasOffset ? (raw[54] ?? raw["54"]) : 90);
    return Number.isFinite(parsed) ? parsed : 90;
  }

  _normalizeTeleportPortals(levelObjects) {
    if (!Array.isArray(levelObjects)) return [];

    const normalized = [];
    const standaloneExitPortals = [];

    for (const obj of levelObjects) {
      if (!obj) continue;
      if (parseInt(obj.id ?? 0, 10) === 749) {
        standaloneExitPortals.push(obj);
      } else {
        normalized.push(obj);
      }
    }

    for (const exitObj of standaloneExitPortals) {
      const exitX = parseFloat(exitObj.x ?? exitObj._raw?.[2] ?? exitObj._raw?.["2"] ?? 0) || 0;
      let enterObj = null;
      let bestDistance = Infinity;

      for (const candidate of normalized) {
        if (!candidate || parseInt(candidate.id ?? 0, 10) !== 747) continue;
        const candidateX = parseFloat(candidate.x ?? candidate._raw?.[2] ?? candidate._raw?.["2"] ?? 0) || 0;
        const distance = Math.abs(candidateX - exitX);
        if (distance < bestDistance) {
          bestDistance = distance;
          enterObj = candidate;
        }
      }

      if (enterObj) {
        const enterY = parseFloat(enterObj.y ?? enterObj._raw?.[3] ?? enterObj._raw?.["3"] ?? 0) || 0;
        const exitY = parseFloat(exitObj.y ?? exitObj._raw?.[3] ?? exitObj._raw?.["3"] ?? enterY) || enterY;
        const yOffset = exitY - enterY;
        enterObj._raw = enterObj._raw || {};
        enterObj._raw[54] = String(yOffset);
        enterObj._raw["54"] = String(yOffset);
      }
    }

    return normalized.filter(Boolean);
  }

  _getLevelObjectGroupIds(levelObj) {
    const values = [];
    const addRawGroups = (rawGroups) => {
      String(rawGroups ?? "")
        .split(".")
        .map(value => parseInt(value, 10))
        .filter(value => Number.isFinite(value) && value > 0)
        .forEach(value => values.push(value));
    };

    addRawGroups(levelObj?._raw?.[33] ?? levelObj?._raw?.["33"]);
    addRawGroups(levelObj?._raw?.[57] ?? levelObj?._raw?.["57"]);
    addRawGroups(levelObj?.groups);

    return [...new Set(values)];
  }

  _parseSingleTriggerGroupId(value, fallback = 0) {
    const parts = String(value ?? "")
      .split(/[,.]/)
      .map(part => parseInt(part.trim(), 10))
      .filter(groupId => Number.isFinite(groupId) && groupId > 0);
    return parts.length ? parts[0] : fallback;
  }

  _parseRotateTriggerGroups(raw) {
    const targetRaw = raw?.[51] ?? raw?.["51"] ?? 0;
    const centerRaw = raw?.[71] ?? raw?.["71"] ?? 0;
    const targetParts = String(targetRaw ?? "")
      .split(/[,.]/)
      .map(part => parseInt(part.trim(), 10))
      .filter(groupId => Number.isFinite(groupId) && groupId > 0);
    const centerParts = String(centerRaw ?? "")
      .split(/[,.]/)
      .map(part => parseInt(part.trim(), 10))
      .filter(groupId => Number.isFinite(groupId) && groupId > 0);
    const targetGroup = targetParts.length ? targetParts[0] : 0;
    const centerGroup = centerParts.length ? centerParts[0] : 0;
    return { targetGroup, centerGroup };
  }

  _makeTriggerBase(levelObj, linkedObjectId) {
    return {
      uid: linkedObjectId,
      spawnTriggered: this._isTriggerSpawnTriggered(levelObj),
      groups: this._getLevelObjectGroupIds(levelObj)
    };
  }

  _triggerHasGroup(trigger, groupId) {
    const target = parseInt(groupId ?? 0, 10);
    return target > 0 && Array.isArray(trigger?.groups) && trigger.groups.includes(target);
  }

  resetTimeWarpTriggers() {
    this._timeWarp = 1;
    this._timeWarpTriggerIdx = 0;
    this._timeWarpTouchActivated = new Set();
    this._dashTouchIndex = null;
    this._timeWarpTriggers.sort((a, b) => a.x - b.x);
  }

  _executeTimeWarpTrigger(trig) {
    if (!this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    const value = Number(trig.raw?.[120] ?? 1);
    if (Number.isFinite(value)) this._timeWarp = Math.max(0.1, Math.min(2, value));
  }

  checkTimeWarpTriggers(playerX, playerY = null, secondaryY = null) {
    while (this._timeWarpTriggerIdx < this._timeWarpTriggers.length) {
      const trig = this._timeWarpTriggers[this._timeWarpTriggerIdx];
      if (trig.x > playerX) break;
      this._timeWarpTriggerIdx++;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeTimeWarpTrigger(trig);
    }
    if (playerY === null) return;
    const px = Number(playerX) || 0;
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._timeWarpTriggers, px, halfHitbox)) {
      if (!trig.touchTriggered || trig.spawnTriggered || this._timeWarpTouchActivated.has(trig.uid) ||
          !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) continue;
      if (this._isTouchTriggerHit(px, playerY, trig, halfHitbox) ||
          (secondaryY !== null && this._isTouchTriggerHit(px, secondaryY, trig, halfHitbox))) {
        this._timeWarpTouchActivated.add(trig.uid);
        this._executeTimeWarpTrigger(trig);
      }
    }
  }

  saveTimeWarpState() {
    return { value: this._timeWarp, index: this._timeWarpTriggerIdx, touched: [...this._timeWarpTouchActivated] };
  }

  restoreTimeWarpState(saved, playerX) {
    if (!saved) { this.checkTimeWarpTriggers(playerX); return; }
    this._timeWarp = saved.value;
    this._timeWarpTriggerIdx = saved.index;
    this._timeWarpTouchActivated = new Set(saved.touched);
  }

  fastForwardTriggers(targetX, colorManager) {
    const triggers = this._colorTriggers.sort((a, b) => a.x - b.x);

    for (let trigger of triggers) {
      if (trigger.touchTriggered || !this._isTriggerSaveObjectLive(trigger.uid)) continue;
      if (trigger.x <= targetX) {
        colorManager.triggerColor(trigger.index, trigger.color, 0, trigger.copy, trigger.opacity);
        this.setChannelBlending(trigger.index, !!trigger.blending);
      } else {
        break;
      }
    }

    if (Array.isArray(this._toggleTriggers)) {
      for (let trigger of this._toggleTriggers) {
        if (trigger.touchTriggered || trigger.spawnTriggered || !this._isTriggerSaveObjectLive(trigger.uid)) continue;
        if (trigger.x <= targetX) {
          this._executeToggleTrigger(trigger);
        } else {
          break;
        }
      }
    }

    this._settleGroupTriggers(targetX);
    this.checkTimeWarpTriggers(targetX);
    this.checkAnimationTriggers(targetX);

    if (Array.isArray(this._pickupTriggers)) {
      this.checkPickupTriggers(targetX, colorManager);
    }
    if (Array.isArray(this._countTriggers)) {
      this.checkCountTriggers(targetX, colorManager);
    }
    if (Array.isArray(this._collisionTriggers)) {
      this.checkCollisionTriggers(targetX);
    }
    if (Array.isArray(this._instantCountTriggers)) {
      this.checkInstantCountTriggers(targetX, colorManager);
    }
    if (Array.isArray(this._itemPersistTriggers)) {
      this.checkItemPersistTriggers(targetX, colorManager);
    }
    if (Array.isArray(this._itemEditTriggers)) {
      this.checkItemEditTriggers(targetX, colorManager);
    }
    if (Array.isArray(this._itemCompareTriggers)) {
      this.checkItemCompareTriggers(targetX, colorManager);
    }
    if (Array.isArray(this._onDeathTriggers)) {
      this.checkOnDeathTriggers(targetX);
    }
    if (Array.isArray(this._touchTriggers)) {
      this.checkTouchTriggers(targetX);
    }
  }
  _settleGroupTriggers(targetX) {
    this._groupOffsets ||= {};
    this._groupRotations ||= {};
    this._groupOpacity ||= {};
    this.beginGroupTransformBatch();
    const dirty = this._getDirtyGroupSet();

    while (this._moveTriggerIdx < this._moveTriggers.length) {
      const trig = this._moveTriggers[this._moveTriggerIdx];
      if (trig.x > targetX) break;
      this._moveTriggerIdx++;
      if (trig.spawnTriggered || trig.touchTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      if (trig.lockX || trig.lockY || trig.lockCameraX || trig.lockCameraY) continue;
      if (!this._groupOffsets[trig.targetGroup]) {
        this._groupOffsets[trig.targetGroup] = { x: 0, y: 0 };
      }
      const off = this._groupOffsets[trig.targetGroup];
      off.x += trig.offsetX;
      off.y -= trig.offsetY;
      dirty.add(trig.targetGroup);
    }

    while (this._rotateTriggerIdx < this._rotateTriggers.length) {
      const trig = this._rotateTriggers[this._rotateTriggerIdx];
      if (trig.x > targetX) break;
      this._rotateTriggerIdx++;
      if (trig.spawnTriggered || trig.touchTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      if (!this._groupRotations[trig.targetGroup]) {
        this._groupRotations[trig.targetGroup] = { totalRad: 0, centerGroupId: trig.centerGroup || 0, lockRotation: !!trig.lockRotation };
      }
      const rotState = this._groupRotations[trig.targetGroup];
      rotState.totalRad += (trig.degrees + trig.times360 * 360) * Math.PI / 180;
      rotState.centerGroupId = trig.centerGroup || 0;
      rotState.lockRotation = !!trig.lockRotation;
      dirty.add(trig.targetGroup);
    }

    while (this._alphaTriggerIdx < this._alphaTriggers.length) {
      const trig = this._alphaTriggers[this._alphaTriggerIdx];
      if (trig.x > targetX) break;
      this._alphaTriggerIdx++;
      if (trig.spawnTriggered || trig.touchTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      this._groupOpacity[trig.targetGroup] = Math.max(0, Math.min(1, trig.targetOpacity));
      this._alphaForceApply = true;
    }

    this.flushGroupTransformBatch();
  }
  loadLevel(levelData) {
    let {
      objects: levelObjects,
      settings: settingslist
    } = parseLevel(levelData);
    levelObjects = this._normalizeTeleportPortals(levelObjects);
    let secretCoinCount = 0;
    let userCoinCount = 0;
    const isOfficialLevel = this._isOfficialLevel();
    levelObjects = levelObjects.filter(levelObj => {
      const objectId = parseInt(levelObj?.id ?? 0, 10);
      if (objectId === SECRET_COIN_OBJECT_ID && !isOfficialLevel) return false;
      if (objectId === USER_COIN_OBJECT_ID && isOfficialLevel) return false;
      if (objectId === USER_COIN_OBJECT_ID) {
        if (userCoinCount >= SECRET_COIN_MAX_PER_LEVEL) return false;
        userCoinCount++;
        return true;
      }
      if (objectId !== SECRET_COIN_OBJECT_ID) return true;
      if (secretCoinCount >= SECRET_COIN_MAX_PER_LEVEL) return false;
      secretCoinCount++;
      return true;
    });
    window._animatedSprites.length = 0;
    this._animWaitSprites = [];
    this._cullableEmitters = [];
    this._secretCoinRunCollected.clear();
    this._secretCoinCompleted = this._loadSecretCoinProgress();
    this._secretCoinSlotCount = 0;
    this._userCoinRunCollected.clear();
    this._userCoinCompleted = window.isEditor ? new Set() : this._loadUserCoinProgress();
    this._userCoinSlotCount = 0;
    this._itemCounts = {};
    this._persistentItemIds = new Set();
    this._sourceLevelObjects = levelObjects;
    this._setUpSettings(settingslist);
    this._flatDepth = !window.enableLDM && !window.isEditor;
    this._channelBlendingInitial = { ...(this._channelBlending || {}) };
    this._spawnLevelObjects(levelObjects);
    this.checkToggleTriggers?.(0);
    this.checkItemPersistTriggers?.(0);
    this.checkPickupTriggers?.(0);
    this.checkCountTriggers?.(0);
    this.checkCollisionTriggers?.(0);
    this.checkInstantCountTriggers?.(0);
    this.checkItemEditTriggers?.(0);
    this.checkItemCompareTriggers?.(0);
    this.checkOnDeathTriggers?.(0);
    this.checkTouchTriggers?.(0);
    window.levelObjects = levelObjects;
    window.settingslist = settingslist;
  }

  _isOfficialLevel() {
    const levelId = window.currentlevel?.[2];
    return !!levelId && Array.isArray(window.allLevels) && window.allLevels.some(level => level?.[2] === levelId);
  }

  _isStoredUserLevel() {
    return String(window.currentlevel?.[2] || "").startsWith("local_");
  }

  _secretCoinProgressKey() {
    return `gd_secretCoins_${window.currentlevel?.[2] || "level_1"}`;
  }

  _userCoinProgressKey() {
    return `gd_userCoins_${window.currentlevel?.[2] || "level_1"}`;
  }

  _loadSecretCoinProgress() {
    if (!this._isOfficialLevel()) return new Set();
    try {
      const saved = JSON.parse(localStorage.getItem(this._secretCoinProgressKey()) || "[]");
      return new Set(Array.isArray(saved) ? saved.slice(0, SECRET_COIN_MAX_PER_LEVEL).map(String) : []);
    } catch (_error) {
      return new Set();
    }
  }

  _loadUserCoinProgress() {
    if (window.isEditor || this._isOfficialLevel()) return new Set();
    try {
      const saved = JSON.parse(localStorage.getItem(this._userCoinProgressKey()) || "[]");
      return new Set(Array.isArray(saved) ? saved.slice(0, SECRET_COIN_MAX_PER_LEVEL).map(String) : []);
    } catch (_error) {
      return new Set();
    }
  }

  resetUserCoinsForEditor() {
    this._userCoinRunCollected.clear();
    this._userCoinCompleted.clear();
    for (const sprite of this._coinSprites) {
      if (sprite?._userCoinId === undefined) continue;
      this._setUserCoinAnimation(sprite, false);
      sprite.setVisible(true).setAlpha(1);
    }
    for (const collider of this.objects) {
      if (collider?.userCoinId !== undefined) {
        collider._userCoinCompleted = false;
        collider.activated = false;
      }
    }
  }

  resetCoinsForEditorCompletion() {
    this._editorEndSecretCoinSlots = new Set(
      this._coinSprites
        .filter(sprite => sprite?._secretCoinSlot !== undefined && this._secretCoinRunCollected.has(String(sprite._secretCoinId)))
        .map(sprite => sprite._secretCoinSlot)
        .filter(slot => Number.isInteger(slot))
    );
    this._editorEndUserCoinSlots = new Set(
      this._coinSprites
        .filter(sprite => sprite?._userCoinSlot !== undefined && this._userCoinRunCollected.has(String(sprite._userCoinId)))
        .map(sprite => sprite._userCoinSlot)
        .filter(slot => Number.isInteger(slot))
    );
    this._secretCoinRunCollected.clear();
    this._userCoinRunCollected.clear();
    this._secretCoinCompleted.clear();
    this._userCoinCompleted.clear();
    for (const sprite of this._coinSprites) {
      if (sprite?._secretCoinId !== undefined) this._setSecretCoinAnimation(sprite, false);
      if (sprite?._userCoinId !== undefined) this._setUserCoinAnimation(sprite, false);
      if (sprite) sprite.setVisible(true).setAlpha(1);
    }
    for (const collider of this.objects) {
      if (collider?.secretCoinId !== undefined || collider?.userCoinId !== undefined) {
        collider._secretCoinCompleted = false;
        collider._userCoinCompleted = false;
        collider.activated = false;
      }
    }
  }

  _setSecretCoinAnimation(sprite, collected) {
    if (!sprite) return;
    sprite._animFrames = collected ? SECRET_COIN_ANIM_FRAMES : [
      "secretCoin_01_001.png",
      "secretCoin_01_002.png",
      "secretCoin_01_003.png",
      "secretCoin_01_004.png"
    ];
    sprite._animIdx = 0;
    const frameInfo = getAtlasFrame(this._scene, sprite._animFrames[0]);
    if (frameInfo) sprite.setTexture(frameInfo.atlas, frameInfo.frame);
    sprite._secretCoinCompleted = !!collected;
  }

  _setUserCoinAnimation(sprite, collected) {
    if (!sprite) return;
    sprite._animFrames = collected ? USER_COIN_ANIM_FRAMES : [
      "secretCoin_2_01_001.png",
      "secretCoin_2_01_002.png",
      "secretCoin_2_01_003.png",
      "secretCoin_2_01_004.png"
    ];
    sprite._animIdx = 0;
    const frameInfo = getAtlasFrame(this._scene, sprite._animFrames[0]);
    if (frameInfo) sprite.setTexture(frameInfo.atlas, frameInfo.frame);
    sprite._userCoinCompleted = !!collected;
  }

  tryCollectSecretCoin(collider) {
    if (collider?.secretCoinId === undefined || this._secretCoinCompleted.has(String(collider.secretCoinId))) return false;
    if (this._secretCoinRunCollected.has(String(collider.secretCoinId))) return false;
    if (this._secretCoinRunCollected.size >= SECRET_COIN_MAX_PER_LEVEL) return false;
    this._secretCoinRunCollected.add(String(collider.secretCoinId));
    this._points = (Number(this._points) || 0) + 1;
    this._updateCounterLabels();
    return true;
  }

  tryCollectUserCoin(collider) {
    if (collider?.userCoinId === undefined || this._userCoinCompleted.has(String(collider.userCoinId))) return false;
    if (this._userCoinRunCollected.has(String(collider.userCoinId))) return false;
    if (this._userCoinRunCollected.size >= SECRET_COIN_MAX_PER_LEVEL) return false;
    this._userCoinRunCollected.add(String(collider.userCoinId));
    this._points = (Number(this._points) || 0) + 1;
    this._updateCounterLabels();
    return true;
  }

  commitSecretCoins() {
    if (!this._isOfficialLevel()) return;
    const saved = this._loadSecretCoinProgress();
    const newlyCollected = [...this._secretCoinRunCollected]
      .filter(id => !saved.has(id))
      .slice(0, SECRET_COIN_MAX_PER_LEVEL - saved.size);
    for (const id of newlyCollected) saved.add(id);
    if (!newlyCollected.length) return;

    localStorage.setItem(this._secretCoinProgressKey(), JSON.stringify([...saved].slice(0, SECRET_COIN_MAX_PER_LEVEL)));
    const collectedSlots = this._coinSprites
      .filter(sprite => sprite?._secretCoinId !== undefined && saved.has(String(sprite._secretCoinId)))
      .map(sprite => sprite._secretCoinSlot)
      .filter(slot => Number.isInteger(slot))
      .slice(0, SECRET_COIN_MAX_PER_LEVEL);
    localStorage.setItem(`${this._secretCoinProgressKey()}_slots`, JSON.stringify(collectedSlots));
    this._secretCoinCompleted = saved;
    this._scene._totalsecretcoins = (this._scene._totalsecretcoins || 0) + newlyCollected.length;
    window._totalsecretcoins = this._scene._totalsecretcoins;
    localStorage.setItem("gd_totalsecretcoins", String(this._scene._totalsecretcoins));
    for (const sprite of this._coinSprites) {
      if (sprite?._secretCoinId !== undefined && saved.has(String(sprite._secretCoinId))) {
        this._setSecretCoinAnimation(sprite, true);
        sprite.setVisible(true).setAlpha(1);
      }
    }
  }

  commitUserCoins() {
    if (window.isEditor || this._isOfficialLevel() || this._isStoredUserLevel()) return;
    const saved = this._loadUserCoinProgress();
    const newlyCollected = [...this._userCoinRunCollected]
      .filter(id => !saved.has(id))
      .slice(0, SECRET_COIN_MAX_PER_LEVEL - saved.size);
    for (const id of newlyCollected) saved.add(id);
    if (!newlyCollected.length) return;

    localStorage.setItem(this._userCoinProgressKey(), JSON.stringify([...saved].slice(0, SECRET_COIN_MAX_PER_LEVEL)));
    const collectedSlots = this._coinSprites
      .filter(sprite => sprite?._userCoinId !== undefined && saved.has(String(sprite._userCoinId)))
      .map(sprite => sprite._userCoinSlot)
      .filter(slot => Number.isInteger(slot))
      .slice(0, SECRET_COIN_MAX_PER_LEVEL);
    localStorage.setItem(`${this._userCoinProgressKey()}_slots`, JSON.stringify(collectedSlots));
    this._userCoinCompleted = saved;
    this._scene._totalusercoins = (this._scene._totalusercoins || 0) + newlyCollected.length;
    window._totalusercoins = this._scene._totalusercoins;
    localStorage.setItem("gd_totalusercoins", String(this._scene._totalusercoins));
    for (const sprite of this._coinSprites) {
      if (sprite?._userCoinId !== undefined && saved.has(String(sprite._userCoinId))) {
        this._setUserCoinAnimation(sprite, true);
        sprite.setVisible(true).setAlpha(1);
      }
    }
  }
  _setUpSettings(settingsStr) {
    this._initialColors = {};
    this._initialCopies = {};
    this._initialOpacity = {};
    this._channelBlending = { 1007: true };
    this._backgroundId = null;
    this._groundId = null;
    if (!settingsStr) return;
    let pairs = settingsStr.split(",");
    window.settingsMap = {};
    for (let i = 0; i + 1 < pairs.length; i += 2) {
      settingsMap[pairs[i]] = pairs[i + 1];
    }
    let colorStr = settingsMap["kS38"];
    window._backgroundId = getBackgroundDisplayId(settingsMap["kA6"]);
    window._groundId = getGroundTextureId(settingsMap["kA7"]);
    if (colorStr) {
      let channels = colorStr.split("|");
      for (let ch of channels) {
        if (!ch) continue;
        let props = ch.split("_");
        let colorProps = {};
        for (let j = 0; j + 1 < props.length; j += 2) {
          colorProps[parseInt(props[j], 10)] = props[j + 1];
        }
        let channelId = parseInt(colorProps[6], 10);
        if (channelId === 1005 || channelId === 1006) {
          this._channelBlending[channelId] = colorProps[5] === "1";
          continue;
        }
        if (channelId === 1007) continue;
        if (!isNaN(channelId)) {
          this._initialColors[channelId] = {
            r: parseInt(colorProps[1] || "255", 10),
            g: parseInt(colorProps[2] || "255", 10),
            b: parseInt(colorProps[3] || "255", 10)
          };
          this._channelBlending[channelId] = colorProps[5] === "1";
          const channelOpacity = parseFloat(colorProps[7]);
          if (Number.isFinite(channelOpacity) && channelOpacity !== 1) {
            this._initialOpacity[channelId] = Math.max(0, Math.min(1, channelOpacity));
          }
          const copySource = parseInt(colorProps[9] || "0", 10);
          if (copySource > 0 && copySource !== channelId) {
            this._initialCopies[channelId] = {
              source: copySource,
              hsv: parseChannelHsv(colorProps[10])
            };
          }
        }
      }
    }
    let parseColorEntry = (str) => {
      if (!str) return null;
      let props = str.split("_");
      let cp = {};
      for (let j = 0; j + 1 < props.length; j += 2) {
        cp[parseInt(props[j], 10)] = props[j + 1];
      }
      return {
        r: parseInt(cp[1] || "255", 10),
        g: parseInt(cp[2] || "255", 10),
        b: parseInt(cp[3] || "255", 10)
      };
    };
    const legacyHeaderChannels = {
      kS29: 1000,
      kS30: 1001,
      kS31: 1002,
      kS32: 1004,
      kS33: 1,
      kS34: 2,
      kS35: 3,
      kS36: 4,
      kS37: 1003
    };
    for (const headerKey in legacyHeaderChannels) {
      const channelId = legacyHeaderChannels[headerKey];
      if (this._initialColors[channelId] || !settingsMap[headerKey]) continue;
      const col = parseColorEntry(settingsMap[headerKey]);
      if (col) {
        this._initialColors[channelId] = col;
        const entryProps = {};
        const legacyParts = settingsMap[headerKey].split("_");
        for (let propIndex = 0; propIndex + 1 < legacyParts.length; propIndex += 2) {
          entryProps[parseInt(legacyParts[propIndex], 10)] = legacyParts[propIndex + 1];
        }
        this._channelBlending[channelId] = entryProps[5] === "1";
      }
    }
    this._legacyColorLevel = !settingsMap["kS38"] && !!settingsMap["kS29"];
    if (this._legacyColorLevel) this._channelBlending[1002] = true;
  }
  _buildGround() {
    if (window.isEditor) return; // not dealing with ts rn
    const scene = this._scene;
    window._groundId = window._groundId ? window._groundId : "00";
    
    const groundFrame = scene.textures.getFrame("groundSquare_" + window._groundId + "_001.png");
    this._tileW = groundFrame ? groundFrame.width : 1012;
    this._groundTiles = [];
    this._ceilingTiles = [];
    this._ground2Tiles = [];
    this._ceiling2Tiles = [];
    const ground2TexKey = "groundSquare_" + window._groundId + "_2_001.png";
    const hasGround2 = scene.textures.exists(ground2TexKey);
    let tileCount = Math.ceil(screenWidth / this._tileW) + 2;
    let groundY = b(0);
    const startX = -centerX;
    for (let i = 0; i < tileCount; i++) {
      let tileX = startX + i * this._tileW;
      let groundTile = scene.add.image(0, groundY, "groundSquare_" + window._groundId + "_001.png");
      groundTile.setOrigin(0, 0);
      groundTile.setTint(17578);
      groundTile.setDepth(20);
      groundTile._worldX = tileX;
      this._groundTiles.push(groundTile);
      if (hasGround2) {
        let ground2Tile = scene.add.image(0, groundY, ground2TexKey);
        ground2Tile.setOrigin(0, 0);
        ground2Tile.setTint(this._ground2Tint);
        ground2Tile.setDepth(20.5);
        ground2Tile._worldX = tileX;
        this._ground2Tiles.push(ground2Tile);
      }
      let ceilingTile = scene.add.image(0, groundY, "groundSquare_" + window._groundId + "_001.png");
      ceilingTile.setOrigin(0, 1);
      ceilingTile.setFlipY(true);
      ceilingTile.setTint(17578);
      ceilingTile.setDepth(20);
      ceilingTile.setVisible(false);
      ceilingTile._worldX = tileX;
      this._ceilingTiles.push(ceilingTile);
      if (hasGround2) {
        let ceiling2Tile = scene.add.image(0, groundY, ground2TexKey);
        ceiling2Tile.setOrigin(0, 1);
        ceiling2Tile.setFlipY(true);
        ceiling2Tile.setTint(this._ground2Tint);
        ceiling2Tile.setDepth(20.5);
        ceiling2Tile.setVisible(false);
        ceiling2Tile._worldX = tileX;
        this._ceiling2Tiles.push(ceiling2Tile);
      }
    }
    this._maxGroundWorldX = startX + (tileCount - 1) * this._tileW;
    this._groundShift = ((startX % this._tileW) + this._tileW) % this._tileW;
    const floorLineFrame = scene.textures.getFrame("GJ_WebSheet", "floorLine_01_001.png");
    const floorLineWidth = floorLineFrame ? floorLineFrame.width : 888;
    const floorLineScale = (screenWidth + SHAKE_MAX_OFFSET * 2) / floorLineWidth;
    this._groundLine = scene.add.image(screenWidth / 2, groundY - 1, "GJ_WebSheet", "floorLine_01_001.png").setOrigin(0.5, 0).setScale(floorLineScale, 1).setBlendMode(S).setDepth(21).setScrollFactor(0);
    this._ceilingLine = scene.add.image(screenWidth / 2, groundY + 1, "GJ_WebSheet", "floorLine_01_001.png").setOrigin(0.5, 1).setScale(floorLineScale, 1).setFlipY(true).setBlendMode(S).setDepth(21).setScrollFactor(0).setVisible(false);
    const shadowAlpha = 100 / 255;
    this._groundShadowL = scene.add.image(-1, groundY, "GJ_WebSheet", "groundSquareShadow_001.png").setOrigin(0, 0).setScrollFactor(0).setDepth(22).setAlpha(shadowAlpha).setScale(0.7, 1).setBlendMode(E);
    this._groundShadowR = scene.add.image(screenWidth + 1, groundY, "GJ_WebSheet", "groundSquareShadow_001.png").setOrigin(1, 0).setScrollFactor(0).setDepth(22).setAlpha(shadowAlpha).setScale(0.7, 1).setFlipX(true).setBlendMode(E);
    this._ceilingShadowL = scene.add.image(-1, groundY, "GJ_WebSheet", "groundSquareShadow_001.png").setOrigin(0, 1).setScrollFactor(0).setDepth(22).setAlpha(shadowAlpha).setScale(0.7, 1).setFlipY(true).setBlendMode(E).setVisible(false);
    this._ceilingShadowR = scene.add.image(screenWidth + 1, groundY, "GJ_WebSheet", "groundSquareShadow_001.png").setOrigin(1, 1).setScrollFactor(0).setDepth(22).setAlpha(shadowAlpha).setScale(0.7, 1).setFlipX(true).setFlipY(true).setBlendMode(E).setVisible(false);
  }
  applyGroundTexture() {
    if (window.isEditor) return; // not dealing with ts rn
    const gId = window._groundId || "00";
    const texKey = "groundSquare_" + gId + "_001.png";
    if (!this._scene.textures.exists(texKey)) return;
    const groundFrame = this._scene.textures.getFrame(texKey);
    this._tileW = groundFrame ? groundFrame.width : this._tileW;
    for (let tile of this._groundTiles) {
      tile.setTexture(texKey);
    }
    for (let tile of this._ceilingTiles) {
      tile.setTexture(texKey);
    }

    const ground2TexKey = "groundSquare_" + gId + "_2_001.png";
    const hasGround2 = this._scene.textures.exists(ground2TexKey);
    this._ground2Tiles = this._ground2Tiles || [];
    this._ceiling2Tiles = this._ceiling2Tiles || [];

    if (hasGround2) {
      for (let i = 0; i < this._groundTiles.length; i++) {
        const groundTile = this._groundTiles[i];
        const ceilingTile = this._ceilingTiles[i];
        if (!groundTile || !ceilingTile) continue;

        if (!this._ground2Tiles[i]) {
          const ground2Tile = this._scene.add.image(groundTile.x || 0, groundTile.y || b(0), ground2TexKey);
          ground2Tile.setOrigin(0, 0);
          ground2Tile.setTint(this._ground2Tint);
          ground2Tile.setDepth(20.5);
          ground2Tile._worldX = groundTile._worldX;
          this._ground2Tiles[i] = ground2Tile;
        } else {
          this._ground2Tiles[i].setTexture(ground2TexKey);
          this._ground2Tiles[i].setTint(this._ground2Tint);
        }
        this._ground2Tiles[i].setVisible(true);

        if (!this._ceiling2Tiles[i]) {
          const ceiling2Tile = this._scene.add.image(ceilingTile.x || 0, ceilingTile.y || b(0), ground2TexKey);
          ceiling2Tile.setOrigin(0, 1);
          ceiling2Tile.setFlipY(true);
          ceiling2Tile.setTint(this._ground2Tint);
          ceiling2Tile.setDepth(20.5);
          ceiling2Tile.setVisible(false);
          ceiling2Tile._worldX = ceilingTile._worldX;
          this._ceiling2Tiles[i] = ceiling2Tile;
        } else {
          this._ceiling2Tiles[i].setTexture(ground2TexKey);
          this._ceiling2Tiles[i].setFlipY(true);
          this._ceiling2Tiles[i].setTint(this._ground2Tint);
        }
        this._ceiling2Tiles[i].setVisible(false);
      }
    } else {
      for (let tile of this._ground2Tiles || []) {
        if (tile) tile.setVisible(false);
      }
      for (let tile of this._ceiling2Tiles || []) {
        if (tile) tile.setVisible(false);
      }
    }
  }
  resizeScreen() {
    var newTile;
    var newCeilingTile;
    const scene = this._scene;
    const tileWidth = this._tileW;
    const requiredTileCount = Math.ceil(screenWidth / tileWidth) + 2;
    const groundY = b(0);
    while (this._groundTiles.length < requiredTileCount) {
      const newTileX = this._maxGroundWorldX + tileWidth;
      let newGroundTile = scene.add.image(0, groundY, "groundSquare_" + window._groundId + "_001.png");
      newGroundTile.setOrigin(0, 0).setTint(((newTile = this._groundTiles[0]) == null ? undefined : newTile.tintTopLeft) || 17578).setDepth(20);
      newGroundTile._worldX = newTileX;
      this._groundTiles.push(newGroundTile);
      const ground2TexKey = "groundSquare_" + window._groundId + "_2_001.png";
      if (scene.textures.exists(ground2TexKey)) {
        let newGround2Tile = scene.add.image(0, groundY, ground2TexKey);
        newGround2Tile.setOrigin(0, 0).setTint(this._ground2Tint).setDepth(20.5);
        newGround2Tile._worldX = newTileX;
        this._ground2Tiles.push(newGround2Tile);
      }
      let newCeilingTile = scene.add.image(0, groundY, "groundSquare_" + window._groundId + "_001.png");
      newCeilingTile.setOrigin(0, 1).setFlipY(true).setTint(((newTile = this._groundTiles[0]) == null ? undefined : newTile.tintTopLeft) || 17578).setDepth(20).setVisible(false);
      newCeilingTile._worldX = newTileX;
      this._ceilingTiles.push(newCeilingTile);
      if (scene.textures.exists(ground2TexKey)) {
        let newCeiling2Tile = scene.add.image(0, groundY, ground2TexKey);
        newCeiling2Tile.setOrigin(0, 1).setFlipY(true).setTint(this._ground2Tint).setDepth(20.5).setVisible(false);
        newCeiling2Tile._worldX = newTileX;
        this._ceiling2Tiles.push(newCeiling2Tile);
      }
      this._maxGroundWorldX = newTileX;
    }
    const floorLineFrame = this._scene.textures.getFrame("GJ_WebSheet", "floorLine_01_001.png");
    const floorLineScale = (screenWidth + SHAKE_MAX_OFFSET * 2) / (floorLineFrame ? floorLineFrame.width : 888);
    this._groundLine.x = screenWidth / 2;
    this._groundLine.setScale(floorLineScale, 1);
    this._ceilingLine.x = screenWidth / 2;
    this._ceilingLine.setScale(floorLineScale, 1);
    this._groundShadowR.x = screenWidth + 1;
    this._ceilingShadowR.x = screenWidth + 1;
  }
  updateGroundTiles(cameraY = 0) {
    const cameraX = this._cameraXRef.value;
    const shakeX = this.shakeOffsetX || 0;
    const shakeY = this.shakeOffsetY || 0;
    const tileWidth = this._tileW;
    let leftTileIndex;
    let rightTileIndex;
    let maxWorldX = -Infinity;
    const ceilingActive = !this._flyGroundActive && this._flyCeilingY !== null;
    if (this._flyVisualOnly && this._flyCeilingY !== null) {
      leftTileIndex = b(0) + cameraY;
      rightTileIndex = b(this._flyCeilingY) + cameraY;
    } else if (this._flyGroundActive && this._groundTargetValue > 0.001) {
      let groundTarget = this._groundTargetValue;
      const visualFloorInset = Number.isFinite(Number(this._flyVisualFloorInset)) ? Number(this._flyVisualFloorInset) : 0;
      const visualCeilingInset = Number.isFinite(Number(this._flyVisualCeilingInset)) ? Number(this._flyVisualCeilingInset) : 0;
      let targetGroundY = 620 - visualFloorInset;
      let targetCeilingY = 20 + visualCeilingInset;
      let groundScreenY = b(0) + cameraY;
      let ceilingScreenY = 0;
      leftTileIndex = groundScreenY + (targetGroundY - groundScreenY) * groundTarget;
      rightTileIndex = ceilingScreenY + (targetCeilingY - ceilingScreenY) * groundTarget;
      if (leftTileIndex > groundScreenY) {
        leftTileIndex = groundScreenY;
      }
    } else {
      leftTileIndex = b(0) + cameraY;
      rightTileIndex = ceilingActive ? 20 : 0;
    }
    const ground2TexKey = "groundSquare_" + (window._groundId || "00") + "_2_001.png";
    const hasGround2 = this._scene.textures.exists(ground2TexKey);
    const tileCount = this._groundTiles.length;
    const groundShift = this._groundShift || 0;
    const firstColumn = Math.floor((cameraX - SHAKE_MAX_OFFSET - groundShift) / tileWidth);
    for (let i = 0; i < tileCount; i++) {
      let groundTile = this._groundTiles[i];
      let ceilingTile = this._ceilingTiles[i];
      const column = firstColumn + ((((i - firstColumn) % tileCount) + tileCount) % tileCount);
      groundTile._worldX = column * tileWidth + groundShift;
      ceilingTile._worldX = groundTile._worldX;
      if (groundTile._worldX > maxWorldX) maxWorldX = groundTile._worldX;
      this._maxGroundWorldX = maxWorldX;
      let tileScreenX = groundTile._worldX - cameraX + shakeX;
      groundTile.x = tileScreenX;
      groundTile.y = leftTileIndex + shakeY;
      const ground2Tile = this._ground2Tiles?.[i];
      if (ground2Tile) {
        ground2Tile.x = tileScreenX;
        ground2Tile.y = leftTileIndex + shakeY;
        ground2Tile.setVisible(hasGround2);
      }
      ceilingTile.x = tileScreenX;
      ceilingTile.y = rightTileIndex + shakeY;
      const ceilingVisibleForTile = this._flyGroundActive && this._groundTargetValue > 0 || ceilingActive;
      ceilingTile.setVisible(ceilingVisibleForTile);
      const ceiling2Tile = this._ceiling2Tiles?.[i];
      if (ceiling2Tile) {
        ceiling2Tile.x = tileScreenX;
        ceiling2Tile.y = rightTileIndex + shakeY;
        ceiling2Tile.setVisible(hasGround2 && ceilingVisibleForTile);
      }
    }
    this._groundLine.x = screenWidth / 2 + shakeX;
    this._groundLine.y = leftTileIndex + shakeY;
    this._ceilingLine.x = screenWidth / 2 + shakeX;
    if (this._flyGroundActive && this._groundTargetValue > 0 || ceilingActive) {
      this._ceilingLine.y = rightTileIndex + shakeY;
      this._ceilingLine.setVisible(true);
    } else {
      this._ceilingLine.setVisible(false);
    }
    this._groundShadowL.y = leftTileIndex + shakeY;
    this._groundShadowR.y = leftTileIndex + shakeY;
    let ceilingVisible = this._flyGroundActive && this._groundTargetValue > 0 || ceilingActive;
    this._ceilingShadowL.y = rightTileIndex + shakeY;
    this._ceilingShadowR.y = rightTileIndex + shakeY;
    this._ceilingShadowL.setVisible(ceilingVisible);
    this._ceilingShadowR.setVisible(ceilingVisible);
  }
  shiftGroundTiles(shiftAmount) {
    for (let i = 0; i < this._groundTiles.length; i++) {
      this._groundTiles[i]._worldX += shiftAmount;
      this._ceilingTiles[i]._worldX += shiftAmount;
      if (this._ground2Tiles?.[i]) this._ground2Tiles[i]._worldX += shiftAmount;
      if (this._ceiling2Tiles?.[i]) this._ceiling2Tiles[i]._worldX += shiftAmount;
    }
    this._maxGroundWorldX += shiftAmount;
    this._groundShift = ((((this._groundShift || 0) + shiftAmount) % this._tileW) + this._tileW) % this._tileW;
  }
  resetGroundTiles(cameraX) {
    const tileWidth = this._tileW;
    for (let i = 0; i < this._groundTiles.length; i++) {
      this._groundTiles[i]._worldX = cameraX + i * tileWidth;
      this._ceilingTiles[i]._worldX = cameraX + i * tileWidth;
      if (this._ground2Tiles?.[i]) this._ground2Tiles[i]._worldX = cameraX + i * tileWidth;
      if (this._ceiling2Tiles?.[i]) this._ceiling2Tiles[i]._worldX = cameraX + i * tileWidth;
    }
    this._maxGroundWorldX = cameraX + (this._groundTiles.length - 1) * tileWidth;
    this._groundShift = ((cameraX % tileWidth) + tileWidth) % tileWidth;
    this.resetGroundState();
  }
  resetGroundState() {
    this._portalFreeMode = false;
    this._flyGroundActive = false;
    this._groundTargetValue = 0;
    this._groundAnimating = false;
    this._groundY = 0;
    this._ceilingY = null;
    this._flyCeilingY = null;
    this._flyVisualOnly = false;
    this._flyVisualFloorInset = 0;
    this._flyVisualCeilingInset = 0;
    this.flyCameraTarget = null;
  }
  _computeFlyBounds(centerY, height = f, isPortal = false) {
    let floorY;
    if (isPortal) {
      floorY = centerY - f / 2;
    } else {
      floorY = centerY - height / 2;
    }
    floorY = Math.floor(floorY / a) * a;
    floorY = Math.max(0, floorY);
    return {
      floorY: floorY,
      ceilingY: floorY + height
    };
  }
  setPortalFreeMode(enabled) {
    this._portalFreeMode = !!enabled;
    if (this._portalFreeMode && (this._flyGroundActive || this._flyCeilingY !== null || this.flyCameraTarget !== null)) {
      this.setFlyMode(false, 0);
    }
  }
  setFlyMode(enabled, centerY, height = f, visualOnly = false, cameraHeight = height) {
    if (enabled && this._portalFreeMode) return;
    if (enabled) {
      let bounds = this._computeFlyBounds(centerY, height, visualOnly);
      this._flyFloorY = bounds.floorY;
      this._flyCeilingY = bounds.ceilingY;
      this._flyVisualOnly = visualOnly;
      const cameraSpan = Number.isFinite(Number(cameraHeight)) ? Number(cameraHeight) : height;
      const defaultFlySpan = Number.isFinite(Number(typeof f !== "undefined" ? f : cameraSpan)) ? Number(typeof f !== "undefined" ? f : cameraSpan) : cameraSpan;
      const visualSpanShrink = Math.max(0, defaultFlySpan - cameraSpan);
      this._flyVisualFloorInset = visualOnly ? 0 : visualSpanShrink / 2;
      this._flyVisualCeilingInset = visualOnly ? 0 : visualSpanShrink / 2;
      if (visualOnly) {
        this._flyGroundActive = true;
      } else {
        this._flyGroundActive = true;
      }
      let flyCenter = this._flyFloorY + cameraSpan / 2;
      this.flyCameraTarget = flyCenter - 320 + o;
      if (this.flyCameraTarget < 0) {
        this.flyCameraTarget = 0;
      }
      let currentCameraY = this._scene && this._scene._cameraY || 0;
      this._groundStartScreenY = b(0) + currentCameraY;
      this._ceilingStartScreenY = 0;
      this._groundAnimFrom = this._groundTargetValue;
      this._groundAnimTo = 1;
      this._groundAnimTime = 0;
      this._groundAnimDuration = 0.5;
      this._groundAnimating = true;
    } else {
      this.flyCameraTarget = null;
      this._flyCeilingY = null;
      this._flyFloorY = null;
      this._flyVisualOnly = false;
      this._flyVisualFloorInset = 0;
      this._flyVisualCeilingInset = 0;
      if (this._flyGroundActive) {
        this._groundAnimFrom = this._groundTargetValue;
        this._groundAnimTo = 0;
        this._groundAnimTime = 0;
        this._groundAnimDuration = 0.5;
        this._groundAnimating = true;
        this._flyGroundActive = false;
      } else {
        this._groundAnimating = false;
        this._groundTargetValue = 0;
      }
    }
  }
  stepGroundAnimation(deltaTime) {
    if (!this._groundAnimating) {
      return;
    }
    this._groundAnimTime += deltaTime;
    let progress = this._groundAnimDuration > 0 ? Math.min(this._groundAnimTime / this._groundAnimDuration, 1) : 1;
    this._groundTargetValue = this._groundAnimFrom + (this._groundAnimTo - this._groundAnimFrom) * progress;
    if (progress >= 1) {
      this._groundAnimating = false;
      this._groundTargetValue = this._groundAnimTo;
      if (this._groundAnimTo === 0) {
        this._flyGroundActive = false;
      }
    }
  }
  getFloorY() {
    if (this._flyGroundActive) {
      if (this._flyVisualOnly) {
        return 0;
      }
      return this._flyFloorY;
    } else {
      return 0;
    }
  }
  getCeilingY() {
    if (this._flyCeilingY !== null) {
      return this._flyCeilingY;
    } else {
      return null;
    }
  }
  _applyVisualProps(scene, sprite, frameName, objectData, colorData = null) {
    if (!sprite) {
      return;
    }
    const textureInfo = getAtlasFrame(scene, frameName);
    const pixelSheetScale = textureInfo?.atlas === "PixelSheet_01-hd" ? 0.5 : 1;
    let {
      dx: offsetX,
      dy: offsetY
    } = function (scene, frameName) {
      if (!textureInfo) {
        return {
          dx: 0,
          dy: 0
        };
      }
      let frame = scene.textures.get(textureInfo.atlas).get(textureInfo.frame);
      if (!frame) {
        return {
          dx: 0,
          dy: 0
        };
      }
      let customData = frame.customData || {};
      if (customData.gjSpriteOffset) {
        return {
          dx: customData.gjSpriteOffset.x || 0,
          dy: -(customData.gjSpriteOffset.y || 0)
        };
      }
      let realWidth = frame.realWidth;
      let realHeight = frame.realHeight;
      let frameWidth = frame.width;
      let frameHeight = frame.height;
      let sourceX = 0;
      let sourceY = 0;
      if (customData.spriteSourceSize) {
        sourceX = customData.spriteSourceSize.x || 0;
        sourceY = customData.spriteSourceSize.y || 0;
      }
      return {
        dx: realWidth / 2 - (sourceX + frameWidth / 2),
        dy: realHeight / 2 - (sourceY + frameHeight / 2)
      };
    }(scene, frameName);
    const lineFrameKey = frameName.replace(/(_glow)?_001\.png$/, "");
    let isPerspLine = false;
    if (PERSP_LINE_FRAME_OFFSET_Y[lineFrameKey] !== undefined) {
      offsetY = PERSP_LINE_FRAME_OFFSET_Y[lineFrameKey];
      isPerspLine = true;
    } else if ((frameName === "persp_outline_03_001.png" || frameName === "persp_outline_02_001.png") && PERSP_LINE_OBJECT_OFFSET_Y[objectData.id] !== undefined) {
      offsetY = PERSP_LINE_OBJECT_OFFSET_Y[objectData.id];
      isPerspLine = true;
    }
    if (objectData.flipX) {
      sprite.setFlipX(true);
      offsetX = -offsetX;
    }
    if (objectData.flipY) {
      sprite.setFlipY(true);
      offsetY = -offsetY;
    }
    let totalRotation = (sprite.getData("gjBaseRotationDeg") || 0) + objectData.rot;
    const objectScale = gdObjectScale(objectData);
    objectScale.x *= pixelSheetScale;
    objectScale.y *= pixelSheetScale;
    const objectWarp = gdObjectWarp(objectData);
    if (totalRotation !== 0 || objectScale.x !== 1 || objectScale.y !== 1 || objectWarp !== 0) {
      const placed = gdTransformLocalPoint(
        offsetX, offsetY, totalRotation, objectScale.x, objectScale.y, objectWarp
      );
      offsetX = placed.x;
      offsetY = placed.y;
    }
    if (isPerspLine) {
      sprite._eeVisOffX = offsetX;
      sprite._eeVisOffY = offsetY;
    }
    sprite.x += offsetX;
    sprite.y += offsetY;
    applyGDObjectTransform(sprite, totalRotation, objectScale.x, objectScale.y, objectWarp);
    sprite._eeObjScaleX = sprite._eeBaseScaleX;
    sprite._eeObjScaleY = sprite._eeBaseScaleY;
    if (colorData) {
      const blackDefault = colorData.black === true || colorData.tint === 0;
      if (colorData.tint !== undefined) {
        sprite.setTint(colorData.tint);
      }
      if (blackDefault) {
        sprite.setTint(0);
        sprite._isBlack = true;
        sprite._canColor = colorData.can_color === true;
        sprite._blackDefault = sprite._canColor && !(Number(objectData?.color1) > 0);
      }
    }
  }
  _addVisualSprite(sprite, objectData = null) {
    if (sprite) {
      if (objectData && objectData.blend === "additive") {
        sprite.setBlendMode(S);
        sprite._eeLayer = 0;
      } else if (objectData && objectData._portalFront) {
        sprite._eeLayer = 2;
      } else if (objectData && objectData.z !== undefined && objectData.z < 0) {
        sprite._eeLayer = 0;
      } else {
        sprite._eeLayer = 1;
      }
    }
  }
  _getPerspChildOffsets(scene, objectDef) {
    const cache = this._perspOffsetCache || (this._perspOffsetCache = new Map());
    if (cache.has(objectDef)) return cache.get(objectDef);
    let result = null;
    const children = objectDef.children || [];
    const perspIndexes = [];
    children.forEach((childDef, index) => {
      if (childDef && /^persp_/.test(childDef.frame || "") && childDef.localDx === undefined) perspIndexes.push(index);
    });
    const fillIndexes = perspIndexes.filter(i => !/^persp_outline_/.test(children[i].frame) && children[i].localDy !== undefined);
    if (perspIndexes.length !== 2 && (fillIndexes.length === 3 || fillIndexes.length === 4)) {
      const run = fillIndexes.length === 4 ? 2 : 1;
      result = {};
      for (const i of fillIndexes) result[i] = children[i].localDy * run;
    }
    if (perspIndexes.length === 2) {
      const widthOf = (frameName) => {
        const info = frameName && frameName !== "none" ? getAtlasFrame(scene, frameName) : null;
        const frame = info ? scene.textures.get(info.atlas).get(info.frame) : null;
        return frame ? frame.realWidth : 0;
      };
      const leftWidth = widthOf(children[perspIndexes[0]].frame);
      const rightWidth = widthOf(children[perspIndexes[1]].frame);
      const parentWidth = widthOf(objectDef.frame);
      if (leftWidth > 0 && rightWidth > 0 && (!parentWidth || Math.abs(leftWidth + rightWidth - parentWidth) <= 2)) {
        result = { [perspIndexes[0]]: -leftWidth / 2, [perspIndexes[1]]: rightWidth / 2 };
      }
    }
    cache.set(objectDef, result);
    return result;
  }
  _getGlowFrameName(frameName, objectData = null, objectDef = null) {
    const glowSource = objectDef || objectData || {};
    if (glowSource.glow_frame && glowSource.glow_frame !== "none") {
      return glowSource.glow_frame;
    } else if (objectData && objectData.glow_frame && objectData.glow_frame !== "none") {
      return objectData.glow_frame;
    } else if (frameName && frameName.endsWith("_001.png")) {
      return frameName.replace("_001.png", "_glow_001.png");
    } else {
      return null;
    }
  }
  _hasGlow(objectDef = null, objectData = null) {
    if (objectData && objectData._raw && String(objectData._raw[96] ?? objectData._raw["96"] ?? "0") === "1") return false;
    const source = objectDef || objectData || {};
    if (!source) return false;
    return !!(
      source.glow === true ||
      (source.glow_frame && source.glow_frame !== "none") ||
      (source._raw && source._raw.glow_frame && source._raw.glow_frame !== "none")
    );
  }
  _isGlowVisible = () => {
      return !window.enableLDM && window.showGlow !== false && (!window.isEditor || window.showEditorGlow);
  };
  _getGlowAlphaMultiplier = () => {
      const override = Number(window.glowOpacity);
      return Number.isFinite(override) ? Math.max(0, Math.min(1, override)) : 0.425;
  };
  _updateGlowVisibility = () => {
      if (!this._glowSprites) return;
      const glowVisible = this._isGlowVisible();
      for (const glow of this._glowSprites) {
          glow.setVisible(glowVisible);
      }
  };
  _addGlowSprite(scene, x, y, frameName, objectData, worldX, colorData = null, objectDef = null, forceUnique = false) {
    let glowFrameName = this._getGlowFrameName(frameName, objectData, objectDef);
    if (!glowFrameName || glowFrameName === frameName) {
      return;
    }
    const rotation = Number.isFinite(objectData?.rot) ? Number(objectData.rot) : 0;
    let glowKey = `${worldX ?? x}:${y}:${glowFrameName}:${Number(Math.round(rotation * 1000))}`;
    if (this._glowSpriteKeys.has(glowKey)) {
      if (!forceUnique) {
        return;
      }
      let suffix = 1;
      while (this._glowSpriteKeys.has(`${glowKey}|${suffix}`)) suffix++;
      glowKey = `${glowKey}|${suffix}`;
    }
    let glowSprite = addImageToScene(scene, x, y, glowFrameName);
    if (glowSprite) {
      this._glowSpriteKeys.add(glowKey);
      this._applyVisualProps(scene, glowSprite, glowFrameName, objectData);
      const colorSource = colorData || objectDef || null;
      const blackDefault = colorSource?.black === true || colorSource?.tint === 0;
      if (colorSource?.tint !== undefined) {
        glowSprite.setTint(colorSource.tint);
      }
      if (blackDefault) {
        glowSprite.setTint(0);
        glowSprite._isBlack = true;
        glowSprite._canColor = colorSource.can_color === true;
        glowSprite._blackDefault = glowSprite._canColor && !(Number(objectData?.color1) > 0);
      }
      glowSprite.setBlendMode(Phaser.BlendModes.ADD);
      glowSprite.setAlpha(this._getGlowAlphaMultiplier());
      glowSprite._eeOrigAlpha = glowSprite.alpha;
      glowSprite._eeLayer = 0;
      if (!this._glowSprites) {
        this._glowSprites = [];
      }
      this._glowSprites.push(glowSprite);
      glowSprite._eeIsGlowSprite = true;
      glowSprite.setVisible(this._isGlowVisible());
      if (worldX !== undefined) {
        glowSprite._eeWorldX = worldX;
        glowSprite._eeBaseY = y;
        this._addToSection(glowSprite);
      }
      return glowSprite;
    }
    return null;
  }
  _syncGlowColor(glowSprite, objectSprite) {
    if (!glowSprite || !objectSprite) return;
    glowSprite.setTint(objectSprite.tintTopLeft);
    glowSprite._isBlack = objectSprite._isBlack === true;
    glowSprite._canColor = objectSprite._canColor === true;
    glowSprite._blackDefault = objectSprite._blackDefault === true;
    glowSprite._SawColor = objectSprite._SawColor;
    glowSprite._isSaw = objectSprite._isSaw === true;
  }
  _textureHasFrame(scene, frameName) {
    if (!frameName) return false;
    if (typeof getAtlasFrame === "function" && getAtlasFrame(scene, frameName)) return true;
    return !!(scene?.textures?.exists && scene.textures.exists(frameName));
  }
  _getTriggerFrameName(scene, objectDef, levelObj) {
    const candidates = [];
    if (objectDef?.frame) candidates.push(objectDef.frame);
    if (objectDef?.randomFrames && objectDef.randomFrames.length) candidates.push(objectDef.randomFrames[0]);
    if (objectDef?.editorFrame) candidates.push(objectDef.editorFrame);
    if (objectDef?.icon) candidates.push(objectDef.icon);

    const id = parseInt(levelObj?.id ?? 0, 10);
    if (Number.isFinite(id) && id > 0) {
      candidates.push(
        `trigger_${id}_001.png`,
        `edit_trigger_${id}_001.png`,
        `edit_e${id}_001.png`,
        `object_${id}_001.png`
      );
    }

    for (const frameName of candidates) {
      if (this._textureHasFrame(scene, frameName)) return frameName;
    }
    return candidates.find(Boolean) || null;
  }
  _getTriggerTargetLabel(levelObj) {
    const raw = levelObj?._raw || {};
    const id = parseInt(levelObj?.id ?? 0, 10);
    const colorChannelLabel = (channelId) => {
      const parsed = parseInt(channelId ?? 0, 10);
      const labels = {
        1000: "BG",
        1001: "G1",
        1002: "L",
        1003: "3DL",
        1004: "Obj",
        1009: "G2",
        1013: "MG"
      };
      return labels[parsed] || String(Math.max(0, Number.isFinite(parsed) ? parsed : 0));
    };
    const readInt = (key, fallback = 0) => {
      const parsed = parseInt(raw[key] ?? raw[String(key)] ?? fallback, 10);
      return Number.isFinite(parsed) ? parsed : fallback;
    };
    const targetLabel = () => String(Math.max(0, this._parseSingleTriggerGroupId(raw[51] ?? raw["51"], 0)));

    if (id === 29) return "BG";
    if (id === 30) return "G1";

    const colorTriggerIds = new Set([105, 744, 899, 900, 915]);
    if (colorTriggerIds.has(id)) return colorChannelLabel(readInt(23, 1));
    if ([901, 1007, 1268].includes(id)) return targetLabel();

    if (id === 1346) return targetLabel();

    if (id === 1006) return targetLabel();

    return "";
  }
  _setTriggerEditorVisualVisible(visual, visible) {
    if (!visual) return;
    if (visual.container?.setVisible) visual.container.setVisible(visible);
  }
  _spawnTriggerEditorVisual(levelObj, objectDef, linkedObjectId) {
    const scene = this._scene;
    if (!scene || !this.topContainer || !levelObj) return;

    const worldX = levelObj.x * 2;
    const baseY = b(levelObj.y * 2);
    const isStartPositionTrigger = [31, 34].includes(parseInt(levelObj.id ?? 0, 10));
    const triggerContainer = scene.add.container(worldX, baseY);
    triggerContainer.setDepth(995);
    triggerContainer._eeLayer = 2;
    triggerContainer._eeWorldX = worldX;
    triggerContainer._eeBaseY = baseY;
    triggerContainer._eeZDepth = 995;
    triggerContainer._eeEditorTrigger = true;
    triggerContainer._eeObjectId = linkedObjectId;
    triggerContainer._eeEditorLayer = parseInt(levelObj.editorLayer ?? levelObj._raw?.[20] ?? levelObj._raw?.["20"] ?? 0, 10) || 0;
    triggerContainer._eeEditorLayer2 = parseInt(levelObj.editorLayer2 ?? levelObj._raw?.[61] ?? levelObj._raw?.["61"] ?? 0, 10) || 0;

    const isTouchTrigger = objectDef?.type === triggerType && String(levelObj?._raw?.[11] ?? levelObj?._raw?.["11"] ?? "0") === "1";
    const isSpawnTriggeredTrigger = objectDef?.type === triggerType && this._isTriggerSpawnTriggered(levelObj);
    let lineGfx = null;
    let hitboxGfx = null;
    if (!isStartPositionTrigger) {
      lineGfx = scene.add.graphics();
      lineGfx.lineStyle(2, 0x1dffff, 1);
      lineGfx.lineBetween(0, -50000, 0, 50000);
      lineGfx._eeEditorTriggerLine = true;
      lineGfx.setVisible(!isTouchTrigger && !isSpawnTriggeredTrigger);

      hitboxGfx = scene.add.graphics();
      hitboxGfx.lineStyle(2, 0x1dffff, 1);
      hitboxGfx.strokeRect(-30, -30, 60, 60);
      hitboxGfx._eeEditorTriggerHitbox = true;
      hitboxGfx.setVisible(isTouchTrigger && !isSpawnTriggeredTrigger);
    }

    const frameName = this._getTriggerFrameName(scene, objectDef, levelObj);
    let triggerSprite = null;
    if (frameName && this._textureHasFrame(scene, frameName)) {
      triggerSprite = addImageToScene(scene, 0, 0, frameName);
      if (triggerSprite) {
        this._applyVisualProps(scene, triggerSprite, frameName, levelObj, objectDef);
        triggerSprite.setAlpha(0.95);
        triggerSprite._eeEditorTriggerSprite = true;
      }
    }

    const labelText = this._getTriggerTargetLabel(levelObj);
    const labelY = 10;
    let label = null;
    if (labelText) {
      if (scene.cache?.bitmapFont?.has && scene.cache.bitmapFont.has("bigFont")) {
        label = scene.add.bitmapText(0, labelY, "bigFont", labelText, 56).setOrigin(0.5).setScale(0.55);
      } else {
        label = scene.add.text(0, labelY, labelText, {
          fontFamily: "Pusab, Arial, sans-serif",
          fontSize: "40px",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 6
        }).setOrigin(0.5);
      }
      if (label?.setTint) label.setTint(0xffffff);
      label._eeEditorTriggerLabel = true;
    }

    const parts = [];
    if (lineGfx) parts.push(lineGfx);
    if (hitboxGfx) parts.push(hitboxGfx);
    if (triggerSprite) parts.push(triggerSprite);
    if (label) parts.push(label);
    triggerContainer.add(parts);

    const tintTargets = [triggerSprite, label].filter(Boolean);
    triggerContainer.setTint = (tint) => {
      for (const target of tintTargets) {
        if (target?.setTint) target.setTint(tint);
      }
      return triggerContainer;
    };
    triggerContainer.clearTint = () => {
      for (const target of tintTargets) {
        if (target?.clearTint) target.clearTint();
      }
      if (label?.setTint) label.setTint(0xffffff);
      return triggerContainer;
    };
    triggerContainer.setFlipX = (value) => {
      if (triggerSprite?.setFlipX) triggerSprite.setFlipX(value);
      triggerContainer.flipX = !!value;
      return triggerContainer;
    };
    triggerContainer.setFlipY = (value) => {
      if (triggerSprite?.setFlipY) triggerSprite.setFlipY(value);
      triggerContainer.flipY = !!value;
      return triggerContainer;
    };
    triggerContainer._eeTriggerSprite = triggerSprite;
    triggerContainer._eeTriggerLabel = label;
    triggerContainer._eeTriggerLine = lineGfx;
    triggerContainer._eeTriggerHitbox = hitboxGfx;
    triggerContainer.getBounds = () => {
      const boundsTarget = triggerSprite || label;
      if (boundsTarget?.getBounds) return boundsTarget.getBounds();
      return new Phaser.Geom.Rectangle(triggerContainer.x - 20, triggerContainer.y - 20, 40, 40);
    };

    this.topContainer.add(triggerContainer);
    const visual = { container: triggerContainer, line: lineGfx, hitbox: hitboxGfx, sprite: triggerSprite, label, saveObj: levelObj };
    this._editorTriggerVisuals.push(visual);
    this._setTriggerEditorVisualVisible(visual, !!window.isEditor);

    if (Number.isInteger(linkedObjectId)) {
      const counterPreview = (this.objectSprites[linkedObjectId] || []).find(s => s && s._eeCounterLabel);
      if (counterPreview && counterPreview.parentContainer === this.topContainer && this.topContainer.bringToTop) {
        this.topContainer.bringToTop(counterPreview);
      }
      if (!this.objectSprites[linkedObjectId]) this.objectSprites[linkedObjectId] = [];
      this.objectSprites[linkedObjectId].push(triggerContainer);
    }
  }
  updateTriggerEditorVisuals() {
    const visible = !!window.isEditor;
    if (!this._editorTriggerVisuals) return;
    if (!visible && this._editorTriggerVisualsHidden === this._editorTriggerVisuals.length) return;
    this._editorTriggerVisualsHidden = visible ? -1 : this._editorTriggerVisuals.length;
    for (const visual of this._editorTriggerVisuals) {
      const saveObj = visual?.saveObj;
      const isTouchTrigger = saveObj && String(saveObj?._raw?.[11] ?? saveObj?._raw?.["11"] ?? "0") === "1";
      const isSpawnTriggeredTrigger = saveObj && this._isTriggerSpawnTriggered(saveObj);
      if (visual?.line?.setVisible) visual.line.setVisible(!isTouchTrigger && !isSpawnTriggeredTrigger);
      if (visual?.hitbox?.setVisible) visual.hitbox.setVisible(!!isTouchTrigger && !isSpawnTriggeredTrigger);
      this._setTriggerEditorVisualVisible(visual, visible);
    }
  }
  _getTextObjectText(levelObj, objectDef = null) {
    const raw = levelObj?._raw || {};
    const textValue = levelObj?.text ?? _decodeTextObjectString(raw[31] ?? raw["31"] ?? objectDef?.defaultText ?? "A");
    return String(textValue ?? "");
  }

  _spawnTextObject(levelObj, objectDef, linkedObjectId) {
    const scene = this._scene;
    if (!scene || !levelObj) return null;

    const worldX = levelObj.x * 2;
    const worldY = b(levelObj.y * 2);
    const rawText = this._getTextObjectText(levelObj, objectDef);
    const baseSize = Number.isFinite(Number(objectDef?.textSize)) ? Number(objectDef.textSize) : 36;
    const textSize = Math.max(1, Math.round(baseSize));
    let textSprite = null;

    if (scene.cache?.bitmapFont?.has && scene.cache.bitmapFont.has("bigFont")) {
      textSprite = scene.add.bitmapText(worldX, worldY, "bigFont", rawText, textSize).setOrigin(0.5);
    } else {
      textSprite = scene.add.text(worldX, worldY, rawText, {
        fontFamily: "Pusab, Arial, sans-serif",
        fontSize: `${textSize}px`,
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 6
      }).setOrigin(0.5);
    }

    const textScale = gdObjectScale(levelObj);
    applyGDObjectTransform(
      textSprite,
      levelObj.rot || 0,
      textScale.x * (levelObj.flipX ? -1 : 1),
      textScale.y * (levelObj.flipY ? -1 : 1),
      gdObjectWarp(levelObj)
    );
    textSprite._eeObjScaleX = textSprite._eeBaseScaleX;
    textSprite._eeObjScaleY = textSprite._eeBaseScaleY;

    const depthBase = { "-5": -12, "-3": -9, "-1": -6, 0: 0, 1: 3, 3: 6, 5: 9, 7: 10.5, 9: 12, 11: 13.5 };
    const zLayer = parseInt(levelObj.zLayer ?? objectDef?.default_z_layer ?? 3, 10) || 0;
    const zOrder = parseInt(levelObj.zOrder ?? objectDef?.default_z_order ?? 0, 10) || 0;
    const zDepth = (depthBase[zLayer] ?? 0) + zOrder * 0.001;
    textSprite.setDepth(zDepth);
    textSprite._eeLayer = 1;
    textSprite._eeWorldX = worldX;
    textSprite._eeBaseY = worldY;
    textSprite._eeOrigWorldX = worldX;
    textSprite._eeOrigBaseY = worldY;
    textSprite._eeZDepth = zDepth;
    textSprite._eeOrigAlpha = 1;
    textSprite._eeTextObject = true;
    textSprite._eeObjectId = linkedObjectId;
    textSprite._eeEditorLayer = parseInt(levelObj.editorLayer ?? levelObj._raw?.[20] ?? levelObj._raw?.["20"] ?? 0, 10) || 0;
    textSprite._eeEditorLayer2 = parseInt(levelObj.editorLayer2 ?? levelObj._raw?.[61] ?? levelObj._raw?.["61"] ?? 0, 10) || 0;

    const colorChannel = parseInt(levelObj.color1 || objectDef?.default_base_color_channel || 0, 10) || 0;
    if (colorChannel > 0 && objectDef?.can_color !== false) {
      textSprite._eeColorChannel = colorChannel;
      if (!this._colorChannelSprites[colorChannel]) this._colorChannelSprites[colorChannel] = [];
      this._colorChannelSprites[colorChannel].push(textSprite);
    }

    if (levelObj.groups) {
      const groupIds = [...new Set(String(levelObj.groups).split(".").map(Number).filter(n => n > 0))];
      if (groupIds.length) {
        textSprite._eeGroups = groupIds;
        textSprite._origWorldX = worldX;
        textSprite._origBaseY = worldY;
        textSprite._eeMoveBaseWorldX = worldX;
        textSprite._eeMoveBaseBaseY = worldY;
        textSprite._eeInitialWorldX = worldX;
        textSprite._eeInitialBaseY = worldY;
        textSprite._eeInitialRotationRad = textSprite.rotation || 0;
        for (const groupId of groupIds) {
          if (!this._groupSprites[groupId]) this._groupSprites[groupId] = [];
          this._groupSprites[groupId].push(textSprite);
        }
        this._groupLayoutVersion = (this._groupLayoutVersion || 0) + 1;
      }
    }

    this._addToSection(textSprite);

    if (Number.isInteger(linkedObjectId)) {
      if (!this.objectSprites[linkedObjectId]) this.objectSprites[linkedObjectId] = [];
      this.objectSprites[linkedObjectId].push(textSprite);
    }

    return textSprite;
  }

  _executeRandomTrigger(trig, colorManager) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    const roll = Math.random() * 100;
    const chosen = roll < trig.chance ? trig.group1 : trig.group2;
    if (chosen > 0) this._activateSpawnedGroup(chosen, colorManager);
  }

  checkRandomTriggers(playerX, colorManager) {
    while (this._randomTriggerIdx < this._randomTriggers.length) {
      const trig = this._randomTriggers[this._randomTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeRandomTrigger(trig, colorManager);
      this._randomTriggerIdx++;
    }
  }

  checkTouchRandomTriggers(playerX, playerY, colorManager) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchRandomTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._randomTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},random`;
      if (this._touchRandomTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchRandomTriggerActivated.add(uid);
        this._executeRandomTrigger(trig, colorManager);
      }
    }
  }

  _executeOffsetTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    if (trig.duration <= 0) {
      this.cameraOffsetX += trig.offsetX || 0;
      this.cameraOffsetY += trig.offsetY || 0;
      return;
    }
    this._activeOffsetTweens.push({
      trig,
      elapsed: 0,
      startX: this.cameraOffsetX,
      startY: this.cameraOffsetY
    });
  }

  checkOffsetTriggers(playerX) {
    while (this._offsetTriggerIdx < this._offsetTriggers.length) {
      const trig = this._offsetTriggers[this._offsetTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeOffsetTrigger(trig);
      this._offsetTriggerIdx++;
    }
  }

  checkTouchOffsetTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchOffsetTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._offsetTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},offset`;
      if (this._touchOffsetTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchOffsetTriggerActivated.add(uid);
        this._executeOffsetTrigger(trig);
      }
    }
  }

  stepOffsetTriggers(dt) {
    if (!this._activeOffsetTweens.length) return;
    const step = Math.max(0, Number(dt) || 0);
    for (let i = this._activeOffsetTweens.length - 1; i >= 0; i--) {
      const tween = this._activeOffsetTweens[i];
      if (!tween || !tween.trig) {
        this._activeOffsetTweens.splice(i, 1);
        continue;
      }
      tween.elapsed += step;
      const duration = Math.max(0.0001, tween.trig.duration || 0.0001);
      const progress = Math.min(1, tween.elapsed / duration);
      const sample = typeof Easing !== "undefined" && Easing.sample
        ? Easing.sample(tween.trig.easingType, tween.trig.easingRate, progress)
        : progress;
      this.cameraOffsetX = tween.startX + (tween.trig.offsetX || 0) * sample;
      this.cameraOffsetY = tween.startY + (tween.trig.offsetY || 0) * sample;
      if (progress >= 1) this._activeOffsetTweens.splice(i, 1);
    }
  }

  _executeEndTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    this.endLevelRequested = true;
  }

  checkEndTriggers(playerX) {
    while (this._endTriggerIdx < this._endTriggers.length) {
      const trig = this._endTriggers[this._endTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeEndTrigger(trig);
      this._endTriggerIdx++;
    }
  }

  checkTouchEndTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchEndTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._endTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},end`;
      if (this._touchEndTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchEndTriggerActivated.add(uid);
        this._executeEndTrigger(trig);
      }
    }
  }

  _spawnParticleObject(levelObj, objectDef, linkedObjectId) {
    const scene = this._scene;
    if (!scene || (window.isEditor && !scene._editorPlaytestActive)) return null;
    if (window.enableLDM) return null;
    const worldX = levelObj.x * 2;
    const baseY = b(levelObj.y * 2);
    const isSquare = parseInt(levelObj.id ?? 0, 10) === 1586;
    let textureKey = "GJ_WebSheet";
    let startScale = 0.42;
    const config = {
      speed: { min: 12, max: 42 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 750, max: 1500 },
      scale: { start: startScale, end: 0 },
      alpha: { start: 0.85, end: 0 },
      frequency: 85,
      quantity: 1,
      blendMode: "ADD",
      tint: 0xffffff
    };
    if (isSquare) {
      config.frame = "square.png";
    } else {
      textureKey = "wd_circle_particle";
      config.scale = { start: 0.95, end: 0 };
      if (!scene.textures.exists(textureKey)) {
        const g = scene.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(0xffffff, 1);
        g.fillCircle(8, 8, 8);
        g.generateTexture(textureKey, 16, 16);
        g.destroy();
      }
    }
    const colorChannel = parseInt(levelObj.color1 || objectDef?.default_base_color_channel || 1011, 10) || 1011;
    const hexColor = scene._colorManager?.getHex?.(colorChannel);
    if (typeof hexColor === "number") config.tint = hexColor;
    const emitter = scene.add.particles(worldX, baseY, textureKey, config);
    emitter._eeLayer = 1;
    emitter._eeWorldX = worldX;
    emitter._eeBaseY = baseY;
    emitter._eeOrigWorldX = worldX;
    emitter._eeOrigBaseY = baseY;
    emitter._eeZDepth = 4;
    emitter._eeParticleObject = true;
    emitter.setDepth(4);
    this._addToSection(emitter);
    if (Number.isInteger(linkedObjectId)) {
      if (!this.objectSprites[linkedObjectId]) this.objectSprites[linkedObjectId] = [];
      this.objectSprites[linkedObjectId].push(emitter);
    }
    this._particleObjects.push(emitter);
    return emitter;
  }

  _spawnCounterLabel(levelObj, objectDef, linkedObjectId) {
    const scene = this._scene;
    if (!scene) return null;
    const raw = levelObj._raw || {};
    const worldX = levelObj.x * 2;
    const baseY = b(levelObj.y * 2);
    const itemId = parseInt(raw[80] ?? raw["80"] ?? 0, 10) || 0;
    const special = parseInt(raw[390] ?? raw["390"] ?? 0, 10) || 0;
    const align = parseInt(raw[391] ?? raw["391"] ?? 0, 10) || 0;
    const timeCounter = String(raw[466] ?? raw["466"] ?? "0") === "1";
    const secondsOnly = String(raw[389] ?? raw["389"] ?? "0") === "1";
    const textSize = 36;
    const originX = align === 1 ? 0 : align === 2 ? 1 : 0.5;
    let label;
    if (scene.cache?.bitmapFont?.has && scene.cache.bitmapFont.has("bigFont")) {
      label = scene.add.bitmapText(worldX, baseY, "bigFont", "0", textSize).setOrigin(originX, 0.5);
    } else {
      label = scene.add.text(worldX, baseY, "0", {
        fontFamily: "Pusab, Arial, sans-serif",
        fontSize: `${textSize}px`,
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 6
      }).setOrigin(originX, 0.5);
    }
    const colorChannel = parseInt(levelObj.color1 || objectDef?.default_base_color_channel || 1, 10) || 0;
    if (colorChannel > 0) {
      label._eeColorChannel = colorChannel;
      if (!this._colorChannelSprites[colorChannel]) this._colorChannelSprites[colorChannel] = [];
      this._colorChannelSprites[colorChannel].push(label);
    }
    const isEditorLabel = !!window.isEditor;
    label._eeLayer = isEditorLabel ? 2 : 1;
    label._eeWorldX = worldX;
    label._eeBaseY = baseY;
    label._eeOrigWorldX = worldX;
    label._eeOrigBaseY = baseY;
    label._eeZDepth = isEditorLabel ? 1000 : 0;
    label._eeOrigAlpha = 1;
    label._eeObjectId = linkedObjectId;
    label._eeCounterLabel = true;
    this._addToSection(label);
    if (Number.isInteger(linkedObjectId)) {
      if (!this.objectSprites[linkedObjectId]) this.objectSprites[linkedObjectId] = [];
      this.objectSprites[linkedObjectId].push(label);
    }
    this._counterLabels.push({
      uid: linkedObjectId,
      itemId,
      special,
      align,
      timeCounter,
      secondsOnly,
      text: "",
      sprite: label
    });
    this._updateCounterLabels();
    return label;
  }

  _updateCounterLabels() {
    if (!this._counterLabels || !this._counterLabels.length) return;
    const isEditorPreview = !!window.isEditor && !this._scene?._editorPlaytestActive;
    const attempts = isEditorPreview ? 1 : Math.max(1, parseInt(this._scene?._levelAttempts ?? 1, 10) || 1);
    const elapsed = isEditorPreview ? 0 : Math.max(0, Number(this.elapsedTime) || 0);
    const points = isEditorPreview ? 0 : Math.max(0, Math.floor(Number(this._points) || 0));
    for (const entry of this._counterLabels) {
      if (!entry) continue;
      const sprite = entry.sprite;
      if (!sprite || sprite.destroyed || sprite.active === false || sprite.scene === null) continue;
      const formatTime = () => entry.secondsOnly ? String(Math.floor(elapsed)) : elapsed.toFixed(2);
      let text;
      if (entry.special === -3) text = String(attempts);
      else if (entry.special === -2) text = String(points);
      else if (entry.special === -1) text = formatTime();
      else if (entry.timeCounter) text = formatTime();
      else text = String(isEditorPreview ? 0 : (this._itemCounts?.[entry.itemId] || 0));
      if (text === entry.text) continue;
      entry.text = text;
      if (typeof sprite.setText === "function") sprite.setText(text);
    }
  }

  _executeBgEffectTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    this.bgEffectEnabled = !!trig.enable;
  }

  checkBgEffectTriggers(playerX) {
    while (this._bgEffectTriggerIdx < this._bgEffectTriggers.length) {
      const trig = this._bgEffectTriggers[this._bgEffectTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeBgEffectTrigger(trig);
      this._bgEffectTriggerIdx++;
    }
  }

  checkTouchBgEffectTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchBgEffectTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._bgEffectTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},bgEffect`;
      if (this._touchBgEffectTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchBgEffectTriggerActivated.add(uid);
        this._executeBgEffectTrigger(trig);
      }
    }
  }

  _executeGhostTrailTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    this.ghostTrailEnabled = !!trig.enable;
  }

  checkGhostTrailTriggers(playerX) {
    while (this._ghostTrailTriggerIdx < this._ghostTrailTriggers.length) {
      const trig = this._ghostTrailTriggers[this._ghostTrailTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeGhostTrailTrigger(trig);
      this._ghostTrailTriggerIdx++;
    }
  }

  checkTouchGhostTrailTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchGhostTrailTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._ghostTrailTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},ghostTrail`;
      if (this._touchGhostTrailTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchGhostTrailTriggerActivated.add(uid);
        this._executeGhostTrailTrigger(trig);
      }
    }
  }

  _spawnTeleportExitPortalVisual(scene, enterObj, enterDef, linkedObjectId, registerObjectSprite, registerToGroups, registerColor, objZDepth, col1) {
    if (parseInt(enterObj?.id ?? 0, 10) !== 747) return;

    const offsetY = this._getTeleportPortalYOffset(enterObj);
    const exitDefSource = getObjectFromId(749) || allObjects[749] || enterDef;
    if (!exitDefSource) return;

    const frameName = exitDefSource.frame || enterDef?.frame;
    if (!frameName) return;

    const enterX = parseFloat(enterObj.x ?? enterObj._raw?.[2] ?? enterObj._raw?.["2"] ?? 0) || 0;
    const enterY = parseFloat(enterObj.y ?? enterObj._raw?.[3] ?? enterObj._raw?.["3"] ?? 0) || 0;
    const exitY = enterY + offsetY;
    const exitRot = parseFloat(enterObj.rot ?? enterObj._raw?.[6] ?? enterObj._raw?.["6"] ?? 0) || 0;
    const worldX = enterX * 2;
    const worldY = exitY * 2;
    const baseY = b(worldY);

    const exitLevelObj = {
      ...enterObj,
      id: 749,
      y: exitY,
      rot: exitRot,
      flipX: true,
      _generatedTeleportExit: true,
      _raw: {
        ...(enterObj._raw || {}),
        1: "749",
        "1": "749",
        2: String(enterX),
        "2": String(enterX),
        3: String(exitY),
        "3": String(exitY),
        4: "1",
        "4": "1",
        6: String(exitRot),
        "6": String(exitRot)
      }
    };

    const exitDef = { ...exitDefSource, _portalFront: true, _generatedTeleportExit: true };
    let portalBackSprite = null;

    if (frameName.includes("_front_")) {
      const backFrame = frameName.replace("_front_", "_back_");
      portalBackSprite = addImageToScene(scene, worldX, baseY, backFrame);
      if (portalBackSprite) {
        this._applyVisualProps(scene, portalBackSprite, backFrame, exitLevelObj, exitDefSource);
        portalBackSprite._eeLayer = 1;
        portalBackSprite._eeWorldX = worldX;
        portalBackSprite._eeBaseY = baseY;
        portalBackSprite._eeZDepth = objZDepth - 0.004;
        portalBackSprite._eeOrigAlpha = 1;
        portalBackSprite._eeGeneratedTeleportExit = true;
        this._addToSection(portalBackSprite);
        registerToGroups(portalBackSprite, worldX, baseY);
        registerColor(portalBackSprite, col1);
        registerObjectSprite(portalBackSprite);
      }
    }

    const sprite = addImageToScene(scene, worldX, baseY, frameName);
    if (!sprite) return;

    this._applyVisualProps(scene, sprite, frameName, exitLevelObj, exitDefSource);
    if (portalBackSprite) {
      portalBackSprite.x = sprite.x;
      portalBackSprite.y = sprite.y;
    }
    this._addVisualSprite(sprite, exitDef);
    sprite._eeWorldX = worldX;
    sprite._eeBaseY = baseY;
    sprite._eeZDepth = objZDepth + 0.004;
    sprite._eeOrigAlpha = 1;
    sprite._eeGeneratedTeleportExit = true;
    registerColor(sprite, col1);
    this._addToSection(sprite);
    registerToGroups(sprite, worldX, baseY);
    registerObjectSprite(sprite);
  }

  _spawnObject(levelObj) {
    this._dashTouchIndex = null;
    this._dashLdmTargets = null;
    this._dashVisualIndex = null;
    this._dashEmitterRange = null;
  this.objectSprites = this.objectSprites || [];

  const scene = this._scene;
  const objectDef = getObjectFromId(levelObj.id);

  if (parseInt(levelObj?.id ?? 0, 10) === 749 && !levelObj?._generatedTeleportExit) {
    return objectDef || allObjects[749] || null;
  }
  if (window.enableLDM && ldm_object.has(parseInt(levelObj?.id ?? 0, 10))) {
    return null;
  }

  if (objectDef && objectDef.type === triggerType) {
    if (this._nextObjectId === undefined) {
      this._nextObjectId = 0;
    }
    const linkedObjectId = this._nextObjectId++;
    levelObj._eeObjectId = linkedObjectId;
    if (levelObj._raw) delete levelObj._raw._eeObjectId;
    const triggerBase = this._makeTriggerBase(levelObj, linkedObjectId);

    if (Number(levelObj.id) === 1935) {
      this._timeWarpTriggers.push({ ...triggerBase, x: levelObj.x * 2, y: levelObj.y * 2,
        touchTriggered: String(levelObj._raw?.[11]) === "1", raw: levelObj._raw || {} });
    }

    if (levelObj.id === 29 || levelObj.id === 30) {
      this._colorTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        uid: linkedObjectId,
        touchTriggered: String(levelObj._raw?.[11] ?? levelObj._raw?.["11"] ?? "0") === "1",
        index: levelObj.id === 29 ? 1000 : 1001,
        color: {
          r: parseInt(levelObj._raw[7] ?? 255, 10),
          g: parseInt(levelObj._raw[8] ?? 255, 10),
          b: parseInt(levelObj._raw[9] ?? 255, 10)
        },
        duration: parseFloat(levelObj._raw[10] ?? 0),
        tintGround: levelObj._raw[14] === "1"
      });
    }

    if (objectDef.enterEffect) {
      const _raw = levelObj._raw || {};
      this._enterEffectTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        effect: objectDef.enterEffect
      });
    }

    if (levelObj.id === 3017 || levelObj.id === 3018 || levelObj.id === 3019 || levelObj.id === 3020 || levelObj.id === 3021 || levelObj.id === 3023) {
      const _raw = levelObj._raw || {};
      const rawStr = (key, fallback = "0") => String(_raw[key] ?? _raw[String(key)] ?? fallback);
      const rawNum = (key, fallback = 0) => {
        const n = parseFloat(_raw[key] ?? _raw[String(key)]);
        return Number.isFinite(n) ? n : fallback;
      };
      const rawInt = (key, fallback = 0) => {
        const n = parseInt(_raw[key] ?? _raw[String(key)], 10);
        return Number.isFinite(n) ? n : fallback;
      };
      this._customEnterTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: rawStr(11) === "1",
        kind: Number(levelObj.id),
        channel: rawInt(344, 0),
        mode: rawInt(217, 0),
        effectId: rawInt(225, 0),
        length: rawNum(222, 0) * 2,
        lengthVar: rawNum(223, 0) * 2,
        offset: rawNum(220, 0) * 2,
        offsetVar: rawNum(221, 0) * 2,
        deadzone: rawNum(282, 0),
        easeType: rawInt(242, 0),
        easeRate: rawNum(243, 2),
        opacity: rawNum(35, 0),
        tintChannel: rawInt(260, 0),
        tint: rawNum(265, 0),
        hsvMode: rawStr(278) === "1",
        hsv: rawStr(278) === "1" && rawStr(49, "").includes("a") ? parseChannelHsv(rawStr(49, "")) : null,
        mainOnly: rawStr(65) === "1",
        detailOnly: rawStr(66) === "1",
        distance: rawNum(218, 0) * 2,
        angle: rawNum(231, 0),
        xyMode: rawStr(241) === "1",
        moveX: rawNum(237, 0) * 2,
        moveY: rawNum(239, 0) * 2,
        scaleX: rawNum(233, 1),
        scaleY: rawNum(235, 1),
        rotation: rawNum(270, 0)
      });
    }

    const _areaKind = Number(levelObj.id);
    if ((_areaKind >= 3006 && _areaKind <= 3015) || _areaKind === 3024) {
      const _raw = levelObj._raw || {};
      const rawStr = (key, fallback = "0") => String(_raw[key] ?? _raw[String(key)] ?? fallback);
      const rawNum = (key, fallback = 0) => {
        const n = parseFloat(_raw[key] ?? _raw[String(key)]);
        return Number.isFinite(n) ? n : fallback;
      };
      const rawInt = (key, fallback = 0) => {
        const n = parseInt(_raw[key] ?? _raw[String(key)], 10);
        return Number.isFinite(n) ? n : fallback;
      };
      const clamp01 = (n) => Math.max(0, Math.min(1, n));
      const _isStopArea = _areaKind === 3024;
      const _isEditArea = _areaKind >= 3011 && _areaKind <= 3015;
      if (_isEditArea) {
        const hasKey = (key) => _raw[key] !== undefined || _raw[String(key)] !== undefined;
        const isNa = (n) => !Number.isFinite(n) || Math.abs(n) === 99;
        const fields = {};
        const addNumField = (name, key, scale = 1) => {
          if (!hasKey(key)) return;
          const n = rawNum(key, NaN);
          if (!isNa(n)) fields[name] = n * scale;
        };
        const addBoolField = (name, key) => {
          if (!hasKey(key)) return;
          const s = rawStr(key, "");
          if (s === "1" || s === "0") fields[name] = s === "1";
        };
        addNumField("length", 222, 2);
        addNumField("offset", 220, 2);
        addNumField("offsetY", 252, 2);
        addNumField("modFront", 263);
        addNumField("modBack", 264);
        addNumField("deadzone", 282);
        addNumField("moveDistance", 218, 2);
        addNumField("moveAngle", 231);
        addBoolField("xyMode", 241);
        addNumField("moveX", 237, 2);
        addNumField("moveY", 239, 2);
        addNumField("rFade", 288, 2);
        addNumField("rotation", 270);
        addNumField("scaleX", 233);
        addNumField("scaleY", 235);
        addNumField("fromOpacity", 286);
        addNumField("toOpacity", 275);
        addNumField("tint", 265);
        addBoolField("hsvMode", 278);
        if (hasKey(49)) {
          const hsvStr = rawStr(49, "");
          if (hsvStr.includes("a")) fields.hsv = parseChannelHsv(hsvStr);
        }
        this._areaTriggers.push({
          ...triggerBase,
          x: levelObj.x * 2,
          y: levelObj.y * 2,
          touchTriggered: rawStr(11) === "1",
          kind: _areaKind,
          isEditArea: true,
          duration: Math.max(0, rawNum(10, 0)),
          groupId: rawInt(51, 0),
          useEid: rawStr(255) === "1",
          easeType: rawInt(30, 0),
          easeRate: rawNum(85, 2) || 2,
          fields
        });
      } else {
        this._areaTriggers.push({
          ...triggerBase,
          x: levelObj.x * 2,
          y: levelObj.y * 2,
          touchTriggered: rawStr(11) === "1",
          kind: _areaKind,
          targetGroup: _isStopArea ? 0 : rawInt(51, 0),
          centerGroup: _isStopArea ? 0 : rawInt(71, 0),
          centerSpecial: _isStopArea ? 0 : rawInt(538, 0),
          effectId: _isStopArea ? rawInt(51, 0) : rawInt(225, 0),
          priority: _isStopArea ? 0 : rawInt(341, 0),
          length: rawNum(222, 0) * 2,
          offset: rawNum(220, 0) * 2,
          offsetY: rawNum(252, 0) * 2,
          modFront: rawNum(263, 1),
          modBack: rawNum(264, 1),
          dirType: rawInt(262, 0),
          twoDir: rawStr(283) === "1",
          deadzone: rawNum(282, 0),
          easeType: rawInt(242, 0),
          easeRate: rawNum(243, 2),
          inbound: rawStr(276) === "1",
          moveDistance: rawNum(218, 0) * 2,
          moveAngle: rawNum(231, 0),
          xyMode: rawStr(241) === "1",
          moveX: rawNum(237, 0) * 2,
          moveY: rawNum(239, 0) * 2,
          relative: rawStr(287) === "1",
          rFade: rawNum(288, 0) * 2,
          rotation: rawNum(270, 0),
          scaleX: rawNum(233, 1),
          scaleY: rawNum(235, 1),
          fromOpacity: clamp01(rawNum(286, 1)),
          toOpacity: clamp01(rawNum(275, 1)),
          tintChannel: rawInt(260, 0),
          tint: rawNum(265, 0),
          hsvMode: rawStr(278) === "1",
          hsv: rawStr(278) === "1" && rawStr(49, "").includes("a") ? parseChannelHsv(rawStr(49, "")) : null,
          mainOnly: rawStr(65) === "1",
          detailOnly: rawStr(66) === "1"
        });
      }
    }

    if (levelObj.id === 901) {
      const _raw = levelObj._raw;
      this._moveTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        duration: parseFloat(_raw[10] ?? 0),
        easingType: parseInt(_raw[30] ?? 0, 10),
        easingRate: parseFloat(_raw[85] ?? 2),
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        offsetX: parseFloat(_raw[28] ?? 0) * 2,
        offsetY: parseFloat(_raw[29] ?? 0) * 2,
        lockX: String(_raw?.[58] ?? _raw?.["58"] ?? "0") === "1",
        lockY: String(_raw?.[59] ?? _raw?.["59"] ?? "0") === "1",
        lockCameraX: String(_raw?.[302] ?? _raw?.["302"] ?? "0") === "1",
        lockCameraY: String(_raw?.[303] ?? _raw?.["303"] ?? "0") === "1"
      });
    }

    if (levelObj.id === 1007) {
      const _raw = levelObj._raw;
      this._alphaTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        duration: parseFloat(_raw[10] ?? 0),
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        targetOpacity: Math.max(0, Math.min(1, parseFloat(_raw[35] ?? 1)))
      });
    }

    if (LEGACY_COLOR_TRIGGER_CHANNELS[levelObj.id] !== undefined) {
      const _raw = levelObj._raw;
      const targetChannel = parseInt(_raw[23] ?? LEGACY_COLOR_TRIGGER_CHANNELS[levelObj.id], 10) || LEGACY_COLOR_TRIGGER_CHANNELS[levelObj.id];
      const copySource = parseInt(_raw[50] ?? 0, 10);
      if (targetChannel > 0) {
        this._colorTriggers.push({
          ...triggerBase,
          x: levelObj.x * 2,
          y: levelObj.y * 2,
          uid: linkedObjectId,
          touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
          index: targetChannel,
          color: {
            r: parseInt(_raw[7] ?? 255, 10),
            g: parseInt(_raw[8] ?? 255, 10),
            b: parseInt(_raw[9] ?? 255, 10)
          },
          duration: parseFloat(_raw[10] ?? 0),
          tintGround: _raw[14] === "1",
          blending: String(_raw[17] ?? "0") === "1",
          opacity: parseFloat(_raw[35] ?? 1),
          copy: copySource > 0 ? { source: copySource, hsv: parseChannelHsv(_raw[49]) } : null
        });
      }
    }

    if (levelObj.id === 1346) {
      const _raw = levelObj._raw;
      const rotateGroups = this._parseRotateTriggerGroups(_raw);
      this._rotateTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        targetGroup: rotateGroups.targetGroup,
        degrees: parseFloat(_raw[68] ?? 0),
        duration: parseFloat(_raw[10] ?? 0),
        easingType: parseInt(_raw[30] ?? 0, 10),
        easingRate: parseFloat(_raw[85] ?? 2),
        lockRotation: _raw[70] === "1",
        times360: parseInt(_raw[69] ?? 0, 10),
        centerGroup: rotateGroups.centerGroup
      });
    }

    if (levelObj.id === 1006) {
      const _raw = levelObj._raw;
      const targetType = parseInt(_raw[52] ?? 0, 10);
      this._pulseTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        targetGroup: targetType === 1 ? parseInt(_raw[51] ?? 0, 10) : 0,
        targetChannel: targetType === 0 ? parseInt(_raw[51] ?? 0, 10) : 0,
        targetType: targetType,
        color: {
          r: parseInt(_raw[7] ?? 255, 10),
          g: parseInt(_raw[8] ?? 255, 10),
          b: parseInt(_raw[9] ?? 255, 10)
        },
        fadeIn: parseFloat(_raw[45] ?? 0),
        hold: parseFloat(_raw[46] ?? 0),
        fadeOut: parseFloat(_raw[47] ?? 0),
        hsv: String(_raw[48] ?? "0") === "1" ? parseChannelHsv(_raw[49]) : null,
        copySource: parseInt(_raw[50] ?? 0, 10) || 0
      });
    }

    if (levelObj.id === 1268) {
      const _raw = levelObj._raw;
      this._spawnTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        delay: Math.max(0, parseFloat(_raw[63] ?? 0) || 0),
        randomDelay: Math.max(0, parseFloat(_raw[556] ?? _raw["556"] ?? 0) || 0)
      });
    }

    if (levelObj.id === 1616) {
      const _raw = levelObj._raw;
      this._stopTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10)
      });
    }

    if (levelObj.id === 1814) {
      const _raw = levelObj._raw;
      this._followPlayerYTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        speed: Math.max(0, parseFloat(_raw[90] ?? 1)),
        delay: Math.max(0, parseFloat(_raw[91] ?? 0)),
        offset: parseFloat(_raw[92] ?? 0) * 2,
        maxSpeed: Math.max(0, parseFloat(_raw[105] ?? 0)) * 2,
        duration: Math.max(0, parseFloat(_raw[10] ?? 0))
      });
    }

    if (levelObj.id === 1347) {
      const _raw = levelObj._raw;
      this._followTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        followGroup: parseInt(_raw[71] ?? 0, 10),
        xMod: parseFloat(_raw[72] ?? 1),
        yMod: parseFloat(_raw[73] ?? 1),
        duration: Math.max(0, parseFloat(_raw[10] ?? 0))
      });
    }

    if (levelObj.id === 1816) {
      const _raw = levelObj._raw;
      const blockScale = Number(levelObj.scale) || 1;
      this._collisionBlocks.push({
        blockId: parseInt(_raw[80] ?? 0, 10) || 0,
        dynamic: String(_raw[94] ?? "0") === "1",
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        half: 30 * blockScale,
        _eeGroups: triggerBase.groups
      });
    }

    if (levelObj.id === 1815) {
      const _raw = levelObj._raw;
      this._collisionTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        blockA: parseInt(_raw[80] ?? 0, 10) || 0,
        blockB: parseInt(_raw[95] ?? 0, 10) || 0,
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        activate: String(_raw[56] ?? "0") === "1",
        onExit: String(_raw[93] ?? "0") === "1"
      });
    }

    if (levelObj.id === 1049) {
      const _raw = levelObj._raw;
      this._toggleTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        activate: String(_raw[56] ?? "0") === "1"
      });
    }

    if (levelObj.id === 1520) {
      const _raw = levelObj._raw;
      const shakeStrength = Math.max(0, Math.min(SHAKE_MAX_STRENGTH, parseFloat(_raw[75] ?? 0)));
      this._shakeTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        duration: Math.max(0, parseFloat(_raw[10] ?? 0)),
        strength: shakeStrength * GD_UNIT_TO_PIXELS,
        interval: Math.max(0, parseFloat(_raw[84] ?? 0))
      });
    }

    if (levelObj.id === 1612 || levelObj.id === 1613) {
      const _raw = levelObj._raw;
      this._playerVisTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        hide: levelObj.id === 1612
      });
    }

    if (levelObj.id === 1585) {
      const _raw = levelObj._raw;
      this._animationTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        animateId: parseInt(_raw[76] ?? 0, 10)
      });
    }

    if (levelObj.id === 1812) {
      const _raw = levelObj._raw;
      this._onDeathTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        activate: String(_raw[56] ?? "1") === "1"
      });
    }

    if (levelObj.id === 1595) {
      const _raw = levelObj._raw;
      this._touchTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        toggleType: parseInt(_raw[82] ?? 0, 10),
        holdMode: String(_raw[81] ?? "0") === "1",
        dualTouch: String(_raw[89] ?? "0") === "1",
        dualAction: parseInt(_raw[198] ?? 0, 10),
        specialMode: parseInt(_raw[89] ?? 0, 10)
      });
    }

    if (parseInt(levelObj.id ?? 0, 10) === 1817) {
      const _raw = levelObj._raw;
      const pickupItemId = parseInt(_raw?.[80] ?? _raw?.["80"] ?? 1, 10);
      const pickupCount = parseInt(_raw?.[77] ?? _raw?.["77"] ?? 1, 10);
      const pickupMode = parseInt(_raw?.[88] ?? _raw?.["88"] ?? 0, 10) || 0;
      const pickupModifier = parseFloat(_raw?.[449] ?? _raw?.["449"] ?? 2);
      this._pickupTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        itemId: Number.isFinite(pickupItemId) ? pickupItemId : 1,
        count: Number.isFinite(pickupCount) ? pickupCount : 1,
        override: String(_raw?.[139] ?? _raw?.["139"] ?? "0") === "1",
        multiplyDivide: pickupMode === 1 || pickupMode === 2 ? pickupMode : 0,
        modifier: Number.isFinite(pickupModifier) ? pickupModifier : 2
      });
    }

    if (parseInt(levelObj.id ?? 0, 10) === 1611) {
      const _raw = levelObj._raw;
      this._countTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        itemId: parseInt(_raw[80] ?? 0, 10),
        targetCount: parseInt(_raw[77] ?? 0, 10),
        activate: String(_raw[56] ?? "1") === "1",
        multiActivate: String(_raw?.[104] ?? _raw?.["104"] ?? "0") === "1"
      });
    }

    if (parseInt(levelObj.id ?? 0, 10) === 1811) {
      const _raw = levelObj._raw;
      this._instantCountTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? 0, 10),
        itemId: parseInt(_raw[80] ?? 0, 10),
        targetCount: parseInt(_raw[77] ?? 0, 10),
        activate: String(_raw[56] ?? "1") === "1",
        comparison: parseInt(_raw[88] ?? 0, 10)
      });
    }

    if (parseInt(levelObj.id ?? 0, 10) === 3619) {
      const _raw = levelObj._raw || {};
      const val = (k) => _raw[k] ?? _raw[String(k)];
      const intVal = (k, fb) => {
        const rawValue = val(k);
        if (rawValue === undefined || rawValue === null || rawValue === "") return fb;
        const n = parseInt(rawValue, 10);
        return Number.isFinite(n) ? n : fb;
      };
      const floatVal = (k, fb) => {
        const n = parseFloat(val(k));
        return Number.isFinite(n) ? n : fb;
      };
      const clampInt = (n, lo, hi, fb) => Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fb;
      const typeVal = (k, fb) => clampInt(intVal(k, fb), 0, 5, fb);
      const opVal = (k, fb) => clampInt(intVal(k, fb), 0, 4, fb);
      this._itemEditTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(val(11) ?? "0") === "1",
        itemId1: intVal(80, 0),
        itemId2: intVal(95, 0),
        targetItemId: intVal(51, 0),
        type1: typeVal(476, 1),
        type2: typeVal(477, 1),
        targetType: typeVal(478, 1),
        mod: floatVal(479, 1),
        assignOp: opVal(480, 0),
        op1: opVal(481, 1),
        op2: opVal(482, 3),
        absNeg1: clampInt(intVal(578, 0), 0, 2, 0),
        absNeg2: clampInt(intVal(579, 0), 0, 2, 0),
        rounding1: clampInt(intVal(485, 0), 0, 3, 0),
        rounding2: clampInt(intVal(486, 0), 0, 3, 0),
        raw: _raw
      });
    }

    if (parseInt(levelObj.id ?? 0, 10) === 3620) {
      const _raw = levelObj._raw || {};
      const val = (k) => _raw[k] ?? _raw[String(k)];
      const intVal = (k, fb) => {
        const rawValue = val(k);
        if (rawValue === undefined || rawValue === null || rawValue === "") return fb;
        const n = parseInt(rawValue, 10);
        return Number.isFinite(n) ? n : fb;
      };
      const floatVal = (k, fb) => {
        const n = parseFloat(val(k));
        return Number.isFinite(n) ? n : fb;
      };
      const clampInt = (n, lo, hi, fb) => Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fb;
      const typeVal = (k, fb) => clampInt(intVal(k, fb), 0, 5, fb);
      const opVal = (k, fb) => clampInt(intVal(k, fb), 0, 4, fb);
      this._itemCompareTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(val(11) ?? "0") === "1",
        itemId1: intVal(80, 0),
        itemId2: intVal(95, 0),
        type1: typeVal(476, 1),
        type2: typeVal(477, 1),
        mod1: floatVal(479, 1),
        mod2: floatVal(483, 1),
        targetGroup: intVal(51, 0),
        falseGroup: intVal(71, 0),
        tolerance: Math.max(0, floatVal(484, 0)),
        op1: opVal(480, 3),
        op2: opVal(481, 3),
        compareOp: clampInt(intVal(482, 0), 0, 5, 0),
        absNeg1: clampInt(intVal(578, 0), 0, 2, 0),
        absNeg2: clampInt(intVal(579, 0), 0, 2, 0),
        rounding1: clampInt(intVal(485, 0), 0, 3, 0),
        rounding2: clampInt(intVal(486, 0), 0, 3, 0),
        raw: _raw
      });
    }

    if (parseInt(levelObj.id ?? 0, 10) === 3641) {
      const _raw = levelObj._raw || {};
      const val = (k) => _raw[k] ?? _raw[String(k)];
      this._itemPersistTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(val(11) ?? "0") === "1",
        itemId: parseInt(val(80) ?? 0, 10) || 0,
        timer: String(val(494) ?? "0") === "1",
        persistent: String(val(491) ?? "0") === "1",
        targetAll: String(val(492) ?? "0") === "1",
        reset: String(val(493) ?? "0") === "1",
        raw: _raw
      });
    }

    if (levelObj.id === 1818 || levelObj.id === 1819) {
      const _raw = levelObj._raw;
      this._bgEffectTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        enable: levelObj.id === 1818
      });
    }

    if (levelObj.id === 32 || levelObj.id === 33) {
      const _raw = levelObj._raw;
      this._ghostTrailTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        enable: levelObj.id === 32
      });
    }

    if (levelObj.id === 1586 || levelObj.id === 1700) {
      this._spawnParticleObject(levelObj, objectDef, linkedObjectId);
    }

    if (levelObj.id === 1615) {
      this._spawnCounterLabel(levelObj, objectDef, linkedObjectId);
    }

    if (levelObj.id === 1912) {
      const _raw = levelObj._raw;
      const chanceRaw = parseFloat(_raw?.[10] ?? _raw?.["10"] ?? 50);
      this._randomTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        group1: parseInt(_raw?.[51] ?? _raw?.["51"] ?? 0, 10) || 0,
        group2: parseInt(_raw?.[71] ?? _raw?.["71"] ?? 0, 10) || 0,
        chance: Math.max(0, Math.min(100, Number.isFinite(chanceRaw) ? chanceRaw : 50))
      });
    }

    if (levelObj.id === 1916) {
      const _raw = levelObj._raw;
      const duration = Math.max(0, parseFloat(_raw?.[10] ?? _raw?.["10"] ?? 0) || 0);
      const xyOnly = parseInt(_raw?.[101] ?? _raw?.["101"] ?? 0, 10) || 0;
      let offsetX = (parseFloat(_raw?.[28] ?? _raw?.["28"] ?? 0) || 0) * 2;
      let offsetY = (parseFloat(_raw?.[29] ?? _raw?.["29"] ?? 0) || 0) * 2;
      if (xyOnly === 1) offsetY = 0;
      else if (xyOnly === 2) offsetX = 0;
      this._offsetTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1",
        offsetX,
        offsetY,
        xyOnly,
        duration,
        easingType: parseInt(_raw?.[30] ?? _raw?.["30"] ?? 0, 10) || 0,
        easingRate: parseFloat(_raw?.[85] ?? _raw?.["85"] ?? 2) || 2
      });
    }

    if (levelObj.id === 1931 || levelObj.id === 3600) {
      const _raw = levelObj._raw;
      this._endTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw?.[11] ?? _raw?.["11"] ?? "0") === "1"
      });
    }

    if (levelObj.id === 1913) {
      const _raw = levelObj._raw || {};
      const zoomValue = parseFloat(_raw[371] ?? _raw["371"] ?? 1);
      const durationValue = parseFloat(_raw[10] ?? _raw["10"] ?? 0);
      this._zoomTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        zoom: Number.isFinite(zoomValue) && zoomValue > 0 ? zoomValue : 1,
        duration: Number.isFinite(durationValue) ? Math.max(0, durationValue) : 0,
        easingType: parseInt(_raw[30] ?? _raw["30"] ?? 0, 10) || 0,
        easingRate: parseFloat(_raw[85] ?? _raw["85"] ?? 2) || 2
      });
    }

    if (levelObj.id === 1914) {
      const _raw = levelObj._raw || {};
      const durationValue = parseFloat(_raw[10] ?? _raw["10"] ?? 0);
      const exitStatic = String(_raw[110] ?? _raw["110"] ?? "0") === "1";
      const exitInstant = String(_raw[465] ?? _raw["465"] ?? "0") === "1";
      this._staticCameraTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[71] ?? _raw["71"] ?? 0, 10) || 0,
        axis: parseInt(_raw[101] ?? _raw["101"] ?? 0, 10) || 0,
        duration: Number.isFinite(durationValue) ? durationValue : 0,
        easingType: parseInt(_raw[30] ?? _raw["30"] ?? 0, 10) || 0,
        easingRate: parseFloat(_raw[85] ?? _raw["85"] ?? 2) || 2,
        exitStatic: exitStatic || exitInstant,
        exitInstant,
        follow: String(_raw[212] ?? _raw["212"] ?? "0") === "1",
        followEasing: parseFloat(_raw[213] ?? _raw["213"] ?? 2) || 2,
        smoothVelocity: String(_raw[453] ?? _raw["453"] ?? "0") === "1",
        smoothModifier: parseFloat(_raw[454] ?? _raw["454"] ?? 1) || 1
      });
    }

    if ([2904, 2905, 2907, 2909, 2910, 2911, 2912, 2913, 2914, 2915, 2916, 2917, 2919, 2920, 2921, 2922, 2923, 2924].includes(levelObj.id)) {
      const _raw = levelObj._raw || {};
      const num = (k, fb) => {
        const v = parseFloat(_raw[k] ?? _raw[String(k)]);
        return Number.isFinite(v) ? v : fb;
      };
      const flag = (k) => String(_raw[k] ?? _raw[String(k)] ?? "0") === "1";
      this._shaderTriggers.push({
        ...triggerBase,
        id: levelObj.id,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: flag(11),
        spawnTriggered: flag(62),
        duration: Math.max(0, num(10, 0)),
        easingType: parseInt(_raw[30] ?? _raw["30"] ?? 0, 10) || 0,
        easingRate: num(85, 2) || 2,
        disableAll: flag(192),
        target: num(176, 0),
        blurSize: num(179, 0),
        blurIntensity: num(176, 0),
        chromaX: flag(188) ? num(180, 0) : 0,
        chromaY: flag(190) ? num(189, 0) : 0,
        cr: num(176, 1),
        cg: num(191, 1),
        cb: num(175, 1),
        br: num(179, 0),
        bg: num(180, 0),
        bb: num(189, 0),
        p175: num(175, 0),
        p176: num(176, 0),
        p177: num(177, 0),
        p178: num(178, 0),
        p179: num(179, 0),
        p180: num(180, 0),
        p181: num(181, 0),
        p182: num(182, 0),
        p184: flag(184),
        p185: flag(185),
        p186: flag(186),
        p187: flag(187),
        p188: flag(188),
        p189: num(189, 0),
        p190: flag(190),
        p191: num(191, 0),
        p194: flag(194),
        p512: num(512, 0)
      });
    }

    if (levelObj.id === 2903) {
      const _raw = levelObj._raw || {};
      const num = (k, fb) => {
        const v = parseFloat(_raw[k] ?? _raw[String(k)]);
        return Number.isFinite(v) ? v : fb;
      };
      const flag = (k) => String(_raw[k] ?? _raw[String(k)] ?? "0") === "1";
      const c1 = num(21, NaN);
      const c2 = num(22, NaN);
      this._gradientTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: flag(11),
        spawnTriggered: flag(62),
        rot: num(6, 0),
        color1: Number.isFinite(c1) ? c1 : 1,
        color2: Number.isFinite(c2) ? c2 : 2,
        blending: num(174, 0),
        layer: num(202, 0),
        gid: num(209, 0),
        disable: flag(208),
        disableAll: flag(508),
        vertexMode: flag(207),
        boundaryUp: num(203, 0),
        boundaryDown: num(204, 0),
        boundaryLeft: num(205, 0),
        boundaryRight: num(206, 0)
      });
    }

    if (levelObj.id === 2900) {
      const _raw = levelObj._raw || {};
      this._gameplayRotateTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        channel: parseInt(_raw[170] ?? _raw["170"] ?? 0, 10) || 0,
        arrowDir: parseInt(_raw[167] ?? _raw["167"] ?? 0, 10) || 0,
        gravityDir: parseInt(_raw[166] ?? _raw["166"] ?? 0, 10) || 0,
        changeChannel: String(_raw[171] ?? _raw["171"] ?? "0") === "1",
        channelOnly: String(_raw[172] ?? _raw["172"] ?? "0") === "1",
        targetChannel: parseInt(_raw[173] ?? _raw["173"] ?? 0, 10) || 0,
        editVelocity: String(_raw[169] ?? _raw["169"] ?? "0") === "1",
        velModX: parseFloat(_raw[582] ?? _raw["582"] ?? 1),
        velModY: parseFloat(_raw[583] ?? _raw["583"] ?? 1)
      });
    }

    if (levelObj.id === 2015) {
      const _raw = levelObj._raw || {};
      const durationValue = parseFloat(_raw[10] ?? _raw["10"] ?? 0);
      this._cameraRotateTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        degrees: parseFloat(_raw[68] ?? _raw["68"] ?? 0) || 0,
        add: String(_raw[70] ?? _raw["70"] ?? "0") === "1",
        snap360: String(_raw[394] ?? _raw["394"] ?? "0") === "1",
        duration: Number.isFinite(durationValue) ? Math.max(0, durationValue) : 0,
        easingType: parseInt(_raw[30] ?? _raw["30"] ?? 0, 10) || 0,
        easingRate: parseFloat(_raw[85] ?? _raw["85"] ?? 2) || 2
      });
    }

    if (levelObj.id === 2016) {
      const _raw = levelObj._raw || {};
      const guide = {
        x: levelObj.x * 2 + (parseFloat(_raw[28] ?? _raw["28"] ?? 0) || 0) * 2,
        baseY: b(levelObj.y * 2) - (parseFloat(_raw[29] ?? _raw["29"] ?? 0) || 0) * 2,
        zoom: parseFloat(_raw[371] ?? _raw["371"] ?? 1) || 1,
        previewOpacity: parseFloat(_raw[506] ?? _raw["506"] ?? 0) || 0,
        groups: (triggerBase.groups || []).map((gid) => Number(gid)).filter((gid) => gid > 0)
      };
      for (const gid of guide.groups) {
        this._cameraGuides[gid] = guide;
      }
    }

    if (levelObj.id === 2062) {
      const _raw = levelObj._raw || {};
      this._cameraEdges.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        baseY: b(levelObj.y * 2),
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? _raw["51"] ?? 0, 10) || 0,
        edge: parseInt(_raw[164] ?? _raw["164"] ?? 0, 10) || 0,
        easingType: parseInt(_raw[30] ?? _raw["30"] ?? 0, 10) || 0,
        easingRate: parseFloat(_raw[85] ?? _raw["85"] ?? 2) || 2
      });
    }

    if (levelObj.id === 2067) {
      const _raw = levelObj._raw || {};
      let scaleXValue = parseFloat(_raw[150] ?? _raw["150"] ?? 1);
      let scaleYValue = parseFloat(_raw[151] ?? _raw["151"] ?? 1);
      scaleXValue = Number.isFinite(scaleXValue) && scaleXValue !== 0 ? scaleXValue : 1;
      scaleYValue = Number.isFinite(scaleYValue) && scaleYValue !== 0 ? scaleYValue : 1;
      if (String(_raw[153] ?? _raw["153"] ?? "0") === "1") scaleXValue = 1 / scaleXValue;
      if (String(_raw[154] ?? _raw["154"] ?? "0") === "1") scaleYValue = 1 / scaleYValue;
      const durationValue = parseFloat(_raw[10] ?? _raw["10"] ?? 0);
      this._scaleTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        targetGroup: parseInt(_raw[51] ?? _raw["51"] ?? 0, 10) || 0,
        centerGroup: parseInt(_raw[71] ?? _raw["71"] ?? 0, 10) || 0,
        duration: Number.isFinite(durationValue) ? Math.max(0, durationValue) : 0,
        easingType: parseInt(_raw[30] ?? _raw["30"] ?? 0, 10) || 0,
        easingRate: parseFloat(_raw[85] ?? _raw["85"] ?? 2) || 2,
        scaleX: scaleXValue,
        scaleY: scaleYValue,
        relativeScale: String(_raw[577] ?? _raw["577"] ?? "0") === "1"
      });
    }

    if (levelObj.id === 3032) {
      const _raw = levelObj._raw || {};
      const rawStr = (key, fallback = "0") => String(_raw[key] ?? _raw[String(key)] ?? fallback);
      const rawNum = (key, fallback = 0) => {
        const n = parseFloat(_raw[key] ?? _raw[String(key)]);
        return Number.isFinite(n) ? n : fallback;
      };
      const rawInt = (key, fallback = 0) => {
        const n = parseInt(_raw[key] ?? _raw[String(key)], 10);
        return Number.isFinite(n) ? n : fallback;
      };
      const easingRate = rawNum(85, 2);
      this._keyframePoints.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        baseY: b(levelObj.y * 2),
        groupId: Math.max(0, rawInt(51, 0)),
        animId: rawInt(373, 0),
        orderIndex: rawInt(374, 0),
        duration: Math.max(0, rawNum(10, 0)),
        easingType: rawInt(30, 0),
        easingRate: easingRate > 0 ? easingRate : 2,
        refOnly: rawStr(375) === "1",
        closeLoop: rawStr(376) === "1",
        prox: rawStr(377) === "1",
        curve: rawStr(378) === "1",
        timeMode: Math.max(0, Math.min(2, rawInt(379, 0))),
        previewArt: rawStr(380) === "1",
        x360: rawInt(537, 0),
        cwCcw: rawInt(536, 0),
        spawnGroup: Math.max(0, rawInt(71, 0)),
        spawnDelay: Math.max(0, rawNum(557, 0)),
        rotation: Number.isFinite(Number(levelObj.rot)) ? Number(levelObj.rot) : rawNum(6, 0),
        scaleX: (Number.isFinite(Number(levelObj.scaleX)) && Number(levelObj.scaleX) !== 0 ? Number(levelObj.scaleX) : 1) * (levelObj.flipX ? -1 : 1),
        scaleY: (Number.isFinite(Number(levelObj.scaleY)) && Number(levelObj.scaleY) !== 0 ? Number(levelObj.scaleY) : 1) * (levelObj.flipY ? -1 : 1)
      });
    }

    if (levelObj.id === 3033) {
      const _raw = levelObj._raw || {};
      const rawNum = (key, fallback = 1) => {
        const n = parseFloat(_raw[key] ?? _raw[String(key)]);
        return Number.isFinite(n) ? n : fallback;
      };
      const rawInt = (key, fallback = 0) => {
        const n = parseInt(_raw[key] ?? _raw[String(key)], 10);
        return Number.isFinite(n) ? n : fallback;
      };
      this._keyframeTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        animationGroup: Math.max(0, rawInt(76, 0)),
        targetGroup: Math.max(0, rawInt(51, 0)),
        parentGroup: Math.max(0, rawInt(71, 0)),
        timeMod: rawNum(520, 0),
        posXMod: rawNum(521, 0),
        posYMod: rawNum(545, 0),
        rotationMod: rawNum(522, 0),
        scaleXMod: rawNum(523, 0),
        scaleYMod: rawNum(546, 0)
      });
    }

    if (levelObj.id === 2899) {
      const _raw = levelObj._raw || {};
      const p1 = parseInt(_raw[165] ?? _raw["165"] ?? 0, 10) || 0;
      const p2 = parseInt(_raw[199] ?? _raw["199"] ?? 0, 10) || 0;
      const hideGround = parseInt(_raw[161] ?? _raw["161"] ?? 0, 10) || 0;
      this._optionsTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        p1,
        p2,
        hideGround
      });
    }

    if (levelObj.id === 3029) {
      const _raw = levelObj._raw || {};
      this._bgTriggers.push({
        ...triggerBase,
        x: levelObj.x * 2,
        y: levelObj.y * 2,
        touchTriggered: String(_raw[11] ?? _raw["11"] ?? "0") === "1",
        bgId: parseInt(_raw[533] ?? _raw["533"] ?? 0, 10) || 0
      });
    }

    if (levelObj.id === 2069 || levelObj.id === 3645) {
      const _raw = levelObj._raw || {};
      const isCircle = levelObj.id === 3645;
      let blockScaleX = parseFloat(_raw[128] ?? _raw["128"] ?? 1);
      let blockScaleY = parseFloat(_raw[129] ?? _raw["129"] ?? 1);
      if (!Number.isFinite(blockScaleX) || blockScaleX === 0) blockScaleX = Number(levelObj.scale) || 1;
      if (!Number.isFinite(blockScaleY) || blockScaleY === 0) blockScaleY = Number(levelObj.scale) || 1;
      this._forceBlocks.push({
        ...triggerBase,
        id: levelObj.id,
        x: levelObj.x * 2,
        worldY: levelObj.y * 2,
        baseY: b(levelObj.y * 2),
        rotation: Number.isFinite(Number(levelObj.rot)) ? Number(levelObj.rot) : (parseFloat(_raw[6] ?? _raw["6"] ?? 0) || 0),
        flipX: String(_raw[4] ?? _raw["4"] ?? "0") === "1",
        flipY: String(_raw[5] ?? _raw["5"] ?? "0") === "1",
        scaleX: Math.abs(blockScaleX),
        scaleY: Math.abs(blockScaleY),
        force: parseFloat(_raw[149] ?? _raw["149"] ?? 0) || 0,
        relative: String(_raw[528] ?? _raw["528"] ?? "0") === "1",
        minForce: parseFloat(_raw[526] ?? _raw["526"] ?? 0) || 0,
        maxForce: parseFloat(_raw[527] ?? _raw["527"] ?? 0) || 0,
        range: String(_raw[529] ?? _raw["529"] ?? "0") === "1",
        forceId: parseInt(_raw[530] ?? _raw["530"] ?? 0, 10) || 0,
        circle: isCircle,
        radius: isCircle ? 30 * ((Math.abs(blockScaleX) + Math.abs(blockScaleY)) / 2) : 0
      });
    }

    if ([31, 34].includes(levelObj.id)) {
      this._startPositions.push({
        x: 2 * levelObj.x,
        y: 2 * levelObj.y,
        gameMode: levelObj.gameMode,
        miniMode: levelObj.miniMode,
        speed: levelObj.speed,
        dualMode: levelObj.dualMode,
        mirrored: levelObj.mirrored,
        gravityFlipped: levelObj.flipGravity
      });
    }

    if (objectDef.textObject) {
      this._spawnTextObject(levelObj, objectDef, linkedObjectId);
      return objectDef;
    }

    this._spawnTriggerEditorVisual(levelObj, objectDef, linkedObjectId);
    return objectDef;
  }

  if (this._nextObjectId === undefined) {
    this._nextObjectId = 0;
  }
  const linkedObjectId = this._nextObjectId++;
  levelObj._eeObjectId = linkedObjectId;
  if (levelObj._raw) delete levelObj._raw._eeObjectId;
  this._resetobject[linkedObjectId] = levelObj;
  let hasCollisionEntry = false;

  const worldX = levelObj.x * 2;
  const worldY = levelObj.y * 2;

  if (worldX > this._lastObjectX) {
    this._lastObjectX = worldX;
  }

  let frameName = objectDef ? objectDef.frame : null;
  if (objectDef && objectDef.randomFrames) {
    frameName = objectDef.randomFrames[Math.floor(Math.random() * objectDef.randomFrames.length)];
  }

  const objectId = parseInt(levelObj.id ?? 0, 10);
  const invisibleBlockEntry = hasInvisibleObjectVisual(objectDef)
    ? { x: worldX, y: worldY, sprites: [], alpha: 0, removed: false }
    : null;
  if (invisibleBlockEntry) this._invisibleBlockEntries.push(invisibleBlockEntry);
  const secretCoinSlot = objectId === SECRET_COIN_OBJECT_ID ? this._secretCoinSlotCount++ : null;
  const userCoinSlot = objectId === USER_COIN_OBJECT_ID ? this._userCoinSlotCount++ : null;
  const sawObjectIds = new Set([183, 184, 185, 186, 187, 188, 397, 398, 399, 678, 679, 680, 740, 741, 742, 1619, 1620, 1708, 1709, 1710, 1734, 1735, 1736, 85, 86, 87, 97, 137, 138, 139, 154, 155, 156, 180, 181, 182, 1019, 1020, 1021, 1058, 1059, 1060, 1061, 1752, 396, 395, 222, 223, 224, 997, 998, 999, 1000, 1055, 1056, 1057, 394, 375, 376, 377, 378, 677, 676, 675]);
  const fastSawObjectIds = new Set([186, 187, 188, 89, 88, 98, 183, 185, 184, 397, 398, 399, 678, 679, 680, 740, 741, 742, 1619, 1620, 1705, 1706, 1707, 1708, 1709, 1710, 1734, 1735, 1736]);
  const isSawObjectId = sawObjectIds.has(objectId);
  const isFastSawObjectId = fastSawObjectIds.has(objectId);

  const registerObjectSprite = (spr) => {
    if (!spr) return;
    spr._eeObjectId = linkedObjectId;
    if (invisibleBlockEntry) {
      spr._eeInvisibleBlockEntry = invisibleBlockEntry;
      spr._eeApproachAlpha = 0;
      spr.setAlpha(0);
      invisibleBlockEntry.sprites.push(spr);
    }
    spr._eeDontFade = String(levelObj._raw?.[64] ?? levelObj._raw?.["64"] ?? "0") === "1";
    spr._eeDontEnter = String(levelObj._raw?.[67] ?? levelObj._raw?.["67"] ?? "0") === "1";
    const _enterChNum = parseInt(levelObj._raw?.[343] ?? levelObj._raw?.["343"] ?? 0, 10);
    spr._eeEnterChannel = Number.isFinite(_enterChNum) ? Math.max(0, Math.min(100, _enterChNum)) : 0;
    spr._eeEditorLayer = parseInt(levelObj.editorLayer ?? levelObj._raw?.[20] ?? levelObj._raw?.["20"] ?? 0, 10) || 0;
    spr._eeEditorLayer2 = parseInt(levelObj.editorLayer2 ?? levelObj._raw?.[61] ?? levelObj._raw?.["61"] ?? 0, 10) || 0;
    if (!this.objectSprites[linkedObjectId]) this.objectSprites[linkedObjectId] = [];
    this.objectSprites[linkedObjectId].push(spr);
  };

  const registerAnimatedSprite = (spr, visualDef) => {
    if (!spr || !visualDef?.animFrames?.length) return;
    const animRaw = levelObj?._raw || {};
    spr._animFrames = visualDef.animFrames;
    let animInterval = visualDef.animInterval || 100;
    if (String(animRaw[122] ?? animRaw["122"] ?? "0") === "1") {
      const animSpeed = parseFloat(animRaw[107] ?? animRaw["107"] ?? "0");
      if (Number.isFinite(animSpeed) && animSpeed > 0) animInterval = animInterval / animSpeed;
    }
    spr._animInterval = animInterval;
    spr._animIdx = 0;
    spr._animScene = scene;
    if (String(animRaw[123] ?? animRaw["123"] ?? "0") === "1") {
      spr._animWaiting = true;
      spr._animRestFrame = visualDef.frame;
      if (!Array.isArray(this._animWaitSprites)) this._animWaitSprites = [];
      this._animWaitSprites.push(spr);
      return;
    }
    spr._lastAnimSwap = (window._animTimer || 0) - Math.random() * spr._animInterval;
    window._animatedSprites.push(spr);
  };

  const issawsprite = (spr) => {
    if (!spr) return;
    if (!spr._eeSawRegistered) {
      spr._eeSawRegistered = true;
      this._sawSprites.push(spr);
    }
    if (spr._SawRandom1 !== undefined || spr._SawRandom2 !== undefined) {
      if (!this._animatedsawsprite) this._animatedsawsprite = [];
      if (!spr._animatedsaw) {
        spr._animatedsaw = true;
        this._animatedsawsprite.push(spr);
      }
    }
  };

  if (frameName) {
    const spriteWorldX = worldX;
    const baseY = b(worldY);
    const isPortalFront =
      (objectDef.type === portalType || objectDef.type === speedType) &&
      frameName.includes("_front_");

    const rawZLayer = levelObj._raw?.[24] ?? levelObj._raw?.["24"];
    const rawZOrder = levelObj._raw?.[25] ?? levelObj._raw?.["25"];
    const zLayer = rawZLayer !== undefined && rawZLayer !== ""
      ? (parseInt(rawZLayer, 10) || 0)
      : (levelObj.zLayer || (objectDef.default_z_layer !== undefined ? objectDef.default_z_layer : 0));
    const zOrd = rawZOrder !== undefined && rawZOrder !== ""
      ? (parseFloat(rawZOrder) || 0)
      : (levelObj.zOrder || (objectDef.default_z_order !== undefined ? objectDef.default_z_order : 0));
    const depthBase = { "-5": -12, "-3": -9, "-1": -6, 0: 0, 1: 3, 3: 6, 5: 9, 7: 10.5, 9: 12, 11: 13.5 };
    const objZDepth = (depthBase[zLayer] !== undefined ? depthBase[zLayer] : 0) + zOrd * 0.01;

    let col1 = levelObj.color1 || (objectDef.default_base_color_channel !== undefined ? objectDef.default_base_color_channel : 0);
    if (!levelObj.color1 && !this._legacyColorLevel && objectDef.modern_base_color_channel !== undefined) col1 = objectDef.modern_base_color_channel;
    if (col1 === 0 && (objectDef.type === solidType || objectDef.type === hazardType)) col1 = 1004;

    const col2 = levelObj.color2 || (objectDef.default_detail_color_channel !== undefined ? objectDef.default_detail_color_channel : -1);
    const hasDetailChannel = Number(objectDef.default_detail_color_channel) > 0 && Number(col2) > 0;
    const isDetailChild = (childDef) => hasDetailChannel && childDef && childDef.black !== true && childDef.tint !== undefined && childDef.tint !== 0;
    const explicitCol1 = Number(levelObj.color1) > 0;
    const canColor = objectDef.can_color !== false || explicitCol1;

    const objRaw = levelObj._raw || {};
    const objHsv1 = String(objRaw[41] ?? "0") === "1" && objRaw[43] ? parseChannelHsv(objRaw[43]) : null;
    const objHsv2 = String(objRaw[42] ?? "0") === "1" && objRaw[44] ? parseChannelHsv(objRaw[44]) : null;
    const registerColor = (spr, ch, forceParentColor = false) => {
      if (!spr || spr._cantColor || (spr._isBlack && !spr._canColor)) return;
      if (ch > 0 && (canColor || spr._canColor) && spr) {
        const sprHsv = (hasDetailChannel && Number(ch) === Number(col2) && Number(col2) !== Number(col1)) ? objHsv2 : (Number(ch) === Number(col1) ? objHsv1 : null);
        if (Number(ch) === 1012 && Number(col1) > 0 && Number(col1) !== 1012) {
          spr._eeLighter = true;
          ch = col1;
        }
        spr._eeColorChannel = ch;
        spr._eeEnterColorKind = (hasDetailChannel && Number(ch) === Number(col2) && Number(col2) !== Number(col1)) ? 2 : 1;
        if (sprHsv) spr._eeHsv = sprHsv;
        if (!this._colorChannelSprites[ch]) this._colorChannelSprites[ch] = [];
        this._colorChannelSprites[ch].push(spr);
        if (spr._eeBaseBlend === undefined) spr._eeBaseBlend = spr.blendMode;
        if (spr._eeLayerBase === undefined) spr._eeLayerBase = depthBase[zLayer] !== undefined ? depthBase[zLayer] : 0;
        if ((this._channelBlending && this._channelBlending[ch]) || (ch >= 1005 && ch <= 1007)) {
          spr.setBlendMode(window.S ?? S);
          spr._eeChannelAdditive = true;
        }
        if (forceParentColor && spr._SawColor === undefined) {
          spr._SawColor = ch;
        }
      }
    };

    const objGids = levelObj.groups
      ? levelObj.groups.split(".").map(Number).filter(n => n > 0)
      : null;

    const registerToGroups = (spr, baseWorldX, baseBaseY) => {
      if (!objGids || !objGids.length || !spr) return;
      const uniqueObjGids = [...new Set(objGids.map(gid => parseInt(gid, 10)).filter(gid => Number.isFinite(gid) && gid > 0))];
      spr._eeGroups = uniqueObjGids;
      spr._origWorldX = baseWorldX;
      spr._origBaseY = baseBaseY;
      spr._eeMoveBaseWorldX = baseWorldX;
      spr._eeMoveBaseBaseY = baseBaseY;
      if (spr._eeInitialWorldX === undefined) spr._eeInitialWorldX = baseWorldX;
      if (spr._eeInitialBaseY === undefined) spr._eeInitialBaseY = baseBaseY;
      if (spr._eeInitialRotationRad === undefined) spr._eeInitialRotationRad = spr.rotation || 0;
      for (const gid of uniqueObjGids) {
        if (!this._groupSprites[gid]) this._groupSprites[gid] = [];
        this._groupSprites[gid].push(spr);
      }
      this._groupLayoutVersion = (this._groupLayoutVersion || 0) + 1;
    };

    let portalBackSprite = null;
    if (isPortalFront) {
      const backFrame = frameName.replace("_front_", "_back_");
      portalBackSprite = addImageToScene(scene, spriteWorldX, baseY, backFrame);
      if (portalBackSprite) {
        this._applyVisualProps(scene, portalBackSprite, backFrame, levelObj);
        portalBackSprite._eeLayer = 1;
        portalBackSprite._eeWorldX = worldX;
        portalBackSprite._eeBaseY = baseY;
        portalBackSprite._eeZDepth = objZDepth - 0.005;
        portalBackSprite._eeOrigAlpha = 1;
        this._addToSection(portalBackSprite);
        registerToGroups(portalBackSprite, worldX, baseY);
        registerColor(portalBackSprite, col1);
        registerObjectSprite(portalBackSprite);
      }
    }

    let orbGlow = null;
    if (this._hasGlow(objectDef, levelObj)) {
      orbGlow = this._addGlowSprite(scene, spriteWorldX, baseY, frameName, levelObj, worldX, null, objectDef);
      if (orbGlow) {
        orbGlow._eeZDepth = objZDepth - 0.003;
        orbGlow._eeOrigAlpha = orbGlow.alpha ?? 1;
        registerColor(orbGlow, col1, !!isSawObjectId);
        registerToGroups(orbGlow, worldX, baseY);
        registerObjectSprite(orbGlow);
      }
    }

    const visualDef = isPortalFront ? { ...objectDef, _portalFront: true } : objectDef;
    const sprite = addImageToScene(scene, spriteWorldX, baseY, frameName);

    if (sprite) {
      this._applyVisualProps(scene, sprite, frameName, levelObj, objectDef);
      if (portalBackSprite) {
        portalBackSprite.x = sprite.x;
        portalBackSprite.y = sprite.y;
      }
      this._addVisualSprite(sprite, visualDef);
      sprite._eeWorldX = worldX;
      sprite._eeBaseY = baseY;
      sprite._eeZDepth = objZDepth;
      sprite._eeOrigAlpha = objectDef?.alpha ?? 1;
      if (sprite._eeOrigAlpha !== 1) sprite.setAlpha(sprite._eeOrigAlpha);
      if (objectDef?.type === dBlockType || LETTER_BLOCK_IDS.has(parseInt(levelObj.id, 10))) {
        sprite._eeEditorOnly = true;
        sprite.setVisible(!!window.isEditor);
      }
      if (isSawObjectId) {
        sprite._isSaw = true;
        const isDecorativeSaw = objectDef?.type === decoType && frameName?.includes("sawblade");
        if (sprite._Sawrotationspeed === undefined) {
          const base = isFastSawObjectId ? 0.0063 : 0.0032;
          const boostedBase = isDecorativeSaw ? base * 1.15 : base;
          sprite._Sawrotationspeed = (Math.random() < 0.5 ? -1 : 1) * (boostedBase + (Math.random() * boostedBase * 0.2 - boostedBase * 0.1));
        }
        sprite._SawRandom1 = Math.random() * Math.PI * 2;
        sprite._SawRandom2 = isDecorativeSaw ? (isFastSawObjectId ? 0.00075 : 0.00045) : (isFastSawObjectId ? 0.00065 : 0.0004);
        sprite._Sawoffset = 0;
        issawsprite(sprite);
      }
      registerColor(sprite, col1, !!isSawObjectId);
      this._addToSection(sprite);
      registerObjectSprite(sprite);

      if (objGids && objGids.length) {
        sprite._eeGroups = objGids;
        registerToGroups(sprite, sprite._eeWorldX, sprite._eeBaseY);
      }

      registerAnimatedSprite(sprite, objectDef);

      if (objectDef && objectDef.type === padType) {
        if (this.objects && this.objects.length) {
          const lastCollider = this.objects[this.objects.length - 1];
          if (lastCollider && lastCollider._padParticleEmitter) {
            sprite._padParticleEmitter = lastCollider._padParticleEmitter;
            lastCollider._padParticleEmitter._padSprite = sprite;
          }
        }
      }

      if (objectDef && objectDef.type === ringType) {
        sprite.setScale(0.75 * (Number(levelObj.scale) || 1));
        sprite._eeBaseScale = 0.75 * (Number(levelObj.scale) || 1);
        sprite._eeAudioScale = true;
        sprite._orbId = levelObj.id;
        this._orbSprites.push(sprite);
        if (frameName.indexOf("dropRing") >= 0 || frameName.indexOf("gravJumpRing") >= 0) {
          sprite._isSaw = true;
          if (isFastSawObjectId) sprite._Sawrotationspeed = 0.0065;
          issawsprite(sprite);
        }

        if (orbGlow) {
          orbGlow.setScale(0.75 * (Number(levelObj.scale) || 1));
          orbGlow._eeBaseScale = 0.75 * (Number(levelObj.scale) || 1);
          orbGlow._eeAudioScale = true;
          orbGlow._orbId = levelObj.id;
          this._orbSprites.push(orbGlow);
        }
      }

      if (objectDef && objectDef.audioPulse) {
        this._audioPulseSprites.push(sprite);
        if (orbGlow) this._audioPulseSprites.push(orbGlow);
      }

      if (objectDef && objectDef.type === coinType) {
        sprite._coinWorldX = worldX;
        sprite._coinWorldY = worldY;
        sprite._coinBaseScale = sprite.scaleX || 1;
        sprite._coinBaseAnimInterval = sprite._animInterval || 100;
        if (objectId === SECRET_COIN_OBJECT_ID) {
          sprite._secretCoinId = linkedObjectId;
          sprite._secretCoinSlot = secretCoinSlot;
          this._setSecretCoinAnimation(sprite, this._secretCoinCompleted.has(String(linkedObjectId)));
        }
        if (objectId === USER_COIN_OBJECT_ID) {
          sprite._userCoinId = linkedObjectId;
          sprite._userCoinSlot = userCoinSlot;
          this._setUserCoinAnimation(sprite, this._userCoinCompleted.has(String(linkedObjectId)));
        }
        this._coinSprites.push(sprite);
      }

      if (orbGlow && (isSawObjectId || frameName.indexOf("sawblade") >= 0)) {
        orbGlow._isSaw = true;
        if (sprite._Sawrotationspeed !== undefined) {
          orbGlow._Sawrotationspeed = sprite._Sawrotationspeed;
          orbGlow._SawRandom1 = sprite._SawRandom1;
          orbGlow._SawRandom2 = sprite._SawRandom2;
        } else {
          const isDecorativeSaw = objectDef?.type === decoType && frameName?.includes("sawblade");
          const base = isFastSawObjectId ? 0.0065 : 0.0034;
          const boostedBase = isDecorativeSaw ? base * 1.15 : base;
          orbGlow._Sawrotationspeed = (Math.random() < 0.5 ? -1 : 1) * (boostedBase + (Math.random() * boostedBase * 0.2 - boostedBase * 0.1));
          orbGlow._SawRandom1 = Math.random() * Math.PI * 2;
          orbGlow._SawRandom2 = isDecorativeSaw ? (isFastSawObjectId ? 0.00075 : 0.00045) : (isFastSawObjectId ? 0.00065 : 0.0004);
        }
        orbGlow._Sawoffset = orbGlow.rotation - sprite.rotation;
        issawsprite(orbGlow);
      }

      if (frameName.indexOf("sawblade") >= 0) {
        sprite.setTint(0x000000);
        sprite._isBlack = true;
        sprite._isSaw = true;
        const isDecorativeSaw = objectDef?.type === decoType && frameName?.includes("sawblade");
        if (isFastSawObjectId || isDecorativeSaw) {
          const targetSpeed = (isFastSawObjectId ? 0.0065 : 0.0034) * (isDecorativeSaw ? 1.15 : 1);
          sprite._Sawrotationspeed = targetSpeed;
        }
        issawsprite(sprite);

        const sawMirror = addImageToScene(scene, spriteWorldX, baseY, frameName);
          if (sawMirror) {
          this._applyVisualProps(scene, sawMirror, frameName, levelObj, objectDef);
          sawMirror.setTint(0x000000);
          sawMirror._isBlack = true;
          sawMirror.rotation = sprite.rotation + Math.PI;
          sawMirror._isSaw = true;
          sawMirror._eeZDepth = sprite._eeZDepth;
          sawMirror._eeLayer = sprite._eeLayer ?? 1;
          sawMirror._eeBehindParent = true;
          if (sprite._Sawrotationspeed !== undefined) {
            sawMirror._Sawrotationspeed = sprite._Sawrotationspeed;
            sawMirror._SawRandom1 = sprite._SawRandom1;
            sawMirror._SawRandom2 = sprite._SawRandom2;
            sawMirror._Sawoffset = sawMirror.rotation - sprite.rotation;
          } else {
            const base = isFastSawObjectId ? 0.0065 : 0.0034;
            const boostedBase = isDecorativeSaw ? base * 1.15 : base;
            sawMirror._Sawrotationspeed = (Math.random() < 0.5 ? -1 : 1) * (boostedBase + (Math.random() * boostedBase * 0.2 - boostedBase * 0.1));
            sawMirror._SawRandom1 = Math.random() * Math.PI * 2;
            sawMirror._SawRandom2 = isDecorativeSaw ? (isFastSawObjectId ? 0.00075 : 0.00045) : (isFastSawObjectId ? 0.0007 : 0.0004);
          }
          registerColor(sawMirror, col1, true);
          sawMirror._eeWorldX = worldX;
          sawMirror._eeBaseY = baseY;
          this._addToSection(sawMirror);
          this._addVisualSprite(sawMirror);
          issawsprite(sawMirror);
          registerToGroups(sawMirror, worldX, baseY);
          registerObjectSprite(sawMirror);
        }
      }

      if (orbGlow) this._syncGlowColor(orbGlow, sprite);
    }

    if (objectDef && (objectDef.type === solidType || objectDef.type === hazardType)) {
      const overlayFrame = frameName.replace("_001.png", "_2_001.png");
      const overlaySprite = getAtlasFrame(scene, overlayFrame) ? addImageToScene(scene, spriteWorldX, baseY, overlayFrame) : null;

      if (overlaySprite) {
        this._applyVisualProps(scene, overlaySprite, overlayFrame, levelObj);
        this._addVisualSprite(overlaySprite);
        overlaySprite._eeWorldX = worldX;
        overlaySprite._eeBaseY = baseY;
        overlaySprite._eeZDepth = objZDepth + 0.002;
        overlaySprite._eeOrigAlpha = 1;

        let oc2 = col2;
        if (oc2 <= 0) oc2 = 2;
        registerColor(overlaySprite, oc2);

        this._addToSection(overlaySprite);
        registerToGroups(overlaySprite, worldX, baseY);
        registerObjectSprite(overlaySprite);
      }
    }

    if (objectDef.children) {
      const perspChildDx = this._getPerspChildOffsets(scene, objectDef);
      let childIndex = -1;
      for (const childDef of objectDef.children) {
        childIndex++;
        const isEditorGuideChild = !!(window.isEditor && (childDef.portalGuide || childDef.orbGuide));
        if (isEditorGuideChild) {
          continue;
        }

        const parentScaleX = Number.isFinite(Number(levelObj.scaleX)) ? Number(levelObj.scaleX) : (Number(levelObj.scale) || 1);
        const parentScaleY = Number.isFinite(Number(levelObj.scaleY)) ? Number(levelObj.scaleY) : (Number(levelObj.scale) || 1);
        let childDx = (childDef.dx || 0) * parentScaleX;
        let childDy = (childDef.dy || 0) * parentScaleY;
        const autoDx = perspChildDx ? perspChildDx[childIndex] : undefined;

        if (childDef.localDx !== undefined || childDef.localDy !== undefined || autoDx !== undefined) {
          let localDx = (autoDx !== undefined ? autoDx : (childDef.localDx || 0)) * parentScaleX;
          let localDy = (childDef.localDy || 0) * parentScaleY;

          if (levelObj.flipX) {
            localDx = -localDx;
          }
          if (levelObj.flipY) {
            localDy = -localDy;
          }

          const childScale = gdObjectScale(levelObj);
          const placed = gdTransformLocalPoint(
            localDx, localDy, levelObj.rot || 0,
            childScale.x, childScale.y, gdObjectWarp(levelObj)
          );
          childDx = placed.x;
          childDy = placed.y;
        }

        const childWorldX = worldX + childDx;
        const childBaseY = baseY + childDy;
        const childSprite = addImageToScene(scene, spriteWorldX + childDx, baseY + childDy, childDef.frame);

        if (childSprite) {
          const flipX = !!levelObj.flipX;
          const flipY = !!levelObj.flipY;
          let childrotated = (levelObj.rot || 0) + (childDef.rot || 0);

          if (flipX !== flipY) {
            childrotated = (levelObj.rot || 0) - (childDef.rot || 0);
          }

          if (childDef.frame === "portal_01_extra_2_001.png" || childDef.frame === "portal_02_extra_2_001.png") {
            childrotated = 0;
          } 
          else if (childDef.frame === "blockOutline_14new_001.png" || childDef.frame === "blockOutline_15new_001.png") {
            let childRotOffset = 0;
            if (childDef.frame === "blockOutline_14new_001.png") childRotOffset = -45;
            else if (childDef.frame === "blockOutline_15new_001.png") childRotOffset = -26.565;
            if (flipX) childRotOffset = -childRotOffset;
            if (flipY) childRotOffset = -childRotOffset;
            childrotated += childRotOffset;
          }

          const childObjectData = { ...levelObj, rot: childrotated };
          const childVisualDef = {
            ...childDef,
            can_color: (childDef.black === true || childDef.tint === 0)
              ? (childDef.can_color ?? objectDef.can_color)
              : childDef.can_color
          };
           this._applyVisualProps(scene, childSprite, childDef.frame, childObjectData, childVisualDef);
           childSprite._cantColor = childDef.Cant_Color === true;
          registerAnimatedSprite(childSprite, childDef);
          if (childDef.can_color === true) childSprite._canColor = true;
          
          const showguide = childDef.portalGuide ? (!window.isEditor && window.enablePortalGuide !== false) : true;
          const showguide2 = childDef.orbGuide ? (!window.isEditor && window.enableOrbGuide !== false) : true;
          childSprite.setVisible(showguide && showguide2);
          if (childDef.portalGuide) childSprite._eePortalGuide = true;
          if (childDef.orbGuide) childSprite._eeOrbGuide = true;

          if (childDef.audioScale) {
            childSprite.setScale(0.1);
            childSprite.setAlpha(0.9);
            childSprite._eeAudioScale = true;
            if (childDef.can_color === true) childSprite._eeAudioTintable = true;
            this._audioScaleSprites.push(childSprite);
          }
          if (childDef.audioPulse) {
            this._audioPulseSprites.push(childSprite);
          }

          const childVisualSource = { ...childDef };
          if (childDef.portalGuide) {
            childVisualSource._portalFront = true;
          }
          if (childVisualSource.blend === undefined) {
            childVisualSource.blend = objectDef && objectDef.blend;
          }
          if (objectId === 15 || objectId === 16 || objectId === 17) {
            childSprite._rodballchild = true;
            childSprite._Rodobjectid = objectId;
          }
          const childZ = childDef.z !== undefined ? childDef.z : -1;
          if (childZ < 0) {
            childSprite._eeLayer = 1;
            childSprite._eeBehindParent = true;
            if (childVisualSource.blend === "additive") {
              childSprite.setBlendMode(S);
            }
          } else {
            this._addVisualSprite(childSprite, childVisualSource);
          }

          childSprite._eeWorldX = childWorldX;
          childSprite._eeBaseY = childBaseY;
          const guidelayer = childDef.portalGuide ? 0 : ((childDef.z !== undefined ? childDef.z : -1));
          childSprite._eeZDepth = objZDepth + Math.max(-10, Math.min(10, guidelayer)) * 0.0008;
          childSprite._eeOrigAlpha = objectDef?.alpha ?? 1;
          if (childSprite._eeOrigAlpha !== 1) childSprite.setAlpha(childSprite._eeOrigAlpha);
          if (isSawObjectId) {
            childSprite._isSaw = true;
              if (sprite._Sawrotationspeed !== undefined) {
                childSprite._Sawrotationspeed = sprite._Sawrotationspeed;
                childSprite._SawRandom1 = sprite._SawRandom1;
                childSprite._SawRandom2 = sprite._SawRandom2;
              }
            childSprite._Sawoffset = childSprite.rotation - (sprite.rotation || 0);
            issawsprite(childSprite);
          }
          const childColorChannel = childDef.color_channel !== undefined ? childDef.color_channel : (isDetailChild(childDef) ? Number(col2) : col1);
          registerColor(childSprite, childColorChannel, !!isSawObjectId);
          this._addToSection(childSprite);
          registerToGroups(childSprite, childWorldX, childBaseY);
          registerObjectSprite(childSprite);
          const childGlowEnabled = this._hasGlow(childDef, childObjectData) || this._hasGlow(objectDef, levelObj);
          if (childGlowEnabled) {
            const childGlowSprite = this._addGlowSprite(scene, spriteWorldX + childDx, baseY + childDy, childDef.frame, childObjectData, childWorldX, null, childVisualDef);
            if (childGlowSprite) {
              childGlowSprite.rotation = childSprite.rotation;
              childGlowSprite.x = childSprite.x;
              childGlowSprite.y = childSprite.y;
              childGlowSprite._eeZDepth = childSprite._eeZDepth - 0.003;
              childGlowSprite._eeOrigAlpha = childGlowSprite.alpha ?? 1;
              childGlowSprite._eeWorldX = childWorldX;
              childGlowSprite._eeBaseY = childBaseY;
              childGlowSprite._eeLayer = childSprite._eeLayer ?? 1;
              childGlowSprite._eeBehindParent = true;
              childGlowSprite._cantColor = childDef.Cant_Color === true;
              if (isSawObjectId) {
                childGlowSprite._isSaw = true;
                if (sprite._Sawrotationspeed !== undefined) {
                  childGlowSprite._Sawrotationspeed = sprite._Sawrotationspeed;
                  childGlowSprite._SawRandom1 = sprite._SawRandom1;
                  childGlowSprite._SawRandom2 = sprite._SawRandom2;
                } else {
                  const base = isFastSawObjectId ? 0.0065 : 0.0034;
                  childGlowSprite._Sawrotationspeed = (Math.random() < 0.5 ? -1 : 1) * (base + (Math.random() * base * 0.2 - base * 0.1));
                  childGlowSprite._SawRandom1 = Math.random() * Math.PI * 2;
                  childGlowSprite._SawRandom2 = isFastSawObjectId ? 0.00065 : 0.0004;
                }
                childGlowSprite._Sawoffset = childGlowSprite.rotation - (sprite.rotation || 0);
                issawsprite(childGlowSprite);
              }
              this._syncGlowColor(childGlowSprite, childSprite);
              registerColor(childGlowSprite, childColorChannel, !!isSawObjectId);
              registerToGroups(childGlowSprite, childWorldX, childBaseY);
              registerObjectSprite(childGlowSprite);
              if (childDef.audioPulse) {
                this._audioPulseSprites.push(childGlowSprite);
              }
            }
          }

          if (objectDef && objectDef.type === ringType && childDef.orbGuide) {
            childSprite.setScale(0.75 * (Number(levelObj.scale) || 1));
            childSprite._eeBaseScale = 0.75 * (Number(levelObj.scale) || 1);
            childSprite._orbId = levelObj.id;
            childSprite._eeOrbGuide = true;
            childSprite._OrbGuideGrav = !!(childDef.frame && /grav(?:ring|JumpRing)/.test(childDef.frame));
            childSprite._OrbGuideRotation = childSprite.rotation || 0;
            this._orbSprites.push(childSprite);
          }

          if (frameName.indexOf("sawblade") >= 0) {
            childSprite.setTint(0x000000);
            childSprite._isBlack = true;
            childSprite._isSaw = true;
            if (sprite._Sawrotationspeed !== undefined) {
              childSprite._Sawrotationspeed = sprite._Sawrotationspeed;
              childSprite._SawRandom1 = sprite._SawRandom1;
              childSprite._SawRandom2 = sprite._SawRandom2;
            }
            issawsprite(childSprite);

            const childMirror = addImageToScene(scene, spriteWorldX + childDx, baseY + childDy, childDef.frame);
              if (childMirror) {
              this._applyVisualProps(scene, childMirror, childDef.frame, childObjectData, childVisualDef);
              childMirror.setTint(0x000000);
              childMirror._isBlack = true;
              childMirror.rotation = childSprite.rotation + Math.PI;
              childMirror._isSaw = true;
              childMirror._eeZDepth = childSprite._eeZDepth;
              childMirror._eeLayer = childSprite._eeLayer ?? 1;
              childMirror._eeBehindParent = true;
              if (childSprite._Sawrotationspeed !== undefined) {
                childMirror._Sawrotationspeed = childSprite._Sawrotationspeed;
                childMirror._SawRandom1 = childSprite._SawRandom1;
                childMirror._SawRandom2 = childSprite._SawRandom2;
              }
              childMirror._Sawoffset = childMirror.rotation - childSprite.rotation;
              
              registerColor(childMirror, col1, true);
              childMirror._eeWorldX = childWorldX;
              childMirror._eeBaseY = childBaseY;
              this._addToSection(childMirror);
              issawsprite(childMirror);
              registerToGroups(childMirror, childWorldX, childBaseY);
              registerObjectSprite(childMirror);
            }
          }
        }
      }
    }
    if (parseInt(levelObj.id ?? 0, 10) === 747) {
      this._spawnTeleportExitPortalVisual(scene, levelObj, objectDef, linkedObjectId, registerObjectSprite, registerToGroups, registerColor, objZDepth, col1);
    }

    if (window.BeastAnim && window.BeastAnim.IDS.includes(parseInt(levelObj.id ?? 0, 10))) {
      window.BeastAnim.spawn(this, scene, levelObj, objectDef, worldX, baseY, objZDepth, col1, linkedObjectId, registerObjectSprite, registerToGroups, registerColor);
    }
  }

  if (objectDef && objectDef.portalParticle && frameName && !window.enableLDM && !window.isEditor && !scene?._editorPlaytestActive) {
    const particleWorldX = worldX;
    const particleWorldY = b(worldY);
    const isSpeedPortalParticle = objectDef.type === speedType;
    const portalParticleW = (objectDef.gridW || 1) * a;
    const portalParticleH = (objectDef.gridH || 1) * a;
    const radiusFactor = 2;
    const particleX = (isSpeedPortalParticle ? particleWorldX : particleWorldX - radiusFactor * 5) - 2;
    const particleY = particleWorldY;
    const portalRot = (levelObj.rot || 0) * Math.PI / 180;

    const source = {
      getRandomPoint: p => {
        if (isSpeedPortalParticle) {
          const localX = (Math.random() - 0.5) * portalParticleW;
          const localY = (Math.random() - 0.5) * portalParticleH;
          p.x = localX * Math.cos(portalRot) - localY * Math.sin(portalRot);
          p.y = localX * Math.sin(portalRot) + localY * Math.cos(portalRot);
          return p;
        }
        const angle = (Math.random() * 190 + 85) * Math.PI / 180;
        const dist = radiusFactor * 20 + Math.random() * 40 * radiusFactor;
        const rx = Math.cos(angle) * dist;
        const ry = Math.sin(angle) * dist;
        p.x = rx * Math.cos(portalRot) - ry * Math.sin(portalRot);
        p.y = rx * Math.sin(portalRot) + ry * Math.cos(portalRot);
        return p;
      }
    };

    const maxDistance = 20;
    const particles = scene.add.particles(particleX, particleY, "GJ_WebSheet", {
      frame: "square.png",
      lifespan: isSpeedPortalParticle ? { min: 900, max: 1600 } : { min: 200, max: 1000 },
      speed: 0,
      scale: {
        start: 1.125,
        end: isSpeedPortalParticle ? 0 : 0.35,
        random: true
      },
      alpha: {
        start: 0.8,
        end: 0.6,
        random: true
      },
      tint: objectDef.portalParticleColor,
      blendMode: Phaser.BlendModes.ADD,
      frequency: isSpeedPortalParticle ? -1 : 35,
      maxParticles: 0,
      emitting: !isSpeedPortalParticle,
      emitZone: {
        type: "random",
        source: source
      },
      emitCallback: particle => {
        if (isSpeedPortalParticle) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 12 + Math.random() * 30;
          particle.velocityX = Math.cos(angle) * speed;
          particle.velocityY = Math.sin(angle) * speed;
          return;
        }
        const vx = -particle.x;
        const vy = -particle.y;
        const len = Math.sqrt(vx * vx + vy * vy) || 1;
        const lifeSeconds = particle.life / 1000;
        const speed = (len - maxDistance) / (lifeSeconds || 0.3);
        particle.velocityX = vx / len * speed;
        particle.velocityY = vy / len * speed;
      }
    });

    particles.setDepth(14);
    particles._eeLayer = 2;
    particles._eeWorldX = worldX;
    particles._eeBaseY = particleY;
    this._addToSection(particles);
    (this._cullableEmitters ||= []).push(particles);
    if (isSpeedPortalParticle) {
      let emissionTimer;
      emissionTimer = scene.time.addEvent({
        delay: 300,
        loop: true,
        callback: () => {
          if (!particles.scene) {
            emissionTimer.remove();
            return;
          }
          if (!particles.active || scene._paused) return;
          particles.explode(1 + Math.floor(Math.random() * 2));
        }
      });
    }
  }

  if (objectDef) {
    const registerCollider = col => {
      col._baseX = col.x;
      col._baseY = col.y;
      col._baseRotationDegrees = col.rotationDegrees || 0;
      col._origBaseX = col.x;
      col._origBaseY = col.y;
      col._origRotationDegrees = col.rotationDegrees || 0;
      col._eeMoveBaseX = col.x;
      col._eeMoveBaseY = col.y;
      col._eeInitialBaseX = col.x;
      col._eeInitialBaseY = col.y;
      col._eeInitialRotationDegrees = col.rotationDegrees || 0;
      col._eeObjectId = linkedObjectId;
      col._eeEditorLayer = parseInt(levelObj.editorLayer ?? levelObj._raw?.[20] ?? levelObj._raw?.["20"] ?? 0, 10) || 0;
      col._eeEditorLayer2 = parseInt(levelObj.editorLayer2 ?? levelObj._raw?.[61] ?? levelObj._raw?.["61"] ?? 0, 10) || 0;

      if (!this.objectSprites[linkedObjectId]) {
        this.objectSprites[linkedObjectId] = [];
      }

      if (levelObj.groups) {
        const cgids = [...new Set(levelObj.groups.split(".").map(Number).filter(n => n > 0))];
        col._eeGroups = cgids;
        for (const cgid of cgids) {
          if (!this._groupColliders[cgid]) this._groupColliders[cgid] = [];
          this._groupColliders[cgid].push(col);
        }
        this._groupLayoutVersion = (this._groupLayoutVersion || 0) + 1;
      }
    };

    const noTouch = String(levelObj._raw?.[121] ?? levelObj._raw?.["121"] ?? "0") === "1";
    const hitScale = gdObjectScale(levelObj);
    const hitScaleX = Math.abs(hitScale.x);
    const hitScaleY = Math.abs(hitScale.y);
    const hitScaleMean = (hitScaleX + hitScaleY) / 2;

    const slopeCollider = noTouch ? null : _createSlopeCollider(levelObj, objectDef, worldX, worldY);
    if (slopeCollider) {
      registerCollider(slopeCollider);
      this.objects.push(slopeCollider);
      hasCollisionEntry = true;
      this._addCollisionToSection(slopeCollider);
    } else if (!noTouch && objectDef.type === solidType && objectDef.gridW > 0 && objectDef.gridH > 0) {
      const w = objectDef.gridW * a * hitScaleX;
      const h = objectDef.gridH * a * hitScaleY;
      const collider = new Collider(solidType, worldX, worldY, w, h, levelObj.rot || 0);
      collider.objid = levelObj.id;
      registerCollider(collider);
      this.objects.push(collider);
      hasCollisionEntry = true;
      this._addCollisionToSection(collider);
    } else if (!noTouch && objectDef.type === dBlockType && objectDef.gridW > 0 && objectDef.gridH > 0) {
      const w = objectDef.gridW * a * hitScaleX;
      const h = objectDef.gridH * a * hitScaleY;
      const collider = new Collider(dBlockType, worldX, worldY, w, h, levelObj.rot || 0);
      collider.objid = levelObj.id;
      registerCollider(collider);
      this.objects.push(collider);
      hasCollisionEntry = true;
      this._addCollisionToSection(collider);
    } else if (!noTouch && [S_BLOCK_OBJECT_ID, H_BLOCK_OBJECT_ID].includes(parseInt(levelObj.id, 10)) && objectDef.gridW > 0 && objectDef.gridH > 0) {
      const w = objectDef.gridW * a * hitScaleX;
      const h = objectDef.gridH * a * hitScaleY;
      const collider = new Collider(Number(levelObj.id) === H_BLOCK_OBJECT_ID ? hBlockType : sBlockType, worldX, worldY, w, h, levelObj.rot || 0);
      collider.objid = levelObj.id;
      registerCollider(collider);
      this.objects.push(collider);
      hasCollisionEntry = true;
      this._addCollisionToSection(collider);
    } else if (!noTouch && objectDef.type === hazardType) {
      let hitW = 0;
      let hitH = 0;

      if (
        objectDef.spriteW > 0 &&
        objectDef.spriteH > 0 &&
        objectDef.hitboxScaleX !== undefined &&
        objectDef.hitboxScaleY !== undefined
      ) {
        hitW = objectDef.spriteW * objectDef.hitboxScaleX * 2 * hitScaleX;
        hitH = objectDef.spriteH * objectDef.hitboxScaleY * 2 * hitScaleY;
      } else if (objectDef.gridW > 0 && objectDef.gridH > 0) {
        hitW = objectDef.gridW * 12 * hitScaleX;
        hitH = objectDef.gridH * 24 * hitScaleY;
      }

      const hasHitboxRadius = objectDef.hitbox_radius !== undefined && objectDef.hitbox_radius !== null;
      const worldHitboxRadius = hasHitboxRadius ? objectDef.hitbox_radius * 2 * hitScaleMean : 0;

      if (hasHitboxRadius && hitW === 0) {
        hitW = worldHitboxRadius * 2;
        hitH = worldHitboxRadius * 2;
      }

      if (hitW > 0 && hitH > 0) {
        const collider = new Collider(hazardType, worldX, worldY, hitW, hitH, levelObj.rot || 0);
        if (hasHitboxRadius) collider.hitbox_radius = worldHitboxRadius;
        registerCollider(collider);
        this.objects.push(collider);
        hasCollisionEntry = true;
        this._addCollisionToSection(collider);
      }
    } else if (objectDef.type === portalType) {
      const portalW = objectDef.gridW * a * hitScaleX;
      const portalH = objectDef.gridH * a * hitScaleY;
      const portalSub = objectDef.sub || {
        10: "gravity_flip",
        11: "gravity_normal",
        12: "cube",
        13: "fly",
        45: "mirrora",
        46: "mirrorb",
        47: "ball",
        660: "wave",
        111: "ufo",
        745: "robot",
        1331: "spider",
        1933: "swing",
        747: "teleport",
        286: "dual_on",
        287: "dual_off"
      }[levelObj.id];

      const portalColliderType = {
        gravity_flip: "portal_gravity_down",
        gravity_normal: "portal_gravity_up",
        gravity_toggle: "portal_gravity_toggle",
        [flyPortal]: "portal_fly",
        fly: "portal_fly",
        [cubePortal]: "portal_cube",
        cube: "portal_cube",
        ball: "portal_ball",
        wave: portalWaveType,
        ufo: portalUfoType,
        robot: "portal_robot",
        spider: "portal_spider",
        swing: "portal_swing",
        teleport: "portal_teleport",
        mirrora: "portal_mirror_on",
        mirrorb: "portal_mirror_off",
        shrink: "portal_mini_on",
        grow: "portal_mini_off",
        dual_on: "portal_dual_on",
        dual_off: "portal_dual_off"
      }[portalSub] || null;

      if (portalColliderType) {
        const portalRot = parseFloat(levelObj.rot || 0) || 0;
        const portalRotRad = portalRot * Math.PI / 180;
        const isTeleportPortal = portalColliderType === "portal_teleport";
        const hitboxShift = isTeleportPortal ? -30 * hitScaleX : 0;
        const colliderX = worldX - Math.cos(portalRotRad) * hitboxShift;
        const colliderY = worldY + Math.sin(portalRotRad) * hitboxShift;
        const collider = new Collider(portalColliderType, colliderX, colliderY, portalW, portalH, portalRot);
        collider.particleColor = objectDef.portalParticleColor;
        collider.portalX = worldX;
        collider.portalY = worldY;
        collider.freeMode = String(levelObj._raw?.[111] ?? "0") === "1";
        if (isTeleportPortal) {
          const yOffset = this._getTeleportPortalYOffset(levelObj);
          collider.teleportTargetX = worldX;
          collider.teleportTargetY = worldY + yOffset * 2;
          collider.teleportYOffset = yOffset * 2;
        }
        registerCollider(collider);
        this.objects.push(collider);
        hasCollisionEntry = true;
        this._addCollisionToSection(collider);
      }
    } else if (objectDef.type === padType) {
      const padW = objectDef.gridW * a * hitScaleX;
      const padH = objectDef.gridH * a * hitScaleY;
      const padObj = new Collider(jumpPadType, worldX, worldY, padW, padH, levelObj.rot || 0);
      padObj.padId = levelObj.id;
      padObj.flipY = !!levelObj.flipY;
      registerCollider(padObj);
      this.objects.push(padObj);
      hasCollisionEntry = true;
      this._addCollisionToSection(padObj);
      const _padId = parseInt(levelObj.id ?? 0, 10);
      if ([35, 67, 140, 1332, 3005].includes(_padId) && !window.enableLDM && !window.isEditor && !scene?._editorPlaytestActive) {
        const _padW = objectDef.gridW * a;
        let _padTint = 0xffffff;
        if (levelObj.color1 > 0 && scene._colorManager) {
          _padTint = scene._colorManager.getHex(levelObj.color1);
        } else if (_padId === 35) {
          _padTint = 0xffcc00;
        } else if (_padId === 67) {
          _padTint = 0x00ffff;
        } else if (_padId === 1332) {
          _padTint = 0xff3344;
        } else if (_padId === 140) {
          _padTint = 0xff33aa;
        } else if (_padId === 3005) {
          _padTint = 0xa833ff;
        }
        const rotDeg = ((levelObj.rot || 0) % 360 + 360) % 360;
        const isUpsideDown = normRot => normRot === 180 || (levelObj.flipY && normRot === 0);
        let minAngle = 255, maxAngle = 285;
        let gravY = -500, gravX = 0;
        let offsetY = -2, offsetX = 0;
        if (isUpsideDown(rotDeg)) {
          minAngle = 60;
          maxAngle = 120;
          gravY = 500;
          offsetY = 2;
        } else if (rotDeg === 90) {
          minAngle = -30;
          maxAngle = 30;
          gravY = 0;
          gravX = 500;
          offsetX = 2;
        } else if (rotDeg === 270) {
          minAngle = 150;
          maxAngle = 210;
          gravY = 0;
          gravX = -500;
          offsetX = -2;
        }
        const _padEmitter = scene.add.particles(worldX + offsetX, b(worldY) + offsetY, "GJ_WebSheet", {
          frame: "square.png",
          lifespan: { min: 250, max: 450 },
          speed: { min: 180, max: 220 },
          angle: { min: minAngle, max: maxAngle },
          x: rotDeg === 90 || rotDeg === 270 ? 0 : { min: -_padW / 2, max: _padW / 2 },
          y: rotDeg === 90 || rotDeg === 270 ? { min: -_padW / 2, max: _padW / 2 } : 0,
          scale: { start: 0.5, end: 0 },
          alpha: { start: 0.85, end: 0 },
          gravityX: gravX,
          gravityY: gravY,
          frequency: 24,
          tint: _padTint,
          blendMode: Phaser.BlendModes.ADD,
          emitting: true
        });
        _padEmitter.setDepth(12);
        _padEmitter._eeMirrorFollow = true;
        _padEmitter.setScrollFactor(0);
        padObj._padParticleEmitter = _padEmitter;
        padObj.emitters = [_padEmitter];
        (this._cullableEmitters ||= []).push(_padEmitter);
        if (levelObj.color1 > 0) {
          if (!this._colorChannelSprites[levelObj.color1]) this._colorChannelSprites[levelObj.color1] = [];
          this._colorChannelSprites[levelObj.color1].push(_padEmitter);
        }
        const objGids = levelObj.groups ? String(levelObj.groups).split(".").map(Number).filter(n => n > 0) : null;
        if (objGids && objGids.length) {
          _padEmitter._eeGroups = objGids;
          for (const gid of objGids) {
            if (!this._groupSprites[gid]) this._groupSprites[gid] = [];
            this._groupSprites[gid].push(_padEmitter);
          }
          this._groupLayoutVersion = (this._groupLayoutVersion || 0) + 1;
        }
        this.topContainer.add(_padEmitter);
      }
    } else if (objectDef.type === ringType) {
      const orbW = objectDef.gridW * a * hitScaleX;
      const orbH = objectDef.gridH * a * hitScaleY;
      const orbObj = new Collider(jumpRingType, worldX, worldY, orbW, orbH, levelObj.rot || 0);
      orbObj.orbId = levelObj.id;
      orbObj.flipY = !!levelObj.flipY;
      orbObj.multiActivate = String(levelObj._raw?.[99] ?? levelObj._raw?.["99"] ?? "") === "1";
      orbObj.orbRotation = levelObj.rot || 0;
      orbObj._dashHoldTicks = 0;
      if (levelObj.id === 3644) orbObj._raw = levelObj._raw || {};
      registerCollider(orbObj);
      this.objects.push(orbObj);
      hasCollisionEntry = true;
      this._addCollisionToSection(orbObj);
    } else if (objectDef.type === coinType) {
      const coinW = (objectDef.gridW || 1) * a * hitScaleX;
      const coinH = (objectDef.gridH || 1) * a * hitScaleY;
      const coinObj = new Collider(coinType, worldX, worldY, coinW, coinH, levelObj.rot || 0);
      coinObj.coinId = levelObj.id;
      if (objectId === SECRET_COIN_OBJECT_ID) {
        coinObj.secretCoinId = linkedObjectId;
        coinObj.secretCoinSlot = secretCoinSlot;
        coinObj._secretCoinCompleted = this._secretCoinCompleted.has(String(linkedObjectId));
      }
      if (objectId === USER_COIN_OBJECT_ID) {
        coinObj.userCoinId = linkedObjectId;
        coinObj.userCoinSlot = userCoinSlot;
        coinObj._userCoinCompleted = this._userCoinCompleted.has(String(linkedObjectId));
      }
      registerCollider(coinObj);
      this.objects.push(coinObj);
      hasCollisionEntry = true;
      this._addCollisionToSection(coinObj);
      const isCompletedCoin = coinObj._secretCoinCompleted || coinObj._userCoinCompleted;
      if (!window.isEditor && !scene?._editorPlaytestActive &&
          (objectId === SECRET_COIN_OBJECT_ID || objectId === USER_COIN_OBJECT_ID) && !isCompletedCoin) {
        const coinParticleOffsetY = coinH / 2 + 10;
        const coinTint = objectId === SECRET_COIN_OBJECT_ID ? 0xffff00 : 0xd0d0d0;
        const coinEmitter = scene.add.particles(worldX, b(worldY) + coinParticleOffsetY, "GJ_WebSheet", {
          frame: "square.png",
          lifespan: { min: 190, max: 350 },
          speed: { min: 95, max: 155 },
          angle: 90,
          x: { min: -coinW * 0.23, max: coinW * 0.23 },
          scale: { start: 0.74, end: 0.35 },
          alpha: { start: 0.8, end: 0 },
          gravityY: 320,
          frequency: 45,
          tint: coinTint,
          blendMode: Phaser.BlendModes.ADD,
          emitting: true
        });
        coinEmitter.setDepth(12);
        coinEmitter._coinObjectId = linkedObjectId;
        coinObj._coinParticleEmitter = coinEmitter;
        coinObj._coinParticleOffsetY = coinParticleOffsetY;
        const coinSprite = this.objectSprites[linkedObjectId]?.find(spr =>
          spr?._coinWorldX !== undefined && spr._eeObjectId === linkedObjectId
        );
        if (coinSprite) {
          coinSprite._coinParticleEmitter = coinEmitter;
          coinSprite._coinParticleOffsetY = coinParticleOffsetY;
          if (coinSprite.parentContainer) {
            coinEmitter.setDepth((coinSprite.depth ?? 0) - 0.01);
            const coinIndex = coinSprite.parentContainer.list.indexOf(coinSprite);
            coinSprite.parentContainer.addAt(coinEmitter, Math.max(0, coinIndex));
          } else {
            this.topContainer.add(coinEmitter);
          }
        } else {
          this.topContainer.add(coinEmitter);
        }
        coinEmitter.start();
        coinEmitter.setVisible(true);
      }
    } else if (objectDef.type === speedType) {
      const speedW = (objectDef.gridW || 1) * a * hitScaleX;
      const speedH = (objectDef.gridH || 1) * a * hitScaleY;
      const speedObj = new Collider(speedType, worldX, worldY, speedW, speedH, levelObj.rot || 0);
      speedObj.portalY = worldY;
      speedObj.particleColor = objectDef.portalParticleColor;

      const speedMap = {
        200: SpeedPortal.HALF,
        201: SpeedPortal.ONE_TIMES,
        202: SpeedPortal.TWO_TIMES,
        203: SpeedPortal.THREE_TIMES,
        1334: SpeedPortal.FOUR_TIMES
      };

      speedObj.speedValue = speedMap[levelObj.id] ?? SpeedPortal.ONE_TIMES;
      speedObj.speedId = levelObj.id;
      registerCollider(speedObj);
      this.objects.push(speedObj);
      hasCollisionEntry = true;
      this._addCollisionToSection(speedObj);
    }

    if (!hasCollisionEntry) {
      this.objects.push({
        type: objectDef.type || decoType,
        activated: false,
        x: 0,
        y: 0
      });
    }
  }

  return objectDef;
}

  _spawnLevelObjects(_0x35f1ae) {
    const unknownObjectIds = new Set();
    this._invisibleBlockEntries.length = 0;
    this._activeInvisibleBlocks.clear();
    this._lastObjectX = 0;
    this._nextObjectId = 0;

    for (const levelObj of _0x35f1ae) {
      const objectDef = this._spawnObject(levelObj);
      if (!objectDef) {
        unknownObjectIds.add(levelObj.id);
      }
    }
    this._invisibleBlockEntries.sort((a, b) => a.x - b.x);

    unknownObjectIds.size;
    if (unknownObjectIds.size > 0) {
    }

    const colTypeCounts = {};
    for (const obj of this.objects) {
      colTypeCounts[obj.type] = (colTypeCounts[obj.type] || 0) + 1;
    }

    this._timeWarpTriggers.sort((a, b) => a.x - b.x);
    this._colorTriggers.sort((a, b) => a.x - b.x);
    this._enterEffectTriggers.sort((a, b) => a.x - b.x);
    this._customEnterTriggers.sort((a, b) => a.x - b.x);
    this._areaTriggers.sort((a, b) => a.x - b.x);
    this._moveTriggers.sort((a, b) => a.x - b.x);
    this._spawnTriggers.sort((a, b) => a.x - b.x);
    this._alphaTriggers.sort((a, b) => a.x - b.x);
    this._rotateTriggers.sort((a, b) => a.x - b.x);
    this._stopTriggers.sort((a, b) => a.x - b.x);
    this._followPlayerYTriggers.sort((a, b) => a.x - b.x);
    this._followTriggers.sort((a, b) => a.x - b.x);
    this._toggleTriggers.sort((a, b) => a.x - b.x);
    this._shakeTriggers.sort((a, b) => a.x - b.x);
    this._playerVisTriggers.sort((a, b) => a.x - b.x);
    this._onDeathTriggers.sort((a, b) => a.x - b.x);
    this._touchTriggers.sort((a, b) => a.x - b.x);
    this._animationTriggers.sort((a, b) => a.x - b.x);
    this._pickupTriggers.sort((a, b) => a.x - b.x);
    this._countTriggers.sort((a, b) => a.x - b.x);
    this._instantCountTriggers.sort((a, b) => a.x - b.x);
    this._itemEditTriggers.sort((a, b) => a.x - b.x);
    this._itemCompareTriggers.sort((a, b) => a.x - b.x);
    this._itemPersistTriggers.sort((a, b) => a.x - b.x);
    this._bgEffectTriggers.sort((a, b) => a.x - b.x);
    this._ghostTrailTriggers.sort((a, b) => a.x - b.x);
    this._randomTriggers.sort((a, b) => a.x - b.x);
    this._offsetTriggers.sort((a, b) => a.x - b.x);
    this._endTriggers.sort((a, b) => a.x - b.x);
    this._scaleTriggers.sort((a, b) => a.x - b.x);
    this._keyframeTriggers.sort((a, b) => a.x - b.x);
    this._zoomTriggers.sort((a, b) => a.x - b.x);
    this._staticCameraTriggers.sort((a, b) => a.x - b.x);
    this._gameplayRotateTriggers.sort((a, b) => a.x - b.x);
    this._shaderTriggers.sort((a, b) => a.x - b.x);
    this._gradientTriggers.sort((a, b) => a.x - b.x);
    this._cameraRotateTriggers.sort((a, b) => a.x - b.x);
    this._cameraEdges.sort((a, b) => a.x - b.x);
    this._optionsTriggers.sort((a, b) => a.x - b.x);
    this._bgTriggers.sort((a, b) => a.x - b.x);
    this._pulseTriggers.sort((a, b) => a.x - b.x);
    this._collisionTriggers.sort((a, b) => a.x - b.x);
    this._buildTouchColorTriggers();

    for (let si = 0; si < this._sectionContainers.length; si++) {
      const sc = this._sectionContainers[si];
      if (sc) {
        if (sc.normal && sc.normal.list && sc.normal.list.length > 1) sc.normal.sort("depth");
        if (sc.additive && sc.additive.list && sc.additive.list.length > 1) sc.additive.sort("depth");
      }
    }

    this.endXPos = Math.max(screenWidth + 1200, this._lastObjectX + 680);

    if (window.createObjectIds) {
      this._debugIdEntries = [];
      this._debugIdEntriesByIndex.clear();
      _0x35f1ae.forEach((levelObj, index) => {
        if (!levelObj || levelObj.id === undefined) return;
        if (window.enableLDM && ldm_object.has(parseInt(levelObj.id, 10))) return;
        const entry = {
          index,
          id: String(levelObj.id),
          x: levelObj.x * 2,
          y: typeof b === 'function' ? b(levelObj.y * 2) : levelObj.y * 2,
          removed: false
        };
        this._debugIdEntries.push(entry);
        this._debugIdEntriesByIndex.set(index, entry);
      });
      this._debugIdEntries.sort((a, b) => a.x - b.x || a.index - b.index);
    }
  }
  createEndPortal(_0x41fbdb) {
    if (window.isEditor) return; // not dealing with ts rn
    var _0x400605;
    if (this.endXPos <= 0) {
      return;
    }
    const _0x3b56d4 = this.endXPos;
    const _0x1c3aea = b(240);
    const _0x46064b = Math.round(16);
    this._endPortalContainer = _0x41fbdb.add.container(_0x3b56d4, _0x1c3aea);
    for (let _0x2a327c = 0; _0x2a327c < _0x46064b; _0x2a327c++) {
      const _0xacf7ef = _0x41fbdb.add.image(0, (_0x2a327c - Math.floor(_0x46064b / 2)) * a, "GJ_WebSheet", "square_02_001.png").setAngle(-90);
      this._endPortalContainer.add(_0xacf7ef);
    }
    this.container.add(this._endPortalContainer);
    this._endPortalShine = _0x41fbdb.add.image(_0x3b56d4 - 58, _0x1c3aea, "GJ_WebSheet", "gradientBar.png");
    const _0x3e25a9 = ((_0x400605 = _0x41fbdb.textures.getFrame("GJ_WebSheet", "gradientBar.png")) == null ? undefined : _0x400605.height) || 64;
    this._endPortalShine.setBlendMode(S);
    this._endPortalShine.setTint(window.mainColor);
    this._endPortalShine.setScale(1, 960 / _0x3e25a9);
    this.additiveContainer.add(this._endPortalShine);
    if (window.enableLDM) {
      this._endPortalGameY = 240;
      return;
    }
    const _0x58cedb = _0x3b56d4 - 30;
    const _0x4f52b7 = {
      getRandomPoint: _0x4f04dd => {
        const _0x53ec71 = (85 + Math.random() * 190) * Math.PI / 180;
        const _0x42e60c = 320 + (Math.random() * 2 - 1) * 80;
        _0x4f04dd.x = Math.cos(_0x53ec71) * _0x42e60c;
        _0x4f04dd.y = Math.sin(_0x53ec71) * _0x42e60c;
        return _0x4f04dd;
      }
    };
    this._endPortalEmitter = _0x41fbdb.add.particles(_0x58cedb, _0x1c3aea, "GJ_WebSheet", {
      frame: "square.png",
      lifespan: {
        min: 200,
        max: 1000
      },
      speed: 0,
      scale: {
        start: 0.75,
        end: 0.125
      },
      alpha: {
        start: 1,
        end: 1
      },
      tint: window.mainColor,
      blendMode: Phaser.BlendModes.ADD,
      frequency: 10,
      maxParticles: 100,
      emitting: true,
      emitZone: {
        type: "random",
        source: _0x4f52b7
      },
      emitCallback: _0x2daff4 => {
        const _0x5e30d8 = -_0x2daff4.x;
        const _0x17ba71 = -_0x2daff4.y;
        const _0x3c5c52 = Math.sqrt(_0x5e30d8 * _0x5e30d8 + _0x17ba71 * _0x17ba71) || 1;
        const _0x279521 = (_0x3c5c52 - 20) / (_0x2daff4.life / 1000 || 0.3);
        _0x2daff4.velocityX = _0x5e30d8 / _0x3c5c52 * _0x279521;
        _0x2daff4.velocityY = _0x17ba71 / _0x3c5c52 * _0x279521;
      }
    });
    this._endPortalEmitter.setDepth(14);
    this.topContainer.add(this._endPortalEmitter);
    this._endPortalGameY = 240;
  }
  updateEndPortalY(_0x26f0ab, _0x43c4d1) {
    if (!this._endPortalContainer) {
      return;
    }
    const _0x50aa7d = 140 + _0x26f0ab;
    let _0x1be4c3;
    _0x1be4c3 = _0x43c4d1 ? _0x50aa7d : Math.max(240, _0x50aa7d);
    const _0x32e645 = b(_0x1be4c3);
    this._endPortalContainer.y = _0x32e645;
    this._endPortalShine.y = _0x32e645;
    if (this._endPortalEmitter) {
      this._endPortalEmitter.y = _0x32e645;
    }
    this._endPortalGameY = _0x1be4c3;
  }
  _isTriggerSaveObjectLive(uid) {
    const objects = window.levelObjects;
    if (!Number.isInteger(uid) || !Array.isArray(objects)) return true;
    let cache = this._liveObjectIdCache;
    if (!cache || cache.src !== objects || cache.len !== objects.length) {
      const ids = new Set();
      for (const obj of objects) {
        if (obj && Number.isInteger(obj._eeObjectId)) ids.add(obj._eeObjectId);
      }
      cache = this._liveObjectIdCache = { src: objects, len: objects.length, ids };
    }
    if (cache.ids.has(uid)) return true;
    const live = objects.some(obj => obj && Number.isInteger(obj._eeObjectId) && obj._eeObjectId === uid);
    if (live) cache.ids.add(uid);
    return live;
  }

  _isTriggerToggledOff(trig) {
    const off = this._groupToggledOff;
    const groups = trig?.groups;
    if (!off || !Array.isArray(groups)) return false;
    for (let i = 0; i < groups.length; i++) {
      if (off[groups[i]]) return true;
    }
    return false;
  }
  _isTriggerStopped(trig) {
    const stopped = this._stoppedTriggerGroups;
    if (!stopped || !stopped.size) return false;
    const groups = trig?.groups;
    if (!Array.isArray(groups)) return false;
    for (let i = 0; i < groups.length; i++) {
      if (stopped.has(groups[i])) return true;
    }
    return false;
  }

  checkColorTriggers(_0x2b00ce) {
    let _0x24b030 = null;
    while (this._colorTriggerIdx < this._colorTriggers.length) {
      let _0x39c924 = this._colorTriggers[this._colorTriggerIdx];
      if (!(_0x39c924.x <= _0x2b00ce)) {
        break;
      }
      if (this._isTriggerSaveObjectLive(_0x39c924.uid) && !_0x39c924.touchTriggered && !_0x39c924.spawnTriggered) {
        (_0x24b030 ||= []).push(_0x39c924);
      }
      this._colorTriggerIdx++;
    }
    return _0x24b030 || EMPTY_TRIGGER_LIST;
  }

  _getTouchTriggerHalfHitbox() {
    const playerHalfSize = (typeof playerSize === "number" ? playerSize : 20);
    return 30 + playerHalfSize;
  }
  _isTouchTriggerHit(px, py, trig, halfHitbox = this._getTouchTriggerHalfHitbox()) {
    return Math.abs(px - trig.x) <= halfHitbox && Math.abs(py - (trig.y ?? 0)) <= halfHitbox;
  }
  _nearTrigs(list, x, half) {
    if (!list.length || window.isEditor || !Number.isFinite(x) || !Number.isFinite(half) || half < 0) return list;
    const indexes = this._dashTouchIndex || (this._dashTouchIndex = new WeakMap());
    let index = indexes.get(list);
    if (!index || index.length !== list.length) {
      const entries = [];
      let sorted = true;
      let prev = -Infinity;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (!t || !t.touchTriggered || t.spawnTriggered || !Number.isFinite(Number(t.x))) continue;
        const tx = Number(t.x);
        if (tx < prev) sorted = false;
        prev = tx;
        entries.push({t, x:tx, order:i});
      }
      if (!sorted) entries.sort((a,b) => a.x-b.x || a.order-b.order);
      index = {length:list.length, entries, sorted, cell:NaN, half:NaN, candidates:[]};
      indexes.set(list,index);
    }
    if (!index.entries.length) return index.candidates;
    const cell = Math.floor(x / 128);
    if (index.cell === cell && index.half === half) return index.candidates;
    const left = cell * 128 - half, right = (cell + 1) * 128 + half;
    const entries = index.entries;
    let lo = 0, hi = entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (entries[mid].x < left) lo = mid + 1; else hi = mid;
    }
    let candidates = index.candidates;
    candidates.length = 0;
    if (index.sorted) {
      for (let i = lo; i < entries.length && entries[i].x <= right; i++) candidates.push(entries[i].t);
    } else {
      const selected = [];
      for (let i = lo; i < entries.length && entries[i].x <= right; i++) selected.push(entries[i]);
      selected.sort((a,b) => a.order-b.order);
      for (const e of selected) candidates.push(e.t);
    }
    index.cell = cell; index.half = half;
    return candidates;
  }

  checkTouchColorTriggers(playerX, playerY) {
    let triggered = null;
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchColorTriggerActivated ||= new Set();

    const halfHitbox = this._getTouchTriggerHalfHitbox();

    if (this._touchColorTriggerSrcLen !== this._colorTriggers.length) this._buildTouchColorTriggers();
    for (const trig of this._nearTrigs(this._touchColorTriggers, px, halfHitbox)) {
      if (trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.index}`;
      if (this._touchColorTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchColorTriggerActivated.add(uid);
        (triggered ||= []).push(trig);
      }
    }

    return triggered || EMPTY_TRIGGER_LIST;
  }
  _buildTouchColorTriggers() {
    this._touchColorTriggers = this._colorTriggers.filter(t => t && t.touchTriggered && !t.spawnTriggered);
    this._touchColorTriggerSrcLen = this._colorTriggers.length;
  }
  resetColorTriggers() {
    this._colorDirty = true;
    this._colorTriggerIdx = 0;
    this._touchColorTriggerActivated = new Set();
  }
  _getSectionIndexForWorldX(worldX) {
    return Math.max(0, Math.floor((Number(worldX) || 0) / 400));
  }
  _getFlatContainers() {
    if (!this._flatContainers) {
      this._flatContainers = {
        additive: this._scene.add.container(0, 0),
        normal: this._scene.add.container(0, 0)
      };
      this._flatContainers.additive._eeMirrorGroup = true;
      this._flatContainers.normal._eeMirrorGroup = true;
      this.additiveContainer.add(this._flatContainers.additive);
      this.container.add(this._flatContainers.normal);
    }
    return this._flatContainers;
  }
  _sortFlatContainers() {
    const fc = this._flatContainers;
    this._flatNeedsSort = false;
    if (!fc) return;
    const byDepth = (a, b) => (a.depth - b.depth) || ((a._eeSpawnOrder || 0) - (b._eeSpawnOrder || 0));
    if (fc.normal.list.length > 1) fc.normal.list.sort(byDepth);
    if (fc.additive.list.length > 1) fc.additive.list.sort(byDepth);
  }
  _isFlatSectionShown(sectionIndex) {
    return this._visMinSec >= 0 && sectionIndex >= this._visMinSec && sectionIndex <= this._visMaxSec;
  }
  _getFlatTarget(spr, shown) {
    const layer = spr._eeLayer !== undefined ? spr._eeLayer : 1;
    if (layer === 2) return null;
    if (shown) {
      const fc = this._getFlatContainers();
      return fc.normal;
    }
    const home = this._ensureSectionContainer(spr._eeSectionIndex);
    return layer === 0 ? home.additive : home.normal;
  }
  _placeFlatSprite(spr, shown) {
    if (!spr.scene) return;
    const target = this._getFlatTarget(spr, shown);
    if (!target || spr.parentContainer === target) return;
    target.add(spr);
    if (shown) this._flatNeedsSort = true;
  }
  _isSpriteHidden(spr) {
    return !!(spr && (spr._eeCulled || (spr.parentContainer && !spr.parentContainer.visible)));
  }
  _ensureSectionContainer(sectionIndex) {
    if (!this._sectionContainers[sectionIndex]) {
      const sectionContainer = {
        additive: this._scene.add.container(0, 0),
        normal: this._scene.add.container(0, 0)
      };
      const sectionVisible = !this._flatDepth && (this._visMinSec === undefined || this._visMinSec < 0 || (sectionIndex >= this._visMinSec && sectionIndex <= this._visMaxSec));
      sectionContainer.additive.visible = sectionVisible;
      sectionContainer.normal.visible = sectionVisible;
      sectionContainer.additive._eeMirrorGroup = true;
      sectionContainer.normal._eeMirrorGroup = true;
      this.additiveContainer.add(sectionContainer.additive);
      this.container.add(sectionContainer.normal);
      this._sectionContainers[sectionIndex] = sectionContainer;
    }
    return this._sectionContainers[sectionIndex];
  }
  _spriteDepth(spr) {
    const z = spr._eeZDepth;
    if (!spr._eeChannelAdditive || spr._eeLayerBase === undefined) return z;
    const base = spr._eeLayerBase;
    return base - 0.5 + (z - base) * 0.24;
  }
  setChannelBlending(ch, on) {
    if (!(ch > 0) || ch >= 1000) return;
    this._channelBlending ||= {};
    if (!!this._channelBlending[ch] === on) return;
    this._channelBlending[ch] = on;
    const sprites = this._colorChannelSprites?.[ch];
    if (!sprites) return;
    const add = window.S ?? S;
    for (const spr of sprites) {
      if (!spr || !spr.scene) continue;
      spr._eeChannelAdditive = on;
      spr.setBlendMode(on ? add : (spr._eeBaseBlend ?? 0));
      if (spr._eeZDepth !== undefined) spr.depth = this._spriteDepth(spr);
    }
  }
  resetChannelBlending() {
    if (!this._channelBlendingInitial) return;
    const current = this._channelBlending || {};
    const keys = new Set([...Object.keys(current), ...Object.keys(this._channelBlendingInitial)]);
    for (const k of keys) this.setChannelBlending(Number(k), !!this._channelBlendingInitial[k]);
  }
  _addToSection(sliderWidth) {
    const _0x4ac40a = this._getSectionIndexForWorldX(sliderWidth._eeWorldX);
    this._sections[_0x4ac40a] ||= [];
    this._sections[_0x4ac40a].push(sliderWidth);
    sliderWidth._eeSectionIndex = _0x4ac40a;
    sliderWidth._eeSpawnOrder = this._spawnOrderCounter++;
    if (sliderWidth._eeZDepth !== undefined) {
      sliderWidth.depth = this._spriteDepth(sliderWidth);
    }
    const _0x14d5f7 = sliderWidth._eeLayer !== undefined ? sliderWidth._eeLayer : 1;
    if (_0x14d5f7 === 2) {
      this.topContainer.add(sliderWidth);
      return;
    }
    const _0x2157d3 = this._ensureSectionContainer(_0x4ac40a);
    if (_0x14d5f7 === 0) {
      _0x2157d3.additive.add(sliderWidth);
    } else if (sliderWidth._eeBehindParent) {
      _0x2157d3.normal.addAt(sliderWidth, 0);
    } else {
      _0x2157d3.normal.add(sliderWidth);
    }
    if (this._flatDepth && this._isFlatSectionShown(_0x4ac40a)) {
      this._placeFlatSprite(sliderWidth, true);
    }
  }
  _refreshSpriteSection(sprite) {
    if (!sprite || sprite._eeWorldX === undefined) return;
    const nextSection = this._getSectionIndexForWorldX(sprite._eeWorldX);
    let prevSection = Number.isInteger(sprite._eeSectionIndex) ? sprite._eeSectionIndex : -1;
    if (prevSection < 0 && Array.isArray(this._sections)) {
      for (let i = 0; i < this._sections.length; i++) {
        const section = this._sections[i];
        if (Array.isArray(section) && section.includes(sprite)) {
          prevSection = i;
          break;
        }
      }
    }
    if (prevSection === nextSection) {
      sprite._eeSectionIndex = nextSection;
      return;
    }
    if (!sprite._eeGroups?.length) { this._dashVisualIndex = null; this._dashEmitterRange = null; }
    if (prevSection >= 0 && Array.isArray(this._sections?.[prevSection])) {
      const section = this._sections[prevSection];
      const idx = section.indexOf(sprite);
      if (idx !== -1) section.splice(idx, 1);
    }
    this._sections[nextSection] ||= [];
    if (!this._sections[nextSection].includes(sprite)) this._sections[nextSection].push(sprite);
    sprite._eeSectionIndex = nextSection;
    this._queueColorForSpriteMove(prevSection, nextSection, sprite);
    if (this._flatDepth) {
      this._placeFlatSprite(sprite, this._isFlatSectionShown(nextSection));
      return;
    }

    const layer = sprite._eeLayer !== undefined ? sprite._eeLayer : 1;
    if (layer === 2) {
      if (sprite.parentContainer !== this.topContainer) this.topContainer.add(sprite);
      return;
    }

    const sectionContainer = this._ensureSectionContainer(nextSection);
    const targetContainer = layer === 0 ? sectionContainer.additive : sectionContainer.normal;
    if (sprite.parentContainer === targetContainer) return;
    if (layer !== 0 && sprite._eeBehindParent) targetContainer.addAt(sprite, 0);
    else targetContainer.add(sprite);
  }
  _addCollisionToSection(_0x3dce4b) {
    const _0x5cad3c = Math.max(0, Math.floor(_0x3dce4b.x / 400));
    this._collisionSections[_0x5cad3c] ||= [];
    this._collisionSections[_0x5cad3c].push(_0x3dce4b);
    _0x3dce4b._eeCollisionSectionIndex = _0x5cad3c;
  }
  _refreshCollisionSection(_0x3dce4b) {
    if (!_0x3dce4b) return;
    const _0x5cad3c = Math.max(0, Math.floor(_0x3dce4b.x / 400));
    let _0x2b0fa1 = Number.isInteger(_0x3dce4b._eeCollisionSectionIndex) ? _0x3dce4b._eeCollisionSectionIndex : -1;
    if (_0x2b0fa1 < 0 && Array.isArray(this._collisionSections)) {
      for (let i = 0; i < this._collisionSections.length; i++) {
        const section = this._collisionSections[i];
        if (Array.isArray(section) && section.includes(_0x3dce4b)) {
          _0x2b0fa1 = i;
          break;
        }
      }
    }
    if (_0x2b0fa1 === _0x5cad3c) {
      _0x3dce4b._eeCollisionSectionIndex = _0x5cad3c;
      return;
    }
    if (_0x2b0fa1 >= 0 && Array.isArray(this._collisionSections?.[_0x2b0fa1])) {
      const section = this._collisionSections[_0x2b0fa1];
      const idx = section.indexOf(_0x3dce4b);
      if (idx !== -1) section.splice(idx, 1);
    }
    this._collisionSections[_0x5cad3c] ||= [];
    if (!this._collisionSections[_0x5cad3c].includes(_0x3dce4b)) this._collisionSections[_0x5cad3c].push(_0x3dce4b);
    _0x3dce4b._eeCollisionSectionIndex = _0x5cad3c;
  }
  _setSectionVisible(_0x2b0fa1, _0x488507) {
    if (this._flatDepth) {
      const section = this._sections[_0x2b0fa1];
      if (!section) return;
      const moving = new Set();
      const sources = new Set();
      for (let i = 0; i < section.length; i++) {
        const spr = section[i];
        if (!spr || !spr.scene) continue;
        const target = this._getFlatTarget(spr, _0x488507);
        if (!target || spr.parentContainer === target) continue;
        moving.add(spr);
        if (spr.parentContainer) sources.add(spr.parentContainer);
      }
      if (!moving.size) return;
      for (const src of sources) {
        const list = src.list;
        let w = 0;
        for (let r = 0; r < list.length; r++) {
          if (!moving.has(list[r])) list[w++] = list[r];
        }
        list.length = w;
      }
      for (const spr of moving) {
        const target = this._getFlatTarget(spr, _0x488507);
        const src = spr.parentContainer;
        if (src) spr.off(Phaser.GameObjects.Events.DESTROY, src.onChildDestroyed, src);
        else spr.removeFromDisplayList();
        spr.once(Phaser.GameObjects.Events.DESTROY, target.onChildDestroyed, target);
        spr.parentContainer = target;
        target.list.push(spr);
      }
      if (_0x488507) this._flatNeedsSort = true;
      return;
    }
    const _0x141e9c = this._sectionContainers[_0x2b0fa1];
    if (_0x141e9c) {
      _0x141e9c.additive.visible = _0x488507;
      _0x141e9c.normal.visible = _0x488507;
    }
  }
  _superCoolOptimizer(list, minX, maxX) {
    if (!list || list.length < 64) return list;
    if (window.isEditor) { this._dashVisualIndex = null; return list; }
    if (!Number.isFinite(minX) || !Number.isFinite(maxX) || maxX < minX) return list;
    const first = Math.floor(minX / 400), last = Math.floor(maxX / 400);
    if (last - first > 128) return list;
    const indexes = this._dashVisualIndex || (this._dashVisualIndex = new WeakMap());
    let index = indexes.get(list);
    if (!index || index.length !== list.length) {
      const thingos = new Map(), dynamic = [];
      for (let i = 0; i < list.length; i++) {
        const spr = list[i];
        if (!spr) continue;
        const x = spr._eeWorldX;
        if (!Number.isFinite(x) || (spr._eeGroups && spr._eeGroups.length)) {
          dynamic.push(i); continue;
        }
        const cell = Math.floor(x / 400);
        let thingo = thingos.get(cell);
        if (!thingo) thingos.set(cell, thingo = []);
        thingo.push(i);
      }
      index = {length:list.length, thingos, dynamic, first:NaN, last:NaN, order:[], result:[]};
      indexes.set(list,index);
    }
    if (index.first === first && index.last === last) return index.result;
    const order = index.order; order.length = 0;
    for (const i of index.dynamic) order.push(i);
    for (let cell = first; cell <= last; cell++) {
      const thingo = index.thingos.get(cell);
      if (thingo) for (const i of thingo) order.push(i);
    }
    order.sort((a,b)=>a-b);
    const result = index.result; result.length = 0;
    for (const i of order) result.push(list[i]);
    index.first = first; index.last = last;
    return result;
  }
  _cullEmitters(cameraX, viewWidth = screenWidth) {
    const emitters = this._cullableEmitters;
    if (!emitters || !emitters.length) return;
    const minX = cameraX - 400;
    const maxX = cameraX + viewWidth + 400;
    const prev = this._dashEmitterRange;
    const candidates = (!window.isEditor && prev && prev.list === emitters && prev.length === emitters.length) ? this._superCoolOptimizer(emitters, Math.min(minX, prev.minX), Math.max(maxX, prev.maxX)) : emitters;
    this._dashEmitterRange = {list:emitters, length:emitters.length, minX, maxX};
    for (let i = 0; i < candidates.length; i++) {
      const em = candidates[i];
      if (!em || !em.scene) continue;
      const x = em._eeWorldX ?? em.x;
      const toggledOff = em._eeToggledOffGroups && em._eeToggledOffGroups.size > 0;
      const wantActive = !toggledOff && x >= minX && x <= maxX;
      if (em.active !== wantActive) em.active = wantActive;
    }
  }
  _updateCoinParticleEmitters() {
    for (const sprite of this._coinSprites) {
      const emitter = sprite?._coinParticleEmitter;
      if (!emitter || emitter._coinObjectId !== sprite._eeObjectId || emitter._coinParticleStopped) continue;
      const targetContainer = sprite.parentContainer || this.topContainer;
      if (emitter.parentContainer !== targetContainer) {
        const coinIndex = targetContainer.list.indexOf(sprite);
        if (coinIndex >= 0) targetContainer.addAt(emitter, coinIndex);
        else targetContainer.add(emitter);
      }
      const emitterX = sprite.x;
      const emitterY = sprite.y + (sprite._coinParticleOffsetY || 0);
      const emitterAlpha = sprite.alpha ?? 1;
      const emitterVisible = !!sprite.visible && !sprite._coinPickupActive && emitterAlpha > 0.01;
      if (emitter.x !== emitterX || emitter.y !== emitterY) {
        emitter.setPosition(emitterX, emitterY);
      }
      if (emitter._coinLastAlpha !== emitterAlpha) {
        emitter.setAlpha(emitterAlpha);
        emitter._coinLastAlpha = emitterAlpha;
      }
      if (emitter._coinLastVisible !== emitterVisible) {
        emitter.setVisible(emitterVisible);
        emitter._coinLastVisible = emitterVisible;
      }
    }
  }
  updateVisibility(_0xa5f1e1, viewWidth = screenWidth) {
    if (window.isEditor) { this._dashVisualIndex = null; this._dashEmitterRange = null; }
    this.updateTriggerEditorVisuals();
    this._cullEmitters(_0xa5f1e1, viewWidth);
    this._updateCoinParticleEmitters();
    if (!window.enableLDM) this._dashLdmTargets = null;
    if (window.enableLDM) {
      try {
        if (this._endPortalEmitter && typeof this._endPortalEmitter.stop === 'function' && this._endPortalEmitter.emitting !== false) {
          this._endPortalEmitter.stop();
        }
      } catch (e) {}
      try {
        let targets = this._dashLdmTargets;
        if (!targets || window.isEditor) {
          targets = [];
          for (const sec of this._sections) {
            if (!Array.isArray(sec)) continue;
            for (const obj of sec) {
              if (obj && (typeof obj.stop === 'function' || Array.isArray(obj.emitters))) targets.push(obj);
            }
          }
          if (!window.isEditor) this._dashLdmTargets = targets;
        }
        for (const obj of targets) {
          if (!obj || obj.scene === null || obj.scene === undefined) continue;
          if (typeof obj.stop === 'function' && obj.emitting !== false) obj.stop();
          if (Array.isArray(obj.emitters)) for (const em of obj.emitters) {
            if (em && typeof em.stop === 'function' && em.emitting !== false) em.stop();
          }
        }
      } catch (e) {}
      try { if (this._glowSprites) for (const g of this._glowSprites) if (g.visible) g.setVisible(false); } catch(e) {}
    }
    if (this._flatNeedsSort) this._sortFlatContainers();
    const _0x1dce22 = this._sectionContainers.length - 1;
    if (_0x1dce22 < 0) {
      return;
    }
    let cd = Number(window.cullDistance);
    if (!Number.isFinite(cd)) cd = 3;
    cd = Math.max(0, Math.min(3, Math.floor(cd)));

    let particleScale, sliderHeight;
    if (cd === 3) {
      particleScale = Math.max(0, Math.floor((_0xa5f1e1 - 200) / 400));
      sliderHeight = Math.min(_0x1dce22, Math.floor((_0xa5f1e1 + viewWidth + 200) / 400));
    } else if (cd === 0) {
      particleScale = _0x1dce22 + 1;
      sliderHeight = -1;
    } else {
      const margin = cd === 2 ? 100 : 0;
      particleScale = Math.max(0, Math.floor((_0xa5f1e1 - margin) / 400));
      sliderHeight = Math.min(_0x1dce22, Math.floor((_0xa5f1e1 + viewWidth + margin) / 400));
    }
    const _0x1800fc = this._visMinSec;
    const _0xc31046 = this._visMaxSec;
    if (_0x1800fc < 0) {
      for (let _0x47dbe1 = 0; _0x47dbe1 <= _0x1dce22; _0x47dbe1++) {
        this._setSectionVisible(_0x47dbe1, _0x47dbe1 >= particleScale && _0x47dbe1 <= sliderHeight);
      }
      this._visMinSec = particleScale;
      this._visMaxSec = sliderHeight;
      if (this._flatNeedsSort) this._sortFlatContainers();
      return;
    }
    if (particleScale !== _0x1800fc || sliderHeight !== _0xc31046) {
      if (particleScale > _0x1800fc) {
        for (let _0x7da5df = _0x1800fc; _0x7da5df <= Math.min(particleScale - 1, _0xc31046); _0x7da5df++) {
          this._setSectionVisible(_0x7da5df, false);
        }
      }
      if (sliderHeight < _0xc31046) {
        for (let _0x5b2d47 = Math.max(sliderHeight + 1, _0x1800fc); _0x5b2d47 <= _0xc31046; _0x5b2d47++) {
          this._setSectionVisible(_0x5b2d47, false);
        }
      }
      if (particleScale < _0x1800fc) {
        for (let _0x3caab6 = particleScale; _0x3caab6 <= Math.min(_0x1800fc - 1, sliderHeight); _0x3caab6++) {
          this._setSectionVisible(_0x3caab6, true);
        }
      }
      if (sliderHeight > _0xc31046) {
        for (let _0x347412 = Math.max(_0xc31046 + 1, particleScale); _0x347412 <= sliderHeight; _0x347412++) {
          this._setSectionVisible(_0x347412, true);
        }
      }
      this._visMinSec = particleScale;
      this._visMaxSec = sliderHeight;
      if (this._flatNeedsSort) this._sortFlatContainers();
    }
  }
  updateObjectDebugIds() {
    const activeTexts = this._debugIdTextByIndex;
    const destroyLabel = (index, text) => {
      const spriteList = this.objectSprites?.[index];
      if (Array.isArray(spriteList)) {
        const spriteIndex = spriteList.indexOf(text);
        if (spriteIndex !== -1) spriteList.splice(spriteIndex, 1);
        if (!spriteList.length) delete this.objectSprites[index];
      }
      text.destroy();
      activeTexts.delete(index);
    };
    if (!window.showObjectIds || window.enableLDM || !window.createObjectIds) {
      if (activeTexts.size) {
        for (const [index, text] of activeTexts) destroyLabel(index, text);
        this._debugIdTextsList = [];
      }
      this._debugIdLastCameraX = null;
      this._debugIdLastScreenWidth = null;
      return;
    }
    const cameraX = Number(this._cameraXRef?.value ?? this._cameraXRef?._v ?? this._scene?._cameraX ?? 0) || 0;
    if (this._debugIdLastCameraX !== null
      && Math.abs(cameraX - this._debugIdLastCameraX) < 100
      && this._debugIdLastScreenWidth === screenWidth) return;
    this._debugIdLastCameraX = cameraX;
    this._debugIdLastScreenWidth = screenWidth;
    const minX = cameraX - 200;
    const maxX = cameraX + screenWidth + 200;
    for (const [index, text] of activeTexts) {
      const entry = text._eeDebugIdEntry;
      if (!entry || entry.removed || entry.x < minX || entry.x > maxX) destroyLabel(index, text);
    }
    let low = 0, high = this._debugIdEntries.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (this._debugIdEntries[mid].x < minX) low = mid + 1;
      else high = mid;
    }
    const scene = this._scene;
    const worldContainer = this.container || this._container;
    if (!scene || !worldContainer) return;
    for (let i = low; i < this._debugIdEntries.length && this._debugIdEntries[i].x <= maxX; i++) {
      const entry = this._debugIdEntries[i];
      if (entry.removed || activeTexts.has(entry.index)) continue;
      const idText = scene.add.text(entry.x, entry.y, entry.id, {
        fontFamily: 'monospace',
        fontSize: '30px',
        fill: '#00ff00',
        stroke: '#000000',
        strokeThickness: 3
      }).setOrigin(0.5).setDepth(999);
      idText._eeObjectId = entry.index;
      idText._eeDebugIdEntry = entry;
      worldContainer.add(idText);
      if (!this.objectSprites[entry.index]) this.objectSprites[entry.index] = [];
      this.objectSprites[entry.index].push(idText);
      activeTexts.set(entry.index, idText);
    }
    this._debugIdTextsList = [...activeTexts.values()];
  }
  getNearbySectionObjects(_0x2e85c7) {
    const _0x55d1b7 = Math.max(0, Math.floor(_0x2e85c7 / 400));
    const _0x31c345 = Math.max(0, _0x55d1b7 - 1);
    const _0x5f1907 = Math.min(this._collisionSections.length - 1, _0x55d1b7 + 1);
    const _0x28a7c0 = this._nearbyBuffer;
    _0x28a7c0.length = 0;
    for (let _0xe2cbfa = _0x31c345; _0xe2cbfa <= _0x5f1907; _0xe2cbfa++) {
      const _0x2171db = this._collisionSections[_0xe2cbfa];
      if (_0x2171db) {
        for (let _0x5cdca9 = 0; _0x5cdca9 < _0x2171db.length; _0x5cdca9++) {
          const col = _0x2171db[_0x5cdca9];
          if (col && !col.disabled && col.active !== false) {
            _0x28a7c0.push(col);
          }
        }
      }
    }
    return _0x28a7c0;
  }
  _executeEnterEffectTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    this._activeEnterEffect = trig.effect;
    this._activeExitEffect = trig.effect;
  }
  _executeAreaTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    if (trig.isEditArea || (trig.kind >= 3011 && trig.kind <= 3015)) {
      this._applyEditAreaTrigger(trig);
      return;
    }
    if (!Array.isArray(this._activeAreaEffects)) this._activeAreaEffects = [];
    const list = this._activeAreaEffects;
    if (trig.kind === 3024) {
      if (!trig.effectId) list.length = 0;
      else {
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i] && list[i].effectId === trig.effectId) list.splice(i, 1);
        }
      }
      return;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const active = list[i];
      if (!active) continue;
      const sameEffect = trig.effectId > 0 && active.effectId === trig.effectId && active.kind === trig.kind;
      const sameTrigger = active.uid !== undefined && active.uid === trig.uid && active.kind === trig.kind;
      if (sameEffect || sameTrigger) list.splice(i, 1);
    }
    list.push({ ...trig, _eeAreaEdits: null });
  }
  _editAreaFieldSupported(kind, field) {
    if (field === "length" || field === "offset" || field === "offsetY" || field === "modFront" || field === "modBack" || field === "deadzone") return true;
    if (field === "moveDistance" || field === "moveAngle" || field === "xyMode" || field === "moveX" || field === "moveY" || field === "rFade") return kind === 3006;
    if (field === "rotation") return kind === 3007;
    if (field === "scaleX" || field === "scaleY") return kind === 3008;
    if (field === "fromOpacity" || field === "toOpacity") return kind === 3009;
    if (field === "tint" || field === "hsvMode" || field === "hsv") return kind === 3010;
    return false;
  }
  _applyEditAreaTrigger(trig) {
    const effects = this._activeAreaEffects;
    const fields = trig && trig.fields;
    if (!Array.isArray(effects) || !effects.length || !fields) return;
    const fieldNames = Object.keys(fields);
    if (!fieldNames.length) return;
    const useEid = !!trig.useEid;
    const targetId = Number(trig.groupId) || 0;
    const duration = Math.max(0, Number(trig.duration) || 0);
    const easeType = Number(trig.easeType) || 0;
    const easeRate = Number(trig.easeRate) > 0 ? Number(trig.easeRate) : 2;
    for (const eff of effects) {
      if (!eff || eff.kind < 3006 || eff.kind > 3010) continue;
      const match = useEid
        ? (Number(eff.effectId) || 0) === targetId
        : targetId > 0 && Array.isArray(eff.groups) && eff.groups.includes(targetId);
      if (!match) continue;
      if (!eff._eeAreaEdits) eff._eeAreaEdits = {};
      for (const field of fieldNames) {
        if (!this._editAreaFieldSupported(eff.kind, field)) continue;
        const to = fields[field];
        if (to === undefined) continue;
        if (field === "xyMode" || field === "hsvMode") {
          eff[field] = !!to;
          continue;
        }
        if (field === "hsv") {
          const src = to && typeof to === "object" ? to : null;
          if (!src) continue;
          if (duration <= 0) {
            eff.hsv = { ...src };
            delete eff._eeAreaEdits.hsv;
          } else {
            const from = eff.hsv || { h: 0, s: 1, v: 1, sAdd: false, vAdd: false };
            eff._eeAreaEdits.hsv = { from: { ...from }, to: { ...src }, elapsed: 0, duration, easeType, easeRate };
          }
          continue;
        }
        if (duration <= 0) {
          eff[field] = to;
          delete eff._eeAreaEdits[field];
          continue;
        }
        const from = Number.isFinite(Number(eff[field])) ? Number(eff[field]) : to;
        eff._eeAreaEdits[field] = { from, to, elapsed: 0, duration, easeType, easeRate };
      }
      if (!Object.keys(eff._eeAreaEdits).length) eff._eeAreaEdits = null;
    }
  }
  _stepAreaEdits(dtSec) {
    const effects = this._activeAreaEffects;
    if (!Array.isArray(effects) || !effects.length) return;
    const dt = Number.isFinite(Number(dtSec)) && Number(dtSec) > 0 ? Number(dtSec) : 0;
    for (const eff of effects) {
      const edits = eff && eff._eeAreaEdits;
      if (!edits) continue;
      for (const field of Object.keys(edits)) {
        const track = edits[field];
        if (!track) continue;
        track.elapsed += dt;
        const t = track.duration > 0 ? Math.min(1, track.elapsed / track.duration) : 1;
        const eased = (typeof Easing !== "undefined" && Easing.sample)
          ? Easing.sample(track.easeType || 0, track.easeRate > 0 ? track.easeRate : 2, t) : t;
        if (field === "hsv") {
          const cur = eff.hsv || { ...track.from };
          const mix = (a, b) => a + (b - a) * eased;
          cur.h = mix(track.from.h, track.to.h);
          cur.s = mix(track.from.s, track.to.s);
          cur.v = mix(track.from.v, track.to.v);
          cur.sAdd = track.to.sAdd;
          cur.vAdd = track.to.vAdd;
          eff.hsv = cur;
        } else {
          eff[field] = track.from + (track.to - track.from) * eased;
        }
        if (t >= 1) delete edits[field];
      }
      if (!Object.keys(edits).length) eff._eeAreaEdits = null;
    }
  }
  _executeCustomEnterEffect(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    if (!this._customEnterEffects) this._customEnterEffects = [Array.from({ length: 101 }, () => []), Array.from({ length: 101 }, () => [])];
    const ch = Math.max(0, Math.min(100, parseInt(trig.channel ?? 0, 10) || 0));
    const sides = trig.mode === 1 ? [1] : trig.mode === 2 ? [0] : [1, 0];
    for (const side of sides) {
      const list = this._customEnterEffects[side] && this._customEnterEffects[side][ch];
      if (!list) continue;
      if (trig.kind === 3023) {
        if (!trig.effectId) list.length = 0;
        else {
          const at = list.findIndex(e => e.effectId === trig.effectId);
          if (at >= 0) list.splice(at, 1);
        }
      } else {
        if (trig.effectId > 0) {
          const at = list.findIndex(e => e.effectId === trig.effectId);
          if (at >= 0) list.splice(at, 1);
        }
        list.push(trig);
      }
    }
  }
  checkEnterEffectTriggers(_0x5d0838) {
    while (this._enterEffectTriggerIdx < this._enterEffectTriggers.length) {
      let _0x937c72 = this._enterEffectTriggers[this._enterEffectTriggerIdx];
      if (!(_0x937c72.x <= _0x5d0838)) {
        break;
      }
      if (!_0x937c72.spawnTriggered && !_0x937c72.touchTriggered) {
        this._executeEnterEffectTrigger(_0x937c72);
      }
      this._enterEffectTriggerIdx++;
    }
    const customList = this._customEnterTriggers || [];
    while ((this._customEnterTriggerIdx || 0) < customList.length) {
      const trig = customList[this._customEnterTriggerIdx];
      if (!(trig.x <= _0x5d0838)) break;
      this._customEnterTriggerIdx++;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeCustomEnterEffect(trig);
    }
    const areaList = this._areaTriggers || [];
    while ((this._areaTriggerIdx || 0) < areaList.length) {
      const trig = areaList[this._areaTriggerIdx];
      if (!(trig.x <= _0x5d0838)) break;
      this._areaTriggerIdx++;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeAreaTrigger(trig);
    }
  }
  checkTouchEnterEffectTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchEnterEffectTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._enterEffectTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},enterEffect`;
      if (this._touchEnterEffectTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchEnterEffectTriggerActivated.add(uid);
        this._executeEnterEffectTrigger(trig);
      }
    }
    const customList = this._customEnterTriggers || [];
    if (!customList.length) return;
    this._touchCustomEnterTriggerActivated ||= new Set();
    for (const trig of this._nearTrigs(customList, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},customEnter`;
      if (this._touchCustomEnterTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchCustomEnterTriggerActivated.add(uid);
        this._executeCustomEnterEffect(trig);
      }
    }
    const areaList = this._areaTriggers || [];
    if (!areaList.length) return;
    this._touchAreaTriggerActivated ||= new Set();
    for (const trig of this._nearTrigs(areaList, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},area`;
      if (this._touchAreaTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchAreaTriggerActivated.add(uid);
        this._executeAreaTrigger(trig);
      }
    }
  }
  _getMoveTriggerPlayerPosition() {
    const scene = this._scene || {};
    const playerX = Number(scene._playerWorldX ?? this._cameraXRef?._v ?? 0) || 0;
    const playerY = Number(scene._state?.y ?? 0) || 0;
    const cameraX = Number(this._cameraXRef?.value ?? this._cameraXRef?._v ?? scene._cameraX ?? 0) || 0;
    const cameraY = Number(scene._cameraY ?? 0) || 0;
    return { x: playerX, y: playerY, playerX, playerY, cameraX, cameraY };
  }


  _dedupeGroupList(cacheKey, list) {
    if (!list || !list.length) return null;
    const cache = this[cacheKey] || (this[cacheKey] = new WeakMap());
    let entry = cache.get(list);
    if (!entry || entry.len !== list.length) {
      entry = { len: list.length, items: [...new Set(list)].filter(Boolean) };
      cache.set(list, entry);
    }
    return entry.items;
  }

  _getUniqueGroupSprites(groupId) {
    const sprites = this._dedupeGroupList("_groupSpriteDedupe", this._groupSprites?.[groupId]);
    if (!sprites) return [];
    return sprites.filter(spr => spr.active);
  }

  _getAllGroupSprites(groupId) {
    const sprites = this._dedupeGroupList("_groupSpriteDedupe", this._groupSprites?.[groupId]);
    return sprites ? sprites.slice() : [];
  }

  _getUniqueGroupColliders(groupId) {
    const colliders = this._dedupeGroupList("_groupColliderDedupe", this._groupColliders?.[groupId]);
    return colliders ? colliders.slice() : [];
  }

  _getObjectGroupIds(obj) {
    const groups = obj?._eeGroups;
    if (!Array.isArray(groups) || !groups.length) return [];
    if (obj._eeGroupIdsSrc === groups && obj._eeGroupIdsLen === groups.length) return obj._eeGroupIds;
    const ids = [...new Set(groups.map(gid => parseInt(gid, 10)).filter(gid => Number.isFinite(gid) && gid > 0))];
    obj._eeGroupIdsSrc = groups;
    obj._eeGroupIdsLen = groups.length;
    obj._eeGroupIds = ids;
    return ids;
  }

  _getDirtyGroupSet() {
    if (this._deferGroupTransforms) return this._pendingTransformGroups || (this._pendingTransformGroups = new Set());
    const scratch = this._dirtyGroupScratch || (this._dirtyGroupScratch = new Set());
    scratch.clear();
    return scratch;
  }

  beginGroupTransformBatch() {
    this._deferGroupTransforms = true;
    if (this._pendingTransformGroups) this._pendingTransformGroups.clear();
  }

  flushGroupTransformBatch() {
    this._deferGroupTransforms = false;
    const pending = this._pendingTransformGroups;
    if (!pending || !pending.size) return;
    this._applyGroupTransforms(pending);
    pending.clear();
  }

  _applyGroupTransforms(groupIds) {
    if (this._deferGroupTransforms && groupIds === this._pendingTransformGroups) return;
    if (!groupIds.size) return;
    if (!this._comboTable || this._comboBuiltVersion !== this._groupLayoutVersion) this._rebuildGroupCombos();
    const byGroup = this._comboTable.byGroup;
    const touched = this._comboTouchScratch || (this._comboTouchScratch = new Set());
    touched.clear();
    for (const gid of groupIds) {
      const linked = byGroup.get(gid);
      if (!linked) continue;
      for (let i = 0; i < linked.length; i++) touched.add(linked[i]);
    }
    if (!touched.size) return;
    const centerCache = this._groupCenterScratch || (this._groupCenterScratch = new Map());
    centerCache.clear();
    this._groupCenterCache = centerCache;
    try {
      for (const combo of touched) {
        this._refreshComboState(combo);
        if (combo.sprites.length) this._moveComboSprites(combo);
        if (combo.colliders.length) this._moveComboColliders(combo);
      }
    } finally {
      this._groupCenterCache = null;
      touched.clear();
    }
  }

  _rebuildGroupCombos() {
    const combos = [];
    const byKey = new Map();
    const links = new Map();
    const spriteOwner = new Map();
    const colliderOwner = new Map();
    const comboFor = (obj) => {
      const ids = this._getObjectGroupIds(obj);
      const key = ids.join(",");
      let combo = byKey.get(key);
      if (!combo) {
        combo = { ids, sprites: [], colliders: [], steps: [], scaleSteps: [], mx: 0, my: 0, spin: false, rotAdd: 0, rotAddDeg: 0, scaleX: 1, scaleY: 1 };
        byKey.set(key, combo);
        combos.push(combo);
      }
      return combo;
    };
    const link = (gid, combo) => {
      let set = links.get(gid);
      if (!set) {
        set = new Set();
        links.set(gid, set);
      }
      set.add(combo);
    };
    for (const key in this._groupSprites) {
      const gid = Number(key);
      const list = this._dedupeGroupList("_groupSpriteDedupe", this._groupSprites[key]);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const spr = list[i];
        let combo = spriteOwner.get(spr);
        if (!combo) {
          combo = comboFor(spr);
          spriteOwner.set(spr, combo);
          combo.sprites.push(spr);
        }
        link(gid, combo);
      }
    }
    for (const key in this._groupColliders) {
      const gid = Number(key);
      const list = this._dedupeGroupList("_groupColliderDedupe", this._groupColliders[key]);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const col = list[i];
        let combo = colliderOwner.get(col);
        if (!combo) {
          combo = comboFor(col);
          colliderOwner.set(col, combo);
          combo.colliders.push(col);
        }
        link(gid, combo);
      }
    }
    const byGroup = new Map();
    for (const [gid, set] of links) byGroup.set(gid, [...set]);
    this._comboTable = { combos, byGroup };
    this._comboBuiltVersion = this._groupLayoutVersion;
  }

  _refreshComboState(combo) {
    const ids = combo.ids;
    const offsets = this._groupOffsets;
    const rotations = this._groupRotations;
    const scales = this._groupScales;
    const keyframes = this._groupKeyframeTransforms;
    const steps = combo.steps;
    const scaleSteps = combo.scaleSteps;
    steps.length = 0;
    scaleSteps.length = 0;
    let mx = 0;
    let my = 0;
    let rotAdd = 0;
    let rotAddDeg = 0;
    let spin = false;
    let scaleX = 1;
    let scaleY = 1;
    for (let i = 0; i < ids.length; i++) {
      const gid = ids[i];
      const off = offsets ? offsets[gid] : null;
      if (off) {
        mx += Number(off.x) || 0;
        my += Number(off.y) || 0;
      }
      const kf = keyframes ? keyframes[gid] : null;
      if (kf) {
        mx += Number(kf.dx) || 0;
        my += Number(kf.dy) || 0;
        const kfx = Number.isFinite(kf.scaleX) ? kf.scaleX : 1;
        const kfy = Number.isFinite(kf.scaleY) ? kf.scaleY : 1;
        if (kfx !== 1 || kfy !== 1) {
          scaleX *= kfx;
          scaleY *= kfy;
          if (Number(kf.centerGroupId) > 0) {
            const center = this._getGroupCenter(kf.centerGroupId);
            scaleSteps.push(center.cx, center.cy, kfx, kfy);
          }
        }
        const kfRot = Number(kf.rotationRad) || 0;
        if (kfRot !== 0) {
          spin = true;
          rotAdd += kfRot;
          rotAddDeg += kfRot * 180 / Math.PI;
          if (Number(kf.centerGroupId) > 0) {
            const center = this._getGroupCenter(kf.centerGroupId);
            steps.push(center.cx, center.cy, kfRot, Math.cos(kfRot), Math.sin(kfRot));
          }
        }
      }
      const sc = scales ? scales[gid] : null;
      if (sc) {
        const scx = Number.isFinite(sc.sx) ? sc.sx : 1;
        const scy = Number.isFinite(sc.sy) ? sc.sy : 1;
        if (scx !== 1 || scy !== 1) {
          scaleX *= scx;
          scaleY *= scy;
          if (Number(sc.centerGroupId) > 0) {
            const center = this._getGroupCenter(sc.centerGroupId);
            scaleSteps.push(center.cx, center.cy, scx, scy);
          }
        }
      }
      const rot = rotations ? rotations[gid] : null;
      if (!rot || rot.totalRad === 0) continue;
      spin = true;
      if (!rot.lockRotation) {
        rotAdd += rot.totalRad;
        rotAddDeg += rot.totalRad * 180 / Math.PI;
      }
      if (rot.centerGroupId > 0) {
        const center = this._getGroupCenter(rot.centerGroupId);
        steps.push(center.cx, center.cy, rot.totalRad, Math.cos(rot.totalRad), Math.sin(rot.totalRad));
      }
    }
    combo.mx = mx;
    combo.my = my;
    combo.spin = spin;
    combo.rotAdd = rotAdd;
    combo.rotAddDeg = rotAddDeg;
    combo.scaleX = scaleX;
    combo.scaleY = scaleY;
  }

  _moveComboSprites(combo) {
    const list = combo.sprites;
    const steps = combo.steps;
    const stepEnd = steps.length;
    const spin = combo.spin;
    const rotAdd = combo.rotAdd;
    const cosD = spin ? Math.cos(rotAdd) : 1;
    const sinD = spin ? Math.sin(rotAdd) : 0;
    const mx = combo.mx;
    const my = combo.my;
    const scaleSteps = combo.scaleSteps || [];
    const scaleStepEnd = scaleSteps.length;
    const scaleX = combo.scaleX ?? 1;
    const scaleY = combo.scaleY ?? 1;
    for (let i = 0; i < list.length; i++) {
      const spr = list[i];
      if (!spr || !spr.active) continue;
      const startX = spr._eeInitialWorldX !== undefined ? spr._eeInitialWorldX : (spr._origWorldX ?? spr.x);
      const startY = spr._eeInitialBaseY !== undefined ? spr._eeInitialBaseY : (spr._origBaseY ?? spr.y);
      let finalX = startX + mx;
      let finalY = startY + my;
      for (let k = 0; k < scaleStepEnd; k += 4) {
        const dx = finalX - scaleSteps[k];
        const dy = finalY - scaleSteps[k + 1];
        finalX = scaleSteps[k] + dx * scaleSteps[k + 2];
        finalY = scaleSteps[k + 1] + dy * scaleSteps[k + 3];
      }
      for (let k = 0; k < stepEnd; k += 5) {
        const dx = finalX - steps[k];
        const dy = finalY - steps[k + 1];
        finalX = steps[k] + dx * steps[k + 3] - dy * steps[k + 4];
        finalY = steps[k + 1] + dx * steps[k + 4] + dy * steps[k + 3];
      }
      if (!spr._beastManaged) {
        let visX = spr._eeVisOffX || 0;
        let visY = spr._eeVisOffY || 0;
        if (spin && (visX || visY)) {
          const rvx = visX * cosD - visY * sinD;
          visY = visX * sinD + visY * cosD;
          visX = rvx;
        }
        spr.x = finalX + visX;
        spr.y = finalY + visY;
        if (spin) spr.rotation = (spr._eeInitialRotationRad !== undefined ? spr._eeInitialRotationRad : 0) + rotAdd;
        if (spr._eeInitialScaleX === undefined) {
          spr._eeInitialScaleX = Number(spr._eeBaseScale) > 0 ? Number(spr._eeBaseScale) : (spr._eeObjScaleX ?? spr._eeBaseScaleX ?? spr.scaleX);
          spr._eeInitialScaleY = Number(spr._eeBaseScale) > 0 ? Number(spr._eeBaseScale) : (spr._eeObjScaleY ?? spr._eeBaseScaleY ?? spr.scaleY);
        }
        if (scaleX !== 1 || scaleY !== 1 || spr.scaleX !== spr._eeInitialScaleX || spr.scaleY !== spr._eeInitialScaleY) {
          const nextScaleX = spr._eeInitialScaleX * scaleX;
          const nextScaleY = spr._eeInitialScaleY * scaleY;
          if (spr.scaleX !== nextScaleX || spr.scaleY !== nextScaleY) {
            if (typeof spr.setScale === "function") spr.setScale(nextScaleX, nextScaleY);
            else { spr.scaleX = nextScaleX; spr.scaleY = nextScaleY; }
          }
        }
      }
      spr._eeWorldX = finalX;
      spr._eeBaseY = finalY;
      if (spr._eeSectionIndex !== this._getSectionIndexForWorldX(finalX)) this._refreshSpriteSection(spr);
      if (spr._coinWorldX !== undefined) spr._coinWorldX = spr.x / 2;
      if (spr._coinWorldY !== undefined) spr._coinWorldY = (460 - spr.y) / 2;
    }
  }

  _moveComboColliders(combo) {
    const list = combo.colliders;
    const steps = combo.steps;
    const stepEnd = steps.length;
    const spin = combo.spin;
    const mx = combo.mx;
    const my = combo.my;
    const scaleSteps = combo.scaleSteps || [];
    const scaleStepEnd = scaleSteps.length;
    const scaleX = combo.scaleX ?? 1;
    const scaleY = combo.scaleY ?? 1;
    const flipped = this._comboColliderSteps || (this._comboColliderSteps = []);
    flipped.length = 0;
    for (let k = 0; k < stepEnd; k += 5) {
      flipped.push(steps[k], this._screenYToCollisionY(steps[k + 1]), Math.cos(-steps[k + 2]), Math.sin(-steps[k + 2]));
    }
    const flippedEnd = flipped.length;
    for (let i = 0; i < list.length; i++) {
      const col = list[i];
      if (!col) continue;
      const startX = col._eeInitialBaseX !== undefined ? col._eeInitialBaseX : (col._origBaseX ?? col.x);
      const startY = col._eeInitialBaseY !== undefined ? col._eeInitialBaseY : (col._origBaseY ?? col.y);
      let finalX = startX + mx;
      let finalY = startY - my;
      for (let k = 0; k < scaleStepEnd; k += 4) {
        const centerY = this._screenYToCollisionY(scaleSteps[k + 1]);
        const dx = finalX - scaleSteps[k];
        const dy = finalY - centerY;
        finalX = scaleSteps[k] + dx * scaleSteps[k + 2];
        finalY = centerY + dy * scaleSteps[k + 3];
      }
      for (let k = 0; k < flippedEnd; k += 4) {
        const dx = finalX - flipped[k];
        const dy = finalY - flipped[k + 1];
        finalX = flipped[k] + dx * flipped[k + 2] - dy * flipped[k + 3];
        finalY = flipped[k + 1] + dx * flipped[k + 3] + dy * flipped[k + 2];
      }
      col.x = finalX;
      col.y = finalY;
      col._baseX = finalX;
      col._baseY = finalY;
      if (col._eeInitialW === undefined) {
        col._eeInitialW = col.w;
        col._eeInitialH = col.h;
      }
      if (scaleX !== 1 || scaleY !== 1 || col.w !== col._eeInitialW || col.h !== col._eeInitialH) {
        col.w = col._eeInitialW * scaleX;
        col.h = col._eeInitialH * scaleY;
      }
      if (spin) {
        const rotDeg = (col._eeInitialRotationDegrees !== undefined ? col._eeInitialRotationDegrees : 0) + combo.rotAddDeg;
        col.rotationDegrees = rotDeg;
        col._baseRotationDegrees = rotDeg;
        if (col._origRotationDegrees !== undefined) col._origRotationDegrees = rotDeg;
      }
      if (col._eeCollisionSectionIndex !== Math.max(0, Math.floor(finalX / 400))) this._refreshCollisionSection(col);
    }
  }

  _queueColorForSpriteMove(prevSection, nextSection, sprite) {
    const appliedLow = this._colorAppliedMin;
    const appliedHigh = this._colorAppliedMax;
    if (!(appliedLow >= 0) || !(this._visMinSec >= 0) || !this._visibleColorByChannel || !this._colorIndexStamp) {
      this._colorDirty = true;
      return;
    }
    const nowShown = nextSection >= this._visMinSec && nextSection <= this._visMaxSec;
    const wasListed = prevSection >= appliedLow && prevSection <= appliedHigh;
    if (!nowShown || wasListed) return;
    const queue = this._colorEnterQueue || (this._colorEnterQueue = []);
    if (queue.length > 4000) {
      queue.length = 0;
      this._colorDirty = true;
      return;
    }
    queue.push(sprite);
  }

  _getCombinedGroupOffset(obj, out = null) {
    const result = out || { x: 0, y: 0 };
    result.x = 0;
    result.y = 0;
    const ids = this._getObjectGroupIds(obj);
    const offsets = this._groupOffsets;
    if (!offsets) return result;
    for (let i = 0; i < ids.length; i++) {
      const off = offsets[ids[i]];
      if (!off) continue;
      result.x += Number(off.x) || 0;
      result.y += Number(off.y) || 0;
    }
    return result;
  }

  _getGroupCenter(groupId) {
    const cache = this._groupCenterCache;
    if (cache) {
      const cached = cache.get(groupId);
      if (cached) return cached;
    }
    const sprites = this._dedupeGroupList("_groupSpriteDedupe", this._groupSprites?.[groupId]) || [];
    let cx = 0, cy = 0, n = 0;
    for (const cs of sprites) {
      if (!cs || !cs.active) continue;
      const off = this._getCombinedGroupOffset(cs, this._groupOffsetScratch || (this._groupOffsetScratch = { x: 0, y: 0 }));
      cx += (cs._eeInitialWorldX !== undefined ? cs._eeInitialWorldX : (cs._eeWorldX ?? cs.x)) + off.x;
      cy += (cs._eeInitialBaseY !== undefined ? cs._eeInitialBaseY : (cs._eeBaseY ?? cs.y)) + off.y;
      n++;
    }
    const center = n > 0 ? { cx: cx / n, cy: cy / n } : { cx: 0, cy: 0 };
    if (cache) cache.set(groupId, center);
    return center;
  }

  // Shared Area Move (3006) offset math. Returns the screen-space { dx, dy } move for a
  // sprite at (sx, sy) from one Area Move effect with center (cx, cy), or null if the
  // effect does not move it. Both the camera guide lookup and the Area effect pass call
  // this so the formula lives in one place.
  _getAreaMoveDelta(eff, sx, sy, cx, cy) {
    const modFront = eff.twoDir ? -Math.abs(Number.isFinite(eff.modFront) ? eff.modFront : 1) : (Number.isFinite(eff.modFront) ? eff.modFront : 1);
    const modBack = Number.isFinite(eff.modBack) ? eff.modBack : 1;
    const axis = eff.dirType === 1 ? 1 : eff.dirType === 2 ? 2 : 0;
    let d;
    if (axis === 1) { const rd = sx - cx; d = rd * (rd < 0 ? modFront : modBack); }
    else if (axis === 2) { const rd = sy - cy; d = rd * (rd < 0 ? modFront : modBack); }
    else { const ddx = sx - cx, ddy = sy - cy; d = Math.sqrt(ddx * ddx + ddy * ddy); }
    const ratio = d / eff.length;
    let v;
    const dz = Number(eff.deadzone) || 0;
    if (dz === 0 || dz >= 1) v = ratio >= 1 ? 1 : ratio <= 0 ? 0 : ratio;
    else { const tv = (ratio - dz) / (1 - dz); v = tv >= 1 ? 1 : tv <= 0 ? 0 : tv; }
    if (eff.inbound) v = 1 - v;
    if (v >= 1) return null;
    const eased = (typeof Easing !== "undefined" && Easing.sample) ? Easing.sample(eff.easeType || 0, eff.easeRate > 0 ? eff.easeRate : 2, v) : v;
    const k = 1 - eased;
    if (eff.xyMode) {
      return { dx: (eff.moveX || 0) * k, dy: (eff.moveY || 0) * k };
    }
    if (eff.relative) {
      const dxc = sx - cx, dyc = sy - cy;
      const dist = Math.sqrt(dxc * dxc + dyc * dyc);
      if (!(dist > 0)) return { dx: 0, dy: 0 };
      const md = eff.moveDistance || 0;
      const rf = eff.rFade || 0;
      let mag = md * k;
      if (rf > 0 && dist < rf) mag *= dist / rf;
      return { dx: (dxc / dist) * mag, dy: (dyc / dist) * mag };
    }
    const md = eff.moveDistance || 0;
    if (md === 0) return { dx: 0, dy: 0 };
    const rad = ((eff.moveAngle || 0) - 90) * Math.PI / 180;
    return { dx: Math.cos(rad) * md * k, dy: Math.sin(rad) * md * k };
  }

  _getCameraGuideCenter(groupId, skipAreaMoves = false) {
    const gid = Number(groupId);
    if (!Number.isFinite(gid) || gid <= 0) return null;
    const guide = this._cameraGuides && this._cameraGuides[gid];
    if (!guide) return null;
    const ids = Array.isArray(guide.groups) && guide.groups.length ? guide.groups : [gid];
    const offsets = this._groupOffsets;
    const keyframes = this._groupKeyframeTransforms;
    const scales = this._groupScales;
    const rotations = this._groupRotations;
    let mx = 0, my = 0;
    const scaleSteps = [];
    const rotationSteps = [];
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const off = offsets ? offsets[id] : null;
      if (off) {
        mx += Number(off.x) || 0;
        my += Number(off.y) || 0;
      }
      const kf = keyframes ? keyframes[id] : null;
      if (kf) {
        mx += Number(kf.dx) || 0;
        my += Number(kf.dy) || 0;
        const kfx = Number.isFinite(kf.scaleX) ? kf.scaleX : 1;
        const kfy = Number.isFinite(kf.scaleY) ? kf.scaleY : 1;
        if ((kfx !== 1 || kfy !== 1) && Number(kf.centerGroupId) > 0) {
          const center = this._getGroupCenter(kf.centerGroupId);
          scaleSteps.push(center.cx, center.cy, kfx, kfy);
        }
        const kfRot = Number(kf.rotationRad) || 0;
        if (kfRot !== 0 && Number(kf.centerGroupId) > 0) {
          const center = this._getGroupCenter(kf.centerGroupId);
          rotationSteps.push(center.cx, center.cy, Math.cos(kfRot), Math.sin(kfRot));
        }
      }
      const sc = scales ? scales[id] : null;
      if (sc) {
        const scx = Number.isFinite(sc.sx) ? sc.sx : 1;
        const scy = Number.isFinite(sc.sy) ? sc.sy : 1;
        if ((scx !== 1 || scy !== 1) && Number(sc.centerGroupId) > 0) {
          const center = this._getGroupCenter(sc.centerGroupId);
          scaleSteps.push(center.cx, center.cy, scx, scy);
        }
      }
      const rot = rotations ? rotations[id] : null;
      if (rot && rot.totalRad !== 0 && Number(rot.centerGroupId) > 0) {
        const center = this._getGroupCenter(rot.centerGroupId);
        rotationSteps.push(center.cx, center.cy, Math.cos(rot.totalRad), Math.sin(rot.totalRad));
      }
    }
    let x = guide.x + mx;
    let baseY = guide.baseY + my;
    for (let k = 0; k < scaleSteps.length; k += 4) {
      x = scaleSteps[k] + (x - scaleSteps[k]) * scaleSteps[k + 2];
      baseY = scaleSteps[k + 1] + (baseY - scaleSteps[k + 1]) * scaleSteps[k + 3];
    }
    for (let k = 0; k < rotationSteps.length; k += 4) {
      const cx = rotationSteps[k], cy = rotationSteps[k + 1];
      const dx = x - cx, dy = baseY - cy;
      x = cx + dx * rotationSteps[k + 2] - dy * rotationSteps[k + 3];
      baseY = cy + dx * rotationSteps[k + 3] + dy * rotationSteps[k + 2];
    }
    if (!skipAreaMoves) {
      const effects = this._activeAreaEffects;
      if (Array.isArray(effects) && effects.length) {
        const scene = this._scene || {};
        const state = scene._state;
        const state2 = scene._state2;
        const sw = typeof screenWidth === "number" ? screenWidth : 1138;
        const sh = typeof screenHeight === "number" ? screenHeight : 640;
        const camX = Number(this._cameraXRef?.value ?? this._cameraXRef?._v ?? scene._cameraX ?? 0) || 0;
        const camY = Number(scene._cameraY ?? 0) || 0;
        let areaDx = 0, areaDy = 0;
        for (let e = 0; e < effects.length; e++) {
          const eff = effects[e];
          if (!eff || Number(eff.kind) !== 3006) continue;
          if (!(eff.length > 0) || !(eff.targetGroup > 0)) continue;
          if (!ids.includes(Number(eff.targetGroup))) continue;
          if (!eff.xyMode && !(eff.moveDistance) && !eff.relative) continue;
          let cx = 0, cy = 0;
          const sp = eff.centerSpecial | 0;
          if (sp !== 0) {
            const halfW = sw / 2, halfH = sh / 2;
            if (sp === -1) { cx = Number(scene._playerWorldX ?? 0) || 0; cy = Number(state?.y ?? 0) || 0; }
            else if (sp === -2) { cx = Number(scene._player2WorldX ?? scene._playerWorldX ?? 0) || 0; cy = Number(state2?.y ?? state?.y ?? 0) || 0; }
            else if (sp === -3) { cx = camX + halfW; cy = T - (halfH - camY); }
            else if (sp === -4) { cx = camX; cy = T - (sh - camY); }
            else if (sp === -5) { cx = camX; cy = T - (halfH - camY); }
            else if (sp === -6) { cx = camX; cy = T - (0 - camY); }
            else if (sp === -7) { cx = camX + halfW; cy = T - (sh - camY); }
            else if (sp === -8) { cx = camX + halfW; cy = T - (0 - camY); }
            else if (sp === -9) { cx = camX + sw; cy = T - (sh - camY); }
            else if (sp === -10) { cx = camX + sw; cy = T - (halfH - camY); }
            else if (sp === -11) { cx = camX + sw; cy = T - (0 - camY); }
          } else if (eff.centerGroup > 0) {
            const cs = this._getAllGroupSprites ? this._getAllGroupSprites(eff.centerGroup) : (this._getUniqueGroupSprites ? this._getUniqueGroupSprites(eff.centerGroup) : []);
            if (cs.length) { cx = cs[0]._eeWorldX; cy = T - cs[0]._eeBaseY; }
            else {
              const centerGuide = this._getCameraGuideCenter(eff.centerGroup, true);
              if (centerGuide) { cx = centerGuide.x; cy = T - centerGuide.baseY; }
            }
          }
          cx += eff.offset || 0;
          cy += eff.offsetY || 0;
          const sx = x, sy = T - baseY;
          const delta = this._getAreaMoveDelta(eff, sx, sy, cx, cy);
          if (!delta) continue;
          areaDx += delta.dx;
          areaDy += delta.dy;
        }
        x += areaDx;
        baseY -= areaDy;
      }
    }
    return { x, baseY };
  }

  _getCameraGroupCenter(groupId) {
    const gid = Number(groupId);
    if (!Number.isFinite(gid) || gid <= 0) return null;
    const guideCenter = this._getCameraGuideCenter(gid);
    if (guideCenter) return guideCenter;
    const sprites = this._getUniqueGroupSprites(gid);
    let cx = 0, cy = 0, n = 0;
    for (const spr of sprites) {
      if (!spr || !spr.active) continue;
      const off = this._getCombinedGroupOffset(spr, this._groupOffsetScratch || (this._groupOffsetScratch = { x: 0, y: 0 }));
      cx += (spr._eeInitialWorldX !== undefined ? spr._eeInitialWorldX : (spr._eeWorldX ?? spr.x)) + off.x;
      cy += (spr._eeInitialBaseY !== undefined ? spr._eeInitialBaseY : (spr._eeBaseY ?? spr.y)) + off.y;
      n++;
    }
    if (n > 0) return { x: cx / n, baseY: cy / n };
    const cols = this._getUniqueGroupColliders(gid);
    if (cols && cols.length) {
      let sx = 0, sy = 0, m = 0;
      for (const col of cols) {
        if (!col) continue;
        sx += col.x;
        sy += col.y;
        m++;
      }
      if (m > 0) return { x: sx / m, baseY: b(sy / m) };
    }
    return null;
  }

  _applyGroupedSpriteTransform(spr) {
    if (!spr || !spr.active) return;
    const initialX = spr._eeInitialWorldX !== undefined ? spr._eeInitialWorldX : (spr._origWorldX ?? spr.x);
    const initialY = spr._eeInitialBaseY !== undefined ? spr._eeInitialBaseY : (spr._origBaseY ?? spr.y);
    const ids = this._getObjectGroupIds(spr);
    const offsets = this._groupOffsets;
    let moveX = 0, moveY = 0;
    if (offsets) {
      for (let i = 0; i < ids.length; i++) {
        const off = offsets[ids[i]];
        if (!off) continue;
        moveX += Number(off.x) || 0;
        moveY += Number(off.y) || 0;
      }
    }
    let finalX = initialX + moveX;
    let finalY = initialY + moveY;
    let hasRotation = false;
    let finalRot = spr._eeInitialRotationRad !== undefined ? spr._eeInitialRotationRad : 0;
    const rotations = this._groupRotations;
    for (let i = 0; rotations && i < ids.length; i++) {
      const gid = ids[i];
      const rotData = rotations[gid];
      if (!rotData || rotData.totalRad === 0) continue;
      hasRotation = true;
      if (!rotData.lockRotation) finalRot += rotData.totalRad;
      if (rotData.centerGroupId > 0) {
        const { cx, cy } = this._getGroupCenter(rotData.centerGroupId);
        const dx = finalX - cx;
        const dy = finalY - cy;
        if (rotData._dashAngle !== rotData.totalRad) {
          rotData._dashAngle = rotData.totalRad;
          rotData._dashCos = Math.cos(rotData.totalRad);
          rotData._dashSin = Math.sin(rotData.totalRad);
          rotData._dashNegCos = Math.cos(-rotData.totalRad);
          rotData._dashNegSin = Math.sin(-rotData.totalRad);
        }
        const cosR = rotData._dashCos;
        const sinR = rotData._dashSin;
        finalX = cx + dx * cosR - dy * sinR;
        finalY = cy + dx * sinR + dy * cosR;
      }
    }
    if (!spr._beastManaged) {
      let visX = spr._eeVisOffX || 0;
      let visY = spr._eeVisOffY || 0;
      if (hasRotation && (visX || visY)) {
        const dRot = finalRot - (spr._eeInitialRotationRad !== undefined ? spr._eeInitialRotationRad : 0);
        const cosD = Math.cos(dRot);
        const sinD = Math.sin(dRot);
        const rvx = visX * cosD - visY * sinD;
        visY = visX * sinD + visY * cosD;
        visX = rvx;
      }
      spr.x = finalX + visX;
      spr.y = finalY + visY;
      if (hasRotation) spr.rotation = finalRot;
    }
    spr._eeWorldX = finalX;
    spr._eeBaseY = finalY;
    if (spr._eeSectionIndex !== this._getSectionIndexForWorldX(finalX)) this._refreshSpriteSection(spr);
    if (spr._coinWorldX !== undefined) spr._coinWorldX = spr.x / 2;
    if (spr._coinWorldY !== undefined) spr._coinWorldY = (460 - spr.y) / 2;
  }

  _applyGroupedColliderTransform(col) {
    if (!col) return;
    const initialX = col._eeInitialBaseX !== undefined ? col._eeInitialBaseX : (col._origBaseX ?? col.x);
    const initialY = col._eeInitialBaseY !== undefined ? col._eeInitialBaseY : (col._origBaseY ?? col.y);
    const initialRotDeg = col._eeInitialRotationDegrees !== undefined ? col._eeInitialRotationDegrees : 0;
    const ids = this._getObjectGroupIds(col);
    const offsets = this._groupOffsets;
    let moveX = 0, moveY = 0;
    if (offsets) {
      for (let i = 0; i < ids.length; i++) {
        const off = offsets[ids[i]];
        if (!off) continue;
        moveX += Number(off.x) || 0;
        moveY += Number(off.y) || 0;
      }
    }
    let finalX = initialX + moveX;
    let finalY = initialY - moveY;
    let hasRotation = false;
    let finalRotDeg = initialRotDeg;
    const rotations = this._groupRotations;
    for (let i = 0; rotations && i < ids.length; i++) {
      const gid = ids[i];
      const rotData = rotations[gid];
      if (!rotData || rotData.totalRad === 0) continue;
      hasRotation = true;
      if (!rotData.lockRotation) finalRotDeg += rotData.totalRad * 180 / Math.PI;
      if (rotData.centerGroupId > 0) {
        const { cx, cy } = this._getGroupCenter(rotData.centerGroupId);
        const collisionCy = this._screenYToCollisionY(cy);
        const dx = finalX - cx;
        const dy = finalY - collisionCy;
        if (rotData._dashAngle !== rotData.totalRad) {
          rotData._dashAngle = rotData.totalRad;
          rotData._dashCos = Math.cos(rotData.totalRad);
          rotData._dashSin = Math.sin(rotData.totalRad);
          rotData._dashNegCos = Math.cos(-rotData.totalRad);
          rotData._dashNegSin = Math.sin(-rotData.totalRad);
        }
        const cosR = rotData._dashNegCos;
        const sinR = rotData._dashNegSin;
        finalX = cx + dx * cosR - dy * sinR;
        finalY = collisionCy + dx * sinR + dy * cosR;
      }
    }
    col.x = finalX;
    col.y = finalY;
    col._baseX = finalX;
    col._baseY = finalY;
    if (hasRotation) {
      col.rotationDegrees = finalRotDeg;
      col._baseRotationDegrees = finalRotDeg;
      if (col._origRotationDegrees !== undefined) col._origRotationDegrees = finalRotDeg;
    }
    if (col._eeCollisionSectionIndex !== Math.max(0, Math.floor(finalX / 400))) this._refreshCollisionSection(col);
  }

  _ensureSpriteMoveBase(spr) {
    if (!spr) return;
    if (spr._eeMoveBaseWorldX === undefined) {
      spr._eeMoveBaseWorldX = Number.isFinite(Number(spr._origWorldX)) ? Number(spr._origWorldX) : (Number.isFinite(Number(spr._eeInitialWorldX)) ? Number(spr._eeInitialWorldX) : Number(spr.x) || 0);
    }
    if (spr._eeMoveBaseBaseY === undefined) {
      spr._eeMoveBaseBaseY = Number.isFinite(Number(spr._origBaseY)) ? Number(spr._origBaseY) : (Number.isFinite(Number(spr._eeInitialBaseY)) ? Number(spr._eeInitialBaseY) : Number(spr.y) || 0);
    }
    spr._origWorldX = spr._eeMoveBaseWorldX;
    spr._origBaseY = spr._eeMoveBaseBaseY;
  }

  _applyGroupedSpriteMoveOffset(spr) {
    this._applyGroupedSpriteTransform(spr);
  }

  _syncSpriteMoveBaseFromCurrent(spr) {}

  _ensureColliderMoveBase(col) {
    if (!col) return;
    if (col._eeMoveBaseX === undefined) {
      col._eeMoveBaseX = Number.isFinite(Number(col._origBaseX)) ? Number(col._origBaseX) : (Number.isFinite(Number(col._eeInitialBaseX)) ? Number(col._eeInitialBaseX) : Number(col.x) || 0);
    }
    if (col._eeMoveBaseY === undefined) {
      col._eeMoveBaseY = Number.isFinite(Number(col._origBaseY)) ? Number(col._origBaseY) : (Number.isFinite(Number(col._eeInitialBaseY)) ? Number(col._eeInitialBaseY) : Number(col.y) || 0);
    }
    col._origBaseX = col._eeMoveBaseX;
    col._origBaseY = col._eeMoveBaseY;
  }

  _applyGroupedColliderMoveOffset(col) {
    this._applyGroupedColliderTransform(col);
  }

  _syncColliderMoveBaseFromCurrent(col) {}

  resetShaderTriggers() {
    this._shaderTriggerIdx = 0;
    this._shaderTweens = [];
    this._activeShaderWaves = [];
    this._touchShaderTriggerActivated = new Set();
    this._shaderFx = {
      grayscale: 0, sepia: 0, invert: 0, hue: 0, blur: 0,
      chromaX: 0, chromaY: 0,
      cr: 1, cg: 1, cb: 1, br: 0, bg: 0, bb: 0,
      pixelX: 0, pixelY: 0,
      lensR: 0, lensStrength: 0, lensFade: 0.1,
      bulgeK: 0, bulgeR: 0,
      radialAmt: 0,
      motionX: 0, motionY: 0, motionAmt: 0,
      glitchStrength: 0, glitchSliceH: 12, glitchMaxOff: 0, glitchColX: 0, glitchColY: 0, glitchSpeed: 1,
      cglitchRgb: 0, cglitchStrength: 0, cglitchThick: 0, cglitchSeg: 20, cglitchLine: 0, cglitchSpeed: 1,
      filter: "", dirty: true
    };
  }
  checkShaderTriggers(playerX, playerY) {
    const list = this._shaderTriggers;
    if (!list || !list.length) return;
    if (!this._shaderFx) this.resetShaderTriggers();
    while (this._shaderTriggerIdx < list.length) {
      const trig = list[this._shaderTriggerIdx];
      if (trig.x > playerX) break;
      this._shaderTriggerIdx++;
      if (!trig.touchTriggered) this._startShaderTrigger(trig);
    }
    if (typeof playerY !== "number" || !Number.isFinite(playerY)) return;
    const px = Number(playerX) || 0;
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    this._touchShaderTriggerActivated ||= new Set();
    for (const trig of this._nearTrigs(list, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},shader`;
      if (this._touchShaderTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, playerY, trig, halfHitbox)) {
        this._touchShaderTriggerActivated.add(uid);
        this._startShaderTrigger(trig);
      }
    }
  }
  _startShaderTrigger(trig) {
    if (!this._shaderFx) this.resetShaderTriggers();
    const fx = this._shaderFx;
    const targets = {};
    switch (trig.id) {
      case 2919: targets.grayscale = Math.max(0, Math.min(1, trig.target)); break;
      case 2920: targets.sepia = Math.max(0, Math.min(1, trig.target)); break;
      case 2921: targets.invert = Math.max(0, Math.min(1, trig.target)); break;
      case 2922: targets.hue = trig.target; break;
      case 2923:
        targets.cr = trig.cr; targets.cg = trig.cg; targets.cb = trig.cb;
        targets.br = trig.br; targets.bg = trig.bg; targets.bb = trig.bb;
        break;
      case 2914: targets.radialAmt = Math.max(0, Math.min(30, trig.blurSize * trig.blurIntensity * 10)); break;
      case 2915:
        targets.motionX = trig.p180; targets.motionY = trig.p189;
        targets.motionAmt = Math.max(0, Math.min(5, trig.p176));
        break;
      case 2912: {
        let px = Math.max(0, trig.p180);
        let py = Math.max(0, trig.p189);
        if (py <= 0) py = px;
        if (px <= 0) px = py;
        targets.pixelX = px; targets.pixelY = py;
        break;
      }
      case 2913: {
        targets.lensR = trig.p179 > 0 ? trig.p179 : 0.5;
        targets.lensStrength = Math.max(0, Math.min(1, trig.p176));
        targets.lensFade = trig.p181 > 0 ? Math.max(0.01, Math.min(1, trig.p181)) : 0.1;
        break;
      }
      case 2916: {
        targets.bulgeK = Math.max(-0.9, Math.min(2, trig.p176));
        targets.bulgeR = trig.p180 > 0 ? trig.p180 : 1;
        break;
      }
      case 2917: {
        targets.bulgeK = -Math.max(0, Math.min(0.9, Math.abs(trig.p179)));
        targets.bulgeR = trig.p512 > 0 ? trig.p512 : 512;
        break;
      }
      case 2909: {
        targets.glitchStrength = Math.max(0, Math.min(1, trig.p176));
        targets.glitchSliceH = trig.p179 > 0 ? trig.p179 : 12;
        targets.glitchMaxOff = trig.p191;
        targets.glitchColX = trig.p181;
        targets.glitchColY = trig.p182;
        targets.glitchSpeed = trig.p175 > 0 ? trig.p175 : 1;
        break;
      }
      case 2911: {
        targets.cglitchRgb = trig.p180;
        targets.cglitchStrength = trig.p176;
        targets.cglitchThick = trig.p179;
        targets.cglitchSeg = trig.p189;
        targets.cglitchLine = trig.p191;
        targets.cglitchSpeed = trig.p175 > 0 ? trig.p175 : 1;
        break;
      }
      case 2905: this._startShaderWave(trig, "wave"); return;
      case 2907: this._startShaderWave(trig, "line"); return;
      case 2910: targets.chromaX = trig.chromaX; targets.chromaY = trig.chromaY; break;
      case 2904:
        if (trig.disableAll) {
          for (const k of ["grayscale", "sepia", "invert", "hue", "blur", "chromaX", "chromaY",
            "pixelX", "pixelY", "lensStrength", "bulgeK", "radialAmt", "motionAmt", "glitchStrength",
            "cglitchRgb", "cglitchStrength", "cglitchLine", "cglitchThick"]) targets[k] = 0;
          targets.cr = 1; targets.cg = 1; targets.cb = 1; targets.br = 0; targets.bg = 0; targets.bb = 0;
          this._activeShaderWaves = [];
        }
        break;
      default:
        return;
    }
    const keys = Object.keys(targets);
    if (!keys.length) return;
    for (const key of keys) {
      const to = targets[key];
      if (this._shaderTweens) {
        for (let i = this._shaderTweens.length - 1; i >= 0; i--) {
          if (this._shaderTweens[i].key === key) this._shaderTweens.splice(i, 1);
        }
      }
      if (trig.duration <= 0) {
        fx[key] = to;
      } else {
        this._shaderTweens.push({
          key, from: fx[key], to, elapsed: 0,
          duration: trig.duration, easingType: trig.easingType, easingRate: trig.easingRate
        });
      }
    }
    fx.dirty = true;
  }
  _startShaderWave(trig, kind) {
    if (!this._shaderFx) this.resetShaderTriggers();
    const waves = this._activeShaderWaves || (this._activeShaderWaves = []);
    if (Math.max(0, trig.p176) <= 0.001) {
      for (let i = waves.length - 1; i >= 0; i--) {
        if (waves[i].kind === kind) waves.splice(i, 1);
      }
      this._shaderFx.dirty = true;
      return;
    }
    const speed = Math.max(0.05, trig.p175 > 0 ? trig.p175 : 1) * 0.6;
    const inv = trig.p184 ? -1 : 1;
    const waveW = Math.max(0.05, trig.p179 > 0 ? trig.p179 : 1) * 0.14;
    if (kind === "wave") {
      const maxSize = trig.p512 > 0 ? trig.p512 : 512;
      const life = trig.p177 > 0 ? trig.p177 : Math.max(0.3, maxSize / (speed * 100));
      waves.push({
        kind: "wave", t: 0, life, speed,
        strength: Math.max(0, trig.p176) * 0.03 * inv,
        waveW,
        fadeIn: Math.max(0.03, trig.p181 > 0 ? trig.p181 : 0.2),
        fadeOut: Math.max(0.03, trig.p182 > 0 ? trig.p182 : 0.2)
      });
    } else {
      if (waves.length > 3) waves.splice(0, waves.length - 3);
      const life = Math.max(0.2, trig.p177 > 0 ? trig.p177 : 1.4);
      let dirX = trig.p185 ? -1 : 1;
      let dirY = 0;
      if (trig.p186) { dirX = 0; dirY = trig.p185 ? -1 : 1; }
      waves.push({
        kind: "line", t: 0, life, speed,
        strength: Math.max(0, trig.p176) * 0.03 * inv,
        waveW, dirX, dirY,
        fadeIn: Math.max(0.03, trig.p181 > 0 ? trig.p181 : 0.2),
        fadeOut: Math.max(0.03, trig.p182 > 0 ? trig.p182 : 0.2)
      });
    }
    this._shaderFx.dirty = true;
  }
  stepShaderTriggers(dt) {
    const tweens = this._shaderTweens;
    const fx = this._shaderFx;
    if (!fx) return;
    const waves = this._activeShaderWaves;
    if (waves && waves.length) {
      for (let i = waves.length - 1; i >= 0; i--) {
        waves[i].t += dt;
        if (waves[i].t >= waves[i].life) waves.splice(i, 1);
      }
      fx.dirty = true;
    }
    if (!tweens || !tweens.length) return;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.elapsed += dt;
      const t = tw.duration > 0 ? Math.min(1, tw.elapsed / tw.duration) : 1;
      let e = t;
      if (typeof Easing !== "undefined" && typeof Easing.sample === "function") {
        try { e = Easing.sample(tw.easingType, tw.easingRate, t); } catch (_) { e = t; }
      }
      fx[tw.key] = tw.from + (tw.to - tw.from) * e;
      if (t >= 1) {
        fx[tw.key] = tw.to;
        tweens.splice(i, 1);
      }
    }
    fx.dirty = true;
  }
  getShaderFilter() {
    const fx = this._shaderFx;
    if (!fx) return "";
    const parts = [];
    if (fx.grayscale > 0.001) parts.push("grayscale(" + Math.min(1, fx.grayscale).toFixed(3) + ")");
    if (fx.sepia > 0.001) parts.push("sepia(" + Math.min(1, fx.sepia).toFixed(3) + ")");
    if (Math.abs(fx.hue) > 0.01) parts.push("hue-rotate(" + fx.hue.toFixed(2) + "deg)");
    if (fx.invert > 0.001) parts.push("invert(" + Math.min(1, fx.invert).toFixed(3) + ")");
    if (fx.blur > 0.01) parts.push("blur(" + fx.blur.toFixed(2) + "px)");
    const editIdentity = Math.abs(fx.cr - 1) < 0.001 && Math.abs(fx.cg - 1) < 0.001 && Math.abs(fx.cb - 1) < 0.001 &&
      Math.abs(fx.br) < 0.001 && Math.abs(fx.bg) < 0.001 && Math.abs(fx.bb) < 0.001;
    if (!editIdentity) parts.push("url(#wd-fx-editcolor)");
    if (Math.abs(fx.chromaX) > 0.01 || Math.abs(fx.chromaY) > 0.01) parts.push("url(#wd-fx-chroma)");
    const str = parts.join(" ");
    if (str !== fx.filter) fx.filter = str;
    return str;
  }
  resetGradientTriggers() {
    this._gradientTriggerIdx = 0;
    this._activeGradients = [];
    this._lastGradientPlayerY = undefined;
    this._touchGradientTriggerActivated = new Set();
  }
  getGradientBoundaryPoint(groupId) {
    const gid = parseInt(groupId ?? 0, 10);
    if (!Number.isFinite(gid) || gid <= 0) return null;
    const sprites = this._getUniqueGroupSprites(gid);
    let cx = 0, cy = 0, n = 0;
    for (const spr of sprites) {
      if (!spr || !spr.active) continue;
      const off = this._getCombinedGroupOffset(spr, this._groupOffsetScratch || (this._groupOffsetScratch = { x: 0, y: 0 }));
      cx += (spr._eeInitialWorldX !== undefined ? spr._eeInitialWorldX : (spr._eeWorldX ?? spr.x)) + off.x;
      cy += (spr._eeInitialBaseY !== undefined ? spr._eeInitialBaseY : (spr._eeBaseY ?? spr.y)) + off.y;
      n++;
    }
    if (!n) return null;
    return { x: cx / n, y: cy / n };
  }
  checkGradientTriggers(playerX, playerY) {
    const list = this._gradientTriggers;
    if (!list || !list.length) return;
    if (typeof playerY === "number" && Number.isFinite(playerY)) this._lastGradientPlayerY = playerY;
    if (!this._activeGradients) this._activeGradients = [];
    while (this._gradientTriggerIdx < list.length) {
      const trig = list[this._gradientTriggerIdx];
      if (trig.x > playerX) break;
      this._gradientTriggerIdx++;
      if (trig.spawnTriggered || trig.touchTriggered) continue;
      this._startGradientTrigger(trig);
    }
    const py = this._lastGradientPlayerY;
    if (typeof py !== "number" || !Number.isFinite(py)) return;
    const px = Number(playerX) || 0;
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    this._touchGradientTriggerActivated ||= new Set();
    for (const trig of this._nearTrigs(list, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},gradient`;
      if (this._touchGradientTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchGradientTriggerActivated.add(uid);
        this._startGradientTrigger(trig);
      }
    }
  }
  _startGradientTrigger(trig) {
    const active = this._activeGradients || (this._activeGradients = []);
    if (trig.disableAll) {
      active.length = 0;
      return;
    }
    if (trig.disable) {
      if (trig.gid > 0) {
        for (let i = active.length - 1; i >= 0; i--) {
          if (active[i].gid === trig.gid) active.splice(i, 1);
        }
      }
      return;
    }
    if (trig.color1 === trig.color2) return; // solid-shape fills are skipped so they cannot cover the level
    if (trig.gid > 0) {
      for (let i = active.length - 1; i >= 0; i--) {
        if (active[i].gid === trig.gid) active.splice(i, 1);
      }
    }
    active.push({ ...trig });
  }

  _startMoveTriggerTween(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const pos = this._getMoveTriggerPlayerPosition();
    this._activeMoveTweens.push({
      trig,
      elapsed: 0,
      prevProgress: 0,
      prevPlayerX: pos.playerX,
      prevPlayerY: pos.playerY,
      prevCameraX: pos.cameraX,
      prevCameraY: pos.cameraY,
    });
    if (!this._groupOffsets[trig.targetGroup]) {
      this._groupOffsets[trig.targetGroup] = { x: 0, y: 0 };
    }
  }

  checkMoveTriggers(playerX) {
    while (this._moveTriggerIdx < this._moveTriggers.length) {
      const trig = this._moveTriggers[this._moveTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._startMoveTriggerTween(trig);
      this._moveTriggerIdx++;
    }
  }

  checkTouchMoveTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchMoveTriggerActivated ||= new Set();

    const halfHitbox = this._getTouchTriggerHalfHitbox();

    for (const trig of this._nearTrigs(this._moveTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchMoveTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchMoveTriggerActivated.add(uid);
        this._startMoveTriggerTween(trig);
      }
    }
  }

  stepMoveTriggers(dt) {
    const dirtyGroups = this._getDirtyGroupSet();
    let i = 0;
    while (i < this._activeMoveTweens.length) {
      const anim = this._activeMoveTweens[i];
      const { trig } = anim;
      const dur = trig.duration > 0 ? trig.duration : 0;

      anim.elapsed += dt;
      const progress = dur > 0 ? Math.min(anim.elapsed / dur, 1) : 1;
      const prevProgress = anim.prevProgress;

      const curSample = Easing.sample(trig.easingType, trig.easingRate, progress);
      const prevSample = Easing.sample(trig.easingType, trig.easingRate, prevProgress);
      const amount = curSample - prevSample;

      anim.prevProgress = progress;

      const followPos = (trig.lockX || trig.lockY || trig.lockCameraX || trig.lockCameraY) ? this._getMoveTriggerPlayerPosition() : null;
      const deltaX = trig.lockX
        ? (followPos.playerX - anim.prevPlayerX)
        : (trig.lockCameraX ? (followPos.cameraX - anim.prevCameraX) : (trig.offsetX * amount));
      const deltaY = trig.lockY
        ? -(followPos.playerY - anim.prevPlayerY)
        : (trig.lockCameraY ? -(followPos.cameraY - anim.prevCameraY) : -(trig.offsetY * amount));
      if (followPos) {
        anim.prevPlayerX = followPos.playerX;
        anim.prevPlayerY = followPos.playerY;
        anim.prevCameraX = followPos.cameraX;
        anim.prevCameraY = followPos.cameraY;
      }

      if (!this._groupOffsets[trig.targetGroup]) {
        this._groupOffsets[trig.targetGroup] = { x: 0, y: 0 };
      }
      const off = this._groupOffsets[trig.targetGroup];
      off.x += deltaX;
      off.y += deltaY;
      dirtyGroups.add(trig.targetGroup);

      if (progress >= 1) {
        this._activeMoveTweens.splice(i, 1);
      } else {
        i++;
      }
    }
    this._applyGroupTransforms(dirtyGroups);
  }

  resetMoveTriggers() {
    this._moveTriggerIdx = 0;
    this._activeMoveTweens = [];
    this._touchMoveTriggerActivated = new Set();
    this._groupOffsets = {};
    this._groupRotations = {};
    this._groupScales = {};

    const seenSprites = new Set();
    for (const gid in this._groupSprites) {
      for (const spr of this._groupSprites[gid]) {
        if (!spr || seenSprites.has(spr)) continue;
        seenSprites.add(spr);
        const baseX = spr._eeInitialWorldX !== undefined ? spr._eeInitialWorldX : (spr._origWorldX ?? spr.x);
        const baseY = spr._eeInitialBaseY !== undefined ? spr._eeInitialBaseY : (spr._origBaseY ?? spr.y);
        spr._eeMoveBaseWorldX = baseX;
        spr._eeMoveBaseBaseY = baseY;
        spr._origWorldX = baseX;
        spr._origBaseY = baseY;
        spr.x = baseX + (spr._eeVisOffX || 0);
        spr.y = baseY + (spr._eeVisOffY || 0);
        spr._eeWorldX = baseX;
        spr._eeBaseY = baseY;
        if (spr._eeInitialScaleX !== undefined) {
          spr.scaleX = spr._eeInitialScaleX;
          spr.scaleY = spr._eeInitialScaleY;
        }
        this._refreshSpriteSection(spr);
      }
    }

    const seenColliders = new Set();
    for (const gid in this._groupColliders) {
      for (const col of this._groupColliders[gid]) {
        if (!col || seenColliders.has(col)) continue;
        seenColliders.add(col);
        const baseX = col._eeInitialBaseX !== undefined ? col._eeInitialBaseX : (col._origBaseX ?? col.x);
        const baseY = col._eeInitialBaseY !== undefined ? col._eeInitialBaseY : (col._origBaseY ?? col.y);
        col._eeMoveBaseX = baseX;
        col._eeMoveBaseY = baseY;
        col._origBaseX = baseX;
        col._origBaseY = baseY;
        col.x = baseX;
        col.y = baseY;
        col._baseX = baseX;
        col._baseY = baseY;
        if (col._eeInitialW !== undefined) {
          col.w = col._eeInitialW;
          col.h = col._eeInitialH;
        }
        this._refreshCollisionSection(col);
      }
    }
  }

  _startScaleTriggerTween(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const targetGroup = parseInt(trig.targetGroup ?? 0, 10);
    if (!Number.isFinite(targetGroup) || targetGroup <= 0) return;
    let state = this._groupScales[targetGroup];
    if (!state) state = this._groupScales[targetGroup] = { sx: 1, sy: 1, centerGroupId: trig.centerGroup || 0 };
    const startSx = Number.isFinite(state.sx) ? state.sx : 1;
    const startSy = Number.isFinite(state.sy) ? state.sy : 1;
    const fx = Number.isFinite(trig.scaleX) ? trig.scaleX : 1;
    const fy = Number.isFinite(trig.scaleY) ? trig.scaleY : 1;
    let targetSx, targetSy;
    if (trig.relativeScale) {
      targetSx = startSx + (fx - 1);
      targetSy = startSy + (fy - 1);
    } else {
      targetSx = startSx * fx;
      targetSy = startSy * fy;
    }
    state.centerGroupId = trig.centerGroup || state.centerGroupId || 0;
    this._activeScaleTweens.push({
      trig,
      elapsed: 0,
      prevProgress: 0,
      startSx,
      startSy,
      targetSx,
      targetSy
    });
  }

  checkScaleTriggers(playerX) {
    while (this._scaleTriggerIdx < this._scaleTriggers.length) {
      const trig = this._scaleTriggers[this._scaleTriggerIdx];
      if (trig.x > playerX) break;
      this._scaleTriggerIdx++;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._startScaleTriggerTween(trig);
    }
  }

  checkTouchScaleTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchScaleTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._scaleTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchScaleTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchScaleTriggerActivated.add(uid);
        this._startScaleTriggerTween(trig);
      }
    }
  }

  stepScaleTriggers(dt) {
    const dirtyGroups = this._getDirtyGroupSet();
    let i = 0;
    while (i < this._activeScaleTweens.length) {
      const anim = this._activeScaleTweens[i];
      const { trig } = anim;
      const targetGroup = trig.targetGroup;
      const dur = trig.duration > 0 ? trig.duration : 0;
      anim.elapsed += dt;
      const progress = dur > 0 ? Math.min(anim.elapsed / dur, 1) : 1;
      const eased = Easing.sample(trig.easingType, trig.easingRate, progress);
      const state = this._groupScales[targetGroup] || (this._groupScales[targetGroup] = { sx: 1, sy: 1, centerGroupId: trig.centerGroup || 0 });
      state.sx = anim.startSx + (anim.targetSx - anim.startSx) * eased;
      state.sy = anim.startSy + (anim.targetSy - anim.startSy) * eased;
      if (trig.centerGroup) state.centerGroupId = trig.centerGroup;
      dirtyGroups.add(targetGroup);
      if (progress >= 1) {
        this._activeScaleTweens.splice(i, 1);
      } else {
        i++;
      }
    }
    this._applyGroupTransforms(dirtyGroups);
  }

  resetScaleTriggers() {
    this._scaleTriggerIdx = 0;
    this._activeScaleTweens = [];
    this._touchScaleTriggerActivated = new Set();
    this._groupScales = {};
  }

  resetOptionsTriggers() {
    this._optionsTriggerIdx = 0;
    this._touchOptionsTriggerActivated = new Set();
    this.player1ControlsDisabled = false;
    this.player2ControlsDisabled = false;
  }

  resetBgTriggers() {
    this._bgTriggerIdx = 0;
    this._touchBgTriggerActivated = new Set();
    this.pendingBgId = null;
  }

  _executeOptionsTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    if (trig.p1) this.player1ControlsDisabled = trig.p1 < 0;
    if (trig.p2) this.player2ControlsDisabled = trig.p2 < 0;
  }

  checkOptionsTriggers(playerX) {
    while (this._optionsTriggerIdx < this._optionsTriggers.length) {
      const trig = this._optionsTriggers[this._optionsTriggerIdx];
      if (trig.x > playerX) break;
      this._optionsTriggerIdx++;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeOptionsTrigger(trig);
    }
  }

  checkTouchOptionsTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchOptionsTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._optionsTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y}`;
      if (this._touchOptionsTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchOptionsTriggerActivated.add(uid);
        this._executeOptionsTrigger(trig);
      }
    }
  }

  checkBgTriggers(playerX) {
    while (this._bgTriggerIdx < this._bgTriggers.length) {
      const trig = this._bgTriggers[this._bgTriggerIdx];
      if (trig.x > playerX) break;
      this._bgTriggerIdx++;
      if (!trig.touchTriggered && !trig.spawnTriggered && trig.bgId > 0) this.pendingBgId = trig.bgId;
    }
  }

  checkTouchBgTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchBgTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._bgTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.bgId}`;
      if (this._touchBgTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchBgTriggerActivated.add(uid);
        if (trig.bgId > 0) this.pendingBgId = trig.bgId;
      }
    }
  }

  applyForceToState(state, playerWorldX, verticalDelta) {
    if (!state || state.isDead || !this._forceBlocks || !this._forceBlocks.length) return;
    const px = Number(playerWorldX) || 0;
    const py = Number(state.y) || 0;
    const dtScale = Number(verticalDelta) || 0;
    if (!(dtScale > 0)) return;
    const playerHalf = state.isMini ? 18 : 30;
    for (let i = 0; i < this._forceBlocks.length; i++) {
      const fb = this._forceBlocks[i];
      if (!fb || !fb.force) continue;
      if (fb.circle) {
        const radius = fb.radius || 30;
        if (Math.abs(px - fb.x) > radius + 40) continue;
        const dx = px - fb.x;
        const dy = py - fb.worldY;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;
        let dirX = dist > 0.001 ? dx / dist : 0;
        let dirY = dist > 0.001 ? dy / dist : 1;
        const rotNorm = ((Number(fb.rotation) || 0) % 360 + 360) % 360;
        if (rotNorm >= 90 && rotNorm <= 270) { dirX = -dirX; dirY = -dirY; }
        let strength = fb.force;
        if (fb.range) strength *= Math.max(0.1, 1 - 0.5 * (dist / radius));
        if (fb.maxForce > 0) strength = Math.min(strength, fb.maxForce);
        if (fb.minForce > 0 && strength < fb.minForce) strength = fb.minForce;
        state.yVelocity += dirY * strength * dtScale;
      } else {
        const halfW = 30 * (fb.scaleX || 1) + playerHalf;
        const halfH = 30 * (fb.scaleY || 1) + playerHalf;
        if (Math.abs(px - fb.x) > halfW || Math.abs(py - fb.worldY) > halfH) continue;
        const rad = (Number(fb.rotation) || 0) * Math.PI / 180;
        let dirX = Math.sin(rad);
        let dirY = Math.cos(rad);
        if (fb.flipX) dirX = -dirX;
        if (fb.flipY) dirY = -dirY;
        let strength = fb.force;
        if (fb.maxForce > 0) strength = Math.min(strength, fb.maxForce);
        if (fb.minForce > 0 && Math.abs(strength) < fb.minForce) strength = Math.sign(strength) * fb.minForce;
        state.yVelocity += dirY * strength * dtScale;
      }
      if (state.yVelocity > 40) state.yVelocity = 40;
      else if (state.yVelocity < -40) state.yVelocity = -40;
    }
  }

  _startAlphaTriggerTween(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const currentOpacity = this._groupOpacity[trig.targetGroup] ?? 1;
    this._activeAlphaTweens.push({
      trig,
      elapsed: 0,
      startOpacity: currentOpacity,
    });
  }

  _startRotateTriggerTween(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const totalDeg = trig.degrees + (trig.times360 * 360);
    this._activeRotateTweens.push({
      trig,
      elapsed: 0,
      prevProgress: 0,
      totalRad: totalDeg * Math.PI / 180,
    });
  }

  _screenYToCollisionY(screenY) {
    if (typeof b === "function") return b(screenY);
    return 460 - (Number(screenY) || 0);
  }


  _applyRotateTriggerColliderDelta(col, deltaRot, centerX = null, centerY = null, lockRotation = false) {
    if (!col) return;
    const hasCenter = Number.isFinite(centerX) && Number.isFinite(centerY);
    if (hasCenter) {
      const collisionCenterX = Number(centerX) || 0;
      const collisionCenterY = this._screenYToCollisionY(Number(centerY) || 0);
      const dx = col.x - collisionCenterX;
      const dy = col.y - collisionCenterY;
      const collisionDelta = -deltaRot;
      const cosD = Math.cos(collisionDelta);
      const sinD = Math.sin(collisionDelta);
      col.x = collisionCenterX + dx * cosD - dy * sinD;
      col.y = collisionCenterY + dx * sinD + dy * cosD;
      col._baseX = col.x;
      col._baseY = col.y;
      this._syncColliderMoveBaseFromCurrent(col);
    }
    if (!lockRotation) {
      const deltaDeg = deltaRot * 180 / Math.PI;
      col.rotationDegrees = (Number(col.rotationDegrees) || 0) + deltaDeg;
      col._baseRotationDegrees = col.rotationDegrees;
      if (col._origRotationDegrees !== undefined) col._origRotationDegrees = col.rotationDegrees;
    }
    this._refreshCollisionSection(col);
  }

  _startPulseTrigger(trig) {
    if (window.enableLDM) return;
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const pulseCm = this._scene && this._scene._colorManager;
    if (trig.targetType === 0 && trig.targetChannel > 0 && pulseCm && typeof pulseCm.startPulse === "function") {
      pulseCm.startPulse(trig.targetChannel, trig);
      return;
    }
    const totalDur = trig.fadeIn + trig.hold + trig.fadeOut;
    this._activePulses.push({ trig, elapsed: 0, totalDuration: totalDur > 0 ? totalDur : 0.01 });
  }

  _queueSpawnTrigger(trig) {
    if (!trig || this._isTriggerStopped(trig) || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const targetGroup = parseInt(trig.targetGroup ?? 0, 10);
    if (!Number.isFinite(targetGroup) || targetGroup <= 0) return;
    const baseDelay = Math.max(0, Number(trig.delay) || 0);
    const randomDelay = Math.max(0, Number(trig.randomDelay) || 0);
    const randomizedDelay = randomDelay > 0
      ? Math.max(0, baseDelay + ((Math.random() * 2) - 1) * randomDelay)
      : baseDelay;
    for (const pending of this._activeSpawnDelays) {
      if (pending.targetGroup === targetGroup && Math.abs((pending.delay - pending.elapsed) - randomizedDelay) < 1e-6) return;
    }
    this._activeSpawnDelays.push({
      targetGroup,
      delay: randomizedDelay,
      elapsed: 0,
      sourceGroups: Array.isArray(trig.groups) ? trig.groups.slice() : []
    });
  }

  checkSpawnTriggers(playerX) {
    while (this._spawnTriggerIdx < this._spawnTriggers.length) {
      const trig = this._spawnTriggers[this._spawnTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._queueSpawnTrigger(trig);
      this._spawnTriggerIdx++;
    }
  }

  _getStoppedGroupScope(targetGroup) {
    const scope = new Set([targetGroup]);
    for (const key of Object.keys(this)) {
      if (!key.endsWith("Triggers")) continue;
      const list = this[key];
      if (!Array.isArray(list)) continue;
      for (const trig of list) {
        if (!trig || !this._triggerHasGroup(trig, targetGroup)) continue;
        for (const gid of trig.groups || []) scope.add(gid);
      }
    }
    return scope;
  }

  _resumeStoppedGroupOnSpawn(groupId) {
    const stopped = this._stoppedTriggerGroups;
    if (!stopped || !stopped.size) return;
    const scopes = this._stoppedGroupScopes;
    for (const stoppedGroup of Array.from(stopped)) {
      const scope = scopes?.get(stoppedGroup);
      if (stoppedGroup !== groupId && !(scope && scope.has(groupId))) continue;
      stopped.delete(stoppedGroup);
      scopes?.delete(stoppedGroup);
    }
  }

  _activateSpawnedGroup(groupId, colorManager) {
    const targetGroup = parseInt(groupId ?? 0, 10);
    if (!Number.isFinite(targetGroup) || targetGroup <= 0) return;
    this._resumeStoppedGroupOnSpawn(targetGroup);
    this._startWaitingAnimations(targetGroup);

    const spawnMatches = (list) => (Array.isArray(list) ? list : [])
      .filter(trig => trig && trig.spawnTriggered && this._triggerHasGroup(trig, targetGroup) && !this._isTriggerStopped(trig) && !this._isTriggerToggledOff(trig) && this._isTriggerSaveObjectLive(trig.uid));

    for (const trig of spawnMatches(this._colorTriggers)) {
      if (colorManager && typeof colorManager.triggerColor === "function") {
        colorManager.triggerColor(trig.index, trig.color, trig.duration, trig.copy, trig.opacity);
      }
      this.setChannelBlending(trig.index, !!trig.blending);
    }
    for (const trig of spawnMatches(this._enterEffectTriggers)) {
      this._activeEnterEffect = trig.effect;
      this._activeExitEffect = trig.effect;
    }
    for (const trig of spawnMatches(this._customEnterTriggers)) this._executeCustomEnterEffect(trig);
    for (const trig of spawnMatches(this._areaTriggers || [])) this._executeAreaTrigger(trig);
    for (const trig of spawnMatches(this._moveTriggers)) this._startMoveTriggerTween(trig);
    for (const trig of spawnMatches(this._alphaTriggers)) this._startAlphaTriggerTween(trig);
    for (const trig of spawnMatches(this._rotateTriggers)) this._startRotateTriggerTween(trig);
    for (const trig of spawnMatches(this._scaleTriggers || [])) this._startScaleTriggerTween(trig);
    for (const trig of spawnMatches(this._keyframeTriggers || [])) this._executeKeyframeTrigger(trig);
    for (const trig of spawnMatches(this._stopTriggers)) this._executeStopTrigger(trig);
    for (const trig of spawnMatches(this._followPlayerYTriggers)) this._startFollowPlayerYTween(trig);
    for (const trig of spawnMatches(this._followTriggers)) this._startFollowTriggerTween(trig);
    for (const trig of spawnMatches(this._toggleTriggers)) this._executeToggleTrigger(trig);
    for (const trig of spawnMatches(this._animationTriggers)) this._executeAnimationTrigger(trig);
    for (const trig of spawnMatches(this._shakeTriggers)) this._executeShakeTrigger(trig);
    for (const trig of spawnMatches(this._playerVisTriggers)) this.playerHidden = trig.hide;
    for (const trig of spawnMatches(this._pulseTriggers)) this._startPulseTrigger(trig);
    for (const trig of spawnMatches(this._timeWarpTriggers)) this._executeTimeWarpTrigger(trig);
    for (const trig of spawnMatches(this._spawnTriggers)) this._queueSpawnTrigger(trig);
    for (const trig of spawnMatches(this._onDeathTriggers)) this._armOnDeathTrigger(trig);
    for (const trig of spawnMatches(this._touchTriggers)) this._armTouchTrigger(trig);
    for (const trig of spawnMatches(this._itemPersistTriggers)) this._executeItemPersistTrigger(trig, colorManager);
    for (const trig of spawnMatches(this._itemEditTriggers)) this._executeItemEditTrigger(trig, colorManager);
    for (const trig of spawnMatches(this._itemCompareTriggers)) this._executeItemCompareTrigger(trig, colorManager);
    for (const trig of spawnMatches(this._pickupTriggers)) this._executePickupTrigger(trig, colorManager);
    for (const trig of spawnMatches(this._countTriggers)) this._armCountTrigger(trig, colorManager);
    for (const trig of spawnMatches(this._instantCountTriggers)) this._executeInstantCountTrigger(trig, colorManager);
    for (const trig of spawnMatches(this._collisionTriggers)) this._armCollisionTrigger(trig);
    for (const trig of spawnMatches(this._randomTriggers || [])) this._executeRandomTrigger(trig, colorManager);
    for (const trig of spawnMatches(this._offsetTriggers || [])) this._executeOffsetTrigger(trig);
    for (const trig of spawnMatches(this._endTriggers || [])) this._executeEndTrigger(trig);
  }

  checkTouchSpawnTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchSpawnTriggerActivated ||= new Set();

    const halfHitbox = this._getTouchTriggerHalfHitbox();

    for (const trig of this._nearTrigs(this._spawnTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchSpawnTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchSpawnTriggerActivated.add(uid);
        this._queueSpawnTrigger(trig);
      }
    }
  }

  stepSpawnTriggers(dt, colorManager) {
    const pending = this._activeSpawnDelays;
    if (!pending || !pending.length) return;
    const due = [];
    const waiting = [];
    for (let i = 0; i < pending.length; i++) {
      const item = pending[i];
      item.elapsed += dt;
      if (item.elapsed >= item.delay) due.push(item);
      else waiting.push(item);
    }
    if (!due.length) return;
    pending.length = 0;
    for (let i = 0; i < waiting.length; i++) pending.push(waiting[i]);
    for (let i = 0; i < due.length; i++) {
      this._activateSpawnedGroup(due[i].targetGroup, colorManager);
    }
  }

  resetSpawnTriggers() {
    this._spawnTriggerIdx = 0;
    this._activeSpawnDelays = [];
    this._touchSpawnTriggerActivated = new Set();
  }

  _getKeyframePreviewGroup(points) {
    const list = Array.isArray(points) ? points : [];
    const preview = list.find(point => point.previewArt && point.groupId > 0) || list.find(point => point.groupId > 0);
    return preview ? preview.groupId : 0;
  }

  _getKeyframeAnimationRuns(animationGroup) {
    const gid = parseInt(animationGroup ?? 0, 10);
    if (!Number.isFinite(gid) || gid <= 0) return [];
    const points = this._keyframePoints || [];
    const members = points.filter(point => point && this._triggerHasGroup(point, gid));
    if (!members.length) return [];
    const runs = [];
    const seen = new Set();
    for (const member of members) {
      const animationId = Number.isFinite(Number(member.animId)) ? Number(member.animId) : 0;
      if (seen.has(animationId)) continue;
      seen.add(animationId);
      const groupPoints = points
        .filter(point => point && (Number.isFinite(Number(point.animId)) ? Number(point.animId) : 0) === animationId)
        .slice()
        .sort((a, b) => (Number(a.orderIndex) - Number(b.orderIndex)) || ((Number(a.uid) || 0) - (Number(b.uid) || 0)));
      if (!groupPoints.length) continue;
      runs.push({
        animationId,
        points: groupPoints,
        fallbackTarget: member.groupId > 0 ? member.groupId : this._getKeyframePreviewGroup(groupPoints)
      });
    }
    return runs;
  }

  _getKeyframeAnimationPoints(animationGroup) {
    return this._getKeyframeAnimationRuns(animationGroup)[0]?.points || [];
  }

  _getKeyframeTargetGroup(trig, points = null) {
    const explicit = parseInt(trig?.targetGroup ?? 0, 10) || 0;
    if (explicit > 0) return explicit;
    const list = Array.isArray(points) && points.length ? points : this._getKeyframeAnimationPoints(trig?.animationGroup);
    return this._getKeyframePreviewGroup(list);
  }

  _buildNaturalCubicSpline(xs, ys) {
    const n = xs.length;
    if (n < 3 || ys.length !== n) return null;
    const lower = new Array(n).fill(0), diag = new Array(n).fill(0), upper = new Array(n).fill(0), rhs = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      lower[i] = (xs[i] - xs[i - 1]) / 3;
      diag[i] = (xs[i + 1] - xs[i - 1]) * 2 / 3;
      upper[i] = (xs[i + 1] - xs[i]) / 3;
      rhs[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) - (ys[i] - ys[i - 1]) / (xs[i] - xs[i - 1]);
    }
    diag[0] = 2; upper[0] = 0; rhs[0] = 0;
    diag[n - 1] = 2; lower[n - 1] = 0; rhs[n - 1] = 0;
    const saved = new Array(n);
    for (let i = 0; i < n; i++) {
      saved[i] = 1 / diag[i];
      if (i > 0) lower[i] *= saved[i];
      if (i + 1 < n) upper[i] *= saved[i];
      diag[i] = 1;
    }
    for (let k = 0; k < n - 1; k++) {
      const i = k + 1;
      const f = -lower[i] / diag[k];
      lower[i] = -f;
      diag[i] = f * upper[k] + diag[i];
    }
    const yv = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const sum = i > 0 ? lower[i] * yv[i - 1] : 0;
      yv[i] = rhs[i] * saved[i] - sum;
    }
    const c = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      const sum = i + 1 < n ? upper[i] * c[i + 1] : 0;
      c[i] = (yv[i] - sum) / diag[i];
    }
    const b = new Array(n).fill(0), d = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) {
      const h = xs[i + 1] - xs[i];
      d[i] = (c[i + 1] - c[i]) / (3 * h);
      const slope = (ys[i + 1] - ys[i]) / h;
      b[i] = (c[i] * 2 + c[i + 1]) * (-1 / 3) * h + slope;
    }
    {
      const h = xs[n - 1] - xs[n - 2];
      d[n - 1] = 0;
      b[n - 1] = b[n - 2] + (h * (d[n - 2] * 3) + h * (c[n - 2] + c[n - 2])) * h;
    }
    const c0 = c[0];
    return {
      at(x) {
        let lo = 0, hi = n;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (xs[mid] <= x) lo = mid + 1;
          else hi = mid;
        }
        let idx = lo - 1;
        if (idx < 0) idx = 0;
        const h = x - xs[idx];
        if (x < xs[0]) return (c0 * h + b[0]) * h + ys[0];
        if (xs[n - 1] < x) return (c[n - 1] * h + b[n - 1]) * h + ys[n - 1];
        return ((d[idx] * h + c[idx]) * h + b[idx]) * h + ys[idx];
      }
    };
  }

  _normalizeKeyframePoint(point) {
    const rawSx = Math.abs(Number(point?.scaleX) || 0) > 1e-9 ? Number(point.scaleX) : 1;
    const rawSy = Math.abs(Number(point?.scaleY) || 0) > 1e-9 ? Number(point.scaleY) : 1;
    let sx = rawSx, sy = rawSy;
    let rot = Number(point?.rotation) || 0;
    if (sx < 0 && sy < 0) {
      rot += rot <= 0 ? 180 : -180;
      sx = -sx;
      sy = -sy;
    }
    return { ...point, rotation: rot, scaleX: sx, scaleY: sy };
  }

  _keyframeRotationDelta(fromRot, toRot, toPoint, directionPoint = toPoint) {
    const rev = (Number(toPoint?.x360) || 0) * 360;
    let d = (Number(toRot) || 0) - (Number(fromRot) || 0) + rev;
    const turn = d - rev;
    const dir = Number(directionPoint?.cwCcw) || 0;
    if (turn > 180 || (turn > 0 && dir === 2)) d -= 360;
    else if (turn < -180 || (turn < 0 && dir === 1)) d += 360;
    return d;
  }

  _buildKeyframeTimeline(rawPoints, trig) {
    const n = Array.isArray(rawPoints) ? rawPoints.length : 0;
    const list = (Array.isArray(rawPoints) ? rawPoints : []).map(point => this._normalizeKeyframePoint(point));
    const rawTimeMod = Number(trig?.timeMod);
    const timeMod = Math.max(0.0001, Number.isFinite(rawTimeMod) ? rawTimeMod : 0);
    const posXMod = Number.isFinite(Number(trig?.posXMod)) ? Number(trig.posXMod) : 0;
    let posYMod = Number.isFinite(Number(trig?.posYMod)) ? Number(trig.posYMod) : 0;
    if (posYMod === 0) posYMod = posXMod;
    const rotationMod = Number.isFinite(Number(trig?.rotationMod)) ? Number(trig.rotationMod) : 0;
    const scaleXMod = Number.isFinite(Number(trig?.scaleXMod)) ? Number(trig.scaleXMod) : 0;
    let scaleYMod = Number.isFinite(Number(trig?.scaleYMod)) ? Number(trig.scaleYMod) : 0;
    if (scaleYMod === 0) scaleYMod = scaleXMod;
    const first = n ? list[0] : null;
    const firstScaleX = first && Math.abs(Number(first.scaleX) || 0) > 1e-9 ? Number(first.scaleX) : 1;
    const firstScaleY = first && Math.abs(Number(first.scaleY) || 0) > 1e-9 ? Number(first.scaleY) : 1;
    const baseRot = Number(first?.rotation) || 0;
    const adjRot = list.map(point => baseRot + rotationMod * ((Number(point.rotation) || 0) - baseRot));
    const rotCum = [0];
    for (let i = 1; i < n; i++) {
      rotCum[i] = rotCum[i - 1] + this._keyframeRotationDelta(adjRot[i - 1], adjRot[i], list[i]);
    }
    const closingLoop = n > 1 && !!list[n - 1].closeLoop;
    let closeRotEnd = rotCum[n - 1] || 0;
    if (closingLoop && n > 1) {
      closeRotEnd += this._keyframeRotationDelta(adjRot[n - 1], adjRot[0], list[0]);
    }
    const scaleRatioX = [];
    const scaleRatioY = [];
    for (let i = 0; i < n; i++) {
      const sx = Number(list[i].scaleX) || 1;
      const sy = Number(list[i].scaleY) || 1;
      scaleRatioX[i] = 1 + scaleXMod * (sx / firstScaleX - 1);
      scaleRatioY[i] = 1 + scaleYMod * (sy / firstScaleY - 1);
    }

    const spans = [];
    let i = 0;
    while (i < n - 1) {
      const src = list[i];
      const mode = Number(src.timeMode) | 0;
      let nextMain = i + 1;
      while (nextMain < n - 1 && list[nextMain].refOnly) nextMain++;
      const segments = [];
      let totalWeight = 0;
      for (let k = i; k < nextMain; k++) {
        let weight = 1;
        if (mode === 2) {
          const dx = (Number(list[k + 1].x) || 0) - (Number(list[k].x) || 0);
          const dy = (Number(list[k + 1].baseY) || 0) - (Number(list[k].baseY) || 0);
          const len = Math.hypot(dx, dy);
          if (len > 1e-9) weight = len;
        }
        segments.push({ fromIdx: k, toIdx: k + 1, weight });
        totalWeight += weight;
      }
      if (!(totalWeight > 0)) totalWeight = segments.length || 1;
      let duration = 0;
      if (mode === 0) {
        for (let k = i; k < nextMain; k++) duration += Math.max(0, Number(list[k].duration) || 0) * timeMod;
      } else {
        duration = Math.max(0, Number(src.duration) || 0) * timeMod;
      }
      spans.push({
        startIdx: i,
        endIdx: nextMain,
        duration,
        easingType: src.easingType || 0,
        easingRate: src.easingRate > 0 ? src.easingRate : 2,
        segments,
        totalWeight,
        closing: false
      });
      i = nextMain;
    }
    if (closingLoop) {
      const last = list[n - 1];
      spans.push({
        startIdx: n - 1,
        endIdx: 0,
        duration: Math.max(0, Number(last.duration) || 0) * timeMod,
        easingType: last.easingType || 0,
        easingRate: last.easingRate > 0 ? last.easingRate : 2,
        segments: [{ fromIdx: n - 1, toIdx: 0, weight: 1 }],
        totalWeight: 1,
        closing: true
      });
    }
    let totalDuration = 0;
    for (const span of spans) totalDuration += span.duration;

    const keyDur = new Array(Math.max(0, n - 1)).fill(0);
    for (const span of spans) {
      if (span.closing) continue;
      for (const seg of span.segments) {
        const k = seg.fromIdx;
        if (k < 0 || k >= n - 1) continue;
        const mode = Number(list[k]?.timeMode) | 0;
        const ownSpanMode = Number(list[span.startIdx]?.timeMode) | 0;
        const useWeights = ownSpanMode !== 0;
        keyDur[k] = useWeights ? span.duration * ((Number(seg.weight) || 0) / (span.totalWeight || 1)) : Math.max(0, Number(list[k].duration) || 0) * timeMod;
        if (!Number.isFinite(keyDur[k])) keyDur[k] = 0;
      }
    }

    const curveFlags = list.map(point => !!point?.curve);
    for (let k = 1; k < n; k++) {
      const prev = list[k - 1], cur = list[k];
      if ((Number(prev.x) || 0) === (Number(cur.x) || 0) && (Number(prev.baseY) || 0) === (Number(cur.baseY) || 0)) curveFlags[k - 1] = false;
    }
    const curveBySegment = new Array(Math.max(0, n - 1)).fill(null);
    let curveRun = [];
    for (let k = 0; k < n; k++) {
      if (k < n - 1 && curveFlags[k]) {
        curveRun.push(k);
        continue;
      }
      if (!curveRun.length) continue;
      if (curveRun.length < 2) {
        for (const c of curveRun) curveFlags[c] = false;
        curveRun = [];
        continue;
      }
      curveRun.push(k);
      const m = curveRun.length;
      const times = [0], xs = [0], ys = [0];
      for (let r = 1; r < m; r++) {
        const key = curveRun[r], prevKey = curveRun[r - 1];
        xs[r] = xs[r - 1] + ((Number(list[key].x) || 0) - (Number(list[prevKey].x) || 0));
        ys[r] = ys[r - 1] + ((Number(list[key].baseY) || 0) - (Number(list[prevKey].baseY) || 0));
        times[r] = times[r - 1] + Math.max(1e-5, Number(keyDur[prevKey]) || 0);
      }
      const splineX = this._buildNaturalCubicSpline(times, xs);
      const splineY = this._buildNaturalCubicSpline(times, ys);
      if (splineX && splineY) {
        const curve = { startIdx: curveRun[0], endIdx: curveRun[m - 1], times, splineX, splineY, length: times[m - 1] };
        for (let r = 0; r < m - 1; r++) {
          const segIdx = curveRun[r];
          if (segIdx >= 0 && segIdx < curveBySegment.length) curveBySegment[segIdx] = { curve, rel: r };
        }
      }
      curveRun = [];
    }
    const spawnPoints = [];
    for (let k = 0; k < n; k++) {
      const spawnGroup = parseInt(list[k]?.spawnGroup ?? 0, 10) || 0;
      if (spawnGroup > 0) spawnPoints.push({ idx: k, point: list[k], spawnGroup, threshold: list[k].prox ? 0.95 : 1 });
    }
    return { points: list, spans, totalDuration, loop: closingLoop, rotCum, closeRotEnd, scaleRatioX, scaleRatioY, posXMod, posYMod, rotationMod, curveBySegment, spawnPoints };
  }

  _sampleKeyframePosition(timeline, segment, u) {
    const points = timeline.points;
    const fromIdx = segment.fromIdx;
    const toIdx = segment.toIdx;
    const a = points[fromIdx];
    const b = points[toIdx];
    const t = Math.max(0, Math.min(1, u));
    const curveInfo = !segment.closing ? timeline.curveBySegment?.[fromIdx] : null;
    if (curveInfo) {
      const { curve, rel } = curveInfo;
      const s = curve.times[rel] + (curve.times[rel + 1] - curve.times[rel]) * t;
      const startPoint = points[curve.startIdx];
      return {
        x: (Number(startPoint.x) || 0) + curve.splineX.at(s),
        y: (Number(startPoint.baseY) || 0) + curve.splineY.at(s)
      };
    }
    const ax = Number(a.x) || 0, ay = Number(a.baseY) || 0;
    const bx = Number(b.x) || 0, by = Number(b.baseY) || 0;
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
  }

  _sampleKeyframeTimeline(timeline, elapsed) {
    const points = timeline?.points || [];
    if (!points.length) {
      return { dx: 0, dy: 0, rotationRad: 0, scaleX: 1, scaleY: 1, fromIdx: 0, toIdx: 0, segU: 0, closing: false };
    }
    const first = points[0];
    const firstX = Number(first.x) || 0;
    const firstY = Number(first.baseY) || 0;
    const spans = timeline.spans || [];
    if (!spans.length) {
      return { dx: 0, dy: 0, rotationRad: 0, scaleX: 1, scaleY: 1, fromIdx: 0, toIdx: 0, segU: 0, closing: false };
    }
    const total = timeline.totalDuration || 0;
    let t = Number(elapsed) || 0;
    if (total > 0) {
      if (timeline.loop) t = ((t % total) + total) % total;
      else t = Math.max(0, Math.min(total, t));
    } else {
      t = 0;
    }
    let span = spans[spans.length - 1];
    let spanStart = 0;
    let acc = 0;
    for (let i = 0; i < spans.length; i++) {
      const dur = Math.max(0, Number(spans[i].duration) || 0);
      if (t < acc + dur - 1e-9 || i === spans.length - 1) {
        span = spans[i];
        spanStart = acc;
        break;
      }
      acc += dur;
    }
    let u = span.duration > 0 ? (t - spanStart) / span.duration : 1;
    if (!timeline.loop && total <= 0) u = 1;
    u = Math.max(0, Math.min(1, u));
    const eased = Easing.sample(span.easingType || 0, span.easingRate > 0 ? span.easingRate : 2, u);
    const segments = span.segments || [];
    let segment = segments[segments.length - 1] || { fromIdx: 0, toIdx: 0, weight: 1 };
    let segU = Math.max(0, Math.min(1, eased));
    if (segments.length > 1) {
      const target = eased * (span.totalWeight || segments.length);
      let weightAcc = 0;
      segU = 1;
      for (let s = 0; s < segments.length; s++) {
        const w = Math.max(0, Number(segments[s].weight) || 0);
        if (target <= weightAcc + w + 1e-9 || s === segments.length - 1) {
          segment = segments[s];
          segU = w > 0 ? (target - weightAcc) / w : 1;
          break;
        }
        weightAcc += w;
      }
      segU = Math.max(0, Math.min(1, segU));
    }
    const pos = this._sampleKeyframePosition(timeline, segment, segU);
    const fromIdx = Number(segment.fromIdx) || 0;
    const toIdx = Number(segment.toIdx) || 0;
    let rotFrom, rotTo;
    if (segment.closing) {
      rotFrom = timeline.rotCum[points.length - 1] || 0;
      rotTo = timeline.closeRotEnd ?? rotFrom;
    } else {
      rotFrom = timeline.rotCum[fromIdx] || 0;
      rotTo = timeline.rotCum[toIdx] || 0;
      if (toIdx === 0) rotTo = timeline.closeRotEnd ?? rotTo;
    }
    const rotationDeg = rotFrom + (rotTo - rotFrom) * segU;
    const sxFrom = timeline.scaleRatioX[fromIdx] ?? 1;
    const sxTo = timeline.scaleRatioX[toIdx] ?? 1;
    const syFrom = timeline.scaleRatioY[fromIdx] ?? 1;
    const syTo = timeline.scaleRatioY[toIdx] ?? 1;
    return {
      dx: (pos.x - firstX) * timeline.posXMod,
      dy: (pos.y - firstY) * timeline.posYMod,
      rotationRad: rotationDeg * Math.PI / 180,
      scaleX: sxFrom + (sxTo - sxFrom) * segU,
      scaleY: syFrom + (syTo - syFrom) * segU,
      fromIdx, toIdx, segU, closing: !!segment.closing
    };
  }

  _executeKeyframeTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    const runs = this._getKeyframeAnimationRuns(trig.animationGroup);
    if (!runs.length) return;
    const explicitTarget = parseInt(trig.targetGroup ?? 0, 10) || 0;
    this._activeKeyframeAnimations ||= [];
    for (const run of runs) {
      const points = run.points;
      const targetGroup = explicitTarget > 0 ? explicitTarget : (run.fallbackTarget > 0 ? run.fallbackTarget : this._getKeyframePreviewGroup(points));
      if (!Number.isFinite(targetGroup) || targetGroup <= 0) continue;
      for (let i = this._activeKeyframeAnimations.length - 1; i >= 0; i--) {
        const existing = this._activeKeyframeAnimations[i];
        if (existing?.targetGroup === targetGroup && existing?.animationId === run.animationId) this._activeKeyframeAnimations.splice(i, 1);
      }
      this._activeKeyframeAnimations.push({
        trig,
        animationGroup: parseInt(trig.animationGroup ?? 0, 10) || 0,
        animationId: run.animationId,
        targetGroup,
        parentGroup: Math.max(0, parseInt(trig.parentGroup ?? 0, 10) || 0),
        timeline: this._buildKeyframeTimeline(points, trig),
        elapsed: 0,
        done: false,
        pose: null,
        spawned: new Set()
      });
    }
    this._keyframeAnimationsSettled = false;
  }

  checkKeyframeTriggers(playerX) {
    while (this._keyframeTriggerIdx < this._keyframeTriggers.length) {
      const trig = this._keyframeTriggers[this._keyframeTriggerIdx];
      if (trig.x > playerX) break;
      this._keyframeTriggerIdx++;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeKeyframeTrigger(trig);
    }
  }

  checkTouchKeyframeTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchKeyframeTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._keyframeTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.animationGroup}`;
      if (this._touchKeyframeTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchKeyframeTriggerActivated.add(uid);
        this._executeKeyframeTrigger(trig);
      }
    }
  }

  stepKeyframeAnimations(dt) {
    const active = this._activeKeyframeAnimations;
    if (!Array.isArray(active) || !active.length) return;
    if (this._keyframeAnimationsSettled) return;
    const prevTransforms = this._groupKeyframeTransforms || {};
    const nextTransforms = {};
    let changed = false;
    let allDone = true;
    for (const anim of active) {
      const timeline = anim.timeline;
      if (!anim.done) {
        const total = timeline?.totalDuration || 0;
        if (total <= 0) {
          anim.elapsed = 0;
          if (!timeline?.loop) anim.done = true;
        } else if (timeline.loop) {
          anim.elapsed += dt;
        } else {
          anim.elapsed = Math.min(total, anim.elapsed + dt);
          if (anim.elapsed >= total - 1e-9) {
            anim.elapsed = total;
            anim.done = true;
          }
        }
        const pose = this._sampleKeyframeTimeline(timeline, anim.elapsed);
        anim.pose = pose;
        const spawnPoints = timeline.spawnPoints || [];
        for (const marker of spawnPoints) {
          const k = marker.idx;
          if (anim.spawned.has(k)) continue;
          if (k === 0) {
            anim.spawned.add(0);
            this._queueSpawnTrigger({ uid: anim.trig?.uid, targetGroup: marker.spawnGroup, delay: marker.point.spawnDelay || 0, randomDelay: 0 });
            continue;
          }
          let reached = false;
          if (pose.closing) reached = true;
          else if (pose.fromIdx >= k) reached = true;
          else if (pose.toIdx === k) reached = pose.segU >= marker.threshold - 1e-9;
          if (reached) {
            anim.spawned.add(k);
            this._queueSpawnTrigger({ uid: anim.trig?.uid, targetGroup: marker.spawnGroup, delay: marker.point.spawnDelay || 0, randomDelay: 0 });
          }
        }
        changed = true;
      }
      if (!anim.done) allDone = false;
      const pose = anim.pose || this._sampleKeyframeTimeline(anim.timeline, anim.elapsed);
      const gid = anim.targetGroup;
      const out = {
        dx: pose.dx || 0,
        dy: pose.dy || 0,
        rotationRad: pose.rotationRad || 0,
        scaleX: Number.isFinite(pose.scaleX) ? pose.scaleX : 1,
        scaleY: Number.isFinite(pose.scaleY) ? pose.scaleY : 1,
        centerGroupId: anim.parentGroup || 0
      };
      const existing = nextTransforms[gid];
      if (!existing) nextTransforms[gid] = out;
      else {
        existing.dx += out.dx;
        existing.dy += out.dy;
        existing.rotationRad += out.rotationRad;
        existing.scaleX *= out.scaleX;
        existing.scaleY *= out.scaleY;
        if (!existing.centerGroupId && out.centerGroupId) existing.centerGroupId = out.centerGroupId;
      }
    }
    for (const key in prevTransforms) {
      if (!nextTransforms[key]) changed = true;
    }
    if (!changed) {
      if (allDone) this._keyframeAnimationsSettled = true;
      return;
    }
    const dirtyGroups = this._getDirtyGroupSet();
    for (const key in prevTransforms) {
      if (!nextTransforms[key]) dirtyGroups.add(Number(key));
    }
    for (const key in nextTransforms) dirtyGroups.add(Number(key));
    this._groupKeyframeTransforms = nextTransforms;
    this._applyGroupTransforms(dirtyGroups);
    if (allDone) this._keyframeAnimationsSettled = true;
  }

  resetKeyframeTriggers() {
    const dirtyTargets = new Set();
    if (Array.isArray(this._activeKeyframeAnimations)) {
      for (const anim of this._activeKeyframeAnimations) {
        if (anim?.targetGroup) dirtyTargets.add(anim.targetGroup);
      }
    }
    if (this._groupKeyframeTransforms) {
      for (const key in this._groupKeyframeTransforms) dirtyTargets.add(Number(key));
    }
    this._keyframeTriggerIdx = 0;
    this._touchKeyframeTriggerActivated = new Set();
    this._activeKeyframeAnimations = [];
    this._groupKeyframeTransforms = {};
    this._keyframeAnimationsSettled = false;
    if (dirtyTargets.size) this._applyGroupTransforms(dirtyTargets);
  }

  checkAlphaTriggers(playerX) {
    while (this._alphaTriggerIdx < this._alphaTriggers.length) {
      const trig = this._alphaTriggers[this._alphaTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._startAlphaTriggerTween(trig);
      this._alphaTriggerIdx++;
    }
  }

  checkTouchAlphaTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchAlphaTriggerActivated ||= new Set();

    const halfHitbox = this._getTouchTriggerHalfHitbox();

    for (const trig of this._nearTrigs(this._alphaTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchAlphaTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchAlphaTriggerActivated.add(uid);
        this._startAlphaTriggerTween(trig);
      }
    }
  }

  stepAlphaTriggers(dt) {
    let changed = this._alphaForceApply === true || this._alphaAppliedSrc !== this._groupOpacity;
    let everything = changed;
    const touched = this._alphaTouchedGroups || (this._alphaTouchedGroups = new Set());
    touched.clear();
    let i = 0;
    while (i < this._activeAlphaTweens.length) {
      const anim = this._activeAlphaTweens[i];
      const { trig } = anim;
      const dur = trig.duration > 0 ? trig.duration : 0;

      anim.elapsed += dt;
      const progress = dur > 0 ? Math.min(anim.elapsed / dur, 1) : 1;

      const newOpacity = anim.startOpacity + (trig.targetOpacity - anim.startOpacity) * progress;
      const clamped = Math.max(0, Math.min(1, newOpacity));
      if (this._groupOpacity[trig.targetGroup] !== clamped) {
        changed = true;
        touched.add(String(trig.targetGroup));
      }
      this._groupOpacity[trig.targetGroup] = clamped;

      if (progress >= 1) {
        this._activeAlphaTweens.splice(i, 1);
      } else {
        i++;
      }
    }

    const glowMultiplier = this._getGlowAlphaMultiplier();
    if (glowMultiplier !== this._alphaAppliedGlowMultiplier) {
      changed = true;
      everything = true;
    }
    if (!changed) return;
    this._alphaForceApply = false;
    this._alphaAppliedSrc = this._groupOpacity;
    this._alphaAppliedGlowMultiplier = glowMultiplier;

    const opacities = this._groupOpacity;
    const pending = everything ? Object.keys(opacities) : Array.from(touched);
    for (let p = 0; p < pending.length; p++) {
      const gid = pending[p];
      const sprites = this._groupSprites[gid];
      if (!sprites) continue;
      for (const spr of sprites) {
        if (!spr || !spr.active) continue;
        if (spr._eeActive) continue;
        let op = opacities[gid];
        if (!everything) {
          const owned = spr._eeGroups;
          let top = -1;
          if (owned) {
            for (let k = 0; k < owned.length; k++) {
              if (owned[k] > top && opacities[owned[k]] !== undefined) top = owned[k];
            }
          }
          if (top >= 0) op = opacities[top];
        }
        const baseAlpha = spr._eeOrigAlpha ?? 1;
        const targetAlpha = baseAlpha * op * (spr._eeIsGlowSprite ? glowMultiplier : 1) * (spr._eeApproachAlpha ?? 1);
        if (typeof spr.setAlpha === "function") spr.setAlpha(targetAlpha);
        if (spr._padParticleEmitter) {
          if (typeof spr._padParticleEmitter.setAlpha === "function") spr._padParticleEmitter.setAlpha(targetAlpha);
          if (typeof spr._padParticleEmitter.setVisible === "function") spr._padParticleEmitter.setVisible(targetAlpha > 0.01);
        }
      }
    }
  }

  resetAlphaTriggers() {
    this._alphaForceApply = true;
    this._alphaTriggerIdx = 0;
    this._activeAlphaTweens = [];
    this._touchAlphaTriggerActivated = new Set();
    this._groupOpacity = {};
    for (const gid in this._groupSprites) {
      for (const spr of this._groupSprites[gid]) {
        if (!spr || !spr.active) continue;
        if (spr._eeActive) continue;
        const baseAlpha = spr._eeOrigAlpha ?? 1;
        const targetAlpha = baseAlpha * (spr._eeIsGlowSprite ? this._getGlowAlphaMultiplier() : 1) * (spr._eeApproachAlpha ?? 1);
        if (typeof spr.setAlpha === "function") spr.setAlpha(targetAlpha);
        if (spr._padParticleEmitter) {
          if (typeof spr._padParticleEmitter.setAlpha === "function") spr._padParticleEmitter.setAlpha(1);
          if (typeof spr._padParticleEmitter.setVisible === "function") spr._padParticleEmitter.setVisible(true);
        }
      }
    }
  }

  checkRotateTriggers(playerX) {
    while (this._rotateTriggerIdx < this._rotateTriggers.length) {
      const trig = this._rotateTriggers[this._rotateTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._startRotateTriggerTween(trig);
      this._rotateTriggerIdx++;
    }
  }

  checkTouchRotateTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchRotateTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._rotateTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchRotateTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchRotateTriggerActivated.add(uid);
        this._startRotateTriggerTween(trig);
      }
    }
  }

  stepRotateTriggers(dt) {
    const dirtyGroups = this._getDirtyGroupSet();
    let i = 0;
    while (i < this._activeRotateTweens.length) {
      const anim = this._activeRotateTweens[i];
      const { trig } = anim;
      const dur = trig.duration > 0 ? trig.duration : 0;
      anim.elapsed += dt;
      const progress = dur > 0 ? Math.min(anim.elapsed / dur, 1) : 1;
      const curSample = Easing.sample(trig.easingType, trig.easingRate, progress);
      const prevSample = Easing.sample(trig.easingType, trig.easingRate, anim.prevProgress);
      const deltaRot = (curSample - prevSample) * anim.totalRad;
      anim.prevProgress = progress;

      if (!this._groupRotations[trig.targetGroup]) {
        this._groupRotations[trig.targetGroup] = { totalRad: 0, centerGroupId: trig.centerGroup || 0, lockRotation: !!trig.lockRotation };
      }
      const rotState = this._groupRotations[trig.targetGroup];
      rotState.totalRad += deltaRot;
      rotState.centerGroupId = trig.centerGroup || 0;
      rotState.lockRotation = !!trig.lockRotation;
      dirtyGroups.add(trig.targetGroup);

      if (progress >= 1) {
        this._activeRotateTweens.splice(i, 1);
      } else {
        i++;
      }
    }
    this._applyGroupTransforms(dirtyGroups);
  }

  _executeStopTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const targetGroup = parseInt(trig.targetGroup ?? 0, 10);
    if (!Number.isFinite(targetGroup) || targetGroup <= 0) return;

    this._stoppedTriggerGroups ||= new Set();
    this._stoppedGroupScopes ||= new Map();
    this._stoppedTriggerGroups.add(targetGroup);
    this._stoppedGroupScopes.set(targetGroup, this._getStoppedGroupScope(targetGroup));
    if (Array.isArray(this._activeSpawnDelays) && this._activeSpawnDelays.length) {
      this._activeSpawnDelays = this._activeSpawnDelays.filter(item => !Array.isArray(item?.sourceGroups) || !item.sourceGroups.includes(targetGroup));
    }
    const isStoppedTween = anim => anim?.trig && (anim.trig.targetGroup === targetGroup || this._triggerHasGroup(anim.trig, targetGroup));
    this._activeMoveTweens = this._activeMoveTweens.filter(anim => !isStoppedTween(anim));
    this._activeRotateTweens = this._activeRotateTweens.filter(anim => !isStoppedTween(anim));
    this._activeScaleTweens = this._activeScaleTweens.filter(anim => !isStoppedTween(anim));
    this._activeFollowPlayerYTweens = this._activeFollowPlayerYTweens.filter(anim => !isStoppedTween(anim));
    this._activeFollowTweens = this._activeFollowTweens.filter(anim => !isStoppedTween(anim));
    this._activeGradients = (this._activeGradients || []).filter(g => !this._triggerHasGroup(g, targetGroup));
    if (Array.isArray(this._activeAreaEffects)) {
      this._activeAreaEffects = this._activeAreaEffects.filter(eff => !this._triggerHasGroup(eff, targetGroup));
    }
  }

  checkStopTriggers(playerX) {
    while (this._stopTriggerIdx < this._stopTriggers.length) {
      const trig = this._stopTriggers[this._stopTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeStopTrigger(trig);
      this._stopTriggerIdx++;
    }
  }

  checkTouchStopTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchStopTriggerActivated ||= new Set();

    const halfHitbox = this._getTouchTriggerHalfHitbox();

    for (const trig of this._nearTrigs(this._stopTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchStopTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchStopTriggerActivated.add(uid);
        this._executeStopTrigger(trig);
      }
    }
  }

  resetStopTriggers() {
    this._stopTriggerIdx = 0;
    this._touchStopTriggerActivated = new Set();
    this._stoppedTriggerGroups = new Set();
    this._stoppedGroupScopes = new Map();
  }

  _startFollowPlayerYTween(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const targetGroup = parseInt(trig.targetGroup ?? 0, 10);
    if (!Number.isFinite(targetGroup) || targetGroup <= 0) return;
    if (!this._groupOffsets[targetGroup]) {
      this._groupOffsets[targetGroup] = { x: 0, y: 0 };
    }
    const sprites = this._getUniqueGroupSprites(targetGroup);
    let groupInitialGDY = 0, n = 0;
    for (const spr of sprites) {
      if (!spr) continue;
      const initialScreenY = spr._eeInitialBaseY !== undefined ? spr._eeInitialBaseY : (spr._origBaseY ?? spr.y);
      groupInitialGDY += (typeof b === "function" ? b(initialScreenY) : (460 - initialScreenY));
      n++;
    }
    if (n === 0) {
      const colliders = this._getUniqueGroupColliders(targetGroup);
      for (const col of colliders) {
        if (!col) continue;
        const initialWorldY = col._eeInitialBaseY !== undefined ? col._eeInitialBaseY : (col._origBaseY ?? col.y);
        groupInitialGDY += Number(initialWorldY) || 0;
        n++;
      }
    }
    groupInitialGDY = n > 0 ? groupInitialGDY / n : 0;
    this._activeFollowPlayerYTweens.push({
      trig,
      elapsed: 0,
      history: [],
      groupInitialGDY
    });
  }

  checkFollowPlayerYTriggers(playerX) {
    while (this._followPlayerYTriggerIdx < this._followPlayerYTriggers.length) {
      const trig = this._followPlayerYTriggers[this._followPlayerYTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._startFollowPlayerYTween(trig);
      this._followPlayerYTriggerIdx++;
    }
  }

  checkTouchFollowPlayerYTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchFollowPlayerYTriggerActivated ||= new Set();

    const halfHitbox = this._getTouchTriggerHalfHitbox();

    for (const trig of this._nearTrigs(this._followPlayerYTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchFollowPlayerYTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchFollowPlayerYTriggerActivated.add(uid);
        this._startFollowPlayerYTween(trig);
      }
    }
  }

  stepFollowPlayerYTriggers(dt) {
    if (!this._activeFollowPlayerYTweens || !this._activeFollowPlayerYTweens.length) return;
    const dirtyGroups = this._getDirtyGroupSet();
    const pos = this._getMoveTriggerPlayerPosition();
    const currentPy = pos.playerY;

    let i = 0;
    while (i < this._activeFollowPlayerYTweens.length) {
      const anim = this._activeFollowPlayerYTweens[i];
      const { trig } = anim;
      anim.elapsed += dt;

      anim.history.push({ time: anim.elapsed, y: currentPy });
      const targetTime = anim.elapsed - trig.delay;
      while (anim.history.length > 2 && anim.history[1].time <= targetTime) {
        anim.history.shift();
      }
      let targetPlayerY = anim.history[0]?.y ?? currentPy;
      if (anim.history.length >= 2 && anim.history[0].time <= targetTime && targetTime <= anim.history[1].time) {
        const t0 = anim.history[0].time;
        const t1 = anim.history[1].time;
        const span = t1 - t0;
        const alpha = span > 0 ? (targetTime - t0) / span : 0;
        targetPlayerY = anim.history[0].y + (anim.history[1].y - anim.history[0].y) * alpha;
      }

      if (!this._groupOffsets[trig.targetGroup]) {
        this._groupOffsets[trig.targetGroup] = { x: 0, y: 0 };
      }
      const off = this._groupOffsets[trig.targetGroup];

      const currentGDY = anim.groupInitialGDY - off.y;
      const targetGDY = targetPlayerY + trig.offset;
      const diffGD = targetGDY - currentGDY;

      const rate = Math.min(1.0, Math.max(0.0, dt * 60.0 * trig.speed));
      let stepGD = diffGD * rate;
      if (trig.maxSpeed > 0) {
        const maxStep = trig.maxSpeed * dt * 60.0;
        if (Math.abs(stepGD) > maxStep) {
          stepGD = Math.sign(stepGD) * maxStep;
        }
      }

      off.y -= stepGD;

      dirtyGroups.add(trig.targetGroup);

      if (trig.duration > 0 && anim.elapsed >= trig.duration) {
        this._activeFollowPlayerYTweens.splice(i, 1);
      } else {
        i++;
      }
    }
    this._applyGroupTransforms(dirtyGroups);
  }

  resetFollowPlayerYTriggers() {
    this._followPlayerYTriggerIdx = 0;
    this._activeFollowPlayerYTweens = [];
    this._touchFollowPlayerYTriggerActivated = new Set();
  }

  _startFollowTriggerTween(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const targetGroup = parseInt(trig.targetGroup ?? 0, 10);
    const followGroup = parseInt(trig.followGroup ?? 0, 10);
    if (!Number.isFinite(targetGroup) || targetGroup <= 0 || !Number.isFinite(followGroup) || followGroup <= 0) return;

    const baseFollowOff = this._groupOffsets[followGroup] ? { ...this._groupOffsets[followGroup] } : { x: 0, y: 0 };
    this._activeFollowTweens.push({
      trig,
      elapsed: 0,
      lastFollowX: baseFollowOff.x,
      lastFollowY: baseFollowOff.y
    });
    if (!this._groupOffsets[targetGroup]) {
      this._groupOffsets[targetGroup] = { x: 0, y: 0 };
    }
  }

  checkFollowTriggers(playerX) {
    while (this._followTriggerIdx < this._followTriggers.length) {
      const trig = this._followTriggers[this._followTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._startFollowTriggerTween(trig);
      this._followTriggerIdx++;
    }
  }

  checkTouchFollowTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchFollowTriggerActivated ||= new Set();

    const halfHitbox = this._getTouchTriggerHalfHitbox();

    for (const trig of this._nearTrigs(this._followTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup},${trig.followGroup}`;
      if (this._touchFollowTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchFollowTriggerActivated.add(uid);
        this._startFollowTriggerTween(trig);
      }
    }
  }

  stepFollowTriggers(dt) {
    if (!this._activeFollowTweens || !this._activeFollowTweens.length) return;
    const dirtyGroups = this._getDirtyGroupSet();

    let i = 0;
    while (i < this._activeFollowTweens.length) {
      const anim = this._activeFollowTweens[i];
      const { trig } = anim;
      anim.elapsed += dt;

      const curFollowOff = this._groupOffsets[trig.followGroup] || { x: 0, y: 0 };
      const deltaX = (curFollowOff.x - anim.lastFollowX) * trig.xMod;
      const deltaY = (curFollowOff.y - anim.lastFollowY) * trig.yMod;

      anim.lastFollowX = curFollowOff.x;
      anim.lastFollowY = curFollowOff.y;

      if (!this._groupOffsets[trig.targetGroup]) {
        this._groupOffsets[trig.targetGroup] = { x: 0, y: 0 };
      }
      const off = this._groupOffsets[trig.targetGroup];
      off.x += deltaX;
      off.y += deltaY;

      dirtyGroups.add(trig.targetGroup);

      if (trig.duration > 0 && anim.elapsed >= trig.duration) {
        this._activeFollowTweens.splice(i, 1);
      } else {
        i++;
      }
    }
    this._applyGroupTransforms(dirtyGroups);
  }

  resetFollowTriggers() {
    this._followTriggerIdx = 0;
    this._activeFollowTweens = [];
    this._touchFollowTriggerActivated = new Set();
  }

  _activateToggleOrb(orb) {
    const raw = orb?._raw || {};
    this._executeToggleTrigger({
      uid: orb._eeObjectId,
      targetGroup: parseInt(raw[51] ?? raw["51"] ?? 0, 10),
      activate: String(raw[56] ?? raw["56"] ?? "0") === "1"
    });
  }

  _executeToggleTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const targetGroup = parseInt(trig.targetGroup ?? 0, 10);
    if (!Number.isFinite(targetGroup) || targetGroup <= 0) return;
    const activate = !!trig.activate;
    this._alphaForceApply = true;
    this._colorDirty = true;
    this._groupToggledOff ||= {};
    if (activate) {
      delete this._groupToggledOff[targetGroup];
    } else {
      this._groupToggledOff[targetGroup] = true;
    }

    const sprites = this._getAllGroupSprites(targetGroup);
    const colliders = this._getUniqueGroupColliders(targetGroup);

    for (const spr of sprites) {
      if (!spr) continue;
      spr._eeToggledOffGroups ||= new Set();
      if (activate) {
        spr._eeToggledOffGroups.delete(targetGroup);
      } else {
        spr._eeToggledOffGroups.add(targetGroup);
      }
      const guideHidden = (spr._eePortalGuide && window.enablePortalGuide === false) || (spr._eeOrbGuide && window.enableOrbGuide === false) || spr._beastStaticHidden === true;
      const isVisible = !guideHidden && spr._eeToggledOffGroups.size === 0;
      if (typeof spr.setVisible === "function") spr.setVisible(isVisible);
      spr.active = isVisible;
    }

    for (const col of colliders) {
      if (!col) continue;
      col._eeToggledOffGroups ||= new Set();
      if (activate) {
        col._eeToggledOffGroups.delete(targetGroup);
      } else {
        col._eeToggledOffGroups.add(targetGroup);
      }
      const isEnabled = col._eeToggledOffGroups.size === 0;
      col.disabled = !isEnabled;
      col.active = isEnabled;
    }
  }

  checkToggleTriggers(playerX) {
    while (this._toggleTriggerIdx < this._toggleTriggers.length) {
      const trig = this._toggleTriggers[this._toggleTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeToggleTrigger(trig);
      this._toggleTriggerIdx++;
    }
  }

  checkAnimationTriggers(playerX) {
    while (this._animationTriggerIdx < this._animationTriggers.length) {
      const trig = this._animationTriggers[this._animationTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeAnimationTrigger(trig);
      this._animationTriggerIdx++;
    }
  }

  checkTouchAnimationTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchAnimationTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._animationTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.animateId}`;
      if (this._touchAnimationTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchAnimationTriggerActivated.add(uid);
        this._executeAnimationTrigger(trig);
      }
    }
  }

  _startWaitingAnimations(groupId) {
    const targetGroup = parseInt(groupId ?? 0, 10);
    if (!Number.isFinite(targetGroup) || targetGroup <= 0) return;
    const sprites = this._groupSprites?.[targetGroup];
    if (!Array.isArray(sprites) || !sprites.length) return;
    const started = new Set();
    for (const spr of sprites) {
      if (!spr || started.has(spr) || !spr._animWaiting || !Array.isArray(spr._animFrames) || !spr._animFrames.length) continue;
      started.add(spr);
      spr._animWaiting = false;
      spr._animIdx = 0;
      spr._animScene ||= this._scene;
      spr._lastAnimSwap = window._animTimer || 0;
      const frameInfo = getAtlasFrame(spr._animScene, spr._animFrames[0]);
      if (frameInfo) {
        try { spr.setTexture(frameInfo.atlas, frameInfo.frame); } catch (e) {}
      }
      if (Array.isArray(window._animatedSprites) && !window._animatedSprites.includes(spr)) {
        window._animatedSprites.push(spr);
      }
    }
  }

  _resetWaitingAnimations() {
    const waitSprites = Array.isArray(this._animWaitSprites) ? this._animWaitSprites : [];
    if (!waitSprites.length) return;
    const waitSet = new Set(waitSprites);
    if (Array.isArray(window._animatedSprites)) {
      for (let i = window._animatedSprites.length - 1; i >= 0; i--) {
        if (waitSet.has(window._animatedSprites[i])) window._animatedSprites.splice(i, 1);
      }
    }
    for (const spr of waitSprites) {
      if (!spr) continue;
      spr._animWaiting = true;
      spr._animIdx = 0;
      spr._lastAnimSwap = 0;
      if (spr._animRestFrame) {
        const frameInfo = getAtlasFrame(spr._animScene, spr._animRestFrame);
        if (frameInfo) {
          try { spr.setTexture(frameInfo.atlas, frameInfo.frame); } catch (e) {}
        }
      }
    }
  }

  _executeAnimationTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    if (!Number.isFinite(trig.targetGroup) || trig.targetGroup <= 0) return;
    this._startWaitingAnimations(trig.targetGroup);
    const sprites = this._groupSprites[trig.targetGroup];
    if (!Array.isArray(sprites)) return;
    const records = new Set();
    for (const spr of sprites) {
      if (spr && spr._beastRecord) records.add(spr._beastRecord);
    }
    const states = [];
    for (const record of records) {
      if (record && record.state) states.push(record.state);
    }
    if (typeof window.BeastAnim.commandMany === "function") {
      window.BeastAnim.commandMany(states, trig.animateId);
    } else {
      for (const state of states) window.BeastAnim.command(state, trig.animateId);
    }
  }

  resetAnimationTriggers() {
    this._animationTriggerIdx = 0;
    this._touchAnimationTriggerActivated = new Set();
    for (const beast of this._beastSprites) {
      if (beast.state) window.BeastAnim.defaultBase(beast.state);
    }
  }

  checkTouchToggleTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchToggleTriggerActivated ||= new Set();

    const halfHitbox = this._getTouchTriggerHalfHitbox();

    for (const trig of this._nearTrigs(this._toggleTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchToggleTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchToggleTriggerActivated.add(uid);
        this._executeToggleTrigger(trig);
      }
    }
  }

  resetToggleTriggers() {
    this._toggleTriggerIdx = 0;
    this._touchToggleTriggerActivated = new Set();
    this._groupToggledOff = {};

    const seenSprites = new Set();
    for (const gid in this._groupSprites) {
      for (const spr of this._groupSprites[gid]) {
        if (!spr || seenSprites.has(spr)) continue;
        seenSprites.add(spr);
        if (spr._eeToggledOffGroups) spr._eeToggledOffGroups.clear();
        const guideHidden = (spr._eePortalGuide && window.enablePortalGuide === false) || (spr._eeOrbGuide && window.enableOrbGuide === false) || spr._beastStaticHidden === true;
        if (typeof spr.setVisible === "function") spr.setVisible(!guideHidden);
        spr.active = !guideHidden;
      }
    }

    const seenColliders = new Set();
    for (const gid in this._groupColliders) {
      for (const col of this._groupColliders[gid]) {
        if (!col || seenColliders.has(col)) continue;
        seenColliders.add(col);
        if (col._eeToggledOffGroups) col._eeToggledOffGroups.clear();
        col.disabled = false;
        col.active = true;
      }
    }
  }

  _executeShakeTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const dur = Math.max(0, Number(trig.duration) || 0);
    const str = Math.max(0, Number(trig.strength) || 0);
    if (dur <= 0 || str <= 0) return;
    const iv = Math.max(0, Number(trig.interval) || 0);
    this._shakeState = {
      strength: str,
      endTime: (this._scene?._physicsTick || 0) * u * 1000 + dur * 1000,
      tickBased: true,
      interval: iv,
      lastStepTime: -Infinity
    };
  }

  applyShakeToOffsets(nowMs) {
    const s = this._shakeState;
    if (!s) return;
    if (s.tickBased) nowMs = (this._scene?._physicsTick || 0) * u * 1000;
    if (nowMs > s.endTime) {
      this._shakeState = null;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      return;
    }
    if (nowMs - s.lastStepTime >= s.interval * 1000) {
      this.shakeOffsetX = (Math.random() * 2 - 1) * s.strength;
      this.shakeOffsetY = (Math.random() * 2 - 1) * s.strength;
      s.lastStepTime = nowMs;
    }
  }

  checkShakeTriggers(playerX) {
    while (this._shakeTriggerIdx < this._shakeTriggers.length) {
      const trig = this._shakeTriggers[this._shakeTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._executeShakeTrigger(trig);
      this._shakeTriggerIdx++;
    }
  }

  checkTouchShakeTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchShakeTriggerActivated ||= new Set();

    const halfHitbox = this._getTouchTriggerHalfHitbox();

    for (const trig of this._nearTrigs(this._shakeTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.duration}`;
      if (this._touchShakeTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchShakeTriggerActivated.add(uid);
        this._executeShakeTrigger(trig);
      }
    }
  }

  checkPlayerVisibilityTriggers(playerX) {
    while (this._playerVisTriggerIdx < this._playerVisTriggers.length) {
      const trig = this._playerVisTriggers[this._playerVisTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this.playerHidden = trig.hide;
      this._playerVisTriggerIdx++;
    }
  }

  checkTouchPlayerVisibilityTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._playerVisTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.hide}`;
      if (this._touchPlayerVisActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchPlayerVisActivated.add(uid);
        this.playerHidden = trig.hide;
      }
    }
  }

  resetPlayerVisibilityTriggers() {
    this._playerVisTriggerIdx = 0;
    this._touchPlayerVisActivated = new Set();
    this.playerHidden = false;
  }

  resetShakeTriggers() {
    this._shakeTriggerIdx = 0;
    this._touchShakeTriggerActivated = new Set();
    this._shakeState = null;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
  }

  isGroupToggledOff(groupId) {
    const targetGroup = parseInt(groupId ?? 0, 10);
    return targetGroup > 0 && Boolean(this._groupToggledOff?.[targetGroup]);
  }

  _armOnDeathTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    if (!this._armedOnDeathTriggers.includes(trig)) {
      this._armedOnDeathTriggers.push(trig);
    }
  }

  _executeOnDeathTrigger(trig, colorManager) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    if (trig.activate) {
      this._activateSpawnedGroup(trig.targetGroup, colorManager);
      this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: true });
    } else {
      this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: false });
    }
  }

  triggerOnDeath(colorManager) {
    for (const trig of this._armedOnDeathTriggers) {
      this._executeOnDeathTrigger(trig, colorManager);
    }
  }

  checkOnDeathTriggers(playerX) {
    while (this._onDeathTriggerIdx < this._onDeathTriggers.length) {
      const trig = this._onDeathTriggers[this._onDeathTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) {
        this._armOnDeathTrigger(trig);
      }
      this._onDeathTriggerIdx++;
    }
  }

  checkTouchOnDeathTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchOnDeathTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._onDeathTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchOnDeathTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchOnDeathTriggerActivated.add(uid);
        this._armOnDeathTrigger(trig);
      }
    }
  }

  resetOnDeathTriggers() {
    this._onDeathTriggerIdx = 0;
    this._armedOnDeathTriggers = [];
    this._touchOnDeathTriggerActivated = new Set();
  }

  _armTouchTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    if (!this._activeTouchTriggers.includes(trig)) {
      this._activeTouchTriggers.push(trig);
    }
  }

  checkTouchTriggers(playerX) {
    while (this._touchTriggerIdx < this._touchTriggers.length) {
      const trig = this._touchTriggers[this._touchTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) {
        this._armTouchTrigger(trig);
      }
      this._touchTriggerIdx++;
    }
  }

  checkTouchTouchTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchTouchTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._touchTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchTouchTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchTouchTriggerActivated.add(uid);
        this._armTouchTrigger(trig);
      }
    }
  }

  stepTouchTriggers(p1Holding, p1Pressed, p2Holding, p2Pressed, colorManager) {
    const isHolding = Boolean(p1Holding || p2Holding);
    const isPressed = Boolean((p1Pressed && !this._touchTriggerPressed1) || (p2Pressed && !this._touchTriggerPressed2));
    this._touchTriggerPressed1 = Boolean(p1Pressed || (p1Holding && this._touchTriggerPressed1));
    this._touchTriggerPressed2 = Boolean(p2Pressed || (p2Holding && this._touchTriggerPressed2));
    for (const trig of this._activeTouchTriggers) {
      if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      if (trig.holdMode) {
        if (isHolding && !trig._holding) {
          trig._holding = true;
          if (trig.toggleType === 2) {
            this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: false });
          } else {
            this._activateSpawnedGroup(trig.targetGroup, colorManager);
            this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: true });
          }
        } else if (!isHolding && trig._holding) {
          trig._holding = false;
          if (trig.toggleType === 2) {
            this._activateSpawnedGroup(trig.targetGroup, colorManager);
            this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: true });
          } else {
            this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: false });
          }
        }
      } else {
        if (isPressed) {
          if (trig.toggleType === 1) {
            this._activateSpawnedGroup(trig.targetGroup, colorManager);
            this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: true });
          } else if (trig.toggleType === 2) {
            this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: false });
          } else {
            const isCurrentlyOff = Boolean(this._groupToggledOff?.[trig.targetGroup]);
            if (isCurrentlyOff) {
              this._activateSpawnedGroup(trig.targetGroup, colorManager);
              this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: true });
            } else {
              this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: false });
            }
          }
        }
      }
    }
  }

  isTouchTriggerDualMode() {
    for (const trig of this._touchTriggers) {
      if (trig && trig.dualTouch) return true;
    }
    return false;
  }

  resetTouchTriggers() {
    this._touchTriggerIdx = 0;
    this._touchTriggerPressed1 = false;
    this._touchTriggerPressed2 = false;
    for (const trig of this._activeTouchTriggers) {
      if (trig) trig._holding = false;
    }
    this._activeTouchTriggers = [];
    this._touchTouchTriggerActivated = new Set();
  }

  _executePickupTrigger(trig, colorManager) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const itemId = parseInt(trig.itemId ?? 0, 10);
    if (!itemId) return;
    const countRaw = parseInt(trig.count ?? 1, 10);
    const count = Number.isFinite(countRaw) ? countRaw : 1;
    const current = parseInt(this._itemCounts[itemId] ?? 0, 10) || 0;
    let next = current + count;
    if (trig.override) {
      next = count;
    } else if (trig.multiplyDivide === 1 || trig.multiplyDivide === 2) {
      const modifierRaw = trig.modifier === undefined ? 2 : Number(trig.modifier);
      const modifier = Number.isFinite(modifierRaw) ? Math.fround(modifierRaw) : 2;
      if (modifier !== 0) {
        const base = Math.fround(current);
        const result = trig.multiplyDivide === 1 ? Math.fround(base * modifier) : Math.fround(base / modifier);
        next = Math.round(result);
      }
    }
    this._itemCounts[itemId] = next;
    this._updateCounterLabels();
    this._checkCountTriggers(itemId, colorManager);
  }

  checkPickupTriggers(playerX, colorManager) {
    while (this._pickupTriggerIdx < this._pickupTriggers.length) {
      const trig = this._pickupTriggers[this._pickupTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) {
        this._executePickupTrigger(trig, colorManager);
      }
      this._pickupTriggerIdx++;
    }
  }

  checkTouchPickupTriggers(playerX, playerY, colorManager) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchPickupTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._pickupTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.itemId}`;
      if (this._touchPickupTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchPickupTriggerActivated.add(uid);
        this._executePickupTrigger(trig, colorManager);
      }
    }
  }

  resetPickupTriggers() {
    this._pickupTriggerIdx = 0;
    this._touchPickupTriggerActivated = new Set();
    const preservedCounts = {};
    if (this._persistentItemIds && this._persistentItemIds.size) {
      for (const id of this._persistentItemIds) {
        const numericId = parseInt(id, 10);
        if (!numericId) continue;
        preservedCounts[numericId] = parseInt(this._itemCounts?.[numericId] ?? 0, 10) || 0;
      }
    }
    this._itemCounts = preservedCounts;
    this._bgEffectTriggerIdx = 0;
    this._touchBgEffectTriggerActivated = new Set();
    this.bgEffectEnabled = true;
    this._ghostTrailTriggerIdx = 0;
    this._touchGhostTrailTriggerActivated = new Set();
    this.ghostTrailEnabled = false;
    this._randomTriggerIdx = 0;
    this._touchRandomTriggerActivated = new Set();
    this._offsetTriggerIdx = 0;
    this._touchOffsetTriggerActivated = new Set();
    this._activeOffsetTweens = [];
    this.cameraOffsetX = 0;
    this.cameraOffsetY = 0;
    this._endTriggerIdx = 0;
    this._touchEndTriggerActivated = new Set();
    this.endLevelRequested = false;
    this.elapsedTime = 0;
    this._points = 0;
    this._updateCounterLabels();
  }

  _armCountTrigger(trig, colorManager) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    if (!this._activeCountTriggers.includes(trig)) {
      this._activeCountTriggers.push(trig);
    }
    this._evaluateCountTrigger(trig, colorManager);
  }

  _evaluateCountTrigger(trig, colorManager) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const current = this._itemCounts[trig.itemId] || 0;
    if (current >= trig.targetCount) {
      if (trig.activate) {
        this._activateSpawnedGroup(trig.targetGroup, colorManager);
        this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: true });
      } else {
        this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: false });
      }
      if (!trig.multiActivate) {
        const idx = this._activeCountTriggers.indexOf(trig);
        if (idx !== -1) this._activeCountTriggers.splice(idx, 1);
      }
    }
  }

  _checkCountTriggers(itemId, colorManager) {
    for (let i = this._activeCountTriggers.length - 1; i >= 0; i--) {
      const trig = this._activeCountTriggers[i];
      if (!trig || (itemId !== undefined && trig.itemId !== itemId)) continue;
      this._evaluateCountTrigger(trig, colorManager);
    }
  }

  checkCountTriggers(playerX, colorManager) {
    while (this._countTriggerIdx < this._countTriggers.length) {
      const trig = this._countTriggers[this._countTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) {
        this._armCountTrigger(trig, colorManager);
      }
      this._countTriggerIdx++;
    }
  }

  checkTouchCountTriggers(playerX, playerY, colorManager) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchCountTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._countTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchCountTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchCountTriggerActivated.add(uid);
        this._armCountTrigger(trig, colorManager);
      }
    }
  }

  resetCountTriggers() {
    this._countTriggerIdx = 0;
    this._activeCountTriggers = [];
    this._touchCountTriggerActivated = new Set();
  }

  _armCollisionTrigger(trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    if (!trig.blockA || !trig.blockB || !(trig.targetGroup > 0)) return;
    if (this._activeCollisionTriggers.some(entry => entry.trig === trig)) return;
    this._activeCollisionTriggers.push({ trig, colliding: false });
  }

  checkCollisionTriggers(playerX) {
    while (this._collisionTriggerIdx < this._collisionTriggers.length) {
      const trig = this._collisionTriggers[this._collisionTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._armCollisionTrigger(trig);
      this._collisionTriggerIdx++;
    }
  }

  checkTouchCollisionTriggers(playerX, playerY) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchCollisionTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._collisionTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.blockA},${trig.blockB}`;
      if (this._touchCollisionTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchCollisionTriggerActivated.add(uid);
        this._armCollisionTrigger(trig);
      }
    }
  }

  _isCollisionBlockEnabled(block) {
    const off = this._groupToggledOff;
    if (!off) return true;
    const ids = this._getObjectGroupIds(block);
    for (let i = 0; i < ids.length; i++) if (off[ids[i]]) return false;
    return true;
  }

  _collisionBlocksTouch(idA, idB) {
    const scratch = this._collisionScratch || (this._collisionScratch = { x: 0, y: 0 });
    const blocks = this._collisionBlocks;
    for (let i = 0; i < blocks.length; i++) {
      const a = blocks[i];
      if (a.blockId !== idA || !this._isCollisionBlockEnabled(a)) continue;
      this._getCombinedGroupOffset(a, scratch);
      const ax = a.x + scratch.x;
      const ay = a.y + scratch.y;
      for (let j = 0; j < blocks.length; j++) {
        const b = blocks[j];
        if (b === a || b.blockId !== idB || (!a.dynamic && !b.dynamic) || !this._isCollisionBlockEnabled(b)) continue;
        this._getCombinedGroupOffset(b, scratch);
        const reach = a.half + b.half;
        if (Math.abs(ax - (b.x + scratch.x)) < reach && Math.abs(ay - (b.y + scratch.y)) < reach) return true;
      }
    }
    return false;
  }

  updateCollisionTriggers() {
    const active = this._activeCollisionTriggers;
    if (!active || !active.length) return;
    for (let i = 0; i < active.length; i++) {
      const entry = active[i];
      const trig = entry.trig;
      if (this._isTriggerToggledOff(trig)) continue;
      const touching = this._collisionBlocksTouch(trig.blockA, trig.blockB);
      if (touching === entry.colliding) continue;
      entry.colliding = touching;
      if (touching !== trig.onExit) {
        this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: trig.activate });
      }
    }
  }

  resetCollisionTriggers() {
    this._collisionTriggerIdx = 0;
    this._touchCollisionTriggerActivated = new Set();
    this._activeCollisionTriggers = [];
  }

  _executeInstantCountTrigger(trig, colorManager) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const current = this._itemCounts[trig.itemId] || 0;
    let matched = false;
    if (trig.comparison === 1) {
      matched = current > trig.targetCount;
    } else if (trig.comparison === 2) {
      matched = current < trig.targetCount;
    } else {
      matched = current === trig.targetCount;
    }
    if (matched) {
      if (trig.activate) {
        this._activateSpawnedGroup(trig.targetGroup, colorManager);
        this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: true });
      } else {
        this._executeToggleTrigger({ targetGroup: trig.targetGroup, activate: false });
      }
    }
  }

  checkInstantCountTriggers(playerX, colorManager) {
    while (this._instantCountTriggerIdx < this._instantCountTriggers.length) {
      const trig = this._instantCountTriggers[this._instantCountTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) {
        this._executeInstantCountTrigger(trig, colorManager);
      }
      this._instantCountTriggerIdx++;
    }
  }

  checkTouchInstantCountTriggers(playerX, playerY, colorManager) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchInstantCountTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._instantCountTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchInstantCountTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchInstantCountTriggerActivated.add(uid);
        this._executeInstantCountTrigger(trig, colorManager);
      }
    }
  }

  resetInstantCountTriggers() {
    this._instantCountTriggerIdx = 0;
    this._touchInstantCountTriggerActivated = new Set();
  }

  _clampItemTriggerResult(value) {
    if (!Number.isFinite(value)) return NaN;
    const truncated = Math.trunc(value);
    return Math.max(-2147483648, Math.min(2147483647, truncated));
  }

  _applyItemTriggerRounding(value, mode) {
    if (!Number.isFinite(value)) return value;
    if (mode === 1) return Math.round(value);
    if (mode === 2) return Math.floor(value);
    if (mode === 3) return Math.ceil(value);
    return value;
  }

  _applyItemTriggerAbsNeg(value, mode) {
    if (!Number.isFinite(value)) return value;
    if (mode === 1) return Math.abs(value);
    if (mode === 2) return -Math.abs(value);
    return value;
  }

  _applyItemTriggerOp(value, operand, op) {
    switch (parseInt(op ?? 0, 10)) {
      case 1: return value + operand;
      case 2: return value - operand;
      case 3: return value * operand;
      case 4: return operand === 0 ? NaN : value / operand;
      default: return operand;
    }
  }

  _getItemTriggerValue(type, itemId) {
    const id = parseInt(itemId ?? 0, 10) || 0;
    switch (parseInt(type ?? 0, 10)) {
      case 1: return parseInt(this._itemCounts?.[id] ?? 0, 10) || 0;
      case 2: return 0;
      case 3: return Number(this._points) || 0;
      case 4: return Number(this.elapsedTime) || 0;
      case 5: return Math.max(1, parseInt(this._scene?._levelAttempts ?? 1, 10) || 1);
      default: return 0;
    }
  }

  _executeItemEditTrigger(trig, colorManager) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    const type1 = Number.isFinite(trig.type1) ? trig.type1 : 1;
    const type2 = Number.isFinite(trig.type2) ? trig.type2 : 1;
    const targetType = Number.isFinite(trig.targetType) ? trig.targetType : 1;
    const modRaw = Number(trig.mod);
    const mod = Number.isFinite(modRaw) ? modRaw : 1;
    let rightValue;
    if (type1 === 0 && type2 === 0) {
      rightValue = mod;
    } else {
      const value1 = this._getItemTriggerValue(type1, trig.itemId1);
      const value2 = this._getItemTriggerValue(type2, trig.itemId2);
      const param = this._applyItemTriggerOp(value1, value2, trig.op1);
      const modOp = parseFloat(trig.op2) === 4 ? 4 : 3;
      rightValue = this._applyItemTriggerOp(param, mod, modOp);
    }
    rightValue = this._applyItemTriggerAbsNeg(
      this._applyItemTriggerRounding(rightValue, trig.rounding1),
      trig.absNeg1
    );
    if (!Number.isFinite(rightValue)) return;

    let current = 0;
    let commit = null;
    if (targetType === 0 || targetType === 1) {
      const targetId = parseInt(trig.targetItemId ?? 0, 10) || 0;
      if (!targetId) return;
      current = parseInt(this._itemCounts?.[targetId] ?? 0, 10) || 0;
      commit = (value) => {
        this._itemCounts ||= {};
        this._itemCounts[targetId] = this._clampItemTriggerResult(value);
        this._updateCounterLabels();
        this._checkCountTriggers(targetId, colorManager);
      };
    } else if (targetType === 3) {
      current = Number(this._points) || 0;
      commit = (value) => {
        const next = this._clampItemTriggerResult(value);
        if (!Number.isFinite(next)) return;
        this._points = Math.max(0, next);
        this._updateCounterLabels();
      };
    } else {
      return;
    }

    let result = this._applyItemTriggerOp(current, rightValue, trig.assignOp);
    result = this._applyItemTriggerAbsNeg(
      this._applyItemTriggerRounding(result, trig.rounding2),
      trig.absNeg2
    );
    if (!Number.isFinite(result)) return;
    commit(result);
  }

  checkItemEditTriggers(playerX, colorManager) {
    while (this._itemEditTriggerIdx < this._itemEditTriggers.length) {
      const trig = this._itemEditTriggers[this._itemEditTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) {
        this._executeItemEditTrigger(trig, colorManager);
      }
      this._itemEditTriggerIdx++;
    }
  }

  checkTouchItemEditTriggers(playerX, playerY, colorManager) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchItemEditTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._itemEditTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetItemId}`;
      if (this._touchItemEditTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchItemEditTriggerActivated.add(uid);
        this._executeItemEditTrigger(trig, colorManager);
      }
    }
  }

  resetItemEditTriggers() {
    this._itemEditTriggerIdx = 0;
    this._touchItemEditTriggerActivated = new Set();
  }

  _getItemCompareSide(type, itemId, mod, op, rounding, absNeg) {
    const sideType = Number.isFinite(type) ? type : 1;
    const modRaw = Number(mod);
    const modValue = Number.isFinite(modRaw) ? modRaw : 1;
    let value;
    if (sideType === 0) {
      value = modValue;
    } else {
      const base = this._getItemTriggerValue(sideType, itemId);
      const opCode = parseInt(op ?? 3, 10);
      value = opCode === 0 ? modValue : this._applyItemTriggerOp(base, modValue, opCode);
    }
    if (!Number.isFinite(value)) return NaN;
    return this._applyItemTriggerAbsNeg(
      this._applyItemTriggerRounding(value, rounding),
      absNeg
    );
  }

  _executeItemCompareTrigger(trig, colorManager) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return false;
    const left = this._getItemCompareSide(trig.type1, trig.itemId1, trig.mod1, trig.op1, trig.rounding1, trig.absNeg1);
    const right = this._getItemCompareSide(trig.type2, trig.itemId2, trig.mod2, trig.op2, trig.rounding2, trig.absNeg2);
    if (!Number.isFinite(left) || !Number.isFinite(right)) return false;
    const tolRaw = Number(trig.tolerance);
    const tol = Number.isFinite(tolRaw) && tolRaw > 0 ? tolRaw : 0;
    const diff = left - right;
    let matched = false;
    switch (parseInt(trig.compareOp ?? 0, 10) || 0) {
      case 1: matched = diff > -tol; break;
      case 2: matched = diff >= -tol; break;
      case 3: matched = diff < tol; break;
      case 4: matched = diff <= tol; break;
      case 5: matched = Math.abs(diff) > tol; break;
      default: matched = Math.abs(diff) <= tol; break;
    }
    const targetGroup = parseInt(matched ? trig.targetGroup : trig.falseGroup, 10) || 0;
    if (targetGroup > 0) this._activateSpawnedGroup(targetGroup, colorManager);
    return matched;
  }

  checkItemCompareTriggers(playerX, colorManager) {
    while (this._itemCompareTriggerIdx < this._itemCompareTriggers.length) {
      const trig = this._itemCompareTriggers[this._itemCompareTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) {
        this._executeItemCompareTrigger(trig, colorManager);
      }
      this._itemCompareTriggerIdx++;
    }
  }

  checkTouchItemCompareTriggers(playerX, playerY, colorManager) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchItemCompareTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._itemCompareTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup}`;
      if (this._touchItemCompareTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchItemCompareTriggerActivated.add(uid);
        this._executeItemCompareTrigger(trig, colorManager);
      }
    }
  }

  resetItemCompareTriggers() {
    this._itemCompareTriggerIdx = 0;
    this._touchItemCompareTriggerActivated = new Set();
  }

  _executeItemPersistTrigger(trig, colorManager) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid) || this._isTriggerToggledOff(trig)) return;
    if (trig.timer) return;
    this._persistentItemIds ||= new Set();
    const itemId = parseInt(trig.itemId ?? 0, 10) || 0;
    if (!itemId && !trig.targetAll) return;
    const ids = trig.targetAll ? [...this._persistentItemIds] : (itemId ? [itemId] : []);
    if (trig.persistent) {
      if (!trig.targetAll && itemId) this._persistentItemIds.add(itemId);
    } else if (trig.targetAll) {
      this._persistentItemIds.clear();
    } else if (itemId) {
      this._persistentItemIds.delete(itemId);
    }
    if (trig.reset) {
      this._itemCounts ||= {};
      for (const id of ids) {
        if (!id) continue;
        this._itemCounts[id] = 0;
        this._checkCountTriggers(id, colorManager);
      }
      this._updateCounterLabels();
    }
  }

  checkItemPersistTriggers(playerX, colorManager) {
    while (this._itemPersistTriggerIdx < this._itemPersistTriggers.length) {
      const trig = this._itemPersistTriggers[this._itemPersistTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) {
        this._executeItemPersistTrigger(trig, colorManager);
      }
      this._itemPersistTriggerIdx++;
    }
  }

  checkTouchItemPersistTriggers(playerX, playerY, colorManager) {
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchItemPersistTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._itemPersistTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.itemId}`;
      if (this._touchItemPersistTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchItemPersistTriggerActivated.add(uid);
        this._executeItemPersistTrigger(trig, colorManager);
      }
    }
  }

  resetItemPersistTriggers() {
    this._itemPersistTriggerIdx = 0;
    this._touchItemPersistTriggerActivated = new Set();
  }

  getPersistentItemSnapshot() {
    const snapshot = {};
    if (!this._persistentItemIds) return snapshot;
    for (const id of this._persistentItemIds) {
      const numericId = parseInt(id, 10);
      if (!numericId) continue;
      snapshot[numericId] = parseInt(this._itemCounts?.[numericId] ?? 0, 10) || 0;
    }
    return snapshot;
  }

  restorePersistentItemSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object") return;
    this._itemCounts ||= {};
    let changed = false;
    for (const key of Object.keys(snapshot)) {
      const numericId = parseInt(key, 10);
      if (!numericId) continue;
      const value = parseInt(snapshot[key], 10) || 0;
      if (this._itemCounts[numericId] !== value) {
        this._itemCounts[numericId] = value;
        changed = true;
      }
    }
    if (changed) this._updateCounterLabels();
  }

  resetRotateTriggers() {
    this._rotateTriggerIdx = 0;
    this._touchRotateTriggerActivated = new Set();
    this._activeRotateTweens = [];
    this._groupRotations = {};
    const seenSprites = new Set();
    for (const gid in this._groupSprites) {
      for (const spr of this._groupSprites[gid]) {
        if (!spr || !spr.active || seenSprites.has(spr)) continue;
        seenSprites.add(spr);
        if (spr._eeInitialWorldX !== undefined) {
          spr.x = spr._eeInitialWorldX + (spr._eeVisOffX || 0);
          spr._eeWorldX = spr._eeInitialWorldX;
          spr._origWorldX = spr._eeInitialWorldX;
          spr._eeMoveBaseWorldX = spr._eeInitialWorldX;
        }
        if (spr._eeInitialBaseY !== undefined) {
          spr.y = spr._eeInitialBaseY + (spr._eeVisOffY || 0);
          spr._eeBaseY = spr._eeInitialBaseY;
          spr._origBaseY = spr._eeInitialBaseY;
          spr._eeMoveBaseBaseY = spr._eeInitialBaseY;
        }
        if (spr._eeInitialRotationRad !== undefined) spr.rotation = spr._eeInitialRotationRad;
        this._refreshSpriteSection(spr);
      }
    }

    const seenColliders = new Set();
    for (const gid in this._groupColliders) {
      for (const col of this._groupColliders[gid]) {
        if (!col || seenColliders.has(col)) continue;
        seenColliders.add(col);
        if (col._eeInitialBaseX !== undefined) {
          col.x = col._eeInitialBaseX;
          col._baseX = col._eeInitialBaseX;
          col._origBaseX = col._eeInitialBaseX;
          col._eeMoveBaseX = col._eeInitialBaseX;
        }
        if (col._eeInitialBaseY !== undefined) {
          col.y = col._eeInitialBaseY;
          col._baseY = col._eeInitialBaseY;
          col._origBaseY = col._eeInitialBaseY;
          col._eeMoveBaseY = col._eeInitialBaseY;
        }
        if (col._eeInitialRotationDegrees !== undefined) {
          col.rotationDegrees = col._eeInitialRotationDegrees;
          col._baseRotationDegrees = col._eeInitialRotationDegrees;
          col._origRotationDegrees = col._eeInitialRotationDegrees;
        }
        this._refreshCollisionSection(col);
      }
    }
  }

  checkPulseTriggers(playerX) {
    if (window.enableLDM) return;
    while (this._pulseTriggerIdx < this._pulseTriggers.length) {
      const trig = this._pulseTriggers[this._pulseTriggerIdx];
      if (trig.x > playerX) break;
      if (!trig.spawnTriggered && !trig.touchTriggered) this._startPulseTrigger(trig);
      this._pulseTriggerIdx++;
    }
  }

  checkTouchPulseTriggers(playerX, playerY) {
    if (window.enableLDM) return;
    const px = Number(playerX) || 0;
    const py = Number(playerY) || 0;
    this._touchPulseTriggerActivated ||= new Set();
    const halfHitbox = this._getTouchTriggerHalfHitbox();
    for (const trig of this._nearTrigs(this._pulseTriggers, px, halfHitbox)) {
      if (!trig || !trig.touchTriggered || trig.spawnTriggered || !this._isTriggerSaveObjectLive(trig.uid)) continue;
      const uid = trig.uid ?? `${trig.x},${trig.y},${trig.targetGroup},${trig.targetChannel}`;
      if (this._touchPulseTriggerActivated.has(uid)) continue;
      if (this._isTouchTriggerHit(px, py, trig, halfHitbox)) {
        this._touchPulseTriggerActivated.add(uid);
        this._startPulseTrigger(trig);
      }
    }
  }
  stepPulseTriggers(dt, colorManager) {
    if (window.enableLDM) return;
    if (!this._activePulses.length) return;
    const groupOps = this._pulseGroupOps || (this._pulseGroupOps = new Map());
    const channelOps = this._pulseChannelOps || (this._pulseChannelOps = new Map());
    groupOps.clear();
    channelOps.clear();
    let i = 0;
    while (i < this._activePulses.length) {
      const pulse = this._activePulses[i];
      const { trig } = pulse;
      pulse.elapsed += dt;
      const { fadeIn, hold, fadeOut } = trig;
      let intensity = 0;
      const t = pulse.elapsed;
      if (t < fadeIn) { intensity = fadeIn > 0 ? t / fadeIn : 1; }
      else if (t < fadeIn + hold) { intensity = 1; }
      else if (t < fadeIn + hold + fadeOut) { intensity = fadeOut > 0 ? 1 - (t - fadeIn - hold) / fadeOut : 0; }
      const finished = pulse.elapsed >= pulse.totalDuration;
      if (trig.targetType === 1 && trig.targetGroup > 0) {
        if (this._groupSprites[trig.targetGroup]) {
          groupOps.delete(trig.targetGroup);
          groupOps.set(trig.targetGroup, finished || intensity <= 0.01 ? null : { trig, intensity: Math.min(1, intensity) });
        }
      } else if (trig.targetType === 0 && trig.targetChannel > 0 && colorManager) {
        let op = channelOps.get(trig.targetChannel);
        if (!op) {
          op = this._takePulseOp(trig.targetChannel);
          channelOps.set(trig.targetChannel, op);
        }
        if (intensity > 0.01) {
          const baseColor = colorManager.getColor(trig.targetChannel);
          const r = Math.min(255, Math.round(baseColor.r + (trig.color.r - baseColor.r) * intensity));
          const g = Math.min(255, Math.round(baseColor.g + (trig.color.g - baseColor.g) * intensity));
          const b = Math.min(255, Math.round(baseColor.b + (trig.color.b - baseColor.b) * intensity));
          op.hex = (r << 16) | (g << 8) | b;
          op.pulsed = true;
        }
        if (finished) op.pulsed = false;
      } else if (finished && trig.targetType === 0 && trig.targetChannel > 0) {
        let op = channelOps.get(trig.targetChannel);
        if (!op) {
          op = this._takePulseOp(trig.targetChannel);
          channelOps.set(trig.targetChannel, op);
        }
        op.pulsed = false;
      }
      if (finished) {
        this._activePulses.splice(i, 1);
      } else { i++; }
    }
    if (groupOps.size) this._colorDirty = true;
    const pulseBaseByChannel = new Map();
    for (const [groupId, op] of groupOps) {
      const sprites = this._groupSprites[groupId];
      if (!sprites) continue;
      for (const spr of sprites) {
        if (!spr || !spr.active || spr._cantColor || typeof spr.setTint !== "function") continue;
        const ch = spr._eeColorChannel;
        if (!op) {
          if (!spr._eePulsed) continue;
          spr._eePulsed = false;
          if (ch && colorManager) this._applyChannelTint(spr, ch, colorManager.getHex(ch), colorManager);
          else if (spr._isBlack) spr.setTint(0);
          else spr.clearTint();
          continue;
        }
        let base;
        if (ch && colorManager) {
          base = pulseBaseByChannel.get(ch);
          if (!base) {
            base = colorManager.getColor(ch);
            pulseBaseByChannel.set(ch, base);
          }
        } else {
          base = spr._isBlack ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
        }
        const { trig, intensity } = op;
        const target = trig.hsv
          ? applyChannelHsv(trig.copySource > 0 && colorManager ? colorManager.getColor(trig.copySource) : base, trig.hsv)
          : trig.color;
        const r = Math.round(base.r + (target.r - base.r) * intensity);
        const g = Math.round(base.g + (target.g - base.g) * intensity);
        const b = Math.round(base.b + (target.b - base.b) * intensity);
        spr.setTint((r << 16) | (g << 8) | b);
        spr._eePulsed = true;
      }
    }
    const canLimitToVisible = this._visMinSec >= 0 && this._visMaxSec >= this._visMinSec;
    let visibleOps = null;
    if (canLimitToVisible) {
      for (const [channel, op] of channelOps) {
        if (op.hex === null || !op.pulsed) continue;
        if (!visibleOps) {
          visibleOps = this._pulseVisibleOps || (this._pulseVisibleOps = new Map());
          visibleOps.clear();
        }
        visibleOps.set(String(channel), op);
        channelOps.delete(channel);
      }
    }
    if (visibleOps) {
      this._ensureColorChannelIndex();
      const stamp = this._colorIndexStamp;
      this._forEachVisibleColorSprite((spr) => {
        if (!spr || spr._eeTintStamp !== stamp || !spr.active) return;
        if (this._isSpriteHidden(spr)) return;
        const chans = spr._eeTintChannels;
        for (let i = 0; i < chans.length; i++) {
          const op = visibleOps.get(chans[i]);
          if (!op) continue;
          if (typeof spr.setTint === "function") spr.setTint(op.hex);
          spr._eePulsed = true;
        }
      });
    }
    for (const [channel, op] of channelOps) {
      if (!op.pulsed) this._colorDirty = true;
      const chSprites = this._colorChannelSprites[channel];
      if (!chSprites) continue;
      for (const spr of chSprites) {
        if (!spr || !spr.active) continue;
        if (op.hex !== null && typeof spr.setTint === "function") {
          if (!op.pulsed || !this._isSpriteHidden(spr)) spr.setTint(op.hex);
        }
        if (op.hex !== null || !op.pulsed) spr._eePulsed = op.pulsed;
      }
    }
  }
  _takePulseOp(channel) {
    const pool = this._pulseOpPool || (this._pulseOpPool = new Map());
    let op = pool.get(channel);
    if (!op) {
      op = { hex: null, pulsed: false };
      pool.set(channel, op);
    }
    op.hex = null;
    op.pulsed = false;
    return op;
  }

  resetPulseTriggers() {
    this._colorDirty = true;
    this._scene?._colorManager?.clearPulses?.();
    this._pulseTriggerIdx = 0;
    this._touchPulseTriggerActivated = new Set();
    this._activePulses = [];
    for (const gid in this._groupSprites || {}) {
      for (const spr of this._groupSprites[gid] || []) {
        if (!spr || !spr._eePulsed) continue;
        if (typeof spr.clearTint === "function") spr.clearTint();
        spr._eePulsed = false;
      }
    }
  }

  applyColorChannels(colorManager, onlyVisible = false) {
    if (onlyVisible && this._visMinSec >= 0 && this._visMaxSec >= this._visMinSec) {
      this._applyVisibleColorChannels(colorManager);
      return;
    }
    for (const chId in this._colorChannelSprites) {
      const sprites = this._colorChannelSprites[chId];
      if (!sprites || !sprites.length) continue;
      const hex = colorManager.getHex(parseInt(chId, 10));
      for (const spr of sprites) {
        if (!spr || !spr.active) continue;
        if (onlyVisible && this._isSpriteHidden(spr)) continue;
        this._applyChannelTint(spr, chId, hex, colorManager);
        this._applyChannelAlpha(spr, colorManager);
      }
    }
  }

  _applyChannelAlpha(spr, colorManager) {
    if (!spr || spr._eeActive || spr._eeAudioScale || spr._beastManaged) return;
    const ch = spr._eeColorChannel;
    if (!ch || !colorManager || typeof colorManager.getOpacity !== "function") return;
    const chOp = colorManager.getOpacity(ch);
    if (chOp === 1 && !spr._eeChannelAlphaApplied) return;
    spr._eeChannelAlphaApplied = true;
    const alpha = this._getGroupOpacityForSprite(spr);
    if (spr.alpha !== alpha) spr.alpha = alpha;
  }

  _applyChannelTint(spr, chId, hex, colorManager) {
    if (spr._cantColor) return;
    if (spr._eePulsed) return;
    if (spr._eeAudioScale && !spr._eeAudioTintable) return;
    if (spr._isSaw && spr._SawColor !== undefined) {
      spr.setTint(colorManager.getHex(spr._SawColor));
      return;
    }
    if (spr._isSaw) return;
    if (spr._isBlack && !spr._canColor) return;
    if (spr._blackDefault && typeof colorManager.hasColor === "function" && !colorManager.hasColor(chId)) return;
    if (spr._eeLighter) hex = this._lighterHex(hex);
    if (spr._eeHsv) hex = this._applyObjectHsv(spr, hex);
    if (typeof spr.setTint === "function") spr.setTint(hex);
  }

  _lighterHex(hex) {
    this._lighterCache ||= new Map();
    const cached = this._lighterCache.get(hex);
    if (cached !== undefined) return cached;
    const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
    const max = Math.max(r, g, b) / 255;
    const min = Math.min(r, g, b) / 255;
    const h = rgbToHsv(r, g, b).h;
    const sat = Math.max(0.0001, Math.min(1, (max === 0 ? 0 : (max - min) / max) * 0.65));
    const val = Math.max(0.0001, Math.min(1, max + 0.15));
    const c = val * sat;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = val - c;
    let rr = 0, gg = 0, bb = 0;
    if (h < 60) { rr = c; gg = x; }
    else if (h < 120) { rr = x; gg = c; }
    else if (h < 180) { gg = c; bb = x; }
    else if (h < 240) { gg = x; bb = c; }
    else if (h < 300) { rr = x; bb = c; }
    else { rr = c; bb = x; }
    const out = (Math.trunc((rr + m) * 255) << 16) | (Math.trunc((gg + m) * 255) << 8) | Math.trunc((bb + m) * 255);
    if (this._lighterCache.size > 4096) this._lighterCache.clear();
    this._lighterCache.set(hex, out);
    return out;
  }

  _applyObjectHsv(spr, hex) {
    if (spr._eeHsvIn === hex) return spr._eeHsvOut;
    const shifted = applyChannelHsv({ r: (hex >> 16) & 255, g: (hex >> 8) & 255, b: hex & 255 }, spr._eeHsv);
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    const out = (clamp(shifted.r) << 16) | (clamp(shifted.g) << 8) | clamp(shifted.b);
    spr._eeHsvIn = hex;
    spr._eeHsvOut = out;
    return out;
  }

  _ensureColorChannelIndex() {
    const channels = this._colorChannelSprites;
    let total = 0;
    for (const chId in channels) total += channels[chId] ? channels[chId].length : 0;
    if (this._colorIndexSrc === channels && this._colorIndexTotal === total) return;
    const stamp = (this._colorIndexStamp || 0) + 1;
    const unsectioned = [];
    const watch = new Set();
    for (const chId in channels) {
      const sprites = channels[chId];
      if (!sprites) continue;
      watch.add(chId);
      for (const spr of sprites) {
        if (!spr) continue;
        if (spr._eeTintStamp !== stamp) {
          spr._eeTintStamp = stamp;
          spr._eeTintChannels = [];
          if (!Number.isInteger(spr._eeSectionIndex)) unsectioned.push(spr);
        }
        spr._eeTintChannels.push(chId);
        if (spr._SawColor !== undefined) watch.add(String(spr._SawColor));
      }
    }
    this._colorIndexStamp = stamp;
    this._colorIndexSrc = channels;
    this._colorIndexTotal = total;
    this._unsectionedColorSprites = unsectioned;
    this._colorWatchChannels = [...watch];
    this._colorDirty = true;
  }

  _advanceColorRefresh(tintSprite) {
    let budget = 1500;
    while (budget > 0) {
      if (this._colorRefreshSec > this._visMaxSec) {
        const loose = this._unsectionedColorSprites;
        for (let i = 0; i < loose.length; i++) tintSprite(loose[i]);
        this._colorRefreshActive = false;
        return;
      }
      const section = this._sections[this._colorRefreshSec];
      if (!section) {
        this._colorRefreshSec++;
        this._colorRefreshIdx = 0;
        continue;
      }
      const end = Math.min(section.length, this._colorRefreshIdx + budget);
      for (let j = this._colorRefreshIdx; j < end; j++) tintSprite(section[j]);
      budget -= end - this._colorRefreshIdx;
      this._colorRefreshIdx = end;
      if (end >= section.length) {
        this._colorRefreshSec++;
        this._colorRefreshIdx = 0;
      }
    }
  }

  _forEachVisibleColorSprite(callback) {
    for (let i = this._visMinSec; i <= this._visMaxSec; i++) {
      const section = this._sections[i];
      if (!section) continue;
      for (let j = 0; j < section.length; j++) callback(section[j]);
    }
    const unsectioned = this._unsectionedColorSprites;
    for (let i = 0; i < unsectioned.length; i++) callback(unsectioned[i]);
  }

  _colorsNeedApply(colorManager) {
    let dirty = this._colorDirty === true;
    let full = dirty;
    const shiftSections = this._colorShiftSections || (this._colorShiftSections = []);
    shiftSections.length = 0;
    if (this._colorAppliedMin !== this._visMinSec || this._colorAppliedMax !== this._visMaxSec) {
      dirty = true;
      const oldMin = this._colorAppliedMin;
      const oldMax = this._colorAppliedMax;
      const newMin = this._visMinSec;
      const newMax = this._visMaxSec;
      const canSlide = !full
        && this._visibleColorByChannel
        && this._visibleColorStamp === this._colorIndexStamp
        && oldMin >= 0 && newMin >= 0
        && (this._colorSlideCount || 0) < 8;
      if (canSlide) {
        for (let i = newMin; i <= newMax; i++) {
          if (i < oldMin || i > oldMax) shiftSections.push(i);
        }
      } else {
        full = true;
      }
    }
    if (this._colorEnterQueue && this._colorEnterQueue.length) dirty = true;
    const changed = this._colorChangedChannels || (this._colorChangedChannels = []);
    changed.length = 0;
    const lastHex = this._colorLastHex || (this._colorLastHex = {});
    const lastHas = this._colorLastHas || (this._colorLastHas = {});
    const lastOp = this._colorLastOp || (this._colorLastOp = {});
    const canCheckHas = typeof colorManager.hasColor === "function";
    const watch = this._colorWatchChannels;
    for (let i = 0; i < watch.length; i++) {
      const chId = watch[i];
      const hex = colorManager.getHex(parseInt(chId, 10));
      const has = canCheckHas ? colorManager.hasColor(chId) : false;
      const op = colorManager.getOpacity ? colorManager.getOpacity(chId) : 1;
      if (lastHex[chId] !== hex || lastHas[chId] !== has || lastOp[chId] !== op) {
        lastHex[chId] = hex;
        lastHas[chId] = has;
        lastOp[chId] = op;
        dirty = true;
        changed.push(chId);
      }
    }
    this._colorFramesSinceApply = (this._colorFramesSinceApply || 0) + 1;
    if (this._colorFramesSinceApply >= 30 && !full && !this._colorRefreshActive) {
      this._colorRefreshActive = true;
      this._colorRefreshSec = this._visMinSec;
      this._colorRefreshIdx = 0;
    }
    if (this._colorRefreshActive) dirty = true;
    if (!this._visibleColorByChannel || this._visibleColorStamp !== this._colorIndexStamp) full = true;
    this._colorFullApply = full;
    return dirty;
  }

  _applyVisibleColorChannels(colorManager) {
    this._ensureColorChannelIndex();
    if (!this._colorsNeedApply(colorManager)) return;
    this._colorDirty = false;
    this._colorFramesSinceApply = 0;
    this._colorAppliedMin = this._visMinSec;
    this._colorAppliedMax = this._visMaxSec;
    const stamp = this._colorIndexStamp;
    const hexByChannel = {};
    const tintSprite = (spr) => {
      if (!spr || spr._eeTintStamp !== stamp || !spr.active) return;
      if (this._isSpriteHidden(spr)) return;
      const chans = spr._eeTintChannels;
      for (let i = 0; i < chans.length; i++) {
        const chId = chans[i];
        let hex = hexByChannel[chId];
        if (hex === undefined) hex = hexByChannel[chId] = colorManager.getHex(parseInt(chId, 10));
        this._applyChannelTint(spr, chId, hex, colorManager);
      }
      this._applyChannelAlpha(spr, colorManager);
    };
    if (!this._colorFullApply) {
      const byChannel = this._visibleColorByChannel;
      const changed = this._colorChangedChannels;
      const done = this._colorPartialSeen || (this._colorPartialSeen = new Set());
      done.clear();
      for (let i = 0; i < changed.length; i++) {
        const list = byChannel[changed[i]];
        if (!list) continue;
        for (let j = 0; j < list.length; j++) {
          const spr = list[j];
          if (done.has(spr)) continue;
          done.add(spr);
          tintSprite(spr);
        }
      }
      const adopt = (spr) => {
        if (!spr || spr._eeTintStamp !== stamp || !spr.active) return;
        const chans = spr._eeTintChannels;
        for (let j = 0; j < chans.length; j++) {
          const key = String(chans[j]);
          (byChannel[key] || (byChannel[key] = [])).push(spr);
        }
        if (spr._SawColor !== undefined) {
          const sawKey = String(spr._SawColor);
          (byChannel[sawKey] || (byChannel[sawKey] = [])).push(spr);
        }
        tintSprite(spr);
      };
      const slid = this._colorShiftSections;
      if (slid && slid.length) {
        for (let i = 0; i < slid.length; i++) {
          const section = this._sections[slid[i]];
          if (!section) continue;
          for (let j = 0; j < section.length; j++) adopt(section[j]);
        }
        this._colorSlideCount = (this._colorSlideCount || 0) + 1;
        slid.length = 0;
      }
      const entering = this._colorEnterQueue;
      if (entering && entering.length) {
        for (let i = 0; i < entering.length; i++) adopt(entering[i]);
        entering.length = 0;
      }
      if (this._colorRefreshActive) this._advanceColorRefresh(tintSprite);
      return;
    }
    if (this._colorEnterQueue) this._colorEnterQueue.length = 0;
    this._colorRefreshActive = false;
    this._colorSlideCount = 0;
    const byChannel = {};
    const addTo = (chId, spr) => {
      const key = String(chId);
      (byChannel[key] || (byChannel[key] = [])).push(spr);
    };
    this._forEachVisibleColorSprite((spr) => {
      if (!spr || spr._eeTintStamp !== stamp || !spr.active) return;
      const chans = spr._eeTintChannels;
      for (let i = 0; i < chans.length; i++) addTo(chans[i], spr);
      if (spr._SawColor !== undefined) addTo(spr._SawColor, spr);
      tintSprite(spr);
    });
    this._visibleColorByChannel = byChannel;
    this._visibleColorStamp = stamp;
  }
  resetEnterEffectTriggers() {
    this._restoreAreaVisuals(true);
    this._pendingAreaVisuals = null;
    this._areaVisualSprites = new Set();
    this._enterEffectTriggerIdx = 0;
    this._touchEnterEffectTriggerActivated = new Set();
    this._activeEnterEffect = 0;
    this._activeExitEffect = 0;
    this._customEnterTriggerIdx = 0;
    this._touchCustomEnterTriggerActivated = new Set();
    this._customEnterEffects = [Array.from({ length: 101 }, () => []), Array.from({ length: 101 }, () => [])];
    this._areaTriggerIdx = 0;
    this._touchAreaTriggerActivated = new Set();
    this._activeAreaEffects = [];
    this._areaTintedSprites = new Set();
    for (let _0x17a21d = 0; _0x17a21d < this._sections.length; _0x17a21d++) {
      if (!this._flatDepth) this._setSectionVisible(_0x17a21d, true);
      const _0x14a035 = this._sections[_0x17a21d];
      if (_0x14a035) {
        for (let _0x13e116 = 0; _0x13e116 < _0x14a035.length; _0x13e116++) {
          const visMinSection = _0x14a035[_0x13e116];
          visMinSection._eeActive = false;
          const showtheportalthing = !visMinSection._eePortalGuide || (!window.isEditor && window.enablePortalGuide !== false);
          const showtheorbthing = !visMinSection._eeOrbGuide || (!window.isEditor && window.enableOrbGuide !== false);
          const showthebeastthing = visMinSection._beastStaticHidden !== true;
          const showeditoronly = !visMinSection._eeEditorOnly || !!window.isEditor;
          visMinSection.visible = showtheportalthing && showtheorbthing && showthebeastthing && showeditoronly;
          if (visMinSection._beastManaged) {
            visMinSection._eeEffectOffsetX = 0;
            visMinSection._eeEffectOffsetY = 0;
            visMinSection._eeEffectScale = 1;
            visMinSection.setAlpha(this._getGroupOpacityForSprite(visMinSection));
            if (visMinSection._eeEnterTinted) this._restoreEnterTint(visMinSection);
          if (visMinSection._eeAreaTinted) this._restoreAreaTint(visMinSection);
            if (visMinSection._eeEnterRotated) visMinSection.rotation = visMinSection._eeEnterBaseRotation !== undefined ? visMinSection._eeEnterBaseRotation : (visMinSection._eeInitialRotationRad !== undefined ? visMinSection._eeInitialRotationRad : 0);
            visMinSection._eeEnterRotated = false;
            visMinSection._eeEnterBaseRotation = undefined;
            visMinSection._eeEnterTransformed = false;
            continue;
          }
          visMinSection.x = visMinSection._eeWorldX + (visMinSection._eeVisOffX || 0);
          visMinSection.y = visMinSection._eeBaseY + (visMinSection._eeVisOffY || 0);
          if (!visMinSection._eeAudioScale) {
            this._setEffectScale(visMinSection, 1);
          }
          visMinSection._eeCustomAlphaPending = false;
          visMinSection.setAlpha(this._getGroupOpacityForSprite(visMinSection));
          if (visMinSection._eeEnterTinted) this._restoreEnterTint(visMinSection);
          if (visMinSection._eeAreaTinted) this._restoreAreaTint(visMinSection);
          if (visMinSection._eeEnterRotated) visMinSection.rotation = visMinSection._eeEnterBaseRotation !== undefined ? visMinSection._eeEnterBaseRotation : (visMinSection._eeInitialRotationRad !== undefined ? visMinSection._eeInitialRotationRad : 0);
          visMinSection._eeEnterRotated = false;
          visMinSection._eeEnterBaseRotation = undefined;
          visMinSection._eeEnterTransformed = false;
        }
      }
    }
  }
  _setEffectScale(spr, multiplier) {
    const baseUniform = Number(spr._eeBaseScale);
    const baseX = baseUniform > 0 ? baseUniform : (spr._eeObjScaleX ?? 1);
    const baseY = baseUniform > 0 ? baseUniform : (spr._eeObjScaleY ?? 1);
    const pulse = spr._eePulseMult || 1;
    const gs = this._getGroupScaleForSprite(spr);
    spr._eeEffectMult = multiplier;
    spr._eeEffectMultX = multiplier;
    spr._eeEffectMultY = multiplier;
    const targetX = baseX * multiplier * pulse * gs.x;
    const targetY = baseY * multiplier * pulse * gs.y;
    if (spr.scaleX !== targetX || spr.scaleY !== targetY) spr.setScale(targetX, targetY);
  }
  _setEffectScaleXY(spr, multX, multY) {
    const baseUniform = Number(spr._eeBaseScale);
    const baseX = baseUniform > 0 ? baseUniform : (spr._eeObjScaleX ?? 1);
    const baseY = baseUniform > 0 ? baseUniform : (spr._eeObjScaleY ?? 1);
    const pulse = spr._eePulseMult || 1;
    const gs = this._getGroupScaleForSprite(spr);
    spr._eeEffectMult = multX === multY ? multX : 1;
    spr._eeEffectMultX = multX;
    spr._eeEffectMultY = multY;
    const targetX = baseX * multX * pulse * gs.x;
    const targetY = baseY * multY * pulse * gs.y;
    if (spr.scaleX !== targetX || spr.scaleY !== targetY) spr.setScale(targetX, targetY);
  }
  _restoreEnterTransforms(spr) {
    if (!spr) return;
    if (!spr._beastManaged) {
      const baseX = spr._eeWorldX + (spr._eeVisOffX || 0);
      const baseY = spr._eeBaseY + (spr._eeVisOffY || 0);
      if (spr.x !== baseX) spr.x = baseX;
      if (spr.y !== baseY) spr.y = baseY;
      if (!spr._eeAudioScale) this._setEffectScale(spr, 1);
    } else {
      spr._eeEffectOffsetX = 0;
      spr._eeEffectOffsetY = 0;
      spr._eeEffectScale = 1;
    }
    if (spr._eeEnterRotated) {
      spr.rotation = spr._eeEnterBaseRotation !== undefined ? spr._eeEnterBaseRotation : (spr._eeInitialRotationRad !== undefined ? spr._eeInitialRotationRad : 0);
    }
    spr._eeEnterRotated = false;
    spr._eeEnterBaseRotation = undefined;
    spr._eeEnterTransformed = false;
  }
  _getGroupScaleForSprite(spr) {
    const groups = spr && spr._eeGroups;
    const scales = this._groupScales;
    let sx = 1, sy = 1;
    if (groups && groups.length && scales) {
      for (let i = 0; i < groups.length; i++) {
        const sc = scales[groups[i]];
        if (!sc) continue;
        if (Number.isFinite(sc.sx)) sx *= sc.sx;
        if (Number.isFinite(sc.sy)) sy *= sc.sy;
      }
    }
    return { x: sx, y: sy };
  }
  _getGroupOpacityForSprite(spr) {
    const groups = spr && spr._eeGroups;
    const opacities = this._groupOpacity;
    let op = 1;
    if (groups && groups.length && opacities) {
      for (let i = 0; i < groups.length; i++) {
        const g = opacities[groups[i]];
        if (g !== undefined && g < op) op = g;
      }
    }
    const chCm = spr && spr._eeColorChannel && this._scene && this._scene._colorManager;
    if (chCm && typeof chCm.getOpacity === "function") {
      op *= chCm.getOpacity(spr._eeColorChannel);
    }
    if (spr && spr._eeIsGlowSprite) {
      op *= this._getGlowAlphaMultiplier();
    } else if (spr && spr._eeOrigAlpha !== undefined && spr._eeOrigAlpha !== 1) {
      op *= spr._eeOrigAlpha;
    }
    if (spr && spr._eeApproachAlpha !== undefined) op *= spr._eeApproachAlpha;
    return op;
  }

  _updateInvisibleBlockOpacity() {
    const entries = this._invisibleBlockEntries;
    if (!entries.length) return;
    const scene = this._scene;
    const playerX = Number(scene?._playerWorldX);
    if (!Number.isFinite(playerX)) return;
    const fadeDistance = Math.max(1, screenWidth / 2.5);
    const activeDistance = fadeDistance + 100;
    const minX = playerX - activeDistance;
    const maxX = playerX + activeDistance;
    const setOpacity = (entry, alpha) => {
      if (Math.abs(entry.alpha - alpha) < 0.001) return;
      entry.alpha = alpha;
      for (const sprite of entry.sprites) {
        if (!sprite?.active) continue;
        sprite._eeApproachAlpha = alpha;
        sprite.setAlpha(this._getGroupOpacityForSprite(sprite));
      }
    };
    for (const entry of this._activeInvisibleBlocks) {
      if (entry.removed || entry.x < minX || entry.x > maxX) {
        setOpacity(entry, 0);
        this._activeInvisibleBlocks.delete(entry);
      }
    }
    let low = 0;
    let high = entries.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (entries[mid].x < minX) low = mid + 1;
      else high = mid;
    }
    for (let i = low; i < entries.length && entries[i].x <= maxX; i++) {
      const entry = entries[i];
      if (entry.removed) continue;
      const distanceX = Math.abs(entry.x - playerX);
      const opacity = Math.max(0, Math.min(1, distanceX / fadeDistance));
      this._activeInvisibleBlocks.add(entry);
      setOpacity(entry, opacity);
    }
  }

  applyAreaEffects(dtSec) {
    this._stepAreaEdits(dtSec);
    this._restoreAreaVisuals();
    const effects = this._activeAreaEffects;
    const prev = this._areaTintedSprites || (this._areaTintedSprites = new Set());
    const next = new Set();
    const plannedTint = new Map();
    const plannedVis = new Map();
    this._pendingAreaVisuals = null;
    const scene = this._scene || {};
    if (Array.isArray(effects) && effects.length) {
      const cm = this._colorManager || scene._colorManager || null;
      const state = scene._state;
      const state2 = scene._state2;
      const camX = Number(this._cameraXRef?.value ?? this._cameraXRef?._v ?? scene._cameraX ?? 0) || 0;
      const camY = Number(scene._cameraY ?? 0) || 0;
      const sw = typeof screenWidth === "number" ? screenWidth : 1138;
      const sh = typeof screenHeight === "number" ? screenHeight : 640;
      const zoom = Math.max(0.05, Number(scene._camZoom) || 1);
      const viewCenterX = camX + sw / 2;
      const visibleHalfW = (sw / zoom) / 2 + 200;
      const viewMinX = viewCenterX - visibleHalfW;
      const viewMaxX = viewCenterX + visibleHalfW;
      const sorted = effects.slice().sort((a, b) => (Number(b?.priority) || 0) - (Number(a?.priority) || 0));
      for (const eff of sorted) {
        if (!eff) continue;
        const kind = Number(eff.kind) || 0;
        if (kind !== 3010 && kind !== 3006 && kind !== 3007 && kind !== 3008 && kind !== 3009) continue;
        if (!(eff.length > 0) || !(eff.targetGroup > 0)) continue;
        if (kind === 3010 && (((!eff.hsvMode) && eff.tintChannel <= 0) || !(eff.tint > 0) || (eff.hsvMode && !eff.hsv))) continue;
        const scaleX = Number.isFinite(eff.scaleX) ? eff.scaleX : 1;
        const scaleY = Number.isFinite(eff.scaleY) ? eff.scaleY : 1;
        if (kind === 3008 && ((scaleX === 1 && scaleY === 1) || (scaleX === 0 && scaleY === 0))) continue;
        if (kind === 3007 && !(eff.rotation)) continue;
        if (kind === 3009) {
          const from = Math.max(0, Math.min(1, Number.isFinite(eff.fromOpacity) ? eff.fromOpacity : 1));
          const to = Math.max(0, Math.min(1, Number.isFinite(eff.toOpacity) ? eff.toOpacity : 1));
          if (from === 1 && to === 1) continue;
        }
        if (kind === 3006) {
          if (eff.xyMode) {
            if (!(eff.moveX || eff.moveY)) continue;
          } else if (!(eff.moveDistance) && !eff.relative) continue;
        }
        const sprites = this._getUniqueGroupSprites ? this._getUniqueGroupSprites(eff.targetGroup) : [];
        if (!sprites.length) continue;
        let cx = 0, cy = 0;
        const sp = eff.centerSpecial | 0;
        if (sp !== 0) {
          const halfW = sw / 2, halfH = sh / 2;
          if (sp === -1) { cx = Number(scene._playerWorldX ?? 0) || 0; cy = Number(state?.y ?? 0) || 0; }
          else if (sp === -2) { cx = Number(scene._player2WorldX ?? scene._playerWorldX ?? 0) || 0; cy = Number(state2?.y ?? state?.y ?? 0) || 0; }
          else if (sp === -3) { cx = camX + halfW; cy = T - (halfH - camY); }
          else if (sp === -4) { cx = camX; cy = T - (sh - camY); }
          else if (sp === -5) { cx = camX; cy = T - (halfH - camY); }
          else if (sp === -6) { cx = camX; cy = T - (0 - camY); }
          else if (sp === -7) { cx = camX + halfW; cy = T - (sh - camY); }
          else if (sp === -8) { cx = camX + halfW; cy = T - (0 - camY); }
          else if (sp === -9) { cx = camX + sw; cy = T - (sh - camY); }
          else if (sp === -10) { cx = camX + sw; cy = T - (halfH - camY); }
          else if (sp === -11) { cx = camX + sw; cy = T - (0 - camY); }
        } else if (eff.centerGroup > 0) {
          const cs = (this._getAllGroupSprites ? this._getAllGroupSprites(eff.centerGroup) : (this._getUniqueGroupSprites ? this._getUniqueGroupSprites(eff.centerGroup) : []));
          if (cs.length) { cx = cs[0]._eeWorldX; cy = T - cs[0]._eeBaseY; }
          else {
            const guide = this._getCameraGuideCenter ? this._getCameraGuideCenter(eff.centerGroup) : null;
            if (guide) { cx = guide.x; cy = T - guide.baseY; }
          }
        }
        cx += eff.offset || 0;
        cy += eff.offsetY || 0;
        const modFront = eff.twoDir ? -Math.abs(Number.isFinite(eff.modFront) ? eff.modFront : 1) : (Number.isFinite(eff.modFront) ? eff.modFront : 1);
        const modBack = Number.isFinite(eff.modBack) ? eff.modBack : 1;
        const axis = eff.dirType === 1 ? 1 : eff.dirType === 2 ? 2 : 0;
        const from = Math.max(0, Math.min(1, Number.isFinite(eff.fromOpacity) ? eff.fromOpacity : 1));
        const to = Math.max(0, Math.min(1, Number.isFinite(eff.toOpacity) ? eff.toOpacity : 1));
        const tintHsv = kind === 3010 && eff.hsvMode ? eff.hsv : null;
        const tintColor = kind === 3010 && !tintHsv && cm && typeof cm.getColor === "function" ? cm.getColor(eff.tintChannel) : null;
        for (const spr of sprites) {
          if (!spr || !spr.active) continue;
          const sx = spr._eeWorldX;
          if (!Number.isFinite(sx) || sx < viewMinX || sx > viewMaxX) continue;
          const sy = T - spr._eeBaseY;
          if (kind === 3006) {
            const delta = this._getAreaMoveDelta(eff, sx, sy, cx, cy);
            if (!delta) continue;
            let moveInfo = plannedVis.get(spr);
            if (!moveInfo) {
              moveInfo = { dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, fadeStrength: -1, fadeFrom: 1, fadeTo: 1, fadeV: 0 };
              plannedVis.set(spr, moveInfo);
            }
            moveInfo.dx += delta.dx;
            moveInfo.dy += delta.dy;
            continue;
          }
          let d;
          if (axis === 1) {
            const rd = sx - cx;
            d = rd * (rd < 0 ? modFront : modBack);
          } else if (axis === 2) {
            const rd = sy - cy;
            d = rd * (rd < 0 ? modFront : modBack);
          } else {
            const dx = sx - cx, dy = sy - cy;
            d = Math.sqrt(dx * dx + dy * dy);
          }
          const ratio = d / eff.length;
          let v;
          const dz = Number(eff.deadzone) || 0;
          if (dz === 0 || dz >= 1) v = ratio >= 1 ? 1 : ratio <= 0 ? 0 : ratio;
          else {
            const tv = (ratio - dz) / (1 - dz);
            v = tv >= 1 ? 1 : tv <= 0 ? 0 : tv;
          }
          if (eff.inbound) v = 1 - v;
          if (v >= 1) continue;
          if (kind === 3010) {
            const eased = (typeof Easing !== "undefined" && Easing.sample)
              ? Easing.sample(eff.easeType || 0, eff.easeRate > 0 ? eff.easeRate : 2, v) : v;
            const share = Math.max(0, Math.min(1, (eff.tint || 0) * (1 - eased)));
            if (share > 0) plannedTint.set(spr, { channel: eff.tintChannel, targetColor: tintColor, share, hsv: tintHsv, mainOnly: !!eff.mainOnly, detailOnly: !!eff.detailOnly });
            continue;
          }
          let info = plannedVis.get(spr);
          if (!info) {
            info = { dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, fadeStrength: -1, fadeFrom: 1, fadeTo: 1, fadeV: 0 };
            plannedVis.set(spr, info);
          }
          if (kind === 3009) {
            const strength = 1 - v;
            if (strength > info.fadeStrength) {
              info.fadeStrength = strength;
              info.fadeFrom = from;
              info.fadeTo = to;
              info.fadeV = v;
            }
            continue;
          }
          const eased = (typeof Easing !== "undefined" && Easing.sample)
            ? Easing.sample(eff.easeType || 0, eff.easeRate > 0 ? eff.easeRate : 2, v) : v;
          const k = 1 - eased;
          if (kind === 3008) {
            info.scaleX *= 1 + (scaleX - 1) * k;
            info.scaleY *= 1 + (scaleY - 1) * k;
          } else if (kind === 3007) {
            info.rotation += eff.rotation * k;
          }
        }
      }
      const pendingVis = new Map();
      for (const [spr, info] of plannedVis) {
        let opacity = 1;
        if (info.fadeStrength >= 0) opacity = Math.max(0, Math.min(1, info.fadeFrom + (info.fadeTo - info.fadeFrom) * info.fadeV));
        const out = {
          dx: info.dx,
          dy: info.dy,
          scaleX: info.scaleX,
          scaleY: info.scaleY,
          rotation: info.rotation,
          opacity
        };
        const changed = Math.abs(out.dx) > 1e-9 || Math.abs(out.dy) > 1e-9 || Math.abs(out.scaleX - 1) > 1e-9 || Math.abs(out.scaleY - 1) > 1e-9 || Math.abs(out.rotation) > 1e-9 || Math.abs(out.opacity - 1) > 1e-9;
        if (changed) pendingVis.set(spr, out);
      }
      for (const [spr, info] of plannedTint) {
        if (this._applyAreaTint(spr, info, cm)) next.add(spr);
      }
      this._pendingAreaVisuals = pendingVis.size ? pendingVis : null;
    }
    for (const spr of prev) {
      if (!next.has(spr) && spr && spr._eeAreaTinted) this._restoreAreaTint(spr);
    }
    this._areaTintedSprites = next;
  }
  _restoreAreaVisuals(force = false) {
    const set = this._areaVisualSprites;
    if (!set || !set.size) {
      this._areaVisualSprites = new Set();
      return;
    }
    for (const spr of [...set]) this._restoreAreaVisual(spr, force);
    set.clear();
  }
  _restoreAreaVisual(spr, force = false) {
    if (!spr) return;
    const prev = spr._eeAreaVisPrev;
    spr._eeAreaVisPrev = undefined;
    spr._eeAreaVisActive = false;
    if (this._areaVisualSprites) this._areaVisualSprites.delete(spr);
    if (!prev || !spr.scene) return;
    const eq = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) <= 1e-5;
    if (force || eq(spr.x, prev.appliedX)) spr.x = prev.x;
    if (force || eq(spr.y, prev.appliedY)) spr.y = prev.y;
    if (force || (eq(spr.scaleX, prev.appliedScaleX) && eq(spr.scaleY, prev.appliedScaleY))) {
      if (typeof spr.setScale === "function") spr.setScale(prev.scaleX, prev.scaleY);
      else {
        spr.scaleX = prev.scaleX;
        spr.scaleY = prev.scaleY;
      }
    }
    if (force || eq(spr.rotation, prev.appliedRotation)) spr.rotation = prev.rotation;
    if (force || eq(spr.alpha, prev.appliedAlpha)) {
      if (typeof spr.setAlpha === "function") spr.setAlpha(prev.alpha);
      else spr.alpha = prev.alpha;
    }
  }
  applyAreaVisuals() {
    const pending = this._pendingAreaVisuals;
    this._pendingAreaVisuals = null;
    if (!pending || !pending.size) return;
    const set = this._areaVisualSprites || (this._areaVisualSprites = new Set());
    for (const [spr, info] of pending) {
      if (!spr || !spr.scene || !spr.active) continue;
      if (spr._eeAreaVisActive) this._restoreAreaVisual(spr);
      const before = {
        x: spr.x,
        y: spr.y,
        scaleX: spr.scaleX,
        scaleY: spr.scaleY,
        rotation: spr.rotation || 0,
        alpha: spr.alpha,
        appliedX: spr.x,
        appliedY: spr.y,
        appliedScaleX: spr.scaleX,
        appliedScaleY: spr.scaleY,
        appliedRotation: spr.rotation || 0,
        appliedAlpha: spr.alpha
      };
      const dx = info.dx || 0;
      const dy = info.dy || 0;
      if (dx !== 0) spr.x += dx;
      if (dy !== 0) spr.y -= dy;
      const sx = Number.isFinite(info.scaleX) ? info.scaleX : 1;
      const sy = Number.isFinite(info.scaleY) ? info.scaleY : 1;
      if (sx !== 1 || sy !== 1) {
        if (typeof spr.setScale === "function") spr.setScale(spr.scaleX * sx, spr.scaleY * sy);
        else {
          spr.scaleX *= sx;
          spr.scaleY *= sy;
        }
      }
      const rot = info.rotation || 0;
      if (rot !== 0) spr.rotation = (spr.rotation || 0) + rot * Math.PI / 180;
      const op = Number.isFinite(info.opacity) ? info.opacity : 1;
      if (op !== 1) {
        const nextAlpha = Math.max(0, Math.min(1, (spr.alpha ?? 1) * op));
        if (typeof spr.setAlpha === "function") spr.setAlpha(nextAlpha);
        else spr.alpha = nextAlpha;
      }
      before.appliedX = spr.x;
      before.appliedY = spr.y;
      before.appliedScaleX = spr.scaleX;
      before.appliedScaleY = spr.scaleY;
      before.appliedRotation = spr.rotation || 0;
      before.appliedAlpha = spr.alpha;
      spr._eeAreaVisPrev = before;
      spr._eeAreaVisActive = true;
      set.add(spr);
    }
    this._areaVisualSprites = set;
  }
  _applyAreaTint(spr, info, colorManager) {
    if (!spr || spr._cantColor || (spr._isBlack && !spr._canColor)) return false;
    if (info.mainOnly && spr._eeEnterColorKind !== 1) return false;
    if (info.detailOnly && spr._eeEnterColorKind !== 2) return false;
    let chColor = info.hsv ? null : (info.targetColor || (colorManager && typeof colorManager.getColor === "function" ? colorManager.getColor(info.channel) : null));
    if (!info.hsv && !chColor) return false;
    const curHex = ((spr.tintTopLeft ?? 0xffffff) >>> 0) & 0xffffff;
    if (!spr._eeAreaTinted) {
      spr._eeAreaTinted = true;
      spr._eeAreaBaseTint = curHex;
    }
    const baseHex = spr._eeAreaBaseTint ?? curHex;
    const br = (baseHex >> 16) & 255, bg = (baseHex >> 8) & 255, bb = baseHex & 255;
    if (info.hsv) chColor = applyChannelHsv({ r: br, g: bg, b: bb }, info.hsv);
    const share = Math.max(0, Math.min(1, info.share));
    const r = Math.round(br + (chColor.r - br) * share);
    const g = Math.round(bg + (chColor.g - bg) * share);
    const b = Math.round(bb + (chColor.b - bb) * share);
    const outHex = (((r & 255) << 16) | ((g & 255) << 8) | (b & 255)) >>> 0;
    if (typeof spr.setTint === "function" && curHex !== outHex) spr.setTint(outHex);
    return true;
  }
  _restoreAreaTint(spr) {
    if (!spr || !spr._eeAreaTinted) return;
    const baseHex = spr._eeAreaBaseTint;
    spr._eeAreaTinted = false;
    spr._eeAreaBaseTint = undefined;
    if (baseHex !== undefined && typeof spr.setTint === "function") spr.setTint(baseHex);
  }
  _applyEnterTint(spr, info, colorManager) {
    if (!spr || spr._cantColor || (spr._isBlack && !spr._canColor)) return;
    if (info.mainOnly && spr._eeEnterColorKind !== 1) return;
    if (info.detailOnly && spr._eeEnterColorKind !== 2) return;
    let chColor = info.hsv ? null : (colorManager && typeof colorManager.getColor === "function" ? colorManager.getColor(info.channel) : null);
    if (!info.hsv && !chColor) return;
    const curHex = ((spr.tintTopLeft ?? 0xffffff) >>> 0) & 0xffffff;
    if (!spr._eeEnterTinted) {
      spr._eeEnterTinted = true;
      spr._eeEnterBaseTint = curHex;
    }
    const baseHex = spr._eeEnterBaseTint ?? curHex;
    const br = (baseHex >> 16) & 255, bg = (baseHex >> 8) & 255, bb = baseHex & 255;
    if (info.hsv) chColor = applyChannelHsv({ r: br, g: bg, b: bb }, info.hsv);
    const share = Math.max(0, Math.min(1, info.share));
    const r = Math.round(br + (chColor.r - br) * share);
    const g = Math.round(bg + (chColor.g - bg) * share);
    const b = Math.round(bb + (chColor.b - bb) * share);
    const outHex = (((r & 255) << 16) | ((g & 255) << 8) | (b & 255)) >>> 0;
    spr._eeEnterLastTint = outHex;
    if (typeof spr.setTint === "function" && curHex !== outHex) spr.setTint(outHex);
  }
  _restoreEnterTint(spr) {
    if (!spr || !spr._eeEnterTinted) return;
    const baseHex = spr._eeEnterBaseTint;
    spr._eeEnterTinted = false;
    spr._eeEnterLastTint = undefined;
    spr._eeEnterBaseTint = undefined;
    if (baseHex !== undefined && typeof spr.setTint === "function") spr.setTint(baseHex);
  }
  applyEnterEffects(_0x2f36ed) {
    this._updateInvisibleBlockOpacity();
    const _0x221c93 = 400;
    const _0xa24372 = 140;
    const _0x5e9f2a = 200;
    const _0x29a51b = _0x2f36ed;
    const _0x548004 = _0x2f36ed + screenWidth;
    const _0x49c6d8 = _0x2f36ed + screenWidth / 2;
    const calmMin = _0x29a51b + _0xa24372;
    const calmMax = _0x548004 - _0xa24372;
    const _enterCustom = this._customEnterEffects || null;
    const _enterColorManager = this._colorManager || this._scene?._colorManager || null;
    const _0x2d8f53 = Math.max(0, Math.floor((_0x29a51b - _0xa24372) / _0x221c93));
    const _0x2b19db = Math.min(this._sections.length - 1, Math.floor((_0x548004 + _0xa24372) / _0x221c93));
    for (let _0x1bd44f = _0x2d8f53; _0x1bd44f <= _0x2b19db; _0x1bd44f++) {
      const _0x2cff29 = this._sections[_0x1bd44f];
      if (!_0x2cff29) {
        continue;
      }
      const _0x20a3bb = _0x1bd44f * _0x221c93;
      const _0x8f9d56 = _0x20a3bb >= _0x29a51b + _0xa24372 && _0x20a3bb + _0x221c93 <= _0x548004 - _0xa24372;
      for (let _0x54aba7 = 0; _0x54aba7 < _0x2cff29.length; _0x54aba7++) {
        const effectSprite = _0x2cff29[_0x54aba7];
        if (effectSprite._coinPickupAnimating) continue;
        const _csWorldX = effectSprite._eeWorldX;
        const _enterSide = _csWorldX > _0x49c6d8 ? 1 : 0;
        const _enterChRaw = effectSprite._eeEnterChannel ?? 0;
        const _enterCh = _enterChRaw >= 0 && _enterChRaw <= 100 ? _enterChRaw : 0;
        const _enterList = _enterCustom ? _enterCustom[_enterSide][_enterCh] : null;
        const _hasCustomEnter = !!(_enterList && _enterList.length);
        const _ignoreCustomEnter = !!effectSprite._eeDontEnter;
        if (!effectSprite._eeActive && !effectSprite._eeEnterTinted && !effectSprite._eeEnterTransformed && !_hasCustomEnter && effectSprite._eeWorldX >= calmMin && effectSprite._eeWorldX <= calmMax) continue;
        if (_0x8f9d56 && !_hasCustomEnter) {
          if (effectSprite._eeActive) {
            effectSprite._eeActive = false;
            if (effectSprite._beastManaged) {
              effectSprite._eeEffectOffsetX = 0;
              effectSprite._eeEffectOffsetY = 0;
              effectSprite._eeEffectScale = 1;
            } else {
              effectSprite.y = effectSprite._eeBaseY + (effectSprite._eeVisOffY || 0);
              effectSprite.x = effectSprite._eeWorldX + (effectSprite._eeVisOffX || 0);
              if (!effectSprite._eeAudioScale && effectSprite._eeEffectMult !== 1) {
                this._setEffectScale(effectSprite, 1);
              }
            }
            effectSprite.setAlpha(this._getGroupOpacityForSprite(effectSprite));
          }
          if (effectSprite._eeEnterTinted) this._restoreEnterTint(effectSprite);
          if (effectSprite._eeEnterTransformed || effectSprite._eeEnterRotated) this._restoreEnterTransforms(effectSprite);
          if (effectSprite._eeCustomAlphaPending) {
            effectSprite._eeCustomAlphaPending = false;
            effectSprite.setAlpha(this._getGroupOpacityForSprite(effectSprite));
          }
          continue;
        }
        const _0xeded99 = effectSprite._eeWorldX;
        const _0x1b2883 = _0xeded99 > _0x49c6d8;
        let _0x289aa2;
        _0x289aa2 = _0x1b2883 ? Math.max(0, Math.min(1, (_0x548004 - _0xeded99) / _0xa24372)) : Math.max(0, Math.min(1, (_0xeded99 - _0x29a51b) / _0xa24372));
        const _eeFadeK = (_hasCustomEnter || effectSprite._eeDontFade) ? 1 : _0x289aa2;
        const _eeEnterK = (_hasCustomEnter || effectSprite._eeDontEnter) ? 1 : _0x289aa2;
        if (_hasCustomEnter) {
          let _customOpacity = 1;
          let _customTint = null;
          let _customDx = 0;
          let _customDy = 0;
          let _customScaleX = 1;
          let _customScaleY = 1;
          let _customScaled = false;
          let _customRotated = false;
          let _customRotation = 1;
          if (!_ignoreCustomEnter) {
            const _edgeX = _enterSide === 1 ? _0x548004 : _0x29a51b;
            const _tDir = _enterSide === 1 ? -1 : 1;
            for (let _ei = 0; _ei < _enterList.length; _ei++) {
              const _eff = _enterList[_ei];
              if (!_eff || !(_eff.length > 0)) continue;
              let _t = _tDir * (_0xeded99 - (_edgeX + (_eff.offset || 0))) / _eff.length;
              const _dead = _eff.deadzone || 0;
              if (_dead !== 0 && _dead !== 1) _t = (_t - _dead) / (1 - _dead);
              if (!(_t < 1)) continue;
              if (_t < 0) _t = 0;
              if (_eff.kind === 3017) {
                const _easeRate = _eff.easeRate > 0 ? _eff.easeRate : 2;
                const _ek = 1 - Easing.sample(_eff.easeType || 0, _easeRate, _t);
                if (_eff.xyMode) {
                  const _mx = _tDir * (_eff.moveX || 0);
                  const _my = _tDir * (_eff.moveY || 0);
                  if (_mx !== 0 || _my !== 0) {
                    _customDx += _ek * _mx;
                    _customDy += _ek * _my;
                  }
                } else {
                  const _dist = (_eff.distance || 0) * _ek;
                  if (_dist !== 0) {
                    const _rad = ((_eff.angle || 0) - 90) * Math.PI / 180;
                    _customDx += Math.cos(_rad) * _dist;
                    _customDy += Math.sin(_rad) * _dist;
                  }
                }
              } else if (_eff.kind === 3018) {
                const _rot = _eff.rotation || 0;
                if (_rot !== 0) {
                  const _easeRate = _eff.easeRate > 0 ? _eff.easeRate : 2;
                  _customRotation += _rot * (1 - Easing.sample(_eff.easeType || 0, _easeRate, _t));
                  _customRotated = true;
                }
              } else if (_eff.kind === 3019) {
                const _a = Number.isFinite(_eff.scaleX) ? _eff.scaleX : 1;
                const _b = Number.isFinite(_eff.scaleY) ? _eff.scaleY : 1;
                if (_a !== 0 || _b !== 0) {
                  const _easeRate = _eff.easeRate > 0 ? _eff.easeRate : 2;
                  const _ek = 1 - Easing.sample(_eff.easeType || 0, _easeRate, _t);
                  _customScaleX *= _ek * (_a - 1) + 1;
                  _customScaleY *= _ek * (_b - 1) + 1;
                  _customScaled = true;
                }
              } else if (_eff.kind === 3020) {
                if (!effectSprite._eeDontFade) {
                  const _easeRate = _eff.easeRate > 0 ? _eff.easeRate : 2;
                  const _et = Easing.sample(_eff.easeType || 0, _easeRate, _t);
                  const _edgeOp = Math.max(0, Math.min(1, Number.isFinite(_eff.opacity) ? _eff.opacity : 0));
                  _customOpacity *= _edgeOp + (1 - _edgeOp) * _et;
                }
              } else if (_eff.kind === 3021) {
                const _share = Math.max(0, Math.min(1, (_eff.tint || 0) * (1 - _t)));
                const _hsv = _eff.hsvMode ? _eff.hsv : null;
                if (_share > 0 && (_hsv || (!_eff.hsvMode && _eff.tintChannel > 0))) _customTint = { channel: _eff.tintChannel, share: _share, hsv: _hsv, mainOnly: !!_eff.mainOnly, detailOnly: !!_eff.detailOnly };
              }
            }
          }
          if (effectSprite._eeActive) {
            effectSprite._eeActive = false;
            if (effectSprite._beastManaged) {
              effectSprite._eeEffectOffsetX = 0;
              effectSprite._eeEffectOffsetY = 0;
              effectSprite._eeEffectScale = 1;
            } else {
              effectSprite.y = effectSprite._eeBaseY + (effectSprite._eeVisOffY || 0);
              effectSprite.x = effectSprite._eeWorldX + (effectSprite._eeVisOffX || 0);
              if (!effectSprite._eeAudioScale) this._setEffectScale(effectSprite, 1);
            }
          }
          const _enterGroupAlpha = this._getGroupOpacityForSprite(effectSprite);
          const _finalCustomAlpha = _customOpacity === 0 ? 0 : _customOpacity * _enterGroupAlpha;
          effectSprite._eeCustomAlphaPending = _customOpacity !== 1;
          if (effectSprite.alpha !== _finalCustomAlpha) effectSprite.alpha = _finalCustomAlpha;
          if (_customTint) this._applyEnterTint(effectSprite, _customTint, _enterColorManager);
          else if (effectSprite._eeEnterTinted) this._restoreEnterTint(effectSprite);
          const _customScaleOutX = _customScaled ? _customScaleX : 1;
          const _customScaleOutY = _customScaled ? _customScaleY : 1;
          const _hasCustomTransform = _customDx !== 0 || _customDy !== 0 || _customScaleOutX !== 1 || _customScaleOutY !== 1 || _customRotated;
          if (_hasCustomTransform) {
            effectSprite._eeEnterTransformed = true;
            if (effectSprite._beastManaged) {
              effectSprite._eeEffectOffsetX = _customDx;
              effectSprite._eeEffectOffsetY = _customDy;
              effectSprite._eeEffectScale = _customScaleOutX;
            } else {
              const _baseSprX = effectSprite._eeWorldX + (effectSprite._eeVisOffX || 0);
              const _baseSprY = effectSprite._eeBaseY + (effectSprite._eeVisOffY || 0);
              const _targetSprX = _baseSprX + _customDx;
              const _targetSprY = _baseSprY + _customDy;
              if (effectSprite.x !== _targetSprX) effectSprite.x = _targetSprX;
              if (effectSprite.y !== _targetSprY) effectSprite.y = _targetSprY;
              if (!effectSprite._eeAudioScale) this._setEffectScaleXY(effectSprite, _customScaleOutX, _customScaleOutY);
              if (_customRotated) {
                if (!effectSprite._eeEnterRotated) {
                  effectSprite._eeEnterBaseRotation = effectSprite.rotation || 0;
                  effectSprite._eeEnterRotated = true;
                }
                effectSprite.rotation = effectSprite._eeEnterBaseRotation + _customRotation * Math.PI / 180;
              } else if (effectSprite._eeEnterRotated) {
                effectSprite.rotation = effectSprite._eeEnterBaseRotation !== undefined ? effectSprite._eeEnterBaseRotation : (effectSprite._eeInitialRotationRad !== undefined ? effectSprite._eeInitialRotationRad : 0);
                effectSprite._eeEnterRotated = false;
                effectSprite._eeEnterBaseRotation = undefined;
              }
            }
          } else if (effectSprite._eeEnterTransformed || effectSprite._eeEnterRotated) {
            this._restoreEnterTransforms(effectSprite);
          }
          continue;
        }
        if (effectSprite._eeEnterTransformed || effectSprite._eeEnterRotated) this._restoreEnterTransforms(effectSprite);
        if (effectSprite._eeCustomAlphaPending) {
          effectSprite._eeCustomAlphaPending = false;
          effectSprite.setAlpha(this._getGroupOpacityForSprite(effectSprite));
        }
        if (_eeFadeK >= 1 && _eeEnterK >= 1) {
          if (effectSprite._eeActive) {
            effectSprite._eeActive = false;
            if (effectSprite._beastManaged) {
              effectSprite._eeEffectOffsetX = 0;
              effectSprite._eeEffectOffsetY = 0;
              effectSprite._eeEffectScale = 1;
            } else {
              effectSprite.y = effectSprite._eeBaseY + (effectSprite._eeVisOffY || 0);
              effectSprite.x = effectSprite._eeWorldX + (effectSprite._eeVisOffX || 0);
              if (!effectSprite._eeAudioScale) {
                this._setEffectScale(effectSprite, 1);
              }
            }
            effectSprite.setAlpha(this._getGroupOpacityForSprite(effectSprite));
          }
          if (effectSprite._eeEnterTinted) this._restoreEnterTint(effectSprite);
          if (effectSprite._eeCustomAlphaPending) {
            effectSprite._eeCustomAlphaPending = false;
            effectSprite.setAlpha(this._getGroupOpacityForSprite(effectSprite));
          }
          continue;
        }
        if (effectSprite._eeEnterTinted) this._restoreEnterTint(effectSprite);
        if (effectSprite._eeCustomAlphaPending) {
          effectSprite._eeCustomAlphaPending = false;
          effectSprite.setAlpha(this._getGroupOpacityForSprite(effectSprite));
        }
        effectSprite._eeActive = true;
        const _0x453353 = _0x1b2883 ? this._activeEnterEffect : this._activeExitEffect;
        const _0x20804e = 1 - _eeEnterK;
        const visOffX = effectSprite._eeVisOffX || 0;
        const visOffY = effectSprite._eeVisOffY || 0;
        let _0x50e6d9 = effectSprite._eeBaseY + visOffY;
        let _0x17437c = effectSprite._eeWorldX + visOffX;
        let _0x2128bf = _eeFadeK;
        let _0x127ace = 1;
        switch (_0x453353) {
          case 0:
            break;
          case 1:
            _0x50e6d9 = effectSprite._eeBaseY + visOffY + _0x5e9f2a * _0x20804e;
            break;
          case 2:
            _0x50e6d9 = effectSprite._eeBaseY + visOffY - _0x5e9f2a * _0x20804e;
            break;
          case 3:
            _0x17437c = effectSprite._eeWorldX + visOffX - _0x5e9f2a * _0x20804e;
            break;
          case 4:
            _0x17437c = effectSprite._eeWorldX + visOffX + _0x5e9f2a * _0x20804e;
            break;
          case 5:
            if (!effectSprite._eeAudioScale) {
              _0x127ace = _eeEnterK;
            }
            break;
          case 6:
            if (!effectSprite._eeAudioScale) {
              _0x127ace = 1 + _0x20804e * 0.75;
            }
        }
        if (effectSprite._beastManaged) {
          effectSprite._eeEffectOffsetX = _0x17437c - effectSprite._eeWorldX;
          effectSprite._eeEffectOffsetY = _0x50e6d9 - effectSprite._eeBaseY;
          effectSprite._eeEffectScale = _0x127ace;
        } else {
          if (effectSprite.x !== _0x17437c) {
            effectSprite.x = _0x17437c;
          }
          if (effectSprite.y !== _0x50e6d9) {
            effectSprite.y = _0x50e6d9;
          }
          if (!effectSprite._eeAudioScale) {
            this._setEffectScale(effectSprite, _0x127ace);
          }
        }
        const _eeFinalAlpha = _0x2128bf === 0 ? 0 : _0x2128bf * this._getGroupOpacityForSprite(effectSprite);
        if (effectSprite.alpha !== _eeFinalAlpha) {
          effectSprite.alpha = _eeFinalAlpha;
        }
      }
    }
  }
  setGroundColor(_0x3958eb) {
    if (window.isEditor) return; // not dealing with ts rn
    if (this._groundTint === _0x3958eb) return;
    this._groundTint = _0x3958eb;
    for (let _0x46c21a of this._groundTiles) {
      _0x46c21a.setTint(_0x3958eb);
    }
    for (let _0x251562 of this._ceilingTiles) {
      _0x251562.setTint(_0x3958eb);
    }
  }
  setGround2Color(_0x3958eb) {
    if (window.isEditor) return; // not dealing with ts rn
    if (this._ground2Tint === _0x3958eb) return;
    this._ground2Tint = _0x3958eb;
    for (let _0x46c21a of this._ground2Tiles || []) {
      _0x46c21a.setTint(_0x3958eb);
    }
    for (let _0x251562 of this._ceiling2Tiles || []) {
      _0x251562.setTint(_0x3958eb);
    }
  }
  updateAudioScale(_0x337bf7, cameraX = -Infinity, viewportWidth = Infinity) {
    const _meterValue = Number.isFinite(Number(_0x337bf7)) ? Number(_0x337bf7) : 0;
    const _maxaudioScale = 1.5; //added this cuz god DAMN whe the game lags they get big.
    const _pulseTarget = Math.min(1.2, Math.max(0, _meterValue));
    this._pulseMeter = this._pulseMeter === undefined ? _pulseTarget : this._pulseMeter + (_pulseTarget - this._pulseMeter) * (_pulseTarget > this._pulseMeter ? 0.5 : 0.3);
    const _smoothMeter = this._pulseMeter;
    const _targetAudioScale = Math.round(Math.min(_maxaudioScale, Math.max(0, _smoothMeter * 0.8)) * 1000) / 1000;
    const _minVisibleX = cameraX - 200;
    const _maxVisibleX = cameraX + viewportWidth + 200;
    for (let _0x24afdb of this._superCoolOptimizer(this._audioScaleSprites, _minVisibleX, _maxVisibleX)) {
      if (!_0x24afdb || !_0x24afdb.active) continue;
      const _worldX = _0x24afdb._eeWorldX;
      if (Number.isFinite(_worldX) && (_worldX < _minVisibleX || _worldX > _maxVisibleX)) continue;
      if (_0x24afdb._eeLastAudioScale !== _targetAudioScale) {
        gdApplyEffectScale(_0x24afdb, _targetAudioScale);
        _0x24afdb._eeLastAudioScale = _targetAudioScale;
      }
    }
    const _pulse = Math.round((0.82 + _smoothMeter * 0.25) * 1000) / 1000;
    for (const spr of this._superCoolOptimizer(this._audioPulseSprites, _minVisibleX, _maxVisibleX)) {
      if (!spr || !spr.active) continue;
      const _worldX = spr._eeWorldX;
      if (Number.isFinite(_worldX) && (_worldX < _minVisibleX || _worldX > _maxVisibleX)) continue;
      if (spr._eePulseMult === _pulse) continue;
      spr._eePulseMult = _pulse;
      const effectX = spr._eeEffectMultX ?? spr._eeEffectMult ?? 1;
      const effectY = spr._eeEffectMultY ?? spr._eeEffectMult ?? 1;
      spr.setScale((spr._eeObjScaleX ?? 1) * effectX * _pulse, (spr._eeObjScaleY ?? 1) * effectY * _pulse);
    }
    const _now = Date.now();
    const _clickMult = window.orbClickScale || 2.0;
    const _shrinkMs = window.orbClickShrinkTime || 250;
    const _pulseMult = Math.min(2.0, 1 + _smoothMeter * 0.2);
    for (let _0xOrbSpr of this._superCoolOptimizer(this._orbSprites, _minVisibleX, _maxVisibleX)) {
      if (!_0xOrbSpr || !_0xOrbSpr.active) continue;
      const _worldX = _0xOrbSpr._eeWorldX;
      if (Number.isFinite(_worldX) && (_worldX < _minVisibleX || _worldX > _maxVisibleX)) continue;
      const _orbBase = Number(_0xOrbSpr._eeBaseScale) > 0 ? Number(_0xOrbSpr._eeBaseScale) : 0.75;
      const _baseScale = Math.min(_maxaudioScale, _orbBase * _pulseMult);
      let _targetScale = _baseScale;
      if (_0xOrbSpr._hitTime) {
        const _elapsed = _now - _0xOrbSpr._hitTime;
        if (_elapsed < 80) {
          const _t = _elapsed / 80;
          _targetScale = _baseScale + (_baseScale * (_clickMult - 1)) * _t;
        } else if (_elapsed < 80 + _shrinkMs) {
          const _t = (_elapsed - 80) / _shrinkMs;
          const _peak = _baseScale * _clickMult;
          _targetScale = _peak + (_baseScale - _peak) * _t;
        } else {
          _0xOrbSpr._hitTime = null;
        }
      }
      if (_0xOrbSpr._eeLastOrbScale !== _targetScale) {
        _0xOrbSpr.setScale(_targetScale);
        _0xOrbSpr._eeLastOrbScale = _targetScale;
      }
    }
  }
  resetVisibility() {
    this._dashVisualIndex = null;
    this._dashEmitterRange = null;
    this._visMinSec = -1;
    this._visMaxSec = -1;
  }
  _setRodframe(attemptNumber = 1) {
    const frames = ["rod_ball_01_001.png", "rod_ball_02_001.png", "rod_ball_03_001.png"];
    const frameName = frames[Math.floor(Math.random() * frames.length)];

    for (const spriteList of this.objectSprites || []) {
      if (!Array.isArray(spriteList)) continue;
      for (const sprite of spriteList) {
        if (!sprite || !sprite._rodballchild || sprite._Rodobjectid === undefined) continue;
        const frameInfo = typeof getAtlasFrame === "function" ? getAtlasFrame(this._scene, frameName) : null;
        if (frameInfo) {
          sprite.setTexture(frameInfo.atlas, frameInfo.frame);
        } else if (this._scene?.textures?.exists?.(frameName)) {
          sprite.setTexture(frameName);
        } else {
          continue;
        }
        sprite._rodcurrentframe = frameName;
      }
    }
  }
  resetObjects() {
    this._resetremovedobjects();
    this._resetWaitingAnimations();
    for (let _0x3d473e of this.objects) {
      if (!_0x3d473e) {
        continue;
      }
      _0x3d473e.activated = false;
      if (_0x3d473e._activatedByPlayer) {
        delete _0x3d473e._activatedByPlayer;
      }
      if (_0x3d473e._dashHoldTicks !== undefined) {
        _0x3d473e._dashHoldTicks = 0;
      }
      if (_0x3d473e._dashHoldTicksByPlayer) {
        delete _0x3d473e._dashHoldTicksByPlayer;
      }
      if (_0x3d473e.secretCoinId !== undefined) {
        _0x3d473e.activated = false;
      }
      if (_0x3d473e.userCoinId !== undefined) {
        _0x3d473e.activated = false;
      }
      if (_0x3d473e._padParticleEmitter) {
        if (typeof _0x3d473e._padParticleEmitter.start === "function") {
          _0x3d473e._padParticleEmitter.start();
        }
      }
    }
    this._secretCoinRunCollected.clear();
    this._userCoinRunCollected.clear();
    for (const staticSpr of (this.objectSprites || []).flat()) {
      if (staticSpr && staticSpr._beastStaticHidden) {
        staticSpr.setVisible(false);
      }
    }
    for (let _0x5c5d9a of this._audioScaleSprites) {
      gdApplyEffectScale(_0x5c5d9a, 0.1);
    }
        for (const objectSpriteList of this.objectSprites || []) {
      if (!objectSpriteList) continue;
      for (const sprite of objectSpriteList) {
        if (sprite && sprite._isPortalGuide && sprite._portalOriginalFrame) {
          const originalFrameInfo = getAtlasFrame(this._scene, sprite._portalOriginalFrame);
          if (originalFrameInfo) {
            sprite.setTexture(originalFrameInfo.atlas, originalFrameInfo.frame);
          }
          sprite._portalGuideActive = false;
        }
      }
    }
    for (let _cs of this._coinSprites) {
      if (_cs) {
        this._scene?.tweens?.killTweensOf(_cs);
        _cs._coinPickupAnimating = false;
        const emitter = _cs._coinParticleEmitter;
        if (emitter) {
          const isCompletedCoin = _cs._secretCoinCompleted || _cs._userCoinCompleted;
          if (isCompletedCoin) {
            emitter._coinParticleStopped = true;
            emitter.stop();
            emitter.setVisible(false).setAlpha(0);
          } else if (emitter._coinParticleStopped) {
            emitter._coinParticleStopped = false;
            emitter.start();
            emitter.setVisible(true).setAlpha(1);
          }
          emitter._coinLastVisible = undefined;
          emitter._coinLastAlpha = undefined;
        }
        _cs.setVisible(true);
        _cs.setAlpha(1);
        _cs.setScale(_cs._coinBaseScale || 1);
        _cs._animInterval = _cs._coinBaseAnimInterval || 100;
        if (_cs._coinWorldY !== undefined) {
          _cs.y = b(_cs._coinWorldY);
        }
      }
    }
  }
}
