import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { HomeSectionBlock } from '../components/sections/HomeSectionBlock';
import { PromptDetailModal } from '../components/modal/PromptDetailModal';
import { useCategories } from '../context/CategoryContext';
import { useHomeSections } from '../context/HomeSectionContext';
import { usePromptStore } from '../context/PromptContext';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { PromptCard } from '../types/prompt';
import { buildTopicSections } from '../utils/sections';

export function HomePage() {
  const { sections } = useHomeSections();
  const { categories } = useCategories();
  const { discoverPrompts, isFavorite, toggleFavorite, deleteCustomPrompt } = usePromptStore();
  const { copiedId, copyText } = useCopyToClipboard();
  const [activePrompt, setActivePrompt] = useState<PromptCard | null>(null);

  // 后台配置的专题 + 「其它」虚拟专题（收纳未归属任何专题的卡片）
  const allSections = useMemo(
    () => buildTopicSections(sections, categories, discoverPrompts),
    [sections, categories, discoverPrompts]
  );

  const handleQuickCopy = (prompt: PromptCard, e: React.MouseEvent) => {
    e.stopPropagation();
    copyText(prompt.promptContent, prompt.id);
  };

  const handleQuickFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(id);
  };

  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="page-container w-full py-6 sm:py-8"
    >
      <div className="mb-8 sm:mb-10">
        <h1 className="text-[24px] font-bold tracking-tight text-[#1D1D1F] leading-[1.2]">
          按专题探索提示词
        </h1>
      </div>

      {allSections.map((section) => (
        <HomeSectionBlock
          key={section.id}
          section={section}
          discoverPrompts={discoverPrompts}
          isFavorite={isFavorite}
          copiedId={copiedId}
          onSelect={setActivePrompt}
          onCopy={handleQuickCopy}
          onToggleFavorite={handleQuickFavorite}
        />
      ))}

      <PromptDetailModal
        prompt={activePrompt}
        isFavorited={activePrompt ? isFavorite(activePrompt.id) : false}
        isCopied={activePrompt ? copiedId === activePrompt.id : false}
        onClose={() => setActivePrompt(null)}
        onCopyText={(text, id) => copyText(text, id)}
        onToggleFavorite={toggleFavorite}
        onDeleteCustom={deleteCustomPrompt}
      />
    </motion.main>
  );
}
