import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CROP_SIZE_PRESETS, DEFAULT_CROP } from '@/src/constants/editorPresets';
import { EditorCanvas } from '@/src/features/canvas/EditorCanvas';
import { InspectorSidebar } from '@/src/features/inspector/InspectorSidebar';
import { useHistory } from '@/src/hooks/useHistory';
import { useImageEstimator } from '@/src/hooks/useImageEstimator';
import { useKeyboardShortcuts } from '@/src/hooks/useKeyboardShortcuts';
import { usePersistentState } from '@/src/hooks/usePersistentState';
import {
  AspectRatioKey,
  CompressionConfig,
  CropRect,
  EditSnapshot,
  EditorMode,
  ExportFormat,
  ImageDocument,
  InspectorPanel,
} from '@/src/types/editor';
import {
  getExtensionForFormat,
  sanitizeFilename,
  stripExtension,
} from '@/src/utils/formatters';
import {
  copyBlobToClipboard,
  downloadBlob,
  encodeCanvasToBlob,
  findQualityForTargetSize,
  getCroppedPixelDimensions,
  getTransformedDimensions,
  loadImageFromFile,
  renderProcessedCanvas,
} from '@/src/utils/imageProcessor';

const INITIAL_EDIT_STATE: EditSnapshot = {
  crop: { ...DEFAULT_CROP },
  aspectRatio: 'free',
  cropPresetKey: 'custom',
  transform: { rotation: 0, flipX: false, flipY: false },
  resize: { width: 1200, height: 900, lockAspectRatio: true },
};

function computeCenteredAspectCrop(
  ratio: number,
  stageW: number,
  stageH: number
): CropRect {
  const normRatio = ratio * (stageH / stageW);
  let w = 1;
  let h = 1;
  if (normRatio >= 1) {
    w = 1;
    h = 1 / normRatio;
  } else {
    h = 1;
    w = normRatio;
  }
  // Inset slightly (92%) so user clearly sees the crop boundary handles
  const scale = 0.92;
  w *= scale;
  h *= scale;
  return {
    x: (1 - w) / 2,
    y: (1 - h) / 2,
    width: w,
    height: h,
  };
}

function resolveAspectRatioNumber(
  key: AspectRatioKey,
  stageW: number,
  stageH: number
): number | null {
  switch (key) {
    case 'free':
      return null;
    case 'original':
      return stageW / stageH;
    case '1:1':
      return 1;
    case '4:3':
      return 4 / 3;
    case '16:9':
      return 16 / 9;
    case '3:2':
      return 3 / 2;
    case '9:16':
      return 9 / 16;
  }
}

