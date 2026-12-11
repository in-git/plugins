import { sampleTone, type CoverTone } from './coverTone';

export interface WebpImageResult {
  dataUrl: string;
  tone: CoverTone;
}

/** 裁剪区域（基于原图像素坐标，与 react-easy-crop 的 croppedAreaPixels 一致） */
export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 1600;
const MAX_DATA_URL_LENGTH = 1_500_000;
const QUALITY_STEPS = [0.82, 0.7, 0.58, 0.46];
const SCALE_STEPS = [1, 0.8, 0.64, 0.5, 0.4];

type DrawToCanvas = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片读取失败，请换一张图片'));
    img.src = src;
  });
}

/**
 * 统一的 WebP 编码：先把内容按最长边限制缩放，再逐级降质量，
 * 保证结果低于服务端 1.5M 字符上限与 2mb 请求体上限。
 */
async function encodeToWebp(
  baseWidth: number,
  baseHeight: number,
  draw: DrawToCanvas
): Promise<WebpImageResult> {
  const baseScale = Math.min(1, MAX_EDGE / Math.max(baseWidth, baseHeight));

  for (const shrink of SCALE_STEPS) {
    const width = Math.max(1, Math.round(baseWidth * baseScale * shrink));
    const height = Math.max(1, Math.round(baseHeight * baseScale * shrink));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前浏览器无法处理图片');
    draw(ctx, width, height);

    for (const quality of QUALITY_STEPS) {
      const dataUrl = canvas.toDataURL('image/webp', quality);
      if (!dataUrl.startsWith('data:image/webp;base64,')) {
        throw new Error('当前浏览器不支持 WebP 编码');
      }
      if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
        return { dataUrl, tone: sampleTone(canvas) };
      }
    }
  }

  throw new Error('图片压缩后仍然过大，请换一张更小的图片');
}

/**
 * 在浏览器里把图片压成 WebP data URL。
 * 逐级降低质量与尺寸，保证结果低于服务端 2mb 请求体上限。
 */
export async function fileToWebpDataUrl(file: File): Promise<WebpImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择图片文件');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('图片不能超过 10MB');
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    return await encodeToWebp(image.naturalWidth, image.naturalHeight, (ctx, width, height) => {
      ctx.drawImage(image, 0, 0, width, height);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * 按裁剪区域截取图片并编码为 WebP data URL。
 * imageSrc 可以是 blob: 地址或 data URL。
 */
export async function cropToWebpDataUrl(
  imageSrc: string,
  area: CropArea
): Promise<WebpImageResult> {
  const canvas = await cropToCanvas(imageSrc, area);
  return await canvasToWebpDataUrl(canvas);
}

/** 把已绘制好的画布编码为 WebP data URL */
export async function canvasToWebpDataUrl(canvas: HTMLCanvasElement): Promise<WebpImageResult> {
  return await encodeToWebp(canvas.width, canvas.height, (ctx, width, height) => {
    ctx.drawImage(canvas, 0, 0, width, height);
  });
}

/**
 * 按裁剪区域截取图片，返回画布（已按最长边限制缩放）。
 */
export async function cropToCanvas(
  imageSrc: string,
  area: CropArea
): Promise<HTMLCanvasElement> {
  if (!area || area.width < 1 || area.height < 1) {
    throw new Error('裁剪区域无效，请重新裁剪');
  }

  const image = await loadImage(imageSrc);
  const sx = Math.max(0, Math.round(area.x));
  const sy = Math.max(0, Math.round(area.y));
  const sw = Math.min(Math.round(area.width), Math.max(0, image.naturalWidth - sx));
  const sh = Math.min(Math.round(area.height), Math.max(0, image.naturalHeight - sy));
  if (sw < 1 || sh < 1) {
    throw new Error('裁剪区域超出图片范围，请重新裁剪');
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器无法处理图片');
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, width, height);
  return canvas;
}
