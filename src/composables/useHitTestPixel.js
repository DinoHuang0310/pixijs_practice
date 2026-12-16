import { CanvasSource, Matrix, Point, Texture } from 'pixi.js';

const ALPHA_THRESHOLD = 20;

const hitmapCache = new WeakMap();
const debugContourCache = new WeakMap();

const tmpMatrix1 = new Matrix();
const tmpMatrix2 = new Matrix();
const tmpPoint1 = new Point();
const tmpPoint2 = new Point();

// 供 debug 畫面記錄本幀中「方形框已重疊（Broad Phase）」的區域
let broadPhaseRecorder = null;

export function setBroadPhaseRecorder(fn) {
  broadPhaseRecorder = fn;
}

/**
 * 將 PixiJS Texture 的非透明像素快取成 Uint8Array (0/1)，尺寸對應 texture.orig
 */
export function getHitmap(texture) {
  if (!texture || !texture.source) return null;

  const cached = hitmapCache.get(texture);
  if (cached) return cached;

  const resource = texture.source.resource;
  if (!resource) return null;

  const width = Math.ceil(texture.orig?.width ?? texture.width);
  const height = Math.ceil(texture.orig?.height ?? texture.height);
  if (width <= 0 || height <= 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const res = texture.source.resolution || 1;
  const frame = texture.frame;
  const trim = texture.trim;
  const dx = trim ? trim.x : 0;
  const dy = trim ? trim.y : 0;
  const dw = trim ? trim.width : frame.width;
  const dh = trim ? trim.height : frame.height;

  try {
    if (texture.rotate) {
      // TexturePacker 旋轉幀 (rotate === 2 為順時針 90 度)
      ctx.save();
      ctx.translate(dx, dy + dh);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(
        resource,
        frame.x * res,
        frame.y * res,
        frame.height * res,
        frame.width * res,
        0,
        0,
        dh,
        dw
      );
      ctx.restore();
    } else {
      ctx.drawImage(
        resource,
        frame.x * res,
        frame.y * res,
        frame.width * res,
        frame.height * res,
        dx,
        dy,
        dw,
        dh
      );
    }
  } catch {
    return null;
  }

  const imageData = ctx.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height);

  for (let i = 0; i < data.length; i++) {
    data[i] = imageData[i * 4 + 3] >= ALPHA_THRESHOLD ? 1 : 0;
  }

  const hitmap = { width, height, data };
  hitmapCache.set(texture, hitmap);
  return hitmap;
}

/**
 * 由 Hitmap 產生一張白色輪廓＋半透明填充的 Debug 貼圖（快取後可搭配 tint 重複使用）
 */
export function getDebugContourTexture(texture) {
  if (!texture) return null;

  const cached = debugContourCache.get(texture);
  if (cached) return cached;

  const hitmap = getHitmap(texture);
  if (!hitmap) return null;

  const { width, height, data } = hitmap;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const out = ctx.createImageData(width, height);
  const outData = out.data;

  // 依貼圖大小調整輪廓線寬，縮放後依然清晰
  const border = Math.max(1, Math.min(4, Math.round(Math.min(width, height) / 35)));

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      if (data[rowOffset + x] === 0) continue;

      let isEdge =
        x < border ||
        y < border ||
        x >= width - border ||
        y >= height - border;

      if (!isEdge) {
        for (let d = 1; d <= border; d++) {
          if (
            data[rowOffset + (x - d)] === 0 ||
            data[rowOffset + (x + d)] === 0 ||
            data[(y - d) * width + x] === 0 ||
            data[(y + d) * width + x] === 0
          ) {
            isEdge = true;
            break;
          }
        }
      }

      const idx = (rowOffset + x) * 4;
      outData[idx] = 255;
      outData[idx + 1] = 255;
      outData[idx + 2] = 255;
      outData[idx + 3] = isEdge ? 245 : 55;
    }
  }

  ctx.putImageData(out, 0, 0);

  const debugTexture = new Texture({
    source: new CanvasSource({ resource: canvas }),
  });

  debugContourCache.set(texture, debugTexture);
  return debugTexture;
}

