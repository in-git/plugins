// 全局常量：存储键、默认值、语言表、内置黑名单
export const SETTINGS_KEY = 'settings';

// 单次请求最大字符数，超出截断（同时保护免费额度）
export const MAX_TEXT_LENGTH = 1000;
// MyMemory 单次请求上限为 500 字符，兜底时需要分段
export const MYMEMORY_MAX_CHARS = 500;
// 翻译请求超时时间（毫秒）
export const REQUEST_TIMEOUT = 8000;

// 整页翻译：单次最多翻译的段落数
export const PAGE_MAX_SEGMENTS = 300;
// 整页翻译：单段最大字符数，超出截断
export const PAGE_MAX_SEGMENT_CHARS = 2000;
// 整页翻译：一次请求最多携带的段数与字符数（控制 URL 长度）
export const PAGE_BATCH_MAX_ITEMS = 10;
export const PAGE_BATCH_MAX_CHARS = 1500;
// 整页翻译：同时进行的请求批次数
export const PAGE_BATCH_CONCURRENCY = 2;

export const DEFAULT_SETTINGS = {
  // 是否允许 Alt+Z 快捷键翻译选中文本；默认开启
  selectionEnabled: true,
  // 整页译文的文字颜色，可在设置页调整
  translationColor: '#5a77ed',
  // 默认目标语言（语言码见下方 LANGUAGES）
  targetLang: 'zh',
  // MyMemory 兜底通道的可选邮箱，填写后匿名额度从 5000 字符/天提升到 50000 字符/天
  mymemoryEmail: '',
};

// 腾讯云 TMT 支持的目标语言
export const LANGUAGES = [
  { code: 'zh', label: '简体中文' },
  { code: 'en', label: '英语' },
  { code: 'jp', label: '日语' },
  { code: 'kr', label: '韩语' },
  { code: 'fr', label: '法语' },
  { code: 'de', label: '德语' },
  { code: 'es', label: '西班牙语' },
  { code: 'ru', label: '俄语' },
  { code: 'pt', label: '葡萄牙语' },
  { code: 'it', label: '意大利语' },
  { code: 'th', label: '泰语' },
  { code: 'vi', label: '越南语' },
  { code: 'ar', label: '阿拉伯语' },
  { code: 'id', label: '印尼语' },
  { code: 'ms', label: '马来语' },
  { code: 'hi', label: '印地语' },
];

export const LANGUAGE_MAP = LANGUAGES.reduce((map, item) => {
  map[item.code] = item.label;
  return map;
}, {});

// 内置黑名单（精确域名或子域名），命中后不触发整页翻译；Alt+Z 选区快捷键仍可用
export const BUILTIN_BLACKLIST = [
  'mail.google.com',
  'outlook.live.com',
  'outlook.office.com',
  'mail.qq.com',
  'mail.163.com',
  'mail.sina.com.cn',
  'web.whatsapp.com',
  'web.telegram.org',
  'discord.com',
  'slack.com',
  'notion.so',
  'figma.com',
  'paypal.com',
  'alipay.com',
  'ebay.com',
  'icbc.com.cn',
  'ccb.com',
  'abchina.com',
  'bankofchina.com',
  'cmbchina.com',
  'boc.cn',
  'psbc.com',
  'spdb.com.cn',
  'citicbank.com',
  'cebbank.com',
  'pingan.com',
  'suning.com',
  'jd.com',
  'taobao.com',
  'tmall.com',
];
