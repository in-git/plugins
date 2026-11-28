import { ERR } from './messages.js';

// 错误码 -> 用户可读文案；新增错误码只改这一处
const MESSAGES = {
  [ERR.EMPTY_TEXT]: '请先选中要翻译的文字',
  [ERR.TEXT_TOO_LONG]: '文本过长，请缩短后再试',
  [ERR.FREE_QUOTA_EXCEEDED]: 'MyMemory 免费额度今日已用完，请稍后再试',
  [ERR.RATE_LIMITED]: '请求过于频繁，请稍后再试',
  [ERR.TIMEOUT]: '翻译超时，请稍后重试',
  [ERR.NETWORK]: '网络异常，请检查网络后重试',
  [ERR.LANGUAGE_UNSUPPORTED]: '暂不支持该语言组合',
  [ERR.SERVICE_ERROR]: '翻译服务异常，请稍后重试',
  [ERR.UNKNOWN]: '翻译失败，请稍后重试',
};

export function errorMessage(code) {
  return MESSAGES[code] || MESSAGES[ERR.UNKNOWN];
}
