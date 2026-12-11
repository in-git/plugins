import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const SPLASH_DURATION = 400;

const CARD_META = [
  { label: '写作创作', rotate: -12, right: 112, top: 16, cover: 'linear-gradient(150deg,#F0B27A,#8E4A2F)', delay: 0.02 },
  { label: '编程开发', rotate: -5, right: 54, top: 6, cover: 'linear-gradient(150deg,#7FA8D8,#24466E)', delay: 0.1 },
  { label: '效率办公', rotate: 4, right: 10, top: 14, cover: 'linear-gradient(150deg,#B7A3F0,#3D2E76)', delay: 0.18 },
];

/** 方案 C：开屏过渡页——左文右卡，卡片横向穿梭后进入主界面 */
export function SplashTransition() {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);

  const dismiss = () => setVisible(false);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => dismiss(), SPLASH_DURATION);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="正在进入文龙AI提示词便签"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.38 }}
          className="pointer-events-none fixed inset-0 z-[200] overflow-hidden bg-[#08080A] text-white"
        >
          <div className="relative mx-auto flex h-full w-full max-w-[1440px] items-center px-8 sm:px-14 lg:px-24">
            {/* 左侧主张 */}
            <motion.div
              className="relative z-10 max-w-[420px]"
              initial="hidden"
              animate="show"
              variants={{
                hidden: {},
                show: { transition: { staggerChildren: reduceMotion ? 0 : 0.08, delayChildren: 0.05 } },
              }}
            >
              <motion.div
                variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
                transition={{ duration: reduceMotion ? 0 : 0.5, ease: [0.2, 0.8, 0.2, 1] }}
                className="text-[11px] font-bold tracking-[0.24em] text-[#B8F245]"
              >
                PROMPT VAULT
              </motion.div>
              <motion.h1
                className="mt-5 text-[38px] font-bold leading-[1.2] tracking-tight sm:text-[56px]"
                variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.52, ease: [0.2, 0.8, 0.2, 1] }}
              >
                灵感
                <br />
                随手可取
              </motion.h1>
              <motion.p
                className="mt-5 text-[13px] leading-[1.8] text-white/55 sm:text-[15px]"
                variants={reduceMotion ? undefined : { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
                transition={{ duration: 0.5 }}
              >
                收藏、分类、复用
                <br />
                让每一次创作都有起点
              </motion.p>
            </motion.div>

            {/* 右侧卡片画廊 */}
            <div className="pointer-events-none absolute right-[-6%] top-1/2 h-[320px] w-[420px] -translate-y-1/2 sm:right-[2%]">
              {CARD_META.map((card, index) => (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, x: 34, y: 20, rotate: card.rotate - 6 }}
                  animate={{ opacity: index === 0 ? 0.55 : index === 1 ? 0.8 : 1, x: 0, y: 0, rotate: card.rotate }}
                  transition={{ duration: reduceMotion ? 0 : 0.6, delay: reduceMotion ? 0 : card.delay, ease: [0.2, 0.8, 0.2, 1] }}
                  className="absolute h-[240px] w-[186px] overflow-hidden rounded-[16px] border border-white/15 bg-[#16161A] shadow-[0_18px_44px_rgba(0,0,0,0.55)] sm:h-[270px] sm:w-[210px]"
                  style={{ right: `${card.right}px`, top: `${card.top}px` }}
                >
                  <div className="h-[56%]" style={{ background: card.cover }} />
                  <div className="space-y-2 px-3 py-3">
                    <div className="h-[5px] w-full rounded-full bg-white/20" />
                    <div className="h-[5px] w-3/5 rounded-full bg-white/15" />
                    <span className="mt-1 inline-block rounded-full bg-[#B8F245]/15 px-2 py-0.5 text-[9px] text-[#B8F245]">
                      {card.label}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
