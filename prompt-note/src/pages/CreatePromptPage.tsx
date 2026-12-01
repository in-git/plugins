import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Copy, Heart, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { QuoteCover } from '../components/cards/QuoteCover';
import { StylePicker } from '../components/create/StylePicker';
import { CARD_STYLE_LIST, HEIGHT_PRESET_LABELS, PROMPT_CATEGORIES } from '../constants/cardStyles';
import { useCategories } from '../context/CategoryContext';
import { usePromptStore } from '../context/PromptContext';
import {
  CardHeightPreset,
  CardStyleConfig,
  CardStyleId,
  PromptCategory,
  PromptCard,
} from '../types/prompt';
import { extractPromptVariables } from '../utils/promptVariables';

interface CreatePromptPageProps {
  /** 后台内嵌模式：不显示前台返回链接，提交成功后回调而非跳转首页 */
  embedded?: boolean;
  /** 后台发布时必须传入管理员 token；前台创建不传，卡片只写 localStorage */
  authToken?: string;
  onCancel?: () => void;
  onCreated?: (card: PromptCard) => void;
}

export function CreatePromptPage({ embedded = false, authToken, onCancel, onCreated }: CreatePromptPageProps) {
  const navigate = useNavigate();
  const { addPrompt, publishPrompt } = usePromptStore();
  const { categories } = useCategories();

  const [title, setTitle] = useState('');
  const [coverQuote, setCoverQuote] = useState('');
  const [promptContent, setPromptContent] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<PromptCategory[]>([
    categories[0] ?? PROMPT_CATEGORIES[0],
  ]);

  // 高级选项
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [description, setDescription] = useState('');
  const [highlightText, setHighlightText] = useState('');
  const [styleId, setStyleId] = useState<CardStyleId>(() => {
    const pick = CARD_STYLE_LIST[Math.floor(Math.random() * CARD_STYLE_LIST.length)];
    return (pick?.id ?? 'lemon-note') as CardStyleId;
  });
  const [styleConfig, setStyleConfig] = useState<CardStyleConfig | undefined>();
  const [heightPreset, setHeightPreset] = useState<CardHeightPreset>('standard');
  const [variableDefaults, setVariableDefaults] = useState<Record<string, string>>({});
  const [isVisible, setIsVisible] = useState(true);

  // 后台分类变更同步过来后，修正已失效的默认选中项
  useEffect(() => {
    setSelectedCategories((prev) => {
      const valid = prev.filter((c) => categories.includes(c));
      if (valid.length) return valid;
      return categories.length ? [categories[0]] : [];
    });
  }, [categories]);

  const variables = useMemo(
    () => extractPromptVariables(promptContent),
    [promptContent]
  );

  // 核心区展示当前风格（扩展配色优先），六色随机/换一个都只改动 styleId
  const currentStyle = useMemo(
    () => styleConfig ?? CARD_STYLE_LIST.find((s) => s.id === styleId) ?? CARD_STYLE_LIST[0],
    [styleId, styleConfig]
  );

  const shuffleStyle = () => {
    const pool = CARD_STYLE_LIST.filter((s) => s.id !== styleId);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      setStyleConfig(undefined);
      setStyleId(pick.id as CardStyleId);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanTitle = title.trim();
    const cleanQuote = coverQuote.trim();
    const cleanPrompt = promptContent.trim();

    if (!cleanTitle) {
      toast.error('请填写卡片标题');
      return;
    }
    if (!cleanQuote) {
      toast.error('请填写封面金句内容');
      return;
    }
    if (!cleanPrompt) {
      toast.error('请填写完整提示词内容');
      return;
    }
    if (selectedCategories.length === 0) {
      toast.error('请至少选择一个分类');
      return;
    }

    if (embedded && !authToken) {
      toast.error('缺少管理员凭证，无法发布');
      return;
    }

    try {
      const payload = {
        title: cleanTitle,
        description: description.trim(),
        coverQuote: cleanQuote,
        highlightText: highlightText.trim() || undefined,
        promptContent: cleanPrompt,
        categories: selectedCategories,
        styleId,
        heightPreset,
        styleConfig,
        variableDefaults,
        isVisible,
      };
      const card = embedded
        ? await publishPrompt(payload, authToken!)
        : await addPrompt(payload);
      if (embedded) {
        onCreated?.(card);
      } else {
        navigate('/myprompts/created');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '发布失败，请稍后重试');
    }
  };

  return (
    <motion.main
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="page-container w-full py-6 sm:py-9"
    >
      {/* Breadcrumb Back Navigation */}
      <div className="mb-6">
        {embedded ? (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回管理后台</span>
          </button>
        ) : (
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回</span>
          </Link>
        )}
        <h1 className="mt-3 text-[26px] sm:text-[30px] font-bold tracking-tight text-[#1D1D1F]">
          新建卡片
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Form Studio */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-[24px] bg-white border border-black/[0.06] p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-7"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-[14px] font-semibold text-[#1D1D1F]">
                1. 封面视觉风格
              </label>
              <button
                type="button"
                onClick={shuffleStyle}
                className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#1D1D1F] hover:bg-[#EAEAEF] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                换一个
              </button>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-black/[0.08] bg-white p-3">
              <div
                className="w-20 h-14 shrink-0 rounded-xl border p-2 flex flex-col justify-between"
                style={{ backgroundColor: currentStyle.bgColor, borderColor: currentStyle.borderColor }}
              >
                <span className="text-[13px] font-bold leading-none" style={{ color: currentStyle.accentColor }}>
                  “
                </span>
                <span
                  className="block w-8 h-1.5 rounded-[2px]"
                  style={{ backgroundColor: currentStyle.highlightColor }}
                />
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#1D1D1F]">{currentStyle.name}</div>
                <div className="text-[11px] text-[#86868B] truncate">{currentStyle.subtitle}</div>
                {styleConfig && <div className="mt-0.5 text-[11px] text-[#0071E3]">扩展配色</div>}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="block text-[14px] font-semibold text-[#1D1D1F]">
                2. 标签分类
              </label>
              <span className="text-[11px] text-[#86868B]">
                已选 {selectedCategories.length} 个
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => {
                const active = selectedCategories.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      setSelectedCategories((prev) =>
                        prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c]
                      )
                    }
                    className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer border ${
                      active
                        ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                        : 'bg-[#F5F5F7] text-[#6E6E73] border-transparent hover:text-[#1D1D1F]'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="card-title" className="block text-[14px] font-semibold text-[#1D1D1F]">
              3. 标题
            </label>
            <input
              id="card-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="标题"
              maxLength={60}
              className="w-full h-11 rounded-xl bg-[#F5F5F7] border border-transparent px-4 text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-white focus:border-[#0071E3] focus:outline-none focus:ring-3 focus:ring-[#0071E3]/15 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="cover-quote" className="block text-[14px] font-semibold text-[#1D1D1F]">
              4. 封面内容
            </label>
            <textarea
              id="cover-quote"
              rows={3}
              value={coverQuote}
              onChange={(e) => setCoverQuote(e.target.value)}
              placeholder="封面金句"
              className="w-full rounded-2xl bg-[#F5F5F7] border border-transparent px-4 py-3 text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-white focus:border-[#0071E3] focus:outline-none focus:ring-3 focus:ring-[#0071E3]/15 transition-all resize-none"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="prompt-content"
              className="block text-[14px] font-semibold text-[#1D1D1F]"
            >
              5. 提示词
            </label>
            <textarea
              id="prompt-content"
              rows={6}
              value={promptContent}
              onChange={(e) => setPromptContent(e.target.value)}
              placeholder="提示词内容"
              className="w-full rounded-2xl bg-[#F5F5F7] border border-transparent px-4 py-3 text-[13px] leading-[1.65] text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-white focus:border-[#0071E3] focus:outline-none focus:ring-3 focus:ring-[#0071E3]/15 transition-all"
            />
          </div>

          {/* 高级选项按钮 */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1D1D1F] hover:text-[#0071E3] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              高级选项
              {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {/* 高级区 */}
          {showAdvanced && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="space-y-7 border-t border-black/[0.06] pt-6"
            >
              <div className="space-y-3">
                <label className="block text-[14px] font-semibold text-[#1D1D1F]">
                  基础六色风格
                </label>
                <StylePicker
                  variant="presets"
                  value={styleId}
                  onChange={setStyleId}
                  customConfig={styleConfig}
                  onCustomConfigChange={setStyleConfig}
                />
              </div>

              <div className="space-y-3">
                <label className="block text-[14px] font-semibold text-[#1D1D1F]">
                  扩展配色
                </label>
                <StylePicker
                  variant="custom"
                  value={styleId}
                  onChange={setStyleId}
                  customConfig={styleConfig}
                  onCustomConfigChange={setStyleConfig}
                />
              </div>

              <div className="space-y-2.5">
                <label className="block text-[14px] font-semibold text-[#1D1D1F]">
                  卡片比例高度
                </label>
                <div className="flex items-center gap-1.5 p-1 bg-[#F5F5F7] rounded-xl">
                  {(Object.keys(HEIGHT_PRESET_LABELS) as CardHeightPreset[]).map((preset) => {
                    const isActive = heightPreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setHeightPreset(preset)}
                        className={`flex-1 py-2 px-2 rounded-lg text-[12px] font-medium whitespace-nowrap transition-all cursor-pointer ${
                          isActive
                            ? 'bg-white text-[#1D1D1F] shadow-xs'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {HEIGHT_PRESET_LABELS[preset].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="highlight-text"
                  className="block text-[13px] font-medium text-[#1D1D1F]"
                >
                  荧光笔高亮关键词
                </label>
                <input
                  id="highlight-text"
                  type="text"
                  value={highlightText}
                  onChange={(e) => setHighlightText(e.target.value)}
                  placeholder="高亮关键词"
                  className="w-full h-10 rounded-xl bg-[#F5F5F7] border border-transparent px-3.5 text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-white focus:border-[#0071E3] focus:outline-none focus:ring-3 focus:ring-[#0071E3]/15 transition-all"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="card-description"
                  className="block text-[13px] font-medium text-[#1D1D1F]"
                >
                  描述信息（选填）
                </label>
                <input
                  id="card-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="描述信息"
                  maxLength={140}
                  className="w-full h-10 rounded-xl bg-[#F5F5F7] border border-transparent px-3.5 text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-white focus:border-[#0071E3] focus:outline-none focus:ring-3 focus:ring-[#0071E3]/15 transition-all"
                />
              </div>

              {variables.length > 0 && (
                <div className="space-y-3">
                  <label className="block text-[14px] font-semibold text-[#1D1D1F]">
                    变量默认值
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {variables.map((variable) => (
                      <div key={variable} className="space-y-1.5">
                        <span className="text-[12px] text-[#6E6E73]">{`{{${variable}}}`}</span>
                        <input
                          type="text"
                          value={variableDefaults[variable] ?? ''}
                          onChange={(e) =>
                            setVariableDefaults((prev) => ({ ...prev, [variable]: e.target.value }))
                          }
                          placeholder="默认值"
                          className="w-full h-10 rounded-xl bg-[#F5F5F7] border border-transparent px-3.5 text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-white focus:border-[#0071E3] focus:outline-none focus:ring-3 focus:ring-[#0071E3]/15 transition-all"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {embedded && (
                <label className="flex items-center gap-2.5 text-[13px] text-[#1D1D1F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isVisible}
                    onChange={(e) => setIsVisible(e.target.checked)}
                    className="h-4 w-4 accent-[#1D1D1F] cursor-pointer"
                  />
                  创建后在前台显示
                </label>
              )}
            </motion.div>
          )}

          {/* Submit Row */}
          <div className="flex items-center justify-end gap-3 pt-2">
            {embedded ? (
              <button
                type="button"
                onClick={onCancel}
                className="px-5 py-2.5 rounded-full border border-black/[0.1] text-[13px] font-medium text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
              >
                取消
              </button>
            ) : (
              <Link
                to="/"
                className="px-5 py-2.5 rounded-full border border-black/[0.1] text-[13px] font-medium text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors"
              >
                取消
              </Link>
            )}
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[14px] font-medium shadow-[0_4px_14px_rgba(0,0,0,0.2)] transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" strokeWidth={2.3} />
              <span>新建卡片</span>
            </motion.button>
          </div>
        </form>

        {/* Right Column: Sticky Live Feed Card Preview */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-3">
          <div>
            <span className="text-[13px] font-semibold text-[#1D1D1F]">实时效果预览</span>
          </div>

          <div className="max-w-[400px] rounded-[22px] bg-white p-2.5 shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-black/[0.04]">
            <QuoteCover
              quote={coverQuote}
              title={title.trim() || '未命名提示词卡片标题'}
              highlightText={highlightText}
              styleId={styleId}
              styleConfig={styleConfig}
              heightPreset={heightPreset}
              size="preview"
            />

            <div className="px-2 pt-3 pb-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {selectedCategories.map((c) => (
                    <span
                      key={c}
                      className="px-2 py-0.5 rounded-full bg-[#F5F5F7] text-[#86868B] text-[11px] font-medium whitespace-nowrap"
                    >
                      {c}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="h-8 w-8 rounded-full border border-black/[0.06] bg-white flex items-center justify-center shadow-xs">
                    <Copy className="w-3.5 h-3.5 text-[#6E6E73]" strokeWidth={2} />
                  </span>
                  <span className="h-8 w-8 rounded-full border border-black/[0.06] bg-white flex items-center justify-center shadow-xs">
                    <Heart className="w-3.5 h-3.5 text-[#6E6E73]" strokeWidth={2} />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </motion.main>
  );
}