/**
 * 為任意 DisplayObject（Sprite / AnimatedSprite / Graphics）建立單點取樣器
 */
function createPointSampler(obj, matrixOut, pointOut) {
  const globalMatrix = obj.getGlobalTransform(matrixOut, false);
  const det = globalMatrix.a * globalMatrix.d - globalMatrix.b * globalMatrix.c;
  if (Math.abs(det) < 1e-8) return null;

  const inv = globalMatrix.invert();

  // Sprite / AnimatedSprite：查 Alpha Hitmap
  if (obj.texture) {
    const hitmap = getHitmap(obj.texture);
    if (hitmap) {
      const origW = obj.texture.orig?.width ?? hitmap.width;
      const origH = obj.texture.orig?.height ?? hitmap.height;
      const offsetX = origW * (obj.anchor?.x ?? 0);
      const offsetY = origH * (obj.anchor?.y ?? 0);
      const { width, height, data } = hitmap;

      return (gx, gy) => {
        const lx = inv.a * gx + inv.c * gy + inv.tx;
        const ly = inv.b * gx + inv.d * gy + inv.ty;
        const tx = Math.floor(lx + offsetX);
        const ty = Math.floor(ly + offsetY);
        if (tx < 0 || tx >= width || ty < 0 || ty >= height) return false;
        return data[ty * width + tx] === 1;
      };
    }
  }

  // Graphics（例如圓形子彈、音爆波紋）：使用內建精確幾何 containsPoint
  if (typeof obj.containsPoint === 'function') {
    return (gx, gy) => {
      pointOut.set(
        inv.a * gx + inv.c * gy + inv.tx,
        inv.b * gx + inv.d * gy + inv.ty
      );
      return obj.containsPoint(pointOut);
    };
  }

  // 其他物件退回 AABB
  return () => true;
}

/**
 * 兩階段像素級碰撞偵測：
 * 1. Broad Phase：先檢查 AABB 方形是否重疊
 * 2. Narrow Phase：僅在重疊交集區逐點比對非透明像素 / 幾何形狀
 */
export default function useHitTestPixel(r1, r2) {
  if (!r1 || !r2 || r1.destroyed || r2.destroyed) return false;
  if (!r1.visible || !r2.visible) return false;

  const b1 = r1.getBounds();
  const b2 = r2.getBounds();

  // 1. Broad Phase (AABB)
  const ix0 = Math.max(b1.minX, b2.minX);
  const iy0 = Math.max(b1.minY, b2.minY);
  const ix1 = Math.min(b1.maxX, b2.maxX);
  const iy1 = Math.min(b1.maxY, b2.maxY);

  if (ix0 >= ix1 || iy0 >= iy1) return false;

  // 2. Narrow Phase (Pixel / Shape)
  const sample1 = createPointSampler(r1, tmpMatrix1, tmpPoint1);
  const sample2 = createPointSampler(r2, tmpMatrix2, tmpPoint2);
  if (!sample1 || !sample2) return false;

  const startX = Math.floor(ix0);
  const startY = Math.floor(iy0);
  const endX = Math.ceil(ix1);
  const endY = Math.ceil(iy1);
  const area = (endX - startX) * (endY - startY);
  const step = area > 4096 ? 2 : 1;

  let hit = false;
  for (let y = startY; y < endY; y += step) {
    const py = y + 0.5;
    for (let x = startX; x < endX; x += step) {
      const px = x + 0.5;
      if (sample1(px, py) && sample2(px, py)) {
        hit = true;
        break;
      }
    }
    if (hit) break;
  }

  if (broadPhaseRecorder) {
    broadPhaseRecorder(ix0, iy0, ix1 - ix0, iy1 - iy0, hit);
  }

  return hit;
}
