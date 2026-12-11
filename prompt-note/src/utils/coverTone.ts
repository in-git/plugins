export type CoverTone = 'light' | 'dark';

const SAMPLE_SIZE = 16;
const LIGHT_THRESHOLD = 145;
const cache = new Map<string, CoverTone>();

/** 从已解码的图像取 16x16 缩略图，按平均亮度判断明暗 */
export function sampleTone(source: CanvasImageSource): CoverTone {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 'dark';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  ctx.drawImage(source, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const { data } = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  let luminance = 0;
  for (let i = 0; i < data.length; i += 4) {
    luminance += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  return luminance / (data.length / 4) >= LIGHT_THRESHOLD ? 'light' : 'dark';
}

function cacheKey(dataUrl: string): string {
  return `${dataUrl.length}:${dataUrl.slice(0, 96)}:${dataUrl.slice(-32)}`;
}

/** 旧卡片没有 coverTone 时，在渲染端按 data URL 取样兜底 */
export function detectDataUrlTone(dataUrl: string): Promise<CoverTone> {
  const key = cacheKey(dataUrl);
  const cached = cache.get(key);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const tone = sampleTone(img);
      if (cache.size >= 60) cache.delete(cache.keys().next().value as string);
      cache.set(key, tone);
      resolve(tone);
    };
    img.onerror = () => resolve('dark');
    img.src = dataUrl;
  });
}
