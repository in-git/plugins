import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const SPLASH_MIN_DURATION = 1000;
const SPLASH_FADE_DURATION = 0.38;

const CARD_META = [
  { label: '写作创作', rotate: -12, right: 168, top: 24, cover: 'linear-gradient(150deg,#F0B27A,#8E4A2F)', delay: 0.02 },
  { label: '编程开发', rotate: -5, right: 81, top: 9, cover: 'linear-gradient(150deg,#7FA8D8,#24466E)', delay: 0.1 },
  { label: '效率办公', rotate: 4, right: 15, top: 21, cover: 'linear-gradient(150deg,#B7A3F0,#3D2E76)', delay: 0.18 },
];

/** 方案 C：开屏加载页——左文右卡，卡片横向穿梭；数据就绪后淡出进入主界面 */
export function SplashTransition({ loading }: { loading: boolean }) {
  const reduceMotion = useReducedMotion();
  // 预览模式：URL 带 ?splash=1 时开屏常驻，便于调整；不影响正常访问
  const previewOnly = new URLSearchParams(window.location.search).get('splash') === '1';
  const [minElapsed, setMinElapsed] = useState(reduceMotion === true || previewOnly);
  const [visible, setVisible] = useState(true);

  // 至少展示 1000ms，保证开屏动画完整；减少动态效果时立即就绪
  useEffect(() => {
    if (minElapsed) return;
    const timer = window.setTimeout(() => setMinElapsed(true), SPLASH_MIN_DURATION);
    return () => window.clearTimeout(timer);
  }, [minElapsed]);

  // 数据加载完成且已满足最短展示时长后再淡出；预览模式保持常驻
  useEffect(() => {
    if (!loading && minElapsed && !previewOnly) setVisible(false);
  }, [loading, minElapsed, previewOnly]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="正在进入文龙AI提示词便签"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : SPLASH_FADE_DURATION }}
          className="pointer-events-none fixed inset-0 z-[200] overflow-hidden bg-[#08080A] text-white"
        >
          <div className="relative mx-auto flex h-full w-full max-w-[1440px] scale-[0.8] items-center justify-center gap-[120px] px-8 sm:px-14 lg:px-24">
            {/* 左侧主张（1.5×） */}
            <motion.div
              className="relative z-10 shrink-0 max-w-[630px]"
              initial="hidden"
              animate="show"
              variants={{
                hidden: {},
                show: { transition: { staggerChildren: reduceMotion ? 0 : 0.08, delayChildren: 0.05 } },
              }}
            >
              <motion.div
                variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }}
                transition={{ duration: reduceMotion ? 0 : 0.5, ease: [0.2, 0.8, 0.2, 1] }}
                className="text-[16.5px] font-bold tracking-[0.24em] text-[#B8F245]"
              >
                PROMPT VAULT
              </motion.div>
              <motion.h1
                className="mt-[30px] text-[57px] font-bold leading-[1.2] tracking-tight sm:text-[84px]"
                variants={{ hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0 } }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.52, ease: [0.2, 0.8, 0.2, 1] }}
              >
                灵感
                <br />
                随手可取
              </motion.h1>
              <motion.p
                className="mt-[30px] text-[19.5px] leading-[1.8] text-white/55 sm:text-[22.5px]"
                variants={reduceMotion ? undefined : { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }}
                transition={{ duration: 0.5 }}
              >
                收藏、分类、复用
                <br />
                让每一次创作都有起点
              </motion.p>
            </motion.div>

            {/* 右侧卡片画廊（1.5×） */}
            <div className="pointer-events-none relative h-[480px] w-[483px] shrink-0">
              {CARD_META.map((card, index) => (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, x: 51, y: 30, rotate: card.rotate - 6 }}
                  animate={{ opacity: index === 0 ? 0.55 : index === 1 ? 0.8 : 1, x: 0, y: 0, rotate: card.rotate }}
                  transition={{ duration: reduceMotion ? 0 : 0.6, delay: reduceMotion ? 0 : card.delay, ease: [0.2, 0.8, 0.2, 1] }}
                  className="absolute h-[360px] w-[279px] overflow-hidden rounded-[24px] border border-white/15 bg-[#16161A] shadow-[0_27px_66px_rgba(0,0,0,0.55)] sm:h-[405px] sm:w-[315px]"
                  style={{ right: `${card.right}px`, top: `${card.top}px` }}
                >
                  <div className="h-[56%]" style={{ background: card.cover }} />
                  <div className="space-y-3 px-[18px] py-[18px]">
                    <div className="h-[7.5px] w-full rounded-full bg-white/20" />
                    <div className="h-[7.5px] w-3/5 rounded-full bg-white/15" />
                    <span className="mt-1.5 inline-block rounded-full bg-[#B8F245]/15 px-3 py-0.5 text-[13.5px] text-[#B8F245]">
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
