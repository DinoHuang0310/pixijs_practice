import { Container, Graphics, Matrix, Sprite, Text, TextStyle, UPDATE_PRIORITY } from 'pixi.js';
import { getDebugContourTexture, setBroadPhaseRecorder } from './useHitTestPixel';

const TYPE_COLORS = {
  player: 0x00ff88,
  enemy: 0xff3b5c,
  bonus: 0xffd93d,
  bullet: 0x00e5ff,
  skill: 0x38bdf8,
};

let initializedApp = null;
let enabled = false;
let debugLayer = null;
let contourLayer = null;
let graphics = null;
let statusText = null;
let tickerFn = null;

const entries = new Map();
const broadPhaseOverlaps = [];
const tmpMatrix = new Matrix();

function updateStatusText() {
  if (!statusText || !initializedApp) return;

  if (enabled) {
    statusText.text = '[H] Hitbox: ON  (灰框=舊方形 | 彩框=精確形狀 | 橘區=方形重疊但未撞到)';
    statusText.style.fill = 0x00ff88;
  } else {
    statusText.text = '[H] Hitbox: OFF';
    statusText.style.fill = 0xaaaaaa;
  }

  statusText.x = initializedApp.screen.width - statusText.width - 12;
  statusText.y = 10;
}

function cleanupEntry(target, entry) {
  if (entry.overlaySprite) {
    entry.overlaySprite.destroy({ texture: false, textureSource: false });
    entry.overlaySprite = null;
  }
  entries.delete(target);
}

function renderDebug() {
  // 即使關閉也順便清理已銷毀物件，避免 Map 累積
  for (const [target, entry] of entries) {
    if (!target || target.destroyed) {
      cleanupEntry(target, entry);
      continue;
    }
    if (target.parent) {
      entry.seenOnStage = true;
    } else if (entry.seenOnStage) {
      cleanupEntry(target, entry);
    }
  }

  if (!enabled || !graphics) return;

  graphics.clear();

  for (const [target, entry] of entries) {
    if (!target.visible || !target.parent) {
      if (entry.overlaySprite) entry.overlaySprite.visible = false;
      continue;
    }

    // 1. 畫舊的 AABB 方形外框（灰色細框，用來對比）
    const b = target.getBounds();
    if (b.width > 0 && b.height > 0) {
      graphics
        .rect(b.minX, b.minY, b.width, b.height)
        .stroke({ width: 1, color: 0x94a3b8, alpha: 0.5 });
    }

    // 2. 畫精確形狀
    if (target.texture) {
      const contourTex = getDebugContourTexture(target.texture);
      if (contourTex) {
        if (!entry.overlaySprite) {
          entry.overlaySprite = new Sprite(contourTex);
          entry.overlaySprite.tint = entry.color;
          contourLayer.addChild(entry.overlaySprite);
        } else if (entry.overlaySprite.texture !== contourTex) {
          entry.overlaySprite.texture = contourTex;
        }

        if (target.anchor) {
          entry.overlaySprite.anchor.copyFrom(target.anchor);
        }
        entry.overlaySprite.setFromMatrix(target.getGlobalTransform(tmpMatrix, false));
        entry.overlaySprite.tint = entry.color;
        entry.overlaySprite.visible = true;
      }
    } else if (typeof entry.getCircle === 'function') {
      const circle = entry.getCircle();
      if (circle && circle.radius > 0) {
        graphics
          .circle(circle.x, circle.y, circle.radius)
          .fill({ color: entry.color, alpha: 0.18 })
          .stroke({ width: 1.5, color: entry.color, alpha: 0.95 });
      }
    }
  }

  // 3. 畫出本幀 Broad Phase（方形重疊區）狀態
  for (let i = 0; i < broadPhaseOverlaps.length; i++) {
    const { x, y, w, h, hit } = broadPhaseOverlaps[i];
    if (hit) {
      graphics
        .rect(x, y, w, h)
        .fill({ color: 0xff00ff, alpha: 0.35 })
        .stroke({ width: 2, color: 0xffffff, alpha: 1 });
    } else {
      // 方形重疊但像素未重疊：橘色標記
      graphics
        .rect(x, y, w, h)
        .fill({ color: 0xff9f1c, alpha: 0.22 })
        .stroke({ width: 1.5, color: 0xff9f1c, alpha: 0.95 });
    }
  }
  broadPhaseOverlaps.length = 0;
}

export function initHitboxDebug(app) {
  if (initializedApp === app) return;
  initializedApp = app;

  debugLayer = new Container();
  debugLayer.label = 'hitboxDebugLayer';
  debugLayer.zIndex = 9999;
  debugLayer.visible = enabled;

  contourLayer = new Container();
  graphics = new Graphics();
  debugLayer.addChild(contourLayer, graphics);
  app.stage.addChild(debugLayer);

  statusText = new Text({
    text: '',
    style: new TextStyle({
      fontSize: 14,
      fill: 0xaaaaaa,
      fontFamily: 'monospace',
    }),
  });
  statusText.zIndex = 10000;
  app.stage.addChild(statusText);
  updateStatusText();

  // 使用 LOW priority 確保在所有角色移動與碰撞判斷之後才繪製
  tickerFn = renderDebug;
  app.ticker.add(tickerFn, undefined, UPDATE_PRIORITY.LOW);
}

export function toggleHitboxDebug() {
  enabled = !enabled;
  if (debugLayer) {
    debugLayer.visible = enabled;
  }
  if (!enabled) {
    broadPhaseOverlaps.length = 0;
    if (graphics) graphics.clear();
    setBroadPhaseRecorder(null);
  } else {
    setBroadPhaseRecorder((x, y, w, h, hit) => {
      broadPhaseOverlaps.push({ x, y, w, h, hit });
    });
  }
  updateStatusText();
  return enabled;
}

export function isHitboxDebugEnabled() {
  return enabled;
}

export function registerHitboxDebug(target, type = 'enemy', options = {}) {
  if (!target) return;
  entries.set(target, {
    type,
    color: TYPE_COLORS[type] ?? 0xffffff,
    overlaySprite: null,
    getCircle: options.getCircle ?? null,
    seenOnStage: Boolean(target.parent),
  });
}

export function unregisterHitboxDebug(target) {
  const entry = entries.get(target);
  if (entry) {
    cleanupEntry(target, entry);
  }
}
