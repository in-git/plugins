import { AppSettings, DesktopItem, VirtualScreen, WebSiteItem } from '../types';
import { DEFAULT_SETTINGS, DEFAULT_SYSTEM_ACTIONS } from './mockData';
import type { SyncHistory, SyncVersion } from '../services/syncHistoryApi';

interface MockVersionSpec {
  label: string;
  accentColor: string;
  secondaryColor: string;
  wallpaperId: string;
  gridDensity: AppSettings['gridDensity'];
  showClock: boolean;
  searchEngine: AppSettings['searchEngine'];
  screenTitles: string[];
  extraSites: number;
}

const MOCK_VERSION_SPECS: MockVersionSpec[] = [
  {
    label: '初始化桌面',
    accentColor: '#3b82f6',
    secondaryColor: '#38bdf8',
    wallpaperId: 'aurora',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'bing',
    screenTitles: ['默认'],
    extraSites: 0,
  },
  {
    label: '添加常用站点',
    accentColor: '#3b82f6',
    secondaryColor: '#38bdf8',
    wallpaperId: 'aurora',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'bing',
    screenTitles: ['默认'],
    extraSites: 2,
  },
  {
    label: '切换搜索引擎',
    accentColor: '#3b82f6',
    secondaryColor: '#38bdf8',
    wallpaperId: 'aurora',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'google',
    screenTitles: ['默认'],
    extraSites: 2,
  },
  {
    label: '新建工作分屏',
    accentColor: '#3b82f6',
    secondaryColor: '#38bdf8',
    wallpaperId: 'aurora',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'google',
    screenTitles: ['默认', '工作'],
    extraSites: 3,
  },
  {
    label: '调整主题色',
    accentColor: '#6366f1',
    secondaryColor: '#a855f7',
    wallpaperId: 'aurora',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'google',
    screenTitles: ['默认', '工作'],
    extraSites: 3,
  },
  {
    label: '更换壁纸',
    accentColor: '#6366f1',
    secondaryColor: '#a855f7',
    wallpaperId: 'sunset',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'google',
    screenTitles: ['默认', '工作'],
    extraSites: 3,
  },
  {
    label: '紧凑排列图标',
    accentColor: '#6366f1',
    secondaryColor: '#a855f7',
    wallpaperId: 'sunset',
    gridDensity: 'compact',
    showClock: true,
    searchEngine: 'google',
    screenTitles: ['默认', '工作'],
    extraSites: 4,
  },
  {
    label: '添加开发站点',
    accentColor: '#0ea5e9',
    secondaryColor: '#22d3ee',
    wallpaperId: 'sunset',
    gridDensity: 'compact',
    showClock: true,
    searchEngine: 'duckduckgo',
    screenTitles: ['默认', '工作', '开发'],
    extraSites: 6,
  },
  {
    label: '隐藏时钟',
    accentColor: '#0ea5e9',
    secondaryColor: '#22d3ee',
    wallpaperId: 'ocean',
    gridDensity: 'compact',
    showClock: false,
    searchEngine: 'duckduckgo',
    screenTitles: ['默认', '工作', '开发'],
    extraSites: 6,
  },
  {
    label: '恢复时钟显示',
    accentColor: '#0ea5e9',
    secondaryColor: '#22d3ee',
    wallpaperId: 'ocean',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'baidu',
    screenTitles: ['默认', '工作', '开发'],
    extraSites: 6,
  },
  {
    label: '调整主题为青绿',
    accentColor: '#10b981',
    secondaryColor: '#34d399',
    wallpaperId: 'forest',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'baidu',
    screenTitles: ['默认', '工作', '开发'],
    extraSites: 7,
  },
  {
    label: '放宽图标间距',
    accentColor: '#10b981',
    secondaryColor: '#34d399',
    wallpaperId: 'forest',
    gridDensity: 'spacious',
    showClock: true,
    searchEngine: 'baidu',
    screenTitles: ['默认', '工作', '开发'],
    extraSites: 7,
  },
  {
    label: '新建阅读分屏',
    accentColor: '#10b981',
    secondaryColor: '#34d399',
    wallpaperId: 'forest',
    gridDensity: 'spacious',
    showClock: true,
    searchEngine: 'bing',
    screenTitles: ['默认', '工作', '开发', '阅读'],
    extraSites: 8,
  },
  {
    label: '调整主题为暖橙',
    accentColor: '#f97316',
    secondaryColor: '#fb923c',
    wallpaperId: 'sunset',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'bing',
    screenTitles: ['默认', '工作', '开发', '阅读'],
    extraSites: 8,
  },
  {
    label: '删除开发分屏',
    accentColor: '#f97316',
    secondaryColor: '#fb923c',
    wallpaperId: 'sunset',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'bing',
    screenTitles: ['默认', '工作', '阅读'],
    extraSites: 8,
  },
  {
    label: '切换搜索引擎',
    accentColor: '#f97316',
    secondaryColor: '#fb923c',
    wallpaperId: 'dusk',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'google',
    screenTitles: ['默认', '工作', '阅读'],
    extraSites: 9,
  },
  {
    label: '调整主题为玫红',
    accentColor: '#ec4899',
    secondaryColor: '#f472b6',
    wallpaperId: 'dusk',
    gridDensity: 'compact',
    showClock: true,
    searchEngine: 'google',
    screenTitles: ['默认', '工作', '阅读'],
    extraSites: 9,
  },
  {
    label: '更换壁纸',
    accentColor: '#ec4899',
    secondaryColor: '#f472b6',
    wallpaperId: 'aurora',
    gridDensity: 'compact',
    showClock: true,
    searchEngine: 'google',
    screenTitles: ['默认', '工作', '阅读'],
    extraSites: 10,
  },
  {
    label: '紧凑排列分屏',
    accentColor: '#ec4899',
    secondaryColor: '#f472b6',
    wallpaperId: 'aurora',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'bing',
    screenTitles: ['默认', '工作'],
    extraSites: 10,
  },
  {
    label: '当前配置',
    accentColor: '#3b82f6',
    secondaryColor: '#38bdf8',
    wallpaperId: 'aurora',
    gridDensity: 'comfortable',
    showClock: true,
    searchEngine: 'bing',
    screenTitles: ['默认', '工作'],
    extraSites: 11,
  },
];

