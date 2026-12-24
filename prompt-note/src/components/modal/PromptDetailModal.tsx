import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, ChevronUp, Copy, Heart, Pencil, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { PROMPT_CATEGORIES } from '../../constants/cardStyles';
import { countTitleChars, TITLE_MAX_LENGTH, truncateTitle } from '../../constants/limits';
import { useCategories } from '../../context/CategoryContext';
import { CreatePromptPayload, PromptCard, PromptCategory } from '../../types/prompt';
import { extractPromptVariables, interpolatePromptTemplate } from '../../utils/promptVariables';
import { looksLikeMarkdown } from '../../utils/markdown';
import { isExtensionPage } from '../../utils/runtime';
import { QuoteCover } from '../cards/QuoteCover';
import { MarkdownContent } from '../markdown/MarkdownContent';

interface PromptDetailModalProps {
  prompt: PromptCard | null;
  isFavorited: boolean;
  isCopied: boolean;
  onClose: () => void;
  onCopyText: (text: string, id: string) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteCustom?: (id: string) => void;
  onUpdateLocal?: (id: string, patch: Partial<CreatePromptPayload>) => void;
  /** 本地卡片编辑走统一的编辑页 */
  onEditLocal?: (prompt: PromptCard) => void;
  isLocal?: (id: string) => boolean;
}

interface EditDraft {
  title: string;
  coverQuote: string;
  promptContent: string;
  categories: PromptCategory[];
  description: string;
  highlightText: string;
  variableDefaults: Record<string, string>;
}

function toDraft(prompt: PromptCard): EditDraft {
  return {
    title: prompt.title,
    coverQuote: prompt.coverQuote,
    promptContent: prompt.promptContent,
    categories: [...prompt.categories],
    description: prompt.description ?? '',
    highlightText: prompt.highlightText ?? '',
    variableDefaults: { ...(prompt.variableDefaults ?? {}) },
  };
}

