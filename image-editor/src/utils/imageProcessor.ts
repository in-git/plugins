import {
  CropRect,
  ExportFormat,
  ImageDocument,
  TransformConfig,
} from '@/src/types/editor';

function createImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法加载图片文件，请检查格式是否受支持'));
    img.src = src;
  });
}

export async function loadImageFromFile(file: File): Promise<ImageDocument> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const element = await createImageElement(objectUrl);
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      mimeType: file.type || 'image/png',
      originalBytes: file.size,
      naturalWidth: element.naturalWidth,
      naturalHeight: element.naturalHeight,
      objectUrl,
      element,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export function getTransformedDimensions(
  naturalWidth: number,
  naturalHeight: number,
  rotation: number
): { width: number; height: number } {
  const isSwapped = rotation === 90 || rotation === 270;
  return {
    width: isSwapped ? naturalHeight : naturalWidth,
    height: isSwapped ? naturalWidth : naturalHeight,
  };
}

export function getCroppedPixelDimensions(
  naturalWidth: number,
  naturalHeight: number,
  transform: TransformConfig,
  crop: CropRect
): { width: number; height: number } {
  const transformed = getTransformedDimensions(
    naturalWidth,
    naturalHeight,
    transform.rotation
  );
  return {
    width: Math.max(1, Math.round(crop.width * transformed.width)),
    height: Math.max(1, Math.round(crop.height * transformed.height)),
  };
}

/**
 * Renders the rotated & flipped image onto an offscreen canvas (used as the stage for cropping).
 */
export function renderTransformedCanvas(
  img: HTMLImageElement,
  transform: TransformConfig
): HTMLCanvasElement {
  const { width, height } = getTransformedDimensions(
    img.naturalWidth,
    img.naturalHeight,
    transform.rotation
  );
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((transform.rotation * Math.PI) / 180);
  ctx.scale(transform.flipX ? -1 : 1, transform.flipY ? -1 : 1);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();
  return canvas;
}

/**
 * Full pipeline: transform -> crop -> high-quality resize -> background matte (if JPEG).
 */
export function renderProcessedCanvas(
  img: HTMLImageElement,
  transform: TransformConfig,
  crop: CropRect,
  targetWidth: number,
  targetHeight: number,
  format: ExportFormat
): HTMLCanvasElement {
  const transformedCanvas = renderTransformedCanvas(img, transform);
  const tw = transformedCanvas.width;
  const th = transformedCanvas.height;

  const sx = Math.max(0, Math.min(tw - 1, Math.round(crop.x * tw)));
  const sy = Math.max(0, Math.min(th - 1, Math.round(crop.y * th)));
  const sw = Math.max(1, Math.min(tw - sx, Math.round(crop.width * tw)));
  const sh = Math.max(1, Math.min(th - sy, Math.round(crop.height * th)));

  const outW = Math.max(1, Math.round(targetWidth));
  const outH = Math.max(1, Math.round(targetHeight));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return outCanvas;

  if (format === ExportFormat.JPEG) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(transformedCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

  return outCanvas;
}

/**
 * Applies gentle color bit-depth quantization when exporting PNG with quality < 100
 * so PNG compression actually reduces file size noticeably while staying PNG.
 */
function quantizeCanvasForPng(
  source: HTMLCanvasElement,
  quality: number
): HTMLCanvasElement {
  if (quality >= 99) return source;
  const clone = document.createElement('canvas');
  clone.width = source.width;
  clone.height = source.height;
  const ctx = clone.getContext('2d');
  if (!ctx) return source;

  ctx.drawImage(source, 0, 0);
  const imgData = ctx.getImageData(0, 0, clone.width, clone.height);
  const data = imgData.data;

  // Map quality (1..98) to quantization levels per channel (from 8 levels up to 96 levels)
  const levels = Math.max(6, Math.round(6 + (quality / 100) * 90));
  const step = 255 / (levels - 1);

  for (let i = 0; i < data.length; i += 4) {
    data[i] = Math.round(Math.round(data[i] / step) * step);
    data[i + 1] = Math.round(Math.round(data[i + 1] / step) * step);
    data[i + 2] = Math.round(Math.round(data[i + 2] / step) * step);
    if (data[i + 3] < 255 && data[i + 3] > 0) {
      data[i + 3] = Math.round(Math.round(data[i + 3] / step) * step);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return clone;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('图片编码失败'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

export async function encodeCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  quality: number
): Promise<Blob> {
  const clampedQuality = Math.max(1, Math.min(100, quality));
  if (format === ExportFormat.PNG) {
    const quantized = quantizeCanvasForPng(canvas, clampedQuality);
    return canvasToBlob(quantized, ExportFormat.PNG);
  }
  return canvasToBlob(canvas, format, clampedQuality / 100);
}

/**
 * Binary searches quality [5..98] to find the highest quality whose output is <= targetKB.
 */
export async function findQualityForTargetSize(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  targetKB: number
): Promise<{ blob: Blob; quality: number }> {
  const targetBytes = Math.max(1024, targetKB * 1024);
  let low = 5;
  let high = 98;
  let bestBlob = await encodeCanvasToBlob(canvas, format, low);
  let bestQuality = low;

  if (bestBlob.size > targetBytes) {
    return { blob: bestBlob, quality: low };
  }

  for (let i = 0; i < 7; i++) {
    const mid = Math.round((low + high) / 2);
    const blob = await encodeCanvasToBlob(canvas, format, mid);
    if (blob.size <= targetBytes) {
      bestBlob = blob;
      bestQuality = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
    if (low > high) break;
  }

  return { blob: bestBlob, quality: bestQuality };
}

export function downloadBlob(blob: Blob, fullFilename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fullFilename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyBlobToClipboard(
  canvas: HTMLCanvasElement
): Promise<void> {
  const pngBlob = await canvasToBlob(canvas, ExportFormat.PNG);

  // Preferred: async Clipboard API (requires a secure context: HTTPS or localhost)
  if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': pngBlob }),
      ]);
      return;
    } catch {
      // Fall through to the selection-based copy for non-secure contexts
    }
  }

  await copyImageViaSelection(pngBlob);
}

async function copyImageViaSelection(pngBlob: Blob): Promise<void> {
  const url = URL.createObjectURL(pngBlob);
  const container = document.createElement('div');
  container.contentEditable = 'true';
  container.style.cssText =
    'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;';

  const image = document.createElement('img');
  image.src = url;
  container.appendChild(image);
  document.body.appendChild(container);

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('图片准备失败，请重试'));
    });

    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(container);
    selection?.removeAllRanges();
    selection?.addRange(range);

    const succeeded = document.execCommand('copy');
    selection?.removeAllRanges();

    if (!succeeded) {
      throw new Error('当前浏览器无法复制图片，请改用导出下载');
    }
  } finally {
    document.body.removeChild(container);
    URL.revokeObjectURL(url);
  }
}
