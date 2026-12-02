import React from 'react';
import { SectionBlock, SliderControl } from '@/src/components';
import { CompressionConfig } from '@/src/types/editor';

export interface CompressionSectionProps {
  disabled: boolean;
  compression: CompressionConfig;
  originalBytes: number;
  estimatedBytes: number;
  isEstimating: boolean;
  isOptimizingTarget: boolean;
  showTitle?: boolean;
  onQualityChange: (quality: number) => void;
  onTargetSizeChange: (kb: number | null) => void;
  onOptimizeToTargetSize: () => void;
}

export const CompressionSection: React.FC<CompressionSectionProps> = ({
  disabled,
  compression,
  showTitle = true,
  onQualityChange,
}) => {
  return (
    <SectionBlock title={showTitle ? '压缩设置' : undefined}>
      <SliderControl
        label="压缩质量"
        min={5}
        max={100}
        step={5}
        value={compression.quality}
        defaultValue={82}
        valueDisplay={`${compression.quality}%`}
        disabled={disabled}
        onChange={onQualityChange}
      />
    </SectionBlock>
  );
};