export function PromptDetailModal({
  prompt,
  isFavorited,
  isCopied,
  onClose,
  onCopyText,
  onToggleFavorite,
  onDeleteCustom,
  onUpdateLocal,
  onEditLocal,
  isLocal,
}: PromptDetailModalProps) {
  // 标签候选只取后台「分类管理」维护的全局分类
  const { categories } = useCategories();
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  /** 提示词模板区视图：null=自动（含 Markdown 才渲染），'render'/'source'=手动指定 */
  const [viewMode, setViewMode] = useState<'render' | 'source' | null>(null);
  const [availableCategories, setAvailableCategories] = useState<PromptCategory[]>(PROMPT_CATEGORIES);
  const rightRef = useRef<HTMLDivElement | null>(null);
  const [coverHeight, setCoverHeight] = useState<number | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const isExtension = isExtensionPage();

  useEffect(() => {
    setVariableValues(prompt?.variableDefaults ?? {});
  }, [prompt?.id, prompt?.variableDefaults]);

  // 切换卡片时重置编辑态，避免上一张卡片的草稿残留
  useEffect(() => {
    setEditing(false);
    setDraft(null);
    setShowAdvanced(false);
    setViewMode(null);
  }, [prompt?.id]);

  useLayoutEffect(() => {
    const media = window.matchMedia(isExtension ? '(min-width: 600px)' : '(min-width: 640px)');
    const sync = () => setIsDesktop(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [isExtension]);

  useLayoutEffect(() => {
    if (!isDesktop || !prompt) {
      setCoverHeight(null);
      return;
    }
    const right = rightRef.current;
    if (!right) return;
    const update = () => {
      // 左列封面与右列内容等高，底部通栏不计入
      setCoverHeight(Math.max(0, right.offsetHeight));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(right);
    return () => observer.disconnect();
  }, [isDesktop, isExtension, prompt?.id, editing]);

  useEffect(() => {
    if (!prompt) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prompt, onClose]);

  // 弹窗打开时锁定背景页滚动，避免滚轮在弹窗内滚动时带动背后卡片列表。
  // 用 overflow:hidden 保留原生滚动位置；补偿滚动条宽度防止页面横向跳动。
  // 网页端与浏览器扩展共用本组件，因此一处处理即同时生效。
  const isOpen = Boolean(prompt);
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  }, [isOpen]);

  // 分类变化时更新选项；保留卡片上已有的旧标签，避免编辑时丢失
  useEffect(() => {
    setAvailableCategories((prev) => {
      const base = categories.length ? categories : PROMPT_CATEGORIES;
      const merged = [...base];
      prev.forEach((category) => {
        if (category && !merged.includes(category)) merged.push(category);
      });
      return merged;
    });
  }, [categories]);

  const variables = useMemo(
    () => (prompt ? extractPromptVariables(prompt.promptContent) : []),
    [prompt]
  );
  const editVariables = useMemo(
    () => (draft ? extractPromptVariables(draft.promptContent) : []),
    [draft]
  );

  const finalPromptText = useMemo(() => {
    if (!prompt) return '';
    return interpolatePromptTemplate(prompt.promptContent, variableValues);
  }, [prompt, variableValues]);

  // 纯文本提示词保持源码展示，避免 <div> 这类字面量被当作 HTML 解析
  const isMarkdown = looksLikeMarkdown(finalPromptText);
  const showSource = viewMode === 'source' || (viewMode === null && !isMarkdown);

  const canEdit = Boolean(prompt && isLocal?.(prompt.id) && onUpdateLocal);
  const modalMinHeightClass = 'min-h-[68vh]';
  const smallActionWidthClass = isExtension
    ? 'w-[calc((100%_-_20px)*0.748/3)] sm:w-[108px]'
    : 'w-[calc((100%_-_20px)/3)] sm:w-[144px]';
  const copyActionWidthClass = isExtension ? 'w-[75%] sm:w-[216px]' : 'w-full sm:w-[288px]';
  const actionRowWidthClass = isExtension ? 'sm:w-[569px]' : 'sm:w-[760px]';

  const openEdit = () => {
    if (!prompt) return;
    if (onEditLocal) {
      onEditLocal(prompt);
      return;
    }
    const nextDraft = { ...toDraft(prompt), coverQuote: prompt.title };
    setDraft(nextDraft);
    // 已失效的分类仍保留在选项中，避免编辑时丢失
    setAvailableCategories((prev) => {
      const merged = [...prev];
      nextDraft.categories.forEach((c) => {
        if (!merged.includes(c)) merged.push(c);
      });
      return merged;
    });
    setShowAdvanced(false);
    setEditing(true);
  };

  const saveEdit = () => {
    if (!prompt || !draft || !onUpdateLocal) return;
    if (!draft.title.trim() || !draft.promptContent.trim()) {
      toast.error('标题、提示词为必填');
      return;
    }
    if (countTitleChars(draft.title.trim()) > TITLE_MAX_LENGTH) {
      toast.error(`标题不能超过 ${TITLE_MAX_LENGTH} 个字`);
      return;
    }
    if (draft.categories.length === 0) {
      toast.error('至少选择一个标签分类');
      return;
    }
    const variableDefaults: Record<string, string> = {};
    editVariables.forEach((v) => {
      const value = draft.variableDefaults[v];
      if (value) variableDefaults[v] = value;
    });
    onUpdateLocal(prompt.id, {
      title: draft.title,
      description: draft.description,
      coverQuote: draft.title,
      highlightText: draft.highlightText.trim() || undefined,
      promptContent: draft.promptContent,
      categories: draft.categories,
      variableDefaults,
    });
    setEditing(false);
    setDraft(null);
  };

  return (
    <AnimatePresence>
      {prompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-md"
          />

          {/* Modal Sheet */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="prompt-modal-title"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className={`relative z-10 flex w-full min-w-[240px] max-w-[1344px] ${modalMinHeightClass} max-h-[90vh] overscroll-contain ${isExtension ? 'overflow-hidden' : 'overflow-y-auto'} rounded-[26px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.22)] border border-black/[0.06]`}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭弹窗"
              className="absolute right-4 top-4 z-20 h-9 w-9 rounded-full bg-black/[0.05] hover:bg-black/[0.1] text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2.2} />
            </button>

            <div className={`flex flex-1 flex-col gap-6 p-5 sm:p-8 ${isExtension ? 'min-h-0' : 'sm:grid sm:grid-cols-12'}`}>
              <div className={`flex flex-col overscroll-contain ${isExtension ? 'min-h-0 flex-1 overflow-y-auto min-[600px]:grid min-[600px]:grid-cols-12 min-[600px]:gap-6' : 'sm:contents'}`}>
              {/* Left Column: Visual Quote Cover (editing 时实时预览草稿) */}
              <div className={`shrink-0 ${isExtension ? 'min-[600px]:col-span-4' : 'sm:col-span-4'}`}>
                <div
                  className="shrink-0 max-sm:[&>div]:min-h-[220px]"
                  style={isDesktop && coverHeight !== null ? { height: coverHeight } : undefined}
                >
                  <QuoteCover
                    quote={editing && draft ? draft.coverQuote : prompt.coverQuote}
                    title={editing && draft ? draft.title : prompt.title}
                    highlightText={editing && draft ? draft.highlightText : prompt.highlightText}
                    styleId={prompt.styleId}
                    styleConfig={prompt.styleConfig}
                    coverImage={prompt.coverImage}
                    coverTone={prompt.coverTone}
                    size="modal"
                    fillHeight={isDesktop && coverHeight !== null}
                  />
                </div>
              </div>

              {/* Right Column: 详情态 / 编辑态 */}
              <div ref={rightRef} className={`flex flex-col gap-5 ${isExtension ? 'min-[600px]:col-span-8 min-[600px]:min-h-0 min-[600px]:flex-1' : 'sm:col-span-8 sm:min-h-0 sm:flex-1'}`}>
                {editing && draft ? (
                  <div className="space-y-4 pr-2">
                    <h2
                      id="prompt-modal-title"
                      className="text-[22px] font-bold tracking-tight text-[#1D1D1F] leading-[1.3]"
                    >
                      编辑卡片
                    </h2>

                    {/* 标题 */}
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <label htmlFor="edit-title" className="block text-[13px] font-semibold text-[#1D1D1F]">
                          标题（最多 {TITLE_MAX_LENGTH} 字）
                        </label>
                        <span
                          className={`text-[11px] tabular-nums ${
                            countTitleChars(draft.title) >= TITLE_MAX_LENGTH ? 'text-[#FF3B30]' : 'text-[#AEAEB2]'
                          }`}
                        >
                          {countTitleChars(draft.title)} / {TITLE_MAX_LENGTH}
                        </span>
                      </div>
                      <textarea
                        id="edit-title"
                        rows={2}
                        value={draft.title}
                        onChange={(e) => setDraft({ ...draft, title: truncateTitle(e.target.value) })}
                        placeholder="请输入标题（支持换行）"
                        className="w-full min-h-[56px] rounded-xl bg-[#F5F5F7] border border-transparent px-3.5 py-2.5 text-[13px] leading-[1.6] text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-white focus:border-[#0071E3] focus:outline-none focus:ring-3 focus:ring-[#0071E3]/15 transition-all resize-y"
                      />
                    </div>

                    {/* 标签分类 */}
                    <div className="space-y-1.5">
                      <label className="block text-[13px] font-semibold text-[#1D1D1F]">标签分类</label>
                      <div className="flex flex-wrap gap-2">
                        {availableCategories.map((c) => {
                          const active = draft.categories.includes(c);
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  categories: active
                                    ? draft.categories.filter((x) => x !== c)
                                    : [...draft.categories, c],
                                })
                              }
                              className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer border ${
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

                    {/* 提示词 */}
                    <div className="space-y-1.5">
                      <label htmlFor="edit-prompt" className="block text-[13px] font-semibold text-[#1D1D1F]">
                        提示词
                      </label>
                      <textarea
                        id="edit-prompt"
                        rows={5}
                        value={draft.promptContent}
                        onChange={(e) => setDraft({ ...draft, promptContent: e.target.value })}
                        className="w-full rounded-xl bg-[#F5F5F7] border border-transparent px-3.5 py-2.5 text-[13px] text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] focus:outline-none focus:ring-3 focus:ring-[#0071E3]/15 transition-all resize-none"
                      />
                    </div>

                    {/* 高级选项 */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowAdvanced((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1D1D1F] cursor-pointer"
                      >
                        高级选项
                        {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                      {showAdvanced && (
                        <div className="mt-2 space-y-3 rounded-2xl bg-[#F5F5F7] p-4">
                          <div className="space-y-1.5">
                            <label htmlFor="edit-desc" className="block text-[12px] font-medium text-[#1D1D1F]">
                              描述信息
                            </label>
                            <input
                              id="edit-desc"
                              type="text"
                              value={draft.description}
                              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                              maxLength={140}
                              className="w-full h-9 rounded-xl bg-white border border-black/[0.06] px-3 text-[13px] text-[#1D1D1F] focus:outline-none focus:border-[#0071E3]"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label htmlFor="edit-highlight" className="block text-[12px] font-medium text-[#1D1D1F]">
                              荧光笔高亮关键词
                            </label>
                            <input
                              id="edit-highlight"
                              type="text"
                              value={draft.highlightText}
                              onChange={(e) => setDraft({ ...draft, highlightText: e.target.value })}
                              className="w-full h-9 rounded-xl bg-white border border-black/[0.06] px-3 text-[13px] text-[#1D1D1F] focus:outline-none focus:border-[#0071E3]"
                            />
                          </div>
                          {editVariables.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-[12px] font-medium text-[#1D1D1F]">变量默认值</div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {editVariables.map((variable) => (
                                  <div key={variable} className="space-y-1">
                                    <label className="block text-[13px] font-medium text-[#6E6E73] truncate">
                                      {variable}
                                    </label>
                                    <input
                                      type="text"
                                      value={draft.variableDefaults[variable] || ''}
                                      onChange={(e) =>
                                        setDraft({
                                          ...draft,
                                          variableDefaults: {
                                            ...draft.variableDefaults,
                                            [variable]: e.target.value,
                                          },
                                        })
                                      }
                                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-black/[0.08] text-[15px] text-[#1D1D1F] focus:outline-none focus:border-[#0071E3]"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className={`flex flex-col space-y-4 ${isExtension ? 'min-[600px]:min-h-0 min-[600px]:flex-1' : 'sm:min-h-0 sm:flex-1'}`}>
                    <div className="pr-8">
                      <h2
                        id="prompt-modal-title"
                        className="text-[22px] font-bold tracking-tight text-[#1D1D1F] leading-[1.3]"
                      >
                        {prompt.title}
                      </h2>
                      <p className="mt-2 text-[14px] leading-[1.6] text-[#6E6E73]">
                        {prompt.description}
                      </p>
                    </div>

                    {/* Interactive Variable Fill-in Fields (if prompt has {{vars}}) */}
                    {variables.length > 0 && (
                      <div className="rounded-2xl bg-[#F5F5F7] p-4 space-y-3">
                        <div className="text-[12px] font-medium text-[#6E6E73]">
                          变量
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {variables.map((variable) => (
                            <div key={variable} className="space-y-1">
                              <label className="block text-[13px] font-medium text-[#6E6E73] truncate">
                                {variable}
                              </label>
                              <input
                                type="text"
                                value={variableValues[variable] || ''}
                                onChange={(e) =>
                                  setVariableValues((prev) => ({
                                    ...prev,
                                    [variable]: e.target.value,
                                  }))
                                }
                                placeholder={`输入 ${variable}`}
                                className="w-full px-3 py-1.5 rounded-xl bg-white border border-black/[0.08] text-[15px] text-[#1D1D1F] placeholder:text-[#AEAEB2] focus:outline-none focus:border-[#0071E3]"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Full Prompt Content */}
                    <div className={`flex min-h-0 flex-col ${isExtension ? 'min-[600px]:flex-1' : 'sm:flex-1'}`}>
                      <div className="flex items-center justify-between mb-2 gap-3">
                        <span className="text-[14px] font-medium text-[#86868B] shrink-0">完整提示词模板</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setViewMode(showSource ? 'render' : 'source')}
                            className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[13px] font-medium text-[#6E6E73] hover:bg-[#EAEAEF] hover:text-[#1D1D1F] transition-colors cursor-pointer"
                          >
                            {showSource ? '渲染视图' : '源码'}
                          </button>
                          <span className="text-[13px] text-[#86868B] tabular-nums">
                            {finalPromptText.length} 字符
                          </span>
                        </div>
                      </div>
                      {showSource ? (
                        <pre className={`w-full min-h-[200px] rounded-2xl bg-[#F5F5F7] border border-black/[0.05] p-4 text-[16px] leading-[1.65] text-[#1D1D1F] whitespace-pre-wrap break-words font-[inherit] overflow-y-auto ${isExtension ? 'min-[600px]:min-h-0 min-[600px]:flex-1' : 'sm:min-h-0 sm:flex-1'}`}>
                          {finalPromptText}
                        </pre>
                      ) : (
                        <div className={`w-full min-h-[200px] rounded-2xl bg-[#F5F5F7] border border-black/[0.05] p-4 overflow-y-auto ${isExtension ? 'min-[600px]:min-h-0 min-[600px]:flex-1' : 'sm:min-h-0 sm:flex-1'}`}>
                          <MarkdownContent content={finalPromptText} />
                        </div>
                      )}
                    </div>
                  </div>
                )}

              </div>
              </div>

              {/* 底部通栏分隔线：左侧分类标签，右侧操作按钮 */}
              <div className="flex shrink-0 flex-col gap-4 border-t border-black/[0.06] pt-5 sm:flex-row sm:items-center sm:justify-between sm:col-span-12">
                <div className="px-1 text-[12px] text-[#86868B]">
                  {(editing && draft ? draft.categories : prompt.categories).join(' · ')}
                </div>

                {editing ? (
                  <div className="ml-auto flex w-full shrink-0 items-center justify-end gap-3 self-end sm:w-[520px]">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={saveEdit}
                      className="flex-1 h-11 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" strokeWidth={2.4} />
                      <span>保存修改</span>
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => {
                        setEditing(false);
                        setDraft(null);
                      }}
                      className="h-11 px-5 rounded-full border border-black/[0.1] bg-white text-[#1D1D1F] text-[14px] font-medium hover:bg-[#F5F5F7] transition-colors cursor-pointer"
                    >
                      取消
                    </motion.button>
                  </div>
                ) : (
                  <div className={`ml-auto flex w-full flex-wrap items-center justify-end self-end ${actionRowWidthClass} sm:flex-nowrap ${isExtension ? 'gap-[9px] sm:gap-[9px]' : 'gap-2.5 sm:gap-3'}`}>
                    {canEdit && (
                      <>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={openEdit}
                          className={`h-11 ${smallActionWidthClass} shrink-0 rounded-full border border-black/[0.1] bg-white text-[#1D1D1F] text-[14px] font-medium inline-flex items-center justify-center gap-2 px-2 transition-colors hover:bg-[#F5F5F7] cursor-pointer sm:px-3`}
                        >
                          <Pencil className="w-4 h-4" strokeWidth={2} />
                          <span>编辑卡片</span>
                        </motion.button>
                        {onDeleteCustom && (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => {
                              onDeleteCustom(prompt.id);
                              onClose();
                            }}
                            className={`h-11 ${smallActionWidthClass} shrink-0 rounded-full border border-[#FF3B30]/25 bg-[#FFF0F0] text-[#FF3B30] text-[14px] font-medium inline-flex items-center justify-center gap-2 px-2 transition-colors hover:bg-[#FFE5E5] cursor-pointer sm:px-3`}
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={2} />
                            <span>删除卡片</span>
                          </motion.button>
                        )}
                      </>
                    )}

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => onToggleFavorite(prompt.id)}
                      className={`h-11 ${smallActionWidthClass} shrink-0 rounded-full border text-[14px] font-medium inline-flex items-center justify-center gap-2 px-2 transition-colors cursor-pointer sm:px-3 ${
                        isFavorited
                          ? 'bg-[#FFF0F0] border-[#FF3B30]/25 text-[#FF3B30]'
                          : 'bg-white border-black/[0.1] text-[#1D1D1F] hover:bg-[#F5F5F7]'
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 ${isFavorited ? 'fill-[#FF3B30] text-[#FF3B30]' : ''}`}
                        strokeWidth={2}
                      />
                      <span>{isFavorited ? '已收藏' : '收藏'}</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => onCopyText(finalPromptText, prompt.id)}
                      className={`h-11 ${copyActionWidthClass} rounded-full bg-[#1D1D1F] hover:bg-black text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors cursor-pointer`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-4 h-4" strokeWidth={2.4} />
                          <span>已复制到剪贴板</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" strokeWidth={2} />
                          <span>一键复制提示词</span>
                        </>
                      )}
                    </motion.button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
