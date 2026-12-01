import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { VIDEO_CHAPTERS } from '../data/landingData';

export function ProductVideoShowcase() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);

  const currentChapter = VIDEO_CHAPTERS[chapterIndex];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (isPlaying) {
        progressRef.current += dt / currentChapter.durationSec;
        if (progressRef.current >= 1) {
          progressRef.current = 0;
          setChapterIndex((prev) => (prev + 1) % VIDEO_CHAPTERS.length);
        }
        setProgress(progressRef.current);
      }

      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;

      // Obsidian backdrop
      ctx.fillStyle = '#07090E';
      ctx.fillRect(0, 0, w, h);

      // Architectural subtle grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = 1;
      const step = 48;
      for (let x = step; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Subtle central cobalt atmospheric glow
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.45);
      glow.addColorStop(0, 'rgba(22, 93, 255, 0.16)');
      glow.addColorStop(1, 'rgba(22, 93, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Three clean routing node pillars
      const nodeX = [w * 0.18, w * 0.5, w * 0.82];
      const nodeY = h * 0.48;
      const labels = ['SOURCE', 'SCHEMA GATE', 'DESTINATION'];

      // Connecting baseline rails
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1.5;
      for (let lane = -1; lane <= 1; lane++) {
        const yOffset = nodeY + lane * 44;
        ctx.beginPath();
        ctx.moveTo(nodeX[0], yOffset);
        ctx.bezierCurveTo(
          w * 0.34,
          yOffset,
          w * 0.34,
          nodeY,
          nodeX[1],
          nodeY
        );
        ctx.bezierCurveTo(
          w * 0.66,
          nodeY,
          w * 0.66,
          yOffset,
          nodeX[2],
          yOffset
        );
        ctx.stroke();
      }

      // Animated data pulses
      const t = now * 0.00055;
      const pulseCount = chapterIndex === 2 ? 9 : 6;
      for (let i = 0; i < pulseCount; i++) {
        const lane = (i % 3) - 1;
        const phase = (t + i / pulseCount) % 1;
        const yOffset = nodeY + lane * 44;

        let px: number;
        let py: number;
        if (phase < 0.5) {
          const u = phase * 2;
          px = nodeX[0] + (nodeX[1] - nodeX[0]) * u;
          py = yOffset + (nodeY - yOffset) * (u * u * (3 - 2 * u));
        } else {
          const u = (phase - 0.5) * 2;
          px = nodeX[1] + (nodeX[2] - nodeX[1]) * u;
          py = nodeY + (yOffset - nodeY) * (u * u * (3 - 2 * u));
        }

        const isQuarantineSample = chapterIndex === 1 && lane === 1 && phase > 0.48 && phase < 0.58;
        ctx.fillStyle = isQuarantineSample ? '#F59E0B' : '#165DFF';
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isQuarantineSample
          ? 'rgba(245, 158, 11, 0.25)'
          : 'rgba(22, 93, 255, 0.3)';
        ctx.beginPath();
        ctx.arc(px, py, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw executive dark glass nodes
      nodeX.forEach((cx, idx) => {
        const isFocus = idx === chapterIndex;
        const boxW = Math.min(148, w * 0.22);
        const boxH = 56;

        ctx.fillStyle = isFocus ? '#111827' : '#0B0F19';
        ctx.strokeStyle = isFocus ? '#165DFF' : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = isFocus ? 1.5 : 1;

        ctx.beginPath();
        ctx.roundRect(cx - boxW / 2, nodeY - boxH / 2, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isFocus ? '#FFFFFF' : '#94A3B8';
        ctx.font = '600 11px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labels[idx], cx, nodeY);
      });

      animId = requestAnimationFrame(renderFrame);
    };

    animId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [chapterIndex, currentChapter.durationSec, isPlaying]);

  const handleSelectChapter = (idx: number) => {
    progressRef.current = 0;
    setProgress(0);
    setChapterIndex(idx);
    setIsPlaying(true);
  };

  return (
    <div className="w-full rounded-xl border border-white/10 bg-[#0A0C12] overflow-hidden shadow-2xl">
      <div className="relative aspect-[16/8.2] sm:aspect-[16/7.5] w-full bg-[#07090E]">
        <canvas
          ref={canvasRef}
          aria-label="Gridline 事件调度实景演示视频画布"
          className="w-full h-full block"
        />

        <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
          <div className="text-xs font-mono text-slate-400">
            {currentChapter.index} · {currentChapter.title}
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? '暂停演示' : '播放演示'}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-md text-xs font-medium text-white border border-white/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  暂停
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  播放
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleSelectChapter(chapterIndex)}
              aria-label="重播当前片段"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/15 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/10">
          <div
            className="h-full bg-[#165DFF] transition-[width] duration-75"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/10 bg-[#0A0C12]">
        {VIDEO_CHAPTERS.map((chap, idx) => {
          const active = idx === chapterIndex;
          return (
            <button
              key={chap.id}
              type="button"
              onClick={() => handleSelectChapter(idx)}
              className={`px-5 py-3.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#165DFF]/12'
                  : 'hover:bg-white/[0.03]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-medium">
                <span className={`font-mono tabular-nums ${active ? 'text-[#165DFF]' : 'text-slate-500'}`}>
                  {chap.index}
                </span>
                <span className={active ? 'text-white' : 'text-slate-300'}>{chap.title}</span>
              </div>
              <p className="mt-1 text-xs text-slate-400 line-clamp-1">{chap.caption}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
