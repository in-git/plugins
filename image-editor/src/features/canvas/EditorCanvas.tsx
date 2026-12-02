import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crop,
  FlipHorizontal2,
  FlipVertical2,
  Gauge,
  Maximize2,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scan,
  Scaling,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { IconButton } from '@/src/components';
import { ASPECT_RATIO_OPTIONS } from '@/src/constants/editorPresets';
import {
  AspectRatioKey,
  CropRect,
  EditorMode,
  ImageDocument,
  InspectorPanel,
  ResizeConfig,
  TransformConfig,
} from '@/src/types/editor';
import {
  getTransformedDimensions,
  renderTransformedCanvas,
} from '@/src/utils/imageProcessor';
import { CropStage } from './CropStage';

const PANEL_NAV: {
  value: InspectorPanel;
  label: string;
  icon: React.ElementType;
}[] = [
  { value: 'compress', label: '压缩', icon: Gauge },
  { value: 'resize', label: '缩放', icon: Scaling },
  { value: 'crop', label: '裁剪', icon: Crop },
];

export interface EditorCanvasProps {
  document: ImageDocument | null;
  mode: EditorMode;
  panel: InspectorPanel;
  transform: TransformConfig;
  crop: CropRect;
  draftCrop: CropRect;
  aspectRatio: AspectRatioKey;
  presetAspectRatio: number | null;
  resize: ResizeConfig;
  previewUrl: string | null;
  zoom: number;
  fitMode: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasEdits: boolean;
  onZoomChange: (zoom: number, fitMode: boolean) => void;
  onDraftCropChange: (next: CropRect) => void;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  onResetCrop: () => void;
  onToggleCropMode: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onFlipX: () => void;
  onFlipY: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetAll: () => void;
  onPanelChange: (panel: InspectorPanel) => void;
  onDropFile: (file: File) => void;
  onUploadClick: () => void;
}

