import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Navbar } from './components/Navbar';
import {
  CoreEngineSection,
  EnterpriseSection,
  FinalCtaSection,
  HeroSection,
  PrecisionSection,
  SimplicitySection,
  VideoShowcaseSection,
} from './components/Sections';
import { SideDotNav } from './components/SideDotNav';
import { TryNowModal } from './components/TryNowModal';
import { SECTIONS } from './data/landingData';

const TOTAL_SECTIONS = SECTIONS.length;
const TRANSITION_COOLDOWN_MS = 650;

export default function App() {
  const [activeSection, setActiveSection] = useState(0);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'dark';
    const stored = window.localStorage.getItem('gridline-theme-v2');
    return stored === 'light' ? 'light' : 'dark';
  });
  const [tryNowOpen, setTryNowOpen] = useState(false);

  const isTransitioningRef = useRef(false);
  const touchStartYRef = useRef<number | null>(null);
  const wheelDeltaAccumulatorRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('gridline-theme-v2', theme);
  }, [theme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const navigateToSection = useCallback(
    (targetIndex: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_SECTIONS - 1, targetIndex));
      if (!isDesktop) {
        const el = document.getElementById(SECTIONS[clamped].id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        setActiveSection(clamped);
        return;
      }

      if (clamped === activeSection) return;
      isTransitioningRef.current = true;
      setActiveSection(clamped);
      window.setTimeout(() => {
        isTransitioningRef.current = false;
      }, TRANSITION_COOLDOWN_MS);
    },
    [activeSection, isDesktop]
  );

  useEffect(() => {
    if (isDesktop) return;

    const handleScroll = () => {
      const scrollMid = window.scrollY + window.innerHeight * 0.35;
      for (let i = SECTIONS.length - 1; i >= 0; i--) {
        const el = document.getElementById(SECTIONS[i].id);
        if (el && el.offsetTop <= scrollMid) {
          setActiveSection(i);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isDesktop]);

  useEffect(() => {
    if (!isDesktop) return;

    const handleWheel = (e: WheelEvent) => {
      if (tryNowOpen) return;

      e.preventDefault();
      if (isTransitioningRef.current) return;

      wheelDeltaAccumulatorRef.current += e.deltaY;
      if (wheelResetTimerRef.current) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelDeltaAccumulatorRef.current = 0;
      }, 160);

      if (Math.abs(wheelDeltaAccumulatorRef.current) >= 35) {
        const direction = wheelDeltaAccumulatorRef.current > 0 ? 1 : -1;
        wheelDeltaAccumulatorRef.current = 0;
        navigateToSection(activeSection + direction);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (tryNowOpen) return;
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        if (!isTransitioningRef.current) {
          navigateToSection(activeSection + 1);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        if (!isTransitioningRef.current) {
          navigateToSection(activeSection - 1);
        }
      } else if (e.key === 'Home') {
        e.preventDefault();
        navigateToSection(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        navigateToSection(TOTAL_SECTIONS - 1);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (tryNowOpen) return;
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (tryNowOpen || touchStartYRef.current === null || isTransitioningRef.current) return;
      const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
      const deltaY = touchStartYRef.current - endY;
      touchStartYRef.current = null;

      if (Math.abs(deltaY) >= 48) {
        navigateToSection(activeSection + (deltaY > 0 ? 1 : -1));
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [activeSection, isDesktop, navigateToSection, tryNowOpen]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const sectionsMarkup = (
    <>
      <HeroSection
        onOpenTryNow={() => setTryNowOpen(true)}
        onWatchVideo={() => navigateToSection(1)}
      />
      <VideoShowcaseSection />
      <CoreEngineSection />
      <PrecisionSection />
      <SimplicitySection />
      <EnterpriseSection />
      <FinalCtaSection
        onOpenTryNow={() => setTryNowOpen(true)}
        onNavigate={navigateToSection}
      />
    </>
  );

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-[#06070A] dark:text-slate-100">
      <Navbar
        activeSection={activeSection}
        onNavigate={navigateToSection}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenTryNow={() => setTryNowOpen(true)}
      />

      {isDesktop && (
        <SideDotNav activeSection={activeSection} onNavigate={navigateToSection} />
      )}

      {isDesktop ? (
        <main className="h-screen w-full overflow-hidden">
          <motion.div
            animate={{ y: `-${activeSection * 100}vh` }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="w-full will-change-transform"
          >
            {sectionsMarkup}
          </motion.div>
        </main>
      ) : (
        <main className="w-full">{sectionsMarkup}</main>
      )}

      <TryNowModal open={tryNowOpen} onClose={() => setTryNowOpen(false)} />
    </div>
  );
}