const MOCK_SITE_NAMES = [
  'GitHub',
  '掘金',
  '语雀',
  'Figma',
  'Notion',
  'Bilibili',
  '知乎',
  'MDN',
  'Vercel',
  'Stack Overflow',
  'LeetCode',
];

function buildSite(index: number): WebSiteItem {
  const title = MOCK_SITE_NAMES[index % MOCK_SITE_NAMES.length];
  return {
    id: `mock-site-${index + 1}`,
    type: 'site',
    title,
    url: `https://example.com/${title.toLowerCase().replace(/\s+/g, '-')}`,
    createdAt: 1700000000000 + index * 1000,
  };
}

function buildSnapshot(spec: MockVersionSpec) {
  const sites: DesktopItem[] = Array.from({ length: spec.extraSites }, (_, index) =>
    buildSite(index)
  );
  const screens: VirtualScreen[] = spec.screenTitles.map((title, index) => ({
    id: index === 0 ? 'screen-default' : `screen-mock-${index}`,
    title,
    icon: '',
    items: index === 0 ? [...DEFAULT_SYSTEM_ACTIONS, ...sites] : [...DEFAULT_SYSTEM_ACTIONS],
    createdAt: index === 0 ? 0 : 1700000000000 + index * 1000,
  }));
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    accentColor: spec.accentColor,
    secondaryColor: spec.secondaryColor,
    wallpaperId: spec.wallpaperId,
    gridDensity: spec.gridDensity,
    showClock: spec.showClock,
    searchEngine: spec.searchEngine,
  };
  return { screens, activeScreenId: screens[0].id, settings };
}

const BASE_TIME = Date.UTC(2026, 11, 26, 12, 0, 0);

export function createMockSyncHistory(): SyncHistory {
  const versions: SyncVersion[] = MOCK_VERSION_SPECS.map((spec, index) => ({
    id: `sync-version-${String(index + 1).padStart(2, '0')}`,
    label: spec.label,
    createdAt: BASE_TIME - (MOCK_VERSION_SPECS.length - 1 - index) * 37 * 60 * 1000,
    snapshot: buildSnapshot(spec),
  }));
  return { versions, pointer: versions.length - 1 };
}
