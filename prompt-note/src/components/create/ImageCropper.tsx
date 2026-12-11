import { useCallback, useState } from 'react';
import { motion } from 'motion/react';
import { Crop, Loader2, X } from 'lucide-react';
import Cropper, { type Area } from 'react-easy-crop';
import { cropToCanvas, canvasToWebpDataUrl, type CropArea } from '../../utils/imageToWebp';

/** 裁剪比例选项：默认 16:9 横图 */
export const CROP_ASPECT_OPTIONS = [
  { id: '16:9', label: '16:9 横图', aspect: 16 / 9 },
  { id: '1:1', label: '1:1 方形', aspect: 1 },
  { id: '9:16', label: '9:16 竖图', aspect: 9 / 16 },
] as const;

export type CropAspectId = (typeof CROP_ASPECT_OPTIONS)[number]['id'];

export interface CropResult {
  /** 裁剪后的 WebP data URL，用于封面展示与保存 */
  dataUrl: string;
  /** 裁剪后的明暗色调 */
  tone: 'light' | 'dark';
  /** 裁剪结果的对象地址，作为下一次裁剪的源，避免反复压缩 */
  cropSource: string;
}

interface ImageCropperProps {
  /** 待裁剪的原图地址（blob: 或 data URL） */
  imageSrc: string;
  /** 确认裁剪 */
  onConfirm: (result: CropResult) => void;
  onCancel: () => void;
}

export function ImageCropper({ imageSrc, onConfirm, onCancel }: ImageCropperProps) {
  const [aspectId, setAspectId] = useState<CropAspectId>('16:9');
  const aspect = CROP_ASPECT_OPTIONS.find((option) => option.id === aspectId)!.aspect;
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [mediaLoaded, setMediaLoaded] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCropComplete = useCallback((_area: Area, areaPixels: Area) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleAspectChange = (nextId: CropAspectId) => {
    if (nextId === aspectId || processing) return;
    setAspectId(nextId);
    // 比例变化后裁剪框尺寸改变，重置取景并等待新的 cropComplete 数据
    setZoom(1);
    setCrop({ x: 0, y: 0 });
    setCroppedAreaPixels(null);
    setError(null);
  };

  const handleConfirm = async () => {
    if (!croppedAreaPixels) {
      setError('请先调整裁剪区域');
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      const canvas = await cropToCanvas(imageSrc, croppedAreaPixels as CropArea);
      const { dataUrl, tone } = await canvasToWebpDataUrl(canvas);
      // 保留无损画布作为下一次裁剪的源
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      const cropSource = blob ? URL.createObjectURL(blob) : dataUrl;
      onConfirm({ dataUrl, tone, cropSource });
    } catch (err) {
      setError(err instanceof Error ? err.message : '裁剪失败，请重试');
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[720px] overflow-hidden rounded-[24px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.3)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[15px] font-semibold text-[#1D1D1F]">
              <Crop className="w-4 h-4" />
              裁剪封面图片
            </div>
            <div className="mt-0.5 text-[11px] text-[#86868B]">
              选择裁剪比例，拖动调整取景位置
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            className="shrink-0 rounded-full p-1.5 text-[#86868B] hover:bg-black/[0.05] hover:text-[#1D1D1F] disabled:opacity-40 cursor-pointer"
            aria-label="关闭裁剪"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative h-[320px] w-full bg-[#1C1C1E] sm:h-[380px]">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            cropShape="rect"
            showGrid
            restrictPosition
            minZoom={1}
            maxZoom={3}
            zoomSpeed={0.8}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={handleCropComplete}
            onMediaLoaded={() => setMediaLoaded(true)}
          />
        </div>

        <div className="space-y-3.5 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="shrink-0 text-[12px] font-medium text-[#6E6E73]">裁剪比例</span>
            <div className="inline-flex rounded-full bg-[#F5F5F7] p-1">
              {CROP_ASPECT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handleAspectChange(option.id)}
                  disabled={processing}
                  aria-pressed={aspectId === option.id}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-colors disabled:opacity-50 cursor-pointer ${
                    aspectId === option.id
                      ? 'bg-white text-[#1D1D1F] shadow-sm'
                      : 'text-[#86868B] hover:text-[#1D1D1F]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="shrink-0 text-[12px] font-medium text-[#6E6E73]">缩放</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              disabled={processing}
              className="h-1 flex-1 cursor-pointer accent-[#1D1D1F] disabled:opacity-50"
              aria-label="缩放"
            />
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setCrop({ x: 0, y: 0 });
              }}
              disabled={processing}
              className="shrink-0 rounded-full bg-[#F5F5F7] px-3 py-1 text-[11px] font-medium text-[#1D1D1F] hover:bg-[#EAEAEF] disabled:opacity-50 cursor-pointer"
            >
              重置
            </button>
          </div>

          {error && <p className="text-[12px] text-[#FF3B30]">{error}</p>}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={processing}
              className="rounded-full border border-black/[0.1] px-5 py-2 text-[13px] font-medium text-[#1D1D1F] hover:bg-[#F5F5F7] disabled:opacity-50 cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => void handleConfirm()}
              disabled={processing || !mediaLoaded || !croppedAreaPixels}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1D1D1F] px-5 py-2 text-[13px] font-medium text-white hover:bg-black disabled:opacity-50 cursor-pointer"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crop className="w-4 h-4" />}
              {processing ? '处理中…' : '确认裁剪'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
