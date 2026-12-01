import React, { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { SECTIONS } from '../data/landingData';
import { Button } from './ui/button';

interface NavbarProps {
  activeSection: number;
  onNavigate: (index: number) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenTryNow: () => void;
}

export function Navbar({
  activeSection,
  onNavigate,
  theme,
  onToggleTheme,
  onOpenTryNow,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = SECTIONS.map((section, index) => ({
    ...section,
    index,
  })).filter((s) => Boolean(s.navLabel));

  const handleNavClick = (index: number) => {
    setMobileMenuOpen(false);
    onNavigate(index);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/80 dark:bg-[#06070A]/80 dark:border-white/10 transition-colors">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick(0);
          }}
          className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165DFF]"
        >
          Gridline
        </a>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeSection === item.index;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.index)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165DFF] ${
                  isActive
                    ? 'text-slate-950 border-[#165DFF] dark:text-white'
                    : 'text-slate-500 border-transparent hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {item.navLabel}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
            title={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165DFF]"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <Button size="sm" onClick={onOpenTryNow} className="hidden sm:inline-flex">
            立即体验
          </Button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? '关闭菜单' : '打开菜单'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-white dark:bg-[#0A0C12] border-b border-slate-200 dark:border-white/10 px-4 py-4 shadow-xl">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.index)}
                className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
              >
                {item.navLabel}
              </button>
            ))}
            <div className="pt-2 mt-2 border-t border-slate-200 dark:border-white/10">
              <Button
                className="w-full"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenTryNow();
                }}
              >
                立即体验
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
