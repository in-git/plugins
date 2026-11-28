import { REQUEST_TIMEOUT } from '../shared/constants.js';
import { ERR } from '../shared/messages.js';

// suapi 免费文本翻译接口：无需密钥，自动检测源语言
const ENDPOINT = 'https://suapi.net/api/text/translate';

// 扩展内部语言码 -> 接口语言码
const TO_SUAPI = {
  zh: 'zh-CN',
  en: 'en',
  jp: 'ja',
  kr: 'ko',
  fr: 'fr',
  de: 'de',
  es: 'es',
  ru: 'ru',
  pt: 'pt',
  it: 'it',
  th: 'th',
  vi: 'vi',
  ar: 'ar',
  id: 'id',
  ms: 'ms',
  hi: 'hi',
};

// 接口返回的 detectedLanguage（如 zh-Hans / en / ja）归一化为内部语言码
function normalizeDetected(language) {
  const code = String(language || '').toLowerCase();
  if (!code) return '';
  if (code.startsWith('zh')) return 'zh';
  if (code === 'ja' || code.startsWith('ja-')) return 'jp';
  if (code === 'ko' || code.startsWith('ko-')) return 'kr';
  return code.split('-')[0];
}

function mapError(body) {
  const code = Number(body && body.code);
  const message = String((body && (body.msg || body.data)) || '');
  if (code === 429 || /频率|限流|too many|rate limit/i.test(message)) return ERR.RATE_LIMITED;
  if (/语言|language/i.test(message)) return ERR.LANGUAGE_UNSUPPORTED;
  return ERR.SERVICE_ERROR;
}

// suapi 主通道
export async function translateWithSuapi({ text, targetLang }) {
  const params = new URLSearchParams({ to: TO_SUAPI[targetLang] || TO_SUAPI.zh });
  params.append('text[]', text);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(`${ENDPOINT}?${params.toString()}`, { signal: controller.signal });
    const body = await response.json();
    const item = body && Array.isArray(body.data) ? body.data[0] : null;
    const translated =
      item && Array.isArray(item.translations) ? (item.translations[0] || {}).text : '';

    if (!response.ok || Number(body.code) !== 200 || typeof translated !== 'string' || !translated) {
      return { ok: false, code: mapError(body) };
    }

    return {
      ok: true,
      data: {
        text: translated,
        sourceLang: normalizeDetected(item.detectedLanguage && item.detectedLanguage.language),
        targetLang,
      },
    };
  } catch (error) {
    if (error && error.name === 'AbortError') return { ok: false, code: ERR.TIMEOUT };
    return { ok: false, code: ERR.NETWORK };
  } finally {
    clearTimeout(timer);
  }
}

// 整页翻译：一次请求携带多段文本，接口按 text[] 顺序返回 data 数组
export async function translateBatchWithSuapi({ texts, targetLang }) {
  const params = new URLSearchParams({ to: TO_SUAPI[targetLang] || TO_SUAPI.zh });
  texts.forEach((text) => params.append('text[]', text));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(`${ENDPOINT}?${params.toString()}`, { signal: controller.signal });
    const body = await response.json();
    if (!response.ok || Number(body.code) !== 200 || !Array.isArray(body.data)) {
      return { ok: false, code: mapError(body) };
    }

    // 与请求顺序一一对应，个别段落缺失时返回空串由调用方记为失败
    const translated = texts.map((_, index) => {
      const item = body.data[index];
      const value =
        item && Array.isArray(item.translations) ? (item.translations[0] || {}).text : '';
      return typeof value === 'string' ? value : '';
    });

    if (!translated.some(Boolean)) return { ok: false, code: mapError(body) };
    return { ok: true, data: { texts: translated } };
  } catch (error) {
    if (error && error.name === 'AbortError') return { ok: false, code: ERR.TIMEOUT };
    return { ok: false, code: ERR.NETWORK };
  } finally {
    clearTimeout(timer);
  }
}