export const EditorCanvas: React.FC<EditorCanvasProps> = ({
  document,
  mode,
  panel,
  transform,
  crop,
  draftCrop,
  aspectRatio,
  presetAspectRatio,
  resize,
  previewUrl,
  zoom,
  fitMode,
  canUndo,
  canRedo,
  hasEdits,
  onZoomChange,
  onDraftCropChange,
  onApplyCrop,
  onCancelCrop,
  onResetCrop,
  onToggleCropMode,
  onRotateLeft,
  onRotateRight,
  onFlipX,
  onFlipY,
  onUndo,
  onRedo,
  onResetAll,
  onPanelChange,
  onDropFile,
  onUploadClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: 800, height: 600 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [cropResetToken, setCropResetToken] = useState(0);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  // Measure viewport container cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setViewportSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Reset pan when entering fit mode or switching document/mode
  useEffect(() => {
    if (fitMode || mode === EditorMode.CROP) {
      setPan({ x: 0, y: 0 });
    }
  }, [fitMode, mode, document?.id]);

  // Generate transformed stage data URL only when in CROP mode
  const transformedStageUrl = useMemo(() => {
    if (!document || mode !== EditorMode.CROP) return null;
    const canvas = renderTransformedCanvas(document.element, transform);
    return canvas.toDataURL('image/jpeg', 0.92);
  }, [document, mode, transform]);

  const stageDimensions = useMemo(() => {
    if (!document) return { width: 1, height: 1 };
    if (mode === EditorMode.CROP) {
      return getTransformedDimensions(
        document.naturalWidth,
        document.naturalHeight,
        transform.rotation
      );
    }
    return {
      width: Math.max(1, resize.width),
      height: Math.max(1, resize.height),
    };
  }, [document, mode, transform.rotation, resize.width, resize.height]);

  const fitZoom = useMemo(() => {
    const padX = 96;
    const padY = 156;
    const availW = Math.max(160, viewportSize.width - padX);
    const availH = Math.max(160, viewportSize.height - padY);
    const scale = Math.min(
      availW / stageDimensions.width,
      availH / stageDimensions.height
    );
    return Math.max(0.05, Math.min(2, scale));
  }, [viewportSize.width, viewportSize.height, stageDimensions.width, stageDimensions.height]);

  const effectiveZoom = fitMode || mode === EditorMode.CROP ? fitZoom : zoom;
  const displayWidth = Math.max(24, Math.round(stageDimensions.width * effectiveZoom));
  const displayHeight = Math.max(24, Math.round(stageDimensions.height * effectiveZoom));

  // Wheel zoom via native non-passive listener (React's onWheel is passive)
  const wheelStateRef = useRef({ document, mode, effectiveZoom, onZoomChange });
  wheelStateRef.current = { document, mode, effectiveZoom, onZoomChange };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      const state = wheelStateRef.current;
      if (!state.document || state.mode === EditorMode.CROP) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      const nextZoom = Math.max(0.1, Math.min(4, state.effectiveZoom * factor));
      state.onZoomChange(nextZoom, false);
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  const targetAspectRatio = useMemo(() => {
    if (!document) return null;
    if (presetAspectRatio) return presetAspectRatio;
    if (aspectRatio === 'free') return null;
    if (aspectRatio === 'original') {
      const dims = getTransformedDimensions(
        document.naturalWidth,
        document.naturalHeight,
        transform.rotation
      );
      return dims.width / dims.height;
    }
    return (
      ASPECT_RATIO_OPTIONS.find((opt) => opt.key === aspectRatio)?.ratio ?? null
    );
  }, [aspectRatio, document, transform.rotation, presetAspectRatio]);

  // 裁剪舞台按整图比例铺满可用区域，裁剪框居中叠加，框外可见被裁掉的部分
  const cropAspect = useMemo(() => {
    const stageRatio = stageDimensions.width / stageDimensions.height;
    return targetAspectRatio && Number.isFinite(targetAspectRatio) && targetAspectRatio > 0
      ? targetAspectRatio
      : stageRatio;
  }, [targetAspectRatio, stageDimensions.width, stageDimensions.height]);

  const cropStageSize = useMemo(() => {
    const ratio = stageDimensions.width / stageDimensions.height;
    const availW = Math.max(160, viewportSize.width - 96);
    const availH = Math.max(160, viewportSize.height - 156);
    let width = availW;
    let height = width / ratio;
    if (height > availH) {
      height = availH;
      width = height * ratio;
    }
    return { width: Math.round(width), height: Math.round(height) };
  }, [
    stageDimensions.width,
    stageDimensions.height,
    viewportSize.width,
    viewportSize.height,
  ]);

  const handlePanStart = (e: React.PointerEvent) => {
    if (!document || mode === EditorMode.CROP || e.button !== 0) return;
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };

    const onMove = (ev: PointerEvent) => {
      if (!panDragRef.current) return;
      setPan({
        x: panDragRef.current.originX + (ev.clientX - panDragRef.current.startX),
        y: panDragRef.current.originY + (ev.clientY - panDragRef.current.startY),
      });
    };

    const onUp = () => {
      panDragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingFile(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onDropFile(file);
    }
  };

  const activeImageSrc = (() => {
    if (!document) return '';
    return previewUrl ?? document.objectUrl;
  })();

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePanStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#EAEAEF] select-none dark:bg-[#141416]"
    >
      {/* Top Canvas Navigation */}
      {document && (
        <nav
          aria-label="编辑模块导航"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute left-1/2 top-5 z-30 -translate-x-1/2 rounded-2xl border border-black/[0.08] bg-white/72 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.14)] backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#1C1C1E]/72 dark:shadow-[0_14px_40px_rgba(0,0,0,0.5)]"
        >
          <div className="flex items-center gap-1">
            {PANEL_NAV.map(({ value, label, icon: Icon }) => {
              const isActive = panel === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onPanelChange(value)}
                  className={`flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-medium transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007AFF] ${
                    isActive
                      ? 'bg-[#007AFF] text-white shadow-[0_6px_16px_rgba(0,122,255,0.32)] dark:bg-[#0A84FF] dark:shadow-[0_6px_18px_rgba(10,132,255,0.38)]'
                      : 'text-[#3A3A3C] hover:bg-black/[0.06] dark:text-[#D1D1D6] dark:hover:bg-white/[0.09]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
      {/* Empty Dropzone State */}
      {!document && (
        <div className="flex h-[70%] w-[70%] items-center justify-center p-6">
          <div
            className={`flex h-full w-full flex-col items-center justify-center rounded-[32px] border-2 border-dashed px-10 text-center transition-colors duration-200 ${
              isDraggingFile
                ? 'border-[#007AFF] bg-[#007AFF]/[0.06] dark:border-[#0A84FF] dark:bg-[#0A84FF]/[0.08]'
                : 'border-black/[0.14] bg-white/70 backdrop-blur-xl dark:border-white/[0.16] dark:bg-white/[0.04]'
            }`}
          >
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#007AFF]/10 text-[#007AFF] ring-[10px] ring-[#007AFF]/[0.06] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] dark:ring-[#0A84FF]/[0.08]">
              <span
                aria-hidden="true"
                className="import-icon-halo pointer-events-none absolute inset-0 rounded-full bg-[#007AFF]/15 dark:bg-[#0A84FF]/20"
              />
              <svg
                viewBox="0 0 48 48"
                fill="none"
                aria-hidden="true"
                className="relative h-10 w-10"
              >
                {/* 相框 */}
                <rect
                  x="6.5"
                  y="9.5"
                  width="35"
                  height="29"
                  rx="7.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  opacity="0.5"
                />
                {/* 照片内容：太阳与山峦 */}
                <circle cx="17.5" cy="18.5" r="2.8" fill="currentColor" opacity="0.35" />
                <path
                  d="M10.5 33.5l7.6-8a2 2 0 0 1 2.9 0l4.2 4.4"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.28"
                />
                <path
                  d="M24.5 33.5l4.4-4.7a2 2 0 0 1 2.9 0l5.7 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.28"
                />
                {/* 上传箭头 */}
                <g className="import-icon-arrow">
                  <path
                    d="M24 35V23.5"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M18.8 28.6 24 23.4l5.2 5.2"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>
            </div>
            <h2 className="mt-8 font-display text-[28px] font-semibold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              导入图片
            </h2>
            <p className="mt-4 max-w-[420px] text-[16px] leading-relaxed text-[#6E6E73] dark:text-[#AEAEB2]">
              拖放图片到此处，或粘贴剪贴板图片
            </p>
            <button
              type="button"
              onClick={onUploadClick}
              className="mt-10 inline-flex h-12 items-center gap-2.5 rounded-2xl bg-[#007AFF] px-8 text-[16px] font-semibold text-white shadow-[0_8px_24px_rgba(0,122,255,0.28)] transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-[#0066D6] active:scale-[0.98] dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
            >
              选择本地图片
            </button>
            <p className="mt-6 text-[14px] text-[#8E8E93]">
              支持 JPG、PNG、WebP、GIF、BMP、AVIF · ⌘O 打开
            </p>
          </div>
        </div>
      )}

      {/* Crop Stage */}
      {document && mode === EditorMode.CROP && (
        <div
          style={{ width: cropStageSize.width, height: cropStageSize.height }}
          className="relative shrink-0 overflow-hidden rounded-[10px] bg-black shadow-[0_14px_42px_rgba(0,0,0,0.3)] ring-1 ring-black/[0.12] dark:shadow-[0_18px_50px_rgba(0,0,0,0.6)] dark:ring-white/[0.12]"
        >
          <CropStage
            key={`${cropAspect}-${cropResetToken}-${transform.rotation}-${transform.flipX}-${transform.flipY}`}
            imageUrl={transformedStageUrl ?? document.objectUrl}
            aspect={cropAspect}
            initialCrop={draftCrop}
            stagePixelWidth={stageDimensions.width}
            stagePixelHeight={stageDimensions.height}
            onCropChange={onDraftCropChange}
          />
        </div>
      )}

      {/* Main Canvas Stage */}
      {document && mode === EditorMode.VIEW && (
        <div
          style={{
            width: displayWidth,
            height: displayHeight,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0)`,
          }}
          className="studio-checkerboard relative shrink-0 cursor-grab shadow-[0_14px_42px_rgba(0,0,0,0.16)] ring-1 ring-black/[0.08] active:cursor-grabbing dark:shadow-[0_18px_50px_rgba(0,0,0,0.55)] dark:ring-white/[0.12]"
        >
          <img
            src={activeImageSrc}
            alt={document.name}
            draggable={false}
            referrerPolicy="no-referrer"
            className="h-full w-full object-fill"
          />
        </div>
      )}

      {/* Drag & Drop File Overlay */}
      {isDraggingFile && (
        <div className="pointer-events-none absolute inset-4 z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-[#007AFF] bg-[#007AFF]/10 backdrop-blur-sm">
          <div className="rounded-xl bg-white/95 px-5 py-3 text-sm font-medium text-[#1D1D1F] shadow-lg dark:bg-[#2C2C2E]/95 dark:text-white">
            松开鼠标以导入图片
          </div>
        </div>
      )}

      {/* Merged Floating Toolbar */}
      {document && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-4 left-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-xl border border-black/[0.08] bg-white/88 px-2 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.1)] backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#2C2C2E]/88 dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
        >
          {mode === EditorMode.CROP ? (
            <>
              <IconButton
                icon={<RefreshCw className="h-3.5 w-3.5" />}
                tooltip="重置裁剪框"
                tooltipPlacement="top"
                size="sm"
                onClick={() => {
                  setCropResetToken((token) => token + 1);
                  onResetCrop();
                }}
              />
              <div className="mx-0.5 h-4 w-px bg-black/[0.08] dark:bg-white/[0.1]" />
              <IconButton
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                tooltip="逆时针旋转 90°"
                tooltipPlacement="top"
                size="sm"
                onClick={onRotateLeft}
              />
              <IconButton
                icon={<RotateCw className="h-3.5 w-3.5" />}
                tooltip="顺时针旋转 90°"
                tooltipPlacement="top"
                size="sm"
                onClick={onRotateRight}
              />
              <IconButton
                icon={<FlipHorizontal2 className="h-3.5 w-3.5" />}
                tooltip="水平翻转"
                tooltipPlacement="top"
                size="sm"
                onClick={onFlipX}
              />
              <IconButton
                icon={<FlipVertical2 className="h-3.5 w-3.5" />}
                tooltip="垂直翻转"
                tooltipPlacement="top"
                size="sm"
                onClick={onFlipY}
              />
              <div className="mx-0.5 h-4 w-px bg-black/[0.08] dark:bg-white/[0.1]" />
              <button
                type="button"
                onClick={onCancelCrop}
                className="inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#3A3A3C] transition-colors hover:bg-black/[0.06] dark:text-[#D1D1D6] dark:hover:bg-white/[0.1]"
              >
                <X className="h-3.5 w-3.5" />
                <span>取消</span>
              </button>
            </>
          ) : (
            <>
              <IconButton
                icon={<Crop className="h-3.5 w-3.5" />}
                tooltip="裁剪图片"
                shortcut="C"
                tooltipPlacement="top"
                size="sm"
                onClick={onToggleCropMode}
              />
              <IconButton
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                tooltip="逆时针旋转 90°"
                tooltipPlacement="top"
                size="sm"
                onClick={onRotateLeft}
              />
              <IconButton
                icon={<RotateCw className="h-3.5 w-3.5" />}
                tooltip="顺时针旋转 90°"
                tooltipPlacement="top"
                size="sm"
                onClick={onRotateRight}
              />
              <IconButton
                icon={<FlipHorizontal2 className="h-3.5 w-3.5" />}
                tooltip="水平翻转"
                tooltipPlacement="top"
                size="sm"
                onClick={onFlipX}
              />
              <IconButton
                icon={<FlipVertical2 className="h-3.5 w-3.5" />}
                tooltip="垂直翻转"
                tooltipPlacement="top"
                size="sm"
                onClick={onFlipY}
              />
              <div className="mx-0.5 h-4 w-px bg-black/[0.08] dark:bg-white/[0.1]" />
              <IconButton
                icon={<Undo2 className="h-3.5 w-3.5" />}
                tooltip="撤销"
                shortcut="⌘Z"
                tooltipPlacement="top"
                size="sm"
                disabled={!canUndo}
                onClick={onUndo}
              />
              <IconButton
                icon={<Redo2 className="h-3.5 w-3.5" />}
                tooltip="重做"
                shortcut="⌘⇧Z"
                tooltipPlacement="top"
                size="sm"
                disabled={!canRedo}
                onClick={onRedo}
              />
              <IconButton
                icon={<RefreshCw className="h-3.5 w-3.5" />}
                tooltip="重置所有修改"
                tooltipPlacement="top"
                size="sm"
                disabled={!hasEdits}
                onClick={onResetAll}
              />
              <div className="mx-0.5 h-4 w-px bg-black/[0.08] dark:bg-white/[0.1]" />
              <IconButton
                icon={<ZoomOut className="h-3.5 w-3.5" />}
                tooltip="缩小视图"
                shortcut="-"
                tooltipPlacement="top"
                size="sm"
                onClick={() =>
                  onZoomChange(Math.max(0.1, effectiveZoom / 1.2), false)
                }
              />
              <span className="font-mono-tabular min-w-[44px] text-center text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                {Math.round(effectiveZoom * 100)}%
              </span>
              <IconButton
                icon={<ZoomIn className="h-3.5 w-3.5" />}
                tooltip="放大视图"
                shortcut="+"
                tooltipPlacement="top"
                size="sm"
                onClick={() =>
                  onZoomChange(Math.min(4, effectiveZoom * 1.2), false)
                }
              />
              <IconButton
                icon={<Maximize2 className="h-3.5 w-3.5" />}
                tooltip="适应窗口大小"
                shortcut="0"
                tooltipPlacement="top"
                size="sm"
                active={fitMode}
                onClick={() => {
                  setPan({ x: 0, y: 0 });
                  onZoomChange(fitZoom, true);
                }}
              />
              <IconButton
                icon={<Scan className="h-3.5 w-3.5" />}
                tooltip="实际像素 100%"
                tooltipPlacement="top"
                size="sm"
                active={!fitMode && Math.abs(effectiveZoom - 1) < 0.02}
                onClick={() => {
                  setPan({ x: 0, y: 0 });
                  onZoomChange(1, false);
                }}
              />
            </>
          )}
        </div>
      )}

      {/* Crop Confirm — Large Circular Action */}
      {document && mode === EditorMode.CROP && (
        <button
          type="button"
          aria-label="确认裁剪"
          title="确认裁剪"
          onClick={onApplyCrop}
          className="absolute bottom-5 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#007AFF] text-white shadow-[0_10px_28px_rgba(0,122,255,0.42)] transition-all duration-150 hover:bg-[#0066D6] hover:scale-105 active:scale-95 dark:bg-[#0A84FF] dark:hover:bg-[#409CFF]"
        >
          <Check className="h-7 w-7" strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
};
