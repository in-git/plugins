// content / popup / service worker 之间的消息协议
export const MSG_TYPE = {
  // content -> sw：发起翻译
  TRANSLATE: 'TRANSLATE',
  // popup / options -> sw：打开设置页
  OPEN_OPTIONS: 'OPEN_OPTIONS',
  // sw -> content：快捷键触发翻译当前选区
  TRIGGER_TRANSLATE: 'TRIGGER_TRANSLATE',
  // content -> sw：整页翻译，一次批量翻译多段文本
  TRANSLATE_BATCH: 'TRANSLATE_BATCH',
  // content -> sw：查询快捷键绑定状态（浏览器只在首次安装时应用 suggested_key）
  GET_COMMAND_SHORTCUTS: 'GET_COMMAND_SHORTCUTS',
  // sw -> content：快捷键切换整页翻译（译文显示 / 恢复原文）
  TOGGLE_PAGE_TRANSLATE: 'TOGGLE_PAGE_TRANSLATE',
  // content / popup / options -> sw：上报当前配色，用于切换工具栏图标
  THEME_CHANGED: 'THEME_CHANGED',
};

// 统一错误码，文案集中在 error-codes.js
export const ERR = {
  EMPTY_TEXT: 'EMPTY_TEXT',
  TEXT_TOO_LONG: 'TEXT_TOO_LONG',
  FREE_QUOTA_EXCEEDED: 'FREE_QUOTA_EXCEEDED',
  RATE_LIMITED: 'RATE_LIMITED',
  TIMEOUT: 'TIMEOUT',
  NETWORK: 'NETWORK',
  LANGUAGE_UNSUPPORTED: 'LANGUAGE_UNSUPPORTED',
  SERVICE_ERROR: 'SERVICE_ERROR',
  UNKNOWN: 'UNKNOWN',
};
