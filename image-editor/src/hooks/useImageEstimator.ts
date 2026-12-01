import { useEffect, useRef, useState } from 'react';
import {
  CompressionConfig,
  EditSnapshot,
  ImageDocument,
} from '@/src/types/editor';
import {
  encodeCanvasToBlob,
  renderProcessedCanvas,
} from '@/src/utils/imageProcessor';

export interface EstimatedOutput {
  blob: Blob | null;
  previewUrl: string | null;
  bytes: number;
  isEstimating: boolean;
}

export function useImageEstimator(
  document: ImageDocument | null,
  editState: EditSnapshot,
  compression: CompressionConfig
): EstimatedOutput {
  const [result, setResult] = useState<EstimatedOutput>({
    blob: null,
    previewUrl: null,
    bytes: 0,
    isEstimating: false,
  });

  const activeUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!document) {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
      setResult({
        blob: null,
        previewUrl: null,
        bytes: 0,
        isEstimating: false,
      });
      return;
    }

    let cancelled = false;
    setResult((prev) => ({ ...prev, isEstimating: true }));

    const timer = window.setTimeout(async () => {
      try {
        const canvas = renderProcessedCanvas(
          document.element,
          editState.transform,
          editState.crop,
          editState.resize.width,
          editState.resize.height,
          compression.format
        );
        const blob = await encodeCanvasToBlob(
          canvas,
          compression.format,
          compression.quality
        );
        if (cancelled) return;

        const nextUrl = URL.createObjectURL(blob);
        if (activeUrlRef.current) {
          URL.revokeObjectURL(activeUrlRef.current);
        }
        activeUrlRef.current = nextUrl;

        setResult({
          blob,
          previewUrl: nextUrl,
          bytes: blob.size,
          isEstimating: false,
        });
      } catch {
        if (!cancelled) {
          setResult((prev) => ({ ...prev, isEstimating: false }));
        }
      }
    }, 110);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    document,
    editState.crop,
    editState.transform,
    editState.resize.width,
    editState.resize.height,
    compression.format,
    compression.quality,
  ]);

  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
    };
  }, []);

  return result;
}
