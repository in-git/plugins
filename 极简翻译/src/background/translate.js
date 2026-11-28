import { MAX_TEXT_LENGTH } from '../shared/constants.js';
import { ERR } from '../shared/messages.js';
import { getSettings } from '../shared/storage.js';
import { translateBatchWithSuapi, translateWithSuapi } from './suapi.js';
import { translateWithMyMemory } from './mymemory.js';

// 翻译编排：suapi 免费接口为主通道，失败时回退 MyMemory 免费接口
export async function translate({ text, targetLang }) {
  const normalized = typeof text === 'string' ? text.trim() : '';
  if (!normalized) return { ok: false, code: ERR.EMPTY_TEXT };

  const truncated = normalized.length > MAX_TEXT_LENGTH;
  const sourceText = truncated ? normalized.slice(0, MAX_TEXT_LENGTH) : normalized;
  const target = targetLang || 'zh';

  const withMeta = (result, provider) => {
    if (!result.ok) return result;
    return {
      ok: true,
      data: {
        ...result.data,
        truncated,
        originalLength: normalized.length,
        provider,
      },
    };
  };

  const primary = await translateWithSuapi({ text: sourceText, targetLang: target });
  if (primary.ok) return withMeta(primary, 'suapi');

  const settings = await getSettings();
  const fallback = await translateWithMyMemory({
    text: sourceText,
    targetLang: target,
    email: settings.mymemoryEmail,
  });
  if (fallback.ok) return withMeta(fallback, 'mymemory');

  // 兜底额度用完时给出明确提示，其余情况保留主接口错误
  return fallback.code === ERR.FREE_QUOTA_EXCEEDED ? fallback : primary;
}

// 整页翻译只走 suapi：批量请求失败由调用方拆小重试，不消耗 MyMemory 额度
export async function translateBatch({ texts, targetLang }) {
  const list = Array.isArray(texts)
    ? texts.filter((text) => typeof text === 'string' && text.trim())
    : [];
  if (!list.length) return { ok: false, code: ERR.EMPTY_TEXT };
  return translateBatchWithSuapi({ texts: list, targetLang: targetLang || 'zh' });
}
