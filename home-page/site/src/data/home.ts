import type { HomeContent } from '@/types/content';

export const homeContent: HomeContent = {
  hero: {
    markLabel: '文龙办公主页标识占位',
    title1: '把收藏夹',
    title2: '当做主页',
    description:
      '桌面文件夹、分屏工作区、收藏夹、壁纸与快捷搜索，把常用网站整理成一个清爽、顺手的浏览器主页。',
    primaryAction: { label: '安装到 Edge', href: '#download' },
    secondaryAction: { label: '在线体验 Web 版', href: 'https://mx2d.cn/home-page/app/' },
    previewLabel: '主页界面',
  },
  features: [
    {
      id: 'skill',
      layout: 'skill',
      title: '桌面文件夹，把常用网站收纳得井井有条',
      description:
        '像整理电脑桌面一样整理网页。把同类网站收进文件夹，常用的固定在第一排，桌面始终清爽。',
      descWidth: 1200,
      assetLabel: '桌面与文件夹界面',
      image: '/文件夹.webp',
      tone: 'blue',
    },
    {
      id: 'delivery',
      layout: 'delivery',
      title: '收藏夹与快捷搜索，找网站不用翻',
      description: '浏览器收藏夹直接接入桌面，搜索框里输入关键词，就能找到桌面和收藏夹里的网站。',
      descWidth: 500,
      tabs: [
        {
          key: 'favorites',
          label: '收藏夹',
          description: '同步浏览器收藏夹，侧边栏分类浏览，一键添加到桌面。',
          icon: 'folder',
          tone: 'blue',
          image: '/收藏夹.webp',
        },
        {
          key: 'search',
          label: '快捷搜索',
          description: '输入即匹配桌面与收藏夹，↑↓ 选择，回车直达。',
          icon: 'search',
          tone: 'green',
          image: '/搜索.webp',
        },
        {
          key: 'toolbox',
          label: '文龙工具箱',
          description: '精选官方站点与常用工具，集中打开。',
          icon: 'toolbox',
          tone: 'purple',
          image: '/icons/paste-1798395376031-edited.webp',
        },
      ],
    },
    {
      id: 'automation',
      layout: 'computer',
      title: '分屏工作区，一键切换不同场景',
      description: '工作、学习、生活各自拥有独立的图标桌面，切换分屏，就切换状态。',
      descWidth: 1200,
      assetLabel: '分屏工作区界面',
      image: '/第二页.webp',
      tone: 'green',
    },
    {
      id: 'creative',
      layout: 'creative',
      title: '壁纸与主题，让主页有自己的气质',
      description:
        '从精选壁纸库挑选背景，或上传自己的图片与视频，再搭配一套顺眼的强调色与字体。',
      descWidth: 1200,
      tabs: [
        { key: 'library', label: '壁纸库', tone: 'blue', image: '/壁纸.webp' },
        { key: 'image', label: '图片壁纸', tone: 'green', image: '/壁纸.webp' },
        { key: 'video', label: '视频壁纸', tone: 'purple', image: '/壁纸.webp' },
        { key: 'theme', label: '主题预设', tone: 'pink', image: '/主题.webp' },
      ],
    },
  ],
  useCases: {
    title: '丰富的场景，一个主页就够',
    description: '不同职业，都能把新标签页整理成顺手的工作台。',
    rows: [
      [
        {
          title: '电商运营',
          prompt: '店铺后台、数据看板与素材库收进「店铺」文件夹，活动期间一键全开。',
        },
        {
          title: '前端开发',
          prompt: 'GitHub、MDN 与部署平台各归其位，开发和生活分屏互不打扰。',
        },
        {
          title: '考研学习',
          prompt: '网课、题库、文献与笔记各自成屏，桌面只留今天要用的。',
        },
        {
          title: '内容创作',
          prompt: '选题库、剪辑工具与封面模板收进「创作」文件夹，灵感随时开。',
        },
        {
          title: '行政办公',
          prompt: 'OA、报销、邮箱与文档协作固定第一排，每天打开即用。',
        },
      ],
      [
        {
          title: '设计素材',
          prompt: '素材站、配色、字体与图标站分类收纳，找素材不用翻书签。',
        },
        {
          title: '自由职业',
          prompt: '一个客户一个分屏，项目结束归档文件夹，桌面始终清爽。',
        },
        {
          title: '效率工具',
          prompt: '文龙工具箱集中打开常用官方站点与工具，省去逐个收藏。',
        },
        {
          title: '远程协作',
          prompt: '会议、文档、任务看板集中一屏，切换项目不迷路。',
        },
        {
          title: '项目管理',
          prompt: '排期、进度、报表各自归档，周会前打开即用。',
        },
      ],
    ],
  },
  cta: {
    title: '把文龙办公主页设为你的新标签页',
    description: '免费安装，数据保存在本地，支持随时备份与恢复。',
    primaryAction: { label: '下载扩展', href: '#' },
  },
};
