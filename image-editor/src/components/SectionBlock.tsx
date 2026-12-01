import React from 'react';

export interface SectionBlockProps {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  bordered?: boolean;
}

export const SectionBlock: React.FC<SectionBlockProps> = ({
  title,
  action,
  children,
  bordered = true,
}) => {
  return (
    <section
      className={`px-5 py-5 ${
        bordered
          ? 'border-b border-black/[0.06] dark:border-white/[0.08]'
          : ''
      }`}
    >
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && (
            <h2 className="font-display text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              {title}
            </h2>
          )}
          {action && <div className="ml-auto flex items-center gap-1">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
};
