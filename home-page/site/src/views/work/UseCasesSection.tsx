'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Layers } from 'lucide-react';
import type { CaseItem, UseCasesContent } from '@/types/content';

function CaseCard({ item }: { item: CaseItem }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const markCopied = () => {
    setCopied(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const handleCopy = () => {
    const text = `${item.title} ${item.prompt}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(markCopied)
        .catch(() => {});
      return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
    markCopied();
  };

  return (
    <article
      className="work-case-card"
      role="button"
      tabIndex={0}
      aria-label={copied ? `${item.title}提示词已复制` : `复制${item.title}提示词`}
      onClick={(event) => {
        handleCopy();
        if (event.detail > 0) event.currentTarget.blur();
      }}
      onMouseLeave={() => {
        window.clearTimeout(timerRef.current);
        setCopied(false);
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          handleCopy();
        }
      }}
    >
      <div className="work-case-name">
        <Layers aria-hidden />
        <strong>{item.title}</strong>
      </div>
      <p>{item.prompt}</p>
      <span className="work-case-copy" aria-hidden>
        {copied ? <Check /> : <Copy />}
        <span>{copied ? '已复制' : '复制'}</span>
      </span>
    </article>
  );
}

export function UseCasesSection({ content }: { content: UseCasesContent }) {
  return (
    <section className="work-cases" aria-labelledby="work-cases-title">
      <h2 id="work-cases-title">{content.title}</h2>
      <p>{content.description}</p>
      <div className="work-cases-viewport">
        {content.rows.map((items, rowIndex) => (
          <div key={rowIndex} className="work-cases-track">
            {[...items, ...items].map((item, index) => (
              <CaseCard key={`${item.title}-${index}`} item={item} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
