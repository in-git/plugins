export enum ExportFormat {
  JPEG = 'image/jpeg',
  WEBP = 'image/webp',
  PNG = 'image/png',
}

export enum EditorMode {
  VIEW = 'view',
  CROP = 'crop',
}

export type InspectorPanel = 'crop' | 'resize' | 'compress';

export type AspectRatioKey =
  | 'free'
  | 'original'
  | '1:1'
  | '4:3'
  | '16:9'
  | '3:2'
  | '9:16';

export interface ImageDocument {
  id: string;
  name: string;
  mimeType: string;
  originalBytes: number;
  naturalWidth: number;
  naturalHeight: number;
  objectUrl: string;
  element: HTMLImageElement;
}

/** Normalized crop rectangle in [0, 1] relative to the rotated/flipped image */
export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TransformConfig {
  rotation: 0 | 90 | 180 | 270;
  flipX: boolean;
  flipY: boolean;
}

export interface ResizeConfig {
  width: number;
  height: number;
  lockAspectRatio: boolean;
}

export interface CompressionConfig {
  format: ExportFormat;
  quality: number; // 1 to 100
  targetSizeKB: number | null;
}

export interface ExportConfig {
  filename: string;
}

/** Undoable edit state */
export interface EditSnapshot {
  crop: CropRect;
  aspectRatio: AspectRatioKey;
  /** 平台尺寸预设 key，'custom' 表示自定义 */
  cropPresetKey: string;
  transform: TransformConfig;
  resize: ResizeConfig;
}

export interface ViewportState {
  zoom: number; // 0.1 to 4, or computed fit zoom
  fitMode: boolean;
  panX: number;
  panY: number;
}
