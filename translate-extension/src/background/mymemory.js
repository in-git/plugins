import { MYMEMORY_MAX_CHARS, REQUEST_TIMEOUT } from '../shared/constants.js';
import { ERR } from '../shared/messages.js';

// MyMemory 免费接口：无需密钥，匿名额度 5000 字符/天，带邮箱 50000 字符/天
const ENDPOINT = 'https://api.mymemory.translated.net/get';

// 扩展内部语言码 <-> MyMemory 语言码
const LANG_PAIRS = [
  ['zh', 'zh-CN'],
  ['en', 'en-US'],
  ['jp', 'ja'],
  ['kr', 'ko'],
  ['fr', 'fr-FR'],
  ['de', 'de-DE'],
  ['es', 'es-ES'],
  ['ru', 'ru-RU'],
  ['pt', 'pt-PT'],
  ['it', 'it-IT'],
  ['th', 'th-TH'],
  ['vi', 'vi-VN'],
  ['ar', 'ar-SA'],
  ['id', 'id-ID'],
  ['ms', 'ms-MY'],
  ['hi', 'hi-IN'],
];
const TO_MYMEMORY = Object.fromEntries(LANG_PAIRS);
const TO_INTERNAL = Object.fromEntries(LANG_PAIRS.map(([internal, my]) => [my, internal]));

// MyMemory 不支持自动检测，按字符集做脚本级粗判（拉丁字母统一按英语处理）
const SCRIPT_RULES = [
  [/[\u3040-\u30ff]/, 'jp'],
  [/[\uac00-\ud7af]/, 'kr'],
  [/[\u0400-\u04ff]/, 'ru'],
  [/[\u0600-\u06ff]/, 'ar'],
  [/[\u0e00-\u0e7f]/, 'th'],
  [/[\u0900-\u097f]/, 'hi'],
  [/[\u4e00-\u9fff]/, 'zh'],
];

function detectSourceLang(text) {
  for (const [pattern, lang] of SCRIPT_RULES) {
    if (pattern.test(text)) return lang;
  }
  return 'en';
}

// 单次只能发 500 字符，优先在句末、其次在空白处切分
function splitText(text) {
  const chunks = [];
  let rest = text;
  while (rest.length > MYMEMORY_MAX_CHARS) {
    let cut = -1;
    for (let i = MYMEMORY_MAX_CHARS; i > MYMEMORY_MAX_CHARS * 0.6; i -= 1) {
      if (/[。！？!?.;；\n]/.test(rest[i - 1])) {
        cut = i;
        break;
      }
    }
    if (cut === -1) {
      for (let i = MYMEMORY_MAX_CHARS; i > MYMEMORY_MAX_CHARS * 0.6; i -= 1) {
        if (/\s/.test(rest[i - 1])) {
          cut = i;
          break;
        }
      }
    }
    if (cut === -1) cut = MYMEMORY_MAX_CHARS;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) chunks.push(rest);
  return chunks;
}

function mapMyMemoryError(detail) {
  const message = String(detail || '');
  if (/LENGTH LIMIT/i.test(message)) return ERR.TEXT_TOO_LONG;
  if (/LANGUAGE PAIR|DISTINCT LANGUAGES|INVALID LANGUAGE/i.test(message)) {
    return ERR.LANGUAGE_UNSUPPORTED;
  }
  if (/MYMEMORY WARNING|QUOTA|ALL AVAILABLE/i.test(message)) return ERR.FREE_QUOTA_EXCEEDED;
  return ERR.SERVICE_ERROR;
}

async function requestChunk({ text, source, target, email }) {
  const params = new URLSearchParams({ q: text, langpair: `${source}|${target}` });
  if (email) params.set('de', email);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(`${ENDPOINT}?${params.toString()}`, { signal: controller.signal });
    const body = await response.json();

    if (body.quotaFinished) return { ok: false, code: ERR.FREE_QUOTA_EXCEEDED };

    const status = String(body.responseStatus || '');
    const translated = body.responseData && body.responseData.translatedText;
    if (!response.ok || status !== '200' || typeof translated !== 'string' || !translated) {
      return { ok: false, code: mapMyMemoryError(body.responseDetails || translated) };
    }
    // 部分超限场景仍返回 200，把警告文本写进了 translatedText
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR/i.test(translated)) {
      return { ok: false, code: mapMyMemoryError(translated) };
    }
    return { ok: true, text: translated };
  } catch (error) {
    if (error && error.name === 'AbortError') return { ok: false, code: ERR.TIMEOUT };
    return { ok: false, code: ERR.NETWORK };
  } finally {
    clearTimeout(timer);
  }
}

// MyMemory 免费兜底通道
export async function translateWithMyMemory({ text, targetLang, email }) {
  const sourceLang = detectSourceLang(text);
  // 源语言与目标语言一致时直接返回原文，不浪费额度
  if (sourceLang === targetLang) {
    return { ok: true, data: { text, sourceLang, targetLang } };
  }

  const source = TO_MYMEMORY[sourceLang] || 'en-US';
  const target = TO_MYMEMORY[targetLang] || TO_MYMEMORY.zh;
  const chunks = splitText(text);
  const parts = [];

  // 串行请求，避免触发接口限流
  for (const chunk of chunks) {
    const result = await requestChunk({ text: chunk, source, target, email: (email || '').trim() });
    if (!result.ok) return { ok: false, code: result.code };
    parts.push(result.text);
  }

  return {
    ok: true,
    data: {
      text: parts.join(''),
      sourceLang: TO_INTERNAL[source] || sourceLang,
      targetLang,
    },
  };
}