export const ImageEditorWorkspace: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [documentState, setDocumentState] = useState<ImageDocument | null>(null);
  const [mode, setMode] = useState<EditorMode>(EditorMode.VIEW);
  const [panel, setPanel] = usePersistentState<InspectorPanel>(
    'image-editor:panel',
    'compress'
  );
  const [isDark, setIsDark] = usePersistentState('image-editor:theme', true);
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isOptimizingTarget, setIsOptimizingTarget] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const history = useHistory<EditSnapshot>(INITIAL_EDIT_STATE);
  const editState = history.state;
  const resetHistory = history.reset;

  const [draftCrop, setDraftCrop] = useState<CropRect>({ ...DEFAULT_CROP });
  const [draftAspectRatio, setDraftAspectRatio] =
    useState<AspectRatioKey>('free');
  const [sizePresetKey, setSizePresetKey] = useState('custom');
  const [customCropSize, setCustomCropSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const [compression, setCompression] = usePersistentState<CompressionConfig>(
    'image-editor:compression',
    {
      format: ExportFormat.WEBP,
      quality: 84,
      targetSizeKB: null,
    }
  );

  const [filename, setFilename] = useState('image-edited');

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  // 进入裁剪模式时自动切到裁剪面板
  useEffect(() => {
    if (mode === EditorMode.CROP) setPanel('crop');
  }, [mode]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = window.document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const applyNewDocument = useCallback(
    (doc: ImageDocument, customBaseName?: string) => {
      setDocumentState((prev) => {
        if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
        return doc;
      });
      const initial: EditSnapshot = {
        crop: { ...DEFAULT_CROP },
        aspectRatio: 'free',
        cropPresetKey: 'custom',
        transform: { rotation: 0, flipX: false, flipY: false },
        resize: {
          width: doc.naturalWidth,
          height: doc.naturalHeight,
          lockAspectRatio: true,
        },
      };
      history.reset(initial);
      setDraftCrop({ ...DEFAULT_CROP });
      setDraftAspectRatio('free');
      setSizePresetKey('custom');
      setCustomCropSize(null);
      setMode(EditorMode.VIEW);
      setFitMode(true);
      setFilename(`${stripExtension(customBaseName ?? doc.name)}-edited`);
    },
    [resetHistory]
  );

  // Revoke document objectUrl on unmount
  useEffect(() => {
    return () => {
      if (documentState?.objectUrl) {
        URL.revokeObjectURL(documentState.objectUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileLoad = useCallback(
    async (file: File) => {
      try {
        const doc = await loadImageFromFile(file);
        applyNewDocument(doc);
        showToast(`已载入 ${file.name}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '导入图片失败');
      }
    },
    [applyNewDocument, showToast]
  );

  // Support Ctrl/Cmd+V paste image
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleFileLoad(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleFileLoad]);

  const estimated = useImageEstimator(documentState, editState, compression);

  const croppedDims = useMemo(() => {
    if (!documentState) return { width: 0, height: 0 };
    return getCroppedPixelDimensions(
      documentState.naturalWidth,
      documentState.naturalHeight,
      editState.transform,
      editState.crop
    );
  }, [documentState, editState.transform, editState.crop]);

  const isCropped =
    Math.abs(editState.crop.x) > 0.002 ||
    Math.abs(editState.crop.y) > 0.002 ||
    Math.abs(editState.crop.width - 1) > 0.002 ||
    Math.abs(editState.crop.height - 1) > 0.002;

  const presetAspectRatio = useMemo(() => {
    const preset = CROP_SIZE_PRESETS.find((p) => p.key === sizePresetKey);
    if (preset) return preset.width / preset.height;
    if (customCropSize) return customCropSize.width / customCropSize.height;
    return null;
  }, [sizePresetKey, customCropSize]);

  const cropDisplaySize = useMemo(() => {
    const preset = CROP_SIZE_PRESETS.find((p) => p.key === sizePresetKey);
    if (preset) return { width: preset.width, height: preset.height };
    if (customCropSize) return customCropSize;
    if (!documentState) return { width: 0, height: 0 };
    return getCroppedPixelDimensions(
      documentState.naturalWidth,
      documentState.naturalHeight,
      editState.transform,
      draftCrop
    );
  }, [sizePresetKey, customCropSize, documentState, editState.transform, draftCrop]);

  const hasEdits = useMemo(() => {
    if (!documentState) return false;
    return (
      isCropped ||
      editState.transform.rotation !== 0 ||
      editState.transform.flipX ||
      editState.transform.flipY ||
      editState.resize.width !== documentState.naturalWidth ||
      editState.resize.height !== documentState.naturalHeight
    );
  }, [documentState, editState, isCropped]);

  // Crop Mode Controls
  const enterCropMode = useCallback(() => {
    if (!documentState) return;
    setDraftCrop({ ...editState.crop });
    setDraftAspectRatio(editState.aspectRatio);
    setSizePresetKey(editState.cropPresetKey);
    setCustomCropSize(null);
    setMode(EditorMode.CROP);
  }, [documentState, editState.crop, editState.aspectRatio, editState.cropPresetKey]);

  const handleToggleCropMode = useCallback(() => {
    if (mode === EditorMode.CROP) {
      setSizePresetKey(editState.cropPresetKey);
      setCustomCropSize(null);
      setMode(EditorMode.VIEW);
    } else {
      enterCropMode();
    }
  }, [mode, editState.cropPresetKey, enterCropMode]);

  const handleApplyCrop = useCallback(() => {
    if (!documentState) return;
    const nextDims = getCroppedPixelDimensions(
      documentState.naturalWidth,
      documentState.naturalHeight,
      editState.transform,
      draftCrop
    );
    const preset = CROP_SIZE_PRESETS.find((p) => p.key === sizePresetKey);
    const targetSize = preset ?? customCropSize;
    history.push((prev) => ({
      ...prev,
      crop: { ...draftCrop },
      aspectRatio: draftAspectRatio,
      cropPresetKey: sizePresetKey,
      resize: {
        ...prev.resize,
        width: targetSize ? targetSize.width : nextDims.width,
        height: targetSize ? targetSize.height : nextDims.height,
      },
    }));
    setCustomCropSize(null);
    setMode(EditorMode.VIEW);
  }, [
    documentState,
    editState.transform,
    draftCrop,
    draftAspectRatio,
    sizePresetKey,
    customCropSize,
    history,
  ]);

  const handleCancelCrop = useCallback(() => {
    setDraftCrop({ ...editState.crop });
    setDraftAspectRatio(editState.aspectRatio);
    setSizePresetKey(editState.cropPresetKey);
    setCustomCropSize(null);
    setMode(EditorMode.VIEW);
  }, [editState.crop, editState.aspectRatio, editState.cropPresetKey]);

  const handlePanelChange = useCallback(
    (nextPanel: InspectorPanel) => {
      setPanel(nextPanel);
      // 切换到其他模式时退出裁剪模式
      if (nextPanel !== 'crop' && mode === EditorMode.CROP) {
        handleCancelCrop();
      }
    },
    [handleCancelCrop, mode, setPanel]
  );

  const handleResetCrop = useCallback(() => {
    if (!documentState) return;
    const fullDims = getTransformedDimensions(
      documentState.naturalWidth,
      documentState.naturalHeight,
      editState.transform.rotation
    );
    setDraftCrop({ ...DEFAULT_CROP });
    setDraftAspectRatio('free');
    setSizePresetKey('custom');
    setCustomCropSize(null);
    if (mode === EditorMode.VIEW) {
      history.push((prev) => ({
        ...prev,
        crop: { ...DEFAULT_CROP },
        aspectRatio: 'free',
        cropPresetKey: 'custom',
        resize: {
          ...prev.resize,
          width: fullDims.width,
          height: fullDims.height,
        },
      }));
    }
  }, [documentState, editState.transform.rotation, mode, history]);

  const handleSelectAspectRatio = useCallback(
    (key: AspectRatioKey) => {
      if (!documentState) return;
      const stage = getTransformedDimensions(
        documentState.naturalWidth,
        documentState.naturalHeight,
        editState.transform.rotation
      );
      const ratio = resolveAspectRatioNumber(key, stage.width, stage.height);
      const nextCrop =
        ratio === null
          ? mode === EditorMode.CROP
            ? draftCrop
            : editState.crop
          : computeCenteredAspectCrop(ratio, stage.width, stage.height);

      setDraftAspectRatio(key);
      setDraftCrop(nextCrop);
      setSizePresetKey('custom');
      setCustomCropSize(null);
      if (mode !== EditorMode.CROP) {
        setMode(EditorMode.CROP);
      }
    },
    [documentState, editState.transform.rotation, editState.crop, draftCrop, mode]
  );

  const handleSelectSizePreset = useCallback(
    (key: string) => {
      if (!documentState) return;
      setSizePresetKey(key);
      setCustomCropSize(null);
      if (key === 'custom') return;
      const preset = CROP_SIZE_PRESETS.find((p) => p.key === key);
      if (!preset) return;
      const stage = getTransformedDimensions(
        documentState.naturalWidth,
        documentState.naturalHeight,
        editState.transform.rotation
      );
      setDraftAspectRatio('free');
      setDraftCrop(
        computeCenteredAspectCrop(preset.width / preset.height, stage.width, stage.height)
      );
      setMode(EditorMode.CROP);
    },
    [documentState, editState.transform.rotation]
  );

  const handleCropSizeChange = useCallback(
    (kind: 'width' | 'height', value: number) => {
      if (!documentState) return;
      const stage = getTransformedDimensions(
        documentState.naturalWidth,
        documentState.naturalHeight,
        editState.transform.rotation
      );
      const fallback = Math.max(1, Math.round(value));
      const base =
        cropDisplaySize.width > 0 && cropDisplaySize.height > 0
          ? cropDisplaySize
          : { width: fallback, height: fallback };
      const next = {
        ...base,
        [kind]: Math.max(1, Math.round(value)),
      };

      setCustomCropSize(next);
      setSizePresetKey('custom');
      setDraftAspectRatio('free');
      setDraftCrop(computeCenteredAspectCrop(next.width / next.height, stage.width, stage.height));
      if (mode !== EditorMode.CROP) {
        setMode(EditorMode.CROP);
      }
    },
    [documentState, editState.transform.rotation, cropDisplaySize, mode]
  );

  // Transform Controls (Rotate & Flip)
  const handleRotate = useCallback(
    (delta: 90 | -90) => {
      if (!documentState) return;
      const rotateCropRect = (c: CropRect): CropRect =>
        delta === 90
          ? {
              x: Math.max(0, 1 - (c.y + c.height)),
              y: c.x,
              width: c.height,
              height: c.width,
            }
          : {
              x: c.y,
              y: Math.max(0, 1 - (c.x + c.width)),
              width: c.height,
              height: c.width,
            };

      if (mode === EditorMode.CROP) {
        setDraftCrop((prev) => rotateCropRect(prev));
      }
      setSizePresetKey('custom');
      setCustomCropSize(null);

      history.push((prev) => ({
        ...prev,
        crop: rotateCropRect(prev.crop),
        cropPresetKey: 'custom',
        transform: {
          ...prev.transform,
          rotation: ((prev.transform.rotation + delta + 360) % 360) as
            | 0
            | 90
            | 180
            | 270,
        },
        resize: {
          ...prev.resize,
          width: prev.resize.height,
          height: prev.resize.width,
        },
      }));
    },
    [documentState, mode, history]
  );

  const handleFlip = useCallback(
    (axis: 'x' | 'y') => {
      if (!documentState) return;
      const flipCropRect = (c: CropRect): CropRect =>
        axis === 'x'
          ? { ...c, x: Math.max(0, 1 - (c.x + c.width)) }
          : { ...c, y: Math.max(0, 1 - (c.y + c.height)) };

      if (mode === EditorMode.CROP) {
        setDraftCrop((prev) => flipCropRect(prev));
      }
      setCustomCropSize(null);

      history.push((prev) => ({
        ...prev,
        crop: flipCropRect(prev.crop),
        transform: {
          ...prev.transform,
          flipX: axis === 'x' ? !prev.transform.flipX : prev.transform.flipX,
          flipY: axis === 'y' ? !prev.transform.flipY : prev.transform.flipY,
        },
      }));
    },
    [documentState, mode, history]
  );

  // Resize Controls
  const handleWidthChange = useCallback(
    (width: number) => {
      history.push((prev) => {
        const aspect =
          croppedDims.width > 0 ? croppedDims.height / croppedDims.width : 1;
        return {
          ...prev,
          resize: {
            ...prev.resize,
            width,
            height: prev.resize.lockAspectRatio
              ? Math.max(1, Math.round(width * aspect))
              : prev.resize.height,
          },
        };
      });
    },
    [croppedDims.width, croppedDims.height, history]
  );

  const handleHeightChange = useCallback(
    (height: number) => {
      history.push((prev) => {
        const aspect =
          croppedDims.height > 0 ? croppedDims.width / croppedDims.height : 1;
        return {
          ...prev,
          resize: {
            ...prev.resize,
            height,
            width: prev.resize.lockAspectRatio
              ? Math.max(1, Math.round(height * aspect))
              : prev.resize.width,
          },
        };
      });
    },
    [croppedDims.width, croppedDims.height, history]
  );

  const handleToggleLock = useCallback(() => {
    history.push((prev) => ({
      ...prev,
      resize: {
        ...prev.resize,
        lockAspectRatio: !prev.resize.lockAspectRatio,
      },
    }));
  }, [history]);

  const handleScalePercentChange = useCallback(
    (percent: number) => {
      if (croppedDims.width <= 0 || croppedDims.height <= 0) return;
      const factor = percent / 100;
      history.push((prev) => ({
        ...prev,
        resize: {
          ...prev.resize,
          width: Math.max(1, Math.round(croppedDims.width * factor)),
          height: Math.max(1, Math.round(croppedDims.height * factor)),
        },
      }));
    },
    [croppedDims.width, croppedDims.height, history]
  );

  const handleResetResize = useCallback(() => {
    if (croppedDims.width <= 0) return;
    history.push((prev) => ({
      ...prev,
      resize: {
        ...prev.resize,
        width: croppedDims.width,
        height: croppedDims.height,
      },
    }));
  }, [croppedDims.width, croppedDims.height, history]);

  const handleResetAll = useCallback(() => {
    if (!documentState) return;
    history.push({
      crop: { ...DEFAULT_CROP },
      aspectRatio: 'free',
      cropPresetKey: 'custom',
      transform: { rotation: 0, flipX: false, flipY: false },
      resize: {
        width: documentState.naturalWidth,
        height: documentState.naturalHeight,
        lockAspectRatio: true,
      },
    });
    setDraftCrop({ ...DEFAULT_CROP });
    setDraftAspectRatio('free');
    setMode(EditorMode.VIEW);
    setFitMode(true);
    showToast('已重置为原图状态');
  }, [documentState, history, showToast]);

  const handleRemoveImage = useCallback(() => {
    if (!documentState) return;
    setDocumentState((prev) => {
      if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
      return null;
    });
    resetHistory(INITIAL_EDIT_STATE);
    setDraftCrop({ ...DEFAULT_CROP });
    setDraftAspectRatio('free');
    setSizePresetKey('custom');
    setCustomCropSize(null);
    setMode(EditorMode.VIEW);
    setFitMode(true);
    setZoom(1);
    showToast('已删除当前图片');
  }, [documentState, resetHistory, showToast]);

  // Target Size Auto Optimizer
  const handleOptimizeToTargetSize = useCallback(async () => {
    if (!documentState || !compression.targetSizeKB) return;
    setIsOptimizingTarget(true);
    try {
      const canvas = renderProcessedCanvas(
        documentState.element,
        editState.transform,
        editState.crop,
        editState.resize.width,
        editState.resize.height,
        compression.format
      );
      const { quality } = await findQualityForTargetSize(
        canvas,
        compression.format,
        compression.targetSizeKB
      );
      setCompression((prev) => ({ ...prev, quality }));
      showToast(`已自动调节压缩质量为 ${quality}%`);
    } catch {
      showToast('目标体积优化失败');
    } finally {
      setIsOptimizingTarget(false);
    }
  }, [documentState, compression.targetSizeKB, compression.format, editState, showToast]);

  // Export & Clipboard
  const handleExport = useCallback(async () => {
    if (!documentState) return;
    try {
      let blob = estimated.blob;
      if (!blob) {
        const canvas = renderProcessedCanvas(
          documentState.element,
          editState.transform,
          editState.crop,
          editState.resize.width,
          editState.resize.height,
          compression.format
        );
        blob = await encodeCanvasToBlob(
          canvas,
          compression.format,
          compression.quality
        );
      }
      const ext = getExtensionForFormat(compression.format);
      const fullName = `${sanitizeFilename(filename)}.${ext}`;
      downloadBlob(blob, fullName);
      showToast(`已导出 ${fullName}`);
    } catch {
      showToast('导出图片失败');
    }
  }, [
    documentState,
    estimated.blob,
    editState,
    compression.format,
    compression.quality,
    filename,
    showToast,
  ]);

  const handleCopyImage = useCallback(async () => {
    if (!documentState) return;
    try {
      const canvas = renderProcessedCanvas(
        documentState.element,
        editState.transform,
        editState.crop,
        editState.resize.width,
        editState.resize.height,
        ExportFormat.PNG
      );
      await copyBlobToClipboard(canvas);
      setCopied(true);
      showToast('已复制图片到剪贴板');
      window.setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '复制失败');
    }
  }, [documentState, editState, showToast]);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onUndo: history.undo,
    onRedo: history.redo,
    onToggleCrop: handleToggleCropMode,
    onEscape: () => {
      if (mode === EditorMode.CROP) handleCancelCrop();
    },
    onZoomIn: () => {
      if (mode !== EditorMode.CROP) {
        setFitMode(false);
        setZoom((z) => Math.min(4, z * 1.2));
      }
    },
    onZoomOut: () => {
      if (mode !== EditorMode.CROP) {
        setFitMode(false);
        setZoom((z) => Math.max(0.1, z / 1.2));
      }
    },
    onZoomFit: () => {
      setFitMode(true);
    },
  });

  // Also support Cmd/Ctrl+O to open file
  useEffect(() => {
    const onOpenShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
      }
    };
    window.addEventListener('keydown', onOpenShortcut);
    return () => window.removeEventListener('keydown', onOpenShortcut);
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F5F5F7] text-[#1D1D1F] dark:bg-[#0D0D0F] dark:text-[#F5F5F7]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileLoad(file);
          e.target.value = '';
        }}
      />

      <main className="relative flex min-h-0 flex-1 flex-col md:flex-row">
        <EditorCanvas
          document={documentState}
          mode={mode}
          panel={panel}
          transform={editState.transform}
          crop={editState.crop}
          draftCrop={draftCrop}
          aspectRatio={draftAspectRatio}
          presetAspectRatio={presetAspectRatio}
          resize={editState.resize}
          previewUrl={estimated.previewUrl}
          zoom={zoom}
          fitMode={fitMode}
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          hasEdits={hasEdits}
          onZoomChange={(nextZoom, nextFit) => {
            setZoom(nextZoom);
            setFitMode(nextFit);
          }}
          onDraftCropChange={setDraftCrop}
          onApplyCrop={handleApplyCrop}
          onCancelCrop={handleCancelCrop}
          onResetCrop={handleResetCrop}
          onToggleCropMode={handleToggleCropMode}
          onRotateLeft={() => handleRotate(-90)}
          onRotateRight={() => handleRotate(90)}
          onFlipX={() => handleFlip('x')}
          onFlipY={() => handleFlip('y')}
          onUndo={history.undo}
          onRedo={history.redo}
          onResetAll={handleResetAll}
          onPanelChange={handlePanelChange}
          onDropFile={handleFileLoad}
          onUploadClick={() => fileInputRef.current?.click()}
        />

          <InspectorSidebar
            document={documentState}
            mode={mode}
            panel={panel}
            aspectRatio={
              mode === EditorMode.CROP ? draftAspectRatio : editState.aspectRatio
            }
            sizePresetKey={sizePresetKey}
            cropWidth={cropDisplaySize.width}
            cropHeight={cropDisplaySize.height}
            croppedWidth={
              mode === EditorMode.CROP && documentState
                ? getCroppedPixelDimensions(
                    documentState.naturalWidth,
                    documentState.naturalHeight,
                    editState.transform,
                    draftCrop
                  ).width
                : croppedDims.width
            }
            croppedHeight={
              mode === EditorMode.CROP && documentState
                ? getCroppedPixelDimensions(
                    documentState.naturalWidth,
                    documentState.naturalHeight,
                    editState.transform,
                    draftCrop
                  ).height
                : croppedDims.height
            }
            isCropped={isCropped}
            resize={editState.resize}
            compression={compression}
            filename={filename}
            estimatedBytes={estimated.bytes}
            isEstimating={estimated.isEstimating}
            isOptimizingTarget={isOptimizingTarget}
            copied={copied}
            isDark={isDark}
            onUploadClick={() => fileInputRef.current?.click()}
            onToggleTheme={() => setIsDark((d) => !d)}
            onRemoveImage={handleRemoveImage}
            onToggleCropMode={handleToggleCropMode}
            onSelectAspectRatio={handleSelectAspectRatio}
            onSelectSizePreset={handleSelectSizePreset}
            onCropSizeChange={handleCropSizeChange}
            onResetCrop={handleResetCrop}
            onWidthChange={handleWidthChange}
            onHeightChange={handleHeightChange}
            onToggleLock={handleToggleLock}
            onScalePercentChange={handleScalePercentChange}
            onResetResize={handleResetResize}
            onFormatChange={(format) =>
              setCompression((prev) => ({ ...prev, format }))
            }
            onQualityChange={(quality) =>
              setCompression((prev) => ({ ...prev, quality }))
            }
            onTargetSizeChange={(targetSizeKB) =>
              setCompression((prev) => ({ ...prev, targetSizeKB }))
            }
            onOptimizeToTargetSize={handleOptimizeToTargetSize}
            onFilenameChange={setFilename}
            onCopyImage={handleCopyImage}
            onExport={handleExport}
          />
      </main>

      {/* Subtle Apple-style Floating Toast */}
      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-xl border border-black/[0.08] bg-[#1D1D1F]/92 px-3.5 py-2 text-[12px] font-medium text-white shadow-lg backdrop-blur-xl dark:border-white/[0.12] dark:bg-[#2C2C2E]/95"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
