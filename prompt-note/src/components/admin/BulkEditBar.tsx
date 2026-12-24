import { useState } from 'react';
import { Check, Plus, Minus, Sparkles, Trash2, X, SquareCheck } from 'lucide-react';

interface BulkEditBarProps {
  count: number;
  categories: string[];
  saving: boolean;
  bulkMode: boolean;
  onToggleMode: () => void;
  onAddCategories: (names: string[]) => void;
  onRemoveCategories: (names: string[]) => void;
  onSetVisible: (visible: boolean) => void;
  onSetRecommended: (recommended: boolean) => void;
  onDelete: () => void;
}

type Mode = 'add' | 'remove' | 'delete' | null;

const chipClass =
  'inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1.5 text-[12px] text-[#1D1D1F] hover:bg-[#EAEAEF] disabled:opacity-60 cursor-pointer';

export function BulkEditBar({
  count,
  categories,
  saving,
  bulkMode,
  onToggleMode,
  onAddCategories,
  onRemoveCategories,
  onSetVisible,
  onSetRecommended,
  onDelete,
}: BulkEditBarProps) {
  const [mode, setMode] = useState<Mode>(null);
  const [selected, setSelected] = useState<string[]>([]);

  const closePanel = () => {
    setMode(null);
    setSelected([]);
  };

  const toggle = (name: string) => {
    setSelected((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const confirmCategories = () => {
    if (selected.length === 0) return;
    if (mode === 'add') onAddCategories(selected);
    if (mode === 'remove') onRemoveCategories(selected);
    closePanel();
  };

  const changeMode = () => {
    closePanel();
    onToggleMode();
  };

  // 未进入批量模式：搜索框右侧只显示入口按钮
  if (!bulkMode) {
    return (
      <button
        type="button"
        onClick={changeMode}
        className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EAEAEF]"
      >
        <SquareCheck className="w-4 h-4" />
        批量编辑
      </button>
    );
  }

  return (
    <div className="relative flex flex-wrap items-center justify-end gap-2 flex-1">
      <span className="rounded-full bg-[#1D1D1F] px-3 py-1.5 text-[12px] font-medium text-white whitespace-nowrap">
        已选 {count} 张
      </span>
      <button
        type="button"
        disabled={saving || count === 0}
        onClick={() => {
          setMode(mode === 'add' ? null : 'add');
          setSelected([]);
        }}
        className={chipClass}
      >
        <Plus className="w-3.5 h-3.5" />
        添加标签
      </button>
      <button
        type="button"
        disabled={saving || count === 0}
        onClick={() => {
          setMode(mode === 'remove' ? null : 'remove');
          setSelected([]);
        }}
        className={chipClass}
      >
        <Minus className="w-3.5 h-3.5" />
        移除标签
      </button>
      <button
        type="button"
        disabled={saving || count === 0}
        onClick={() => onSetVisible(true)}
        className={chipClass}
      >
        显示
      </button>
      <button
        type="button"
        disabled={saving || count === 0}
        onClick={() => onSetVisible(false)}
        className={chipClass}
      >
        隐藏
      </button>
      <button
        type="button"
        disabled={saving || count === 0}
        onClick={() => onSetRecommended(true)}
        className={chipClass}
      >
        <Sparkles className="w-3.5 h-3.5" />
        设为推荐
      </button>
      <button
        type="button"
        disabled={saving || count === 0}
        onClick={() => onSetRecommended(false)}
        className={chipClass}
      >
        取消推荐
      </button>
      <button
        type="button"
        disabled={saving || count === 0}
        onClick={() => setMode(mode === 'delete' ? null : 'delete')}
        className="inline-flex items-center gap-1 rounded-full bg-[#FF3B30] px-3 py-1.5 text-[12px] text-white hover:bg-[#FF4840] disabled:opacity-60 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        删除
      </button>
      <button
        type="button"
        onClick={changeMode}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[12px] text-[#86868B] hover:bg-[#F5F5F7] hover:text-[#1D1D1F] cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
        退出批量
      </button>

      {(mode === 'add' || mode === 'remove') && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-[320px] rounded-xl border border-black/[0.08] bg-white p-3 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#1D1D1F]">
              {mode === 'add' ? '选择要添加的标签' : '选择要移除的标签'}
            </span>
            <button
              type="button"
              onClick={closePanel}
              className="text-[12px] text-[#86868B] hover:text-[#1D1D1F] cursor-pointer"
            >
              取消
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.length === 0 && (
              <span className="text-[12px] text-[#AEAEB2]">暂无可选标签</span>
            )}
            {categories.map((name) => {
              const active = selected.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggle(name)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] cursor-pointer transition-colors ${
                    active
                      ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white'
                      : 'border-black/[0.08] bg-white text-[#6E6E73] hover:border-black/20'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {name}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={selected.length === 0 || saving}
              onClick={confirmCategories}
              className="rounded-full bg-[#1D1D1F] px-4 py-2 text-[12px] font-medium text-white hover:bg-black disabled:opacity-50 cursor-pointer"
            >
              {saving ? '处理中…' : '确认'}
            </button>
          </div>
        </div>
      )}

      {mode === 'delete' && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-[320px] rounded-xl border border-black/[0.08] bg-white p-3 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
          <div className="text-[12px] text-[#1D1D1F]">
            确认删除选中的 {count} 张卡片？此操作不可恢复。
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closePanel}
              className="rounded-full border border-black/10 px-3 py-1.5 text-[12px] text-[#6E6E73] cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                onDelete();
                closePanel();
              }}
              className="rounded-full bg-[#FF3B30] px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-60 cursor-pointer"
            >
              {saving ? '删除中…' : '确认删除'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
