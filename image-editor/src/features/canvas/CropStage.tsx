import React, { useState } from 'react';
import Cropper from 'react-easy-crop';
import { CropRect } from '@/src/types/editor';

export interface CropStageProps {
  imageUrl: string;
  aspect: number;
  initialCrop: CropRect;
  stagePixelWidth: number;
  stagePixelHeight: number;
  onCropChange: (next: CropRect) => void;
}

export const CropStage: React.FC<CropStageProps> = ({
  imageUrl,
  aspect,
  initialCrop,
  stagePixelWidth,
  stagePixelHeight,
  onCropChange,
}) => {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);

  // 仅在挂载时读取初始裁剪区域，比例或重置时通过 key 重新挂载
  const initialPercentages = {
    x: initialCrop.x * 100,
    y: initialCrop.y * 100,
    width: initialCrop.width * 100,
    height: initialCrop.height * 100,
  };

  return (
    <Cropper
      image={imageUrl}
      crop={crop}
      zoom={zoom}
      aspect={aspect}
      objectFit="cover"
      showGrid
      zoomWithScroll
      initialCroppedAreaPercentages={initialPercentages}
      onCropChange={setCrop}
      onZoomChange={setZoom}
      onCropAreaChange={(_, pixels) => {
        if (stagePixelWidth <= 0 || stagePixelHeight <= 0) return;
        onCropChange({
          x: Math.max(0, pixels.x / stagePixelWidth),
          y: Math.max(0, pixels.y / stagePixelHeight),
          width: Math.min(1, pixels.width / stagePixelWidth),
          height: Math.min(1, pixels.height / stagePixelHeight),
        });
      }}
    />
  );
};
