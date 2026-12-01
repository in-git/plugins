export interface SectionMeta {
  id: string;
  label: string;
  navLabel?: string;
}

export const SECTIONS: SectionMeta[] = [
  { id: 'hero', label: '首屏概览', navLabel: '概览' },
  { id: 'video-demo', label: '产品视频', navLabel: '视频演示' },
  { id: 'core-engine', label: '核心能力', navLabel: '核心能力' },
  { id: 'precision', label: '稳态交付', navLabel: '性能优势' },
  { id: 'architecture', label: '化繁为简' },
  { id: 'enterprise', label: '私有部署', navLabel: '私有部署' },
  { id: 'cta', label: '立即开始' },
];

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_dark_executive_1796139997189.jpg',
  pain: '/src/assets/images/pain_dark_architecture_1796139998479.jpg',
  feature: '/src/assets/images/feature_dark_interface_1796139999274.jpg',
  benefit: '/src/assets/images/benefit_dark_precision_1796139999459.jpg',
  enterprise: '/src/assets/images/enterprise_dark_datacenter_1796139999772.jpg',
};

export interface VideoChapter {
  id: string;
  index: string;
  title: string;
  caption: string;
  durationSec: number;
}

export const VIDEO_CHAPTERS: VideoChapter[] = [
  {
    id: 'ingest',
    index: '01',
    title: '全量接入与实时捕获',
    caption: '所有上游请求先行落盘，完整保留请求头与原始载荷。',
    durationSec: 12,
  },
  {
    id: 'validate',
    index: '02',
    title: 'Schema 校验与规则分发',
    caption: '字段级结构拦截异常数据，按业务规则精准路由至下游集群。',
    durationSec: 12,
  },
  {
    id: 'replay',
    index: '03',
    title: '故障隔离与一键重放',
    caption: '下游超时自动进入退避队列，恢复后支持任意时段批量重放。',
    durationSec: 12,
  },
];

export interface FeatureHighlight {
  id: string;
  index: string;
  title: string;
  caption: string;
}

export const CORE_HIGHLIGHTS: FeatureHighlight[] = [
  {
    id: 'inspector',
    index: '01',
    title: '全链路载荷透视',
    caption: '毫秒级检索每一次请求的完整报文与响应状态。',
  },
  {
    id: 'schema',
    index: '02',
    title: '严格契约校验',
    caption: '在进入业务系统前拦截脏数据与字段类型偏差。',
  },
  {
    id: 'replay',
    index: '03',
    title: '无损断点重放',
    caption: '修正映射规则后直接重放历史事件，无需补数脚本。',
  },
];

export const ARCHITECTURE_PILLARS = [
  {
    index: '01',
    title: '零静默丢包',
    caption: '持久化队列保障下游宕机期间事件不丢失。',
  },
  {
    index: '02',
    title: '零胶水脚本',
    caption: '可视化字段映射替代散落的定时同步任务。',
  },
  {
    index: '03',
    title: '毫秒级溯源',
    caption: '单一控制台串联接收、校验与交付全过程。',
  },
];
