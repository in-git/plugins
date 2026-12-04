import { useState } from 'react';
import { Check, Dices, Pipette } from 'lucide-react';
import { motion } from 'motion/react';
import { CARD_STYLE_LIST } from '../../constants/cardStyles';
import { CardStyleConfig, CardStyleId } from '../../types/prompt';
import { buildStyleFromColor, randomStyleConfig } from '../../utils/cardColors';

interface StylePickerProps {
  value: CardStyleId;
  onChange: (styleId: CardStyleId) => void;
  /** 自定义/随机配色对象；有值时优先于 value 渲染 */
  customConfig?: CardStyleConfig;
  onCustomConfigChange: (config: CardStyleConfig | undefined) => void;
  /** all=全部；presets=仅 6 套基础预设；custom=仅自选主色/随机配色 */
  variant?: 'all' | 'presets' | 'custom';
  /** 窄栏里强制预设配色两列显示 */
  compactPresets?: boolean;
}

type SwatchProps = {
  config: CardStyleConfig;
  selected: boolean;
  onClick: () => void;
  label: string;
  subtitle?: string;
  icon?: React.ReactNode;
};

function StyleSwatch({ config, selected, onClick, label, subtitle, icon }: SwatchProps) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={`relative text-left p-3 rounded-2xl border transition-all duration-200 cursor-pointer ${
        selected
          ? 'border-[#0071E3] ring-2 ring-[#0071E3]/20 bg-white shadow-sm'
          : 'border-black/[0.08] bg-white hover:border-black/[0.18]'
      }`}
    >
      <div
        className="w-full h-14 rounded-xl border p-2.5 flex flex-col justify-between mb-2.5"
        style={{ backgroundColor: config.bgColor, borderColor: config.borderColor }}
      >
        <span className="text-[14px] font-bold leading-none" style={{ color: config.accentColor }}>
          “
        </span>
        <div className="flex items-center justify-between">
          <span
            className="inline-block w-10 h-1.5 rounded-[2px]"
            style={{ backgroundColor: config.highlightColor }}
          />
          <span
            className="inline-block w-3 h-[2px] rounded-full"
            style={{ backgroundColor: config.accentColor }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-1">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-[#1D1D1F] truncate">{label}</div>
        </div>
        {selected ? (
          <span className="h-5 w-5 rounded-full bg-[#0071E3] text-white flex items-center justify-center shrink-0">
            <Check className="w-3 h-3" strokeWidth={2.6} />
          </span>
        ) : (
          icon
        )}
      </div>
    </motion.button>
  );
}

export function StylePicker({
  value,
  onChange,
  customConfig,
  onCustomConfigChange,
  variant = 'all',
  compactPresets = false,
}: StylePickerProps) {
  const [showColorInput, setShowColorInput] = useState(false);
  const [draftColor, setDraftColor] = useState('#7C5CFC');
  const [randomPreview] = useState(() => randomStyleConfig());
  const customSelected = Boolean(customConfig);
  const showPresets = variant !== 'custom';
  const showCustom = variant !== 'presets';

  const selectPreset = (id: CardStyleId) => {
    onCustomConfigChange(undefined);
    onChange(id);
    setShowColorInput(false);
  };

  const applyColor = (color: string) => {
    onCustomConfigChange(buildStyleFromColor(color));
  };

  return (
    <div className="space-y-3">
      {showPresets && (
        <div className={`grid gap-3 ${compactPresets ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
          {CARD_STYLE_LIST.map((style) => (
            <StyleSwatch
              key={style.id}
              config={style}
              selected={!customSelected && value === style.id}
              onClick={() => selectPreset(style.id as CardStyleId)}
              label={style.name}
              subtitle={style.subtitle}
            />
          ))}
        </div>
      )}

      {showCustom && (
        <div className="grid grid-cols-2 gap-3">
          <StyleSwatch
            config={customConfig ?? buildStyleFromColor(draftColor)}
            selected={customConfig?.source === 'custom'}
            onClick={() => {
              setShowColorInput((v) => !v);
              applyColor(draftColor);
            }}
            label="自选主色"
            icon={<Pipette className="w-4 h-4 text-[#86868B]" />}
          />
          <StyleSwatch
            config={
              customConfig?.source === 'random'
                ? customConfig
                : { ...randomPreview, seedColor: customConfig?.seedColor }
            }
            selected={customConfig?.source === 'random'}
            onClick={() => {
              setShowColorInput(false);
              onCustomConfigChange(randomStyleConfig(customConfig?.seedColor));
            }}
            label="随机配色"
            icon={<Dices className="w-4 h-4 text-[#86868B]" />}
          />
        </div>
      )}

      {showColorInput && (
        <div className="flex items-center gap-3 rounded-xl bg-[#F5F5F7] p-3">
          <input
            type="color"
            value={draftColor}
            onChange={(e) => {
              setDraftColor(e.target.value);
              applyColor(e.target.value);
            }}
            className="h-9 w-12 rounded-lg border-0 bg-transparent cursor-pointer"
            aria-label="选择主色"
          />
          <span className="text-[12px] text-[#6E6E73]">
            {draftColor.toUpperCase()}
          </span>
        </div>
      )}
    </div>
  );
}
