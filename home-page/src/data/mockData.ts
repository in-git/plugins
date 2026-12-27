import type { BrowserBookmarkTreeNode, TrashBookmarkEntry } from '../services/browserBookmarks';
import type { CloudBookmarksData } from '../services/syncHistoryApi';
import { AppSettings, BookmarkEntry, DesktopItem, SearchEngineId, SystemActionItem } from '../types';

export const SEARCH_ENGINES: Record<
  SearchEngineId,
  { name: string; placeholder: string; buildUrl: (q: string) => string }
> = {
  bing: {
    name: 'Bing',
    placeholder: '使用 Bing 搜索网页，或输入网址直接访问...',
    buildUrl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  },
  google: {
    name: 'Google',
    placeholder: '使用 Google 搜索网页，或输入网址...',
    buildUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
  baidu: {
    name: '百度',
    placeholder: '使用百度搜索，或输入网址...',
    buildUrl: (q) => `https://www.baidu.com/s?wd=${encodeURIComponent(q)}`,
  },
  duckduckgo: {
    name: 'DuckDuckGo',
    placeholder: '使用 DuckDuckGo 隐私搜索...',
    buildUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  wallpaperId: '',
  customWallpaperUrl: '',
  wallpaperBlur: 0,
  wallpaperDim: 22,
  wallpaperBrightness: 100,
  wallpaperGrayscale: 0,
  showClock: true,
  showSearchBar: true,
  searchEngine: 'bing',
  openInNewTab: true,
  gridDensity: 'comfortable',
  tileSize: 72,
  fontSize: 14,
  themePresetId: '',
  accentColor: '#3b82f6',
  secondaryColor: '#38bdf8',
  fontFamily: 'default',
  fontUrl: '',
  searchSurface: 'rgba(15, 23, 42, 0.55)',
  screenBarSurface: 'rgba(2, 6, 23, 0.40)',
  surfaceMode: 'dark',
  surfaceTextColor: '#ffffff',
  backgroundType: 'image',
  wallpaperUrl: '',
  videoCoverUrl: '',
  videoUrl: '',
};

export const DEFAULT_SYSTEM_ACTIONS: SystemActionItem[] = [
  {
    id: 'action-favorites',
    type: 'action',
    action: 'favorites',
    title: '收藏夹',
    createdAt: 1700000000100,
  },
  {
    id: 'action-cloud-favorites',
    type: 'action',
    action: 'cloud-favorites',
    title: '云端收藏夹',
    createdAt: 1700000000120,
  },
  {
    id: 'action-toolbox',
    type: 'action',
    action: 'toolbox',
    title: '文龙工具箱',
    createdAt: 1700000000250,
  },
  {
    id: 'action-wallpaper',
    type: 'action',
    action: 'wallpaper',
    title: '壁纸',
    createdAt: 1700000000400,
  },
  {
    id: 'action-profile',
    type: 'action',
    action: 'profile',
    title: '个人中心',
    createdAt: 1700000000450,
  },
  {
    id: 'action-settings',
    type: 'action',
    action: 'settings',
    title: '桌面设置',
    createdAt: 1700000000500,
  },
];

export const INITIAL_DESKTOP_ITEMS: DesktopItem[] = [
  ...DEFAULT_SYSTEM_ACTIONS,
];

const webFolder = (
  id: string,
  name: string,
  children: BrowserBookmarkTreeNode[] = [],
  parentId?: string
): BrowserBookmarkTreeNode => ({ id, name, parentId, children });

const webBookmark = (
  id: string,
  title: string,
  url: string,
  parentId: string | undefined,
  path: string[],
  description: string,
  addedAt: string
): BookmarkEntry => ({
  id,
  title,
  url,
  category: path.join(' / ') || '未分类',
  addedAt,
  description,
  parentId,
  path,
  source: 'browser',
});

export const WEB_FAVORITES_MOCK: {
  tree: BrowserBookmarkTreeNode[];
  bookmarks: BookmarkEntry[];
  trash: TrashBookmarkEntry[];
} = {
  tree: [
    webFolder('web-f-work', '工作资源', [
      webFolder('web-f-dev', '开发文档', [], 'web-f-work'),
      webFolder('web-f-design', '设计参考', [], 'web-f-work'),
    ]),
    webFolder('web-f-tools', '效率工具'),
    webFolder('web-f-reading', '资讯阅读'),
    webFolder('web-f-media', '影音娱乐'),
    webFolder('web-f-empty', '待整理'),
  ],
  bookmarks: [
    webBookmark('web-b-1', 'GitHub', 'https://github.com', undefined, [], '代码托管与开源社区', '2026-01-12'),
    webBookmark('web-b-2', '百度', 'https://www.baidu.com', undefined, [], '常用搜索入口', '2026-01-15'),
    webBookmark('web-b-3', 'MDN Web Docs', 'https://developer.mozilla.org', 'web-f-dev', ['工作资源', '开发文档'], 'Web 标准与 API 文档', '2026-02-03'),
    webBookmark('web-b-4', 'React 官方文档', 'https://react.dev', 'web-f-dev', ['工作资源', '开发文档'], 'React 指南与参考', '2026-02-08'),
    webBookmark('web-b-5', 'TypeScript 手册', 'https://www.typescriptlang.org/docs', 'web-f-dev', ['工作资源', '开发文档'], '类型系统与使用指南', '2026-02-14'),
    webBookmark('web-b-6', 'Tailwind CSS', 'https://tailwindcss.com', 'web-f-dev', ['工作资源', '开发文档'], '原子化 CSS 框架', '2026-02-19'),
    webBookmark('web-b-7', 'Vite', 'https://vite.dev', 'web-f-dev', ['工作资源', '开发文档'], '前端构建工具', '2026-03-02'),
    webBookmark('web-b-8', 'Stack Overflow', 'https://stackoverflow.com', 'web-f-dev', ['工作资源', '开发文档'], '开发问题检索', '2026-03-11'),
    webBookmark('web-b-9', '掘金', 'https://juejin.cn', 'web-f-dev', ['工作资源', '开发文档'], '前端技术文章', '2026-03-18'),
    webBookmark('web-b-10', 'Figma', 'https://www.figma.com', 'web-f-design', ['工作资源', '设计参考'], '界面设计与协作', '2026-03-21'),
    webBookmark('web-b-11', 'Dribbble', 'https://dribbble.com', 'web-f-design', ['工作资源', '设计参考'], '设计灵感作品集', '2026-03-25'),
    webBookmark('web-b-12', 'Coolors', 'https://coolors.co', 'web-f-design', ['工作资源', '设计参考'], '配色方案生成', '2026-04-01'),
    webBookmark('web-b-13', 'Iconify', 'https://iconify.design', 'web-f-design', ['工作资源', '设计参考'], '开源图标集合', '2026-04-06'),
    webBookmark('web-b-14', 'Notion', 'https://www.notion.so', 'web-f-tools', ['效率工具'], '笔记与知识库', '2026-04-10'),
    webBookmark('web-b-15', '腾讯文档', 'https://docs.qq.com', 'web-f-tools', ['效率工具'], '在线协作文档', '2026-04-12'),
    webBookmark('web-b-16', '飞书', 'https://www.feishu.cn', 'web-f-tools', ['效率工具'], '团队办公平台', '2026-04-16'),
    webBookmark('web-b-17', 'Excalidraw', 'https://excalidraw.com', 'web-f-tools', ['效率工具'], '手绘风格白板', '2026-04-20'),
    webBookmark('web-b-18', 'Canva', 'https://www.canva.com', 'web-f-tools', ['效率工具'], '在线设计模板', '2026-04-24'),
    webBookmark('web-b-19', '少数派', 'https://sspai.com', 'web-f-reading', ['资讯阅读'], '效率与数字生活', '2026-05-02'),
    webBookmark('web-b-20', '知乎', 'https://www.zhihu.com', 'web-f-reading', ['资讯阅读'], '问答与专栏', '2026-05-06'),
    webBookmark('web-b-21', '阮一峰的网络日志', 'https://www.ruanyifeng.com/blog', 'web-f-reading', ['资讯阅读'], '每周科技与开发随笔', '2026-05-09'),
    webBookmark('web-b-22', 'Hacker News', 'https://news.ycombinator.com', 'web-f-reading', ['资讯阅读'], '技术社区资讯', '2026-05-13'),
    webBookmark('web-b-23', '哔哩哔哩', 'https://www.bilibili.com', 'web-f-media', ['影音娱乐'], '视频与学习社区', '2026-05-18'),
    webBookmark('web-b-24', '豆瓣', 'https://www.douban.com', 'web-f-media', ['影音娱乐'], '书影音评分与点评', '2026-05-22'),
    webBookmark('web-b-25', '网易云音乐', 'https://music.163.com', 'web-f-media', ['影音娱乐'], '在线音乐', '2026-05-27'),
    webBookmark('web-b-26', 'YouTube', 'https://www.youtube.com', 'web-f-media', ['影音娱乐'], '视频平台', '2026-06-01'),
  ],
  trash: [
    {
      ...webBookmark('web-t-1', '旧版开发文档', 'https://legacy.example.com/docs', 'web-f-dev', ['工作资源', '开发文档'], '已下线文档', '2026-01-08'),
      deletedAt: Date.now() - 86400000,
    },
    {
      ...webBookmark('web-t-2', '临时测试页', 'https://temp.example.com', undefined, [], '临时页面', '2026-01-20'),
      deletedAt: Date.now() - 3600000,
    },
  ],
};

export const CLOUD_FAVORITES_MOCK: CloudBookmarksData = {
  tree: WEB_FAVORITES_MOCK.tree,
  bookmarks: [
    webBookmark('cloud-b-1', 'Google', 'https://www.google.com', undefined, [], '常用搜索入口', '2026-01-04'),
    webBookmark('cloud-b-2', 'Bing', 'https://www.bing.com', undefined, [], '常用搜索入口', '2026-01-05'),
    webBookmark('cloud-b-3', 'Vue 3 文档', 'https://vuejs.org', 'web-f-dev', ['工作资源', '开发文档'], '渐进式前端框架', '2026-01-06'),
    webBookmark('cloud-b-4', 'Next.js', 'https://nextjs.org', 'web-f-dev', ['工作资源', '开发文档'], 'React 全栈框架', '2026-01-14'),
    webBookmark('cloud-b-5', 'Svelte', 'https://svelte.dev', 'web-f-dev', ['工作资源', '开发文档'], '编译型前端框架', '2026-01-22'),
    webBookmark('cloud-b-6', 'Nuxt', 'https://nuxt.com', 'web-f-dev', ['工作资源', '开发文档'], 'Vue 全栈框架', '2026-02-02'),
    webBookmark('cloud-b-7', 'Vitest', 'https://vitest.dev', 'web-f-dev', ['工作资源', '开发文档'], '单元测试框架', '2026-02-11'),
    webBookmark('cloud-b-8', 'Playwright', 'https://playwright.dev', 'web-f-dev', ['工作资源', '开发文档'], '端到端自动化测试', '2026-02-18'),
    webBookmark('cloud-b-9', 'Chrome 开发者文档', 'https://developer.chrome.com', 'web-f-dev', ['工作资源', '开发文档'], 'Web 平台与扩展开发文档', '2026-02-25'),
    webBookmark('cloud-b-10', 'Behance', 'https://www.behance.net', 'web-f-design', ['工作资源', '设计参考'], '创意作品社区', '2026-03-04'),
    webBookmark('cloud-b-11', 'Pinterest', 'https://www.pinterest.com', 'web-f-design', ['工作资源', '设计参考'], '视觉灵感收集', '2026-03-12'),
    webBookmark('cloud-b-12', 'Unsplash', 'https://unsplash.com', 'web-f-design', ['工作资源', '设计参考'], '免费高清图片', '2026-03-19'),
    webBookmark('cloud-b-13', 'Google Fonts', 'https://fonts.google.com', 'web-f-design', ['工作资源', '设计参考'], '免费字体库', '2026-03-27'),
    webBookmark('cloud-b-14', 'Motion', 'https://motion.dev', 'web-f-design', ['工作资源', '设计参考'], '动画与交互库', '2026-04-03'),
    webBookmark('cloud-b-15', 'Framer', 'https://www.framer.com', 'web-f-design', ['工作资源', '设计参考'], '设计与原型工具', '2026-04-09'),
    webBookmark('cloud-b-16', 'GSAP', 'https://gsap.com', 'web-f-design', ['工作资源', '设计参考'], '高性能动画引擎', '2026-04-15'),
    webBookmark('cloud-b-17', 'Lucide Icons', 'https://lucide.dev', 'web-f-design', ['工作资源', '设计参考'], '开源线性图标库', '2026-04-21'),
    webBookmark('cloud-b-18', '腾讯会议', 'https://meeting.tencent.com', 'web-f-tools', ['效率工具'], '在线视频会议', '2026-04-28'),
    webBookmark('cloud-b-19', '企业微信', 'https://work.weixin.qq.com', 'web-f-tools', ['效率工具'], '企业沟通平台', '2026-05-05'),
    webBookmark('cloud-b-20', '语雀', 'https://www.yuque.com', 'web-f-tools', ['效率工具'], '知识库与文档协作', '2026-05-12'),
    webBookmark('cloud-b-21', 'Linear', 'https://linear.app', 'web-f-tools', ['效率工具'], '项目与任务管理', '2026-05-19'),
    webBookmark('cloud-b-22', '掘金小册', 'https://juejin.cn/book', 'web-f-reading', ['资讯阅读'], '前端专题课程', '2026-05-26'),
    webBookmark('cloud-b-23', 'InfoQ', 'https://www.infoq.cn', 'web-f-reading', ['资讯阅读'], '技术架构资讯', '2026-06-02'),
    webBookmark('cloud-b-24', 'V2EX', 'https://www.v2ex.com', 'web-f-reading', ['资讯阅读'], '创意与开发者社区', '2026-06-09'),
    webBookmark('cloud-b-25', 'Spotify', 'https://open.spotify.com', 'web-f-media', ['影音娱乐'], '在线音乐与播客', '2026-06-16'),
    webBookmark('cloud-b-26', 'TED', 'https://www.ted.com', 'web-f-media', ['影音娱乐'], '演讲与知识视频', '2026-06-23'),
  ],
};
