import { AspectRatioKey, ExportFormat } from '@/src/types/editor';

export interface AspectRatioOption {
  key: AspectRatioKey;
  label: string;
  ratio: number | null; // width / height; null means free or original
}

export const ASPECT_RATIO_OPTIONS: AspectRatioOption[] = [
  { key: 'free', label: '自由', ratio: null },
  { key: 'original', label: '原比例', ratio: null },
  { key: '1:1', label: '1:1', ratio: 1 },
  { key: '4:3', label: '4:3', ratio: 4 / 3 },
  { key: '16:9', label: '16:9', ratio: 16 / 9 },
  { key: '3:2', label: '3:2', ratio: 3 / 2 },
  { key: '9:16', label: '9:16', ratio: 9 / 16 },
];

export interface FormatOption {
  value: ExportFormat;
  label: string;
  extension: string;
  supportsLossyQuality: boolean;
  hint: string;
}

export const FORMAT_OPTIONS: FormatOption[] = [
  {
    value: ExportFormat.WEBP,
    label: 'WebP',
    extension: 'webp',
    supportsLossyQuality: true,
    hint: '现代网页优选，体积最小且支持透明通道',
  },
  {
    value: ExportFormat.JPEG,
    label: 'JPG',
    extension: 'jpg',
    supportsLossyQuality: true,
    hint: '通用照片格式，高压缩比，不支持透明通道',
  },
  {
    value: ExportFormat.PNG,
    label: 'PNG',
    extension: 'png',
    supportsLossyQuality: false,
    hint: '100% 为无损画质；调低画质将启用色彩量化压缩体积',
  },
];

export const SCALE_PRESETS: number[] = [25, 50, 75, 100];

export interface CropSizePreset {
  key: string;
  label: string;
  width: number;
  height: number;
}

export const CROP_SIZE_PRESETS: CropSizePreset[] = [
  { key: 'douyin-vertical', label: '抖音竖屏', width: 1080, height: 1920 },
  { key: 'douyin-horizontal', label: '抖音横屏', width: 1920, height: 1080 },
  { key: 'xiaohongshu', label: '小红书', width: 1080, height: 1440 },
  { key: 'channels-cover', label: '视频号', width: 1080, height: 1260 },
  { key: 'wechat-article', label: '公众号', width: 900, height: 383 },
  { key: 'taobao-main', label: '淘宝主图', width: 800, height: 800 },
];

export const QUALITY_PRESETS: { label: string; value: number }[] = [
  { label: '极高', value: 92 },
  { label: '均衡', value: 80 },
  { label: '轻量', value: 60 },
  { label: '紧凑', value: 40 },
];

export const DEFAULT_CROP = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
} as const;
