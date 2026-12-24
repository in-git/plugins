import React, { useState } from 'react';
import { motion } from 'motion/react';
import { HomeSectionBlock } from '../components/sections/HomeSectionBlock';
import { PromptDetailModal } from '../components/modal/PromptDetailModal';
import { useHomeSections } from '../context/HomeSectionContext';
import { usePromptStore } from '../context/PromptContext';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { PromptCard } from '../types/prompt';

export function HomePage() {
  const { sections } = useHomeSections();
  const { discoverPrompts, isFavorite, toggleFavorite, deleteCustomPrompt } = usePromptStore();
  const { copiedId, copyText } = useCopyToClipboard();
  const [activePrompt, setActivePrompt] = useState<PromptCard | null>(null);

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
      {sections.map((section) => (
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
