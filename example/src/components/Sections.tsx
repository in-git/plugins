import React, { useState } from 'react';
import { ArrowRight, ArrowUp, Play } from 'lucide-react';
import {
  ARCHITECTURE_PILLARS,
  CORE_HIGHLIGHTS,
  GENERATED_IMAGES,
} from '../data/landingData';
import { MediaFrame } from './MediaFrame';
import { ProductVideoShowcase } from './ProductVideoShowcase';
import { Button } from './ui/button';

interface HeroSectionProps {
  onOpenTryNow: () => void;
  onWatchVideo: () => void;
}

export function HeroSection({ onOpenTryNow, onWatchVideo }: HeroSectionProps) {
  return (
    <section
      id="hero"
      className="relative lg:h-screen lg:overflow-hidden min-h-[640px] pt-24 pb-16 lg:py-0 px-4 sm:px-6 flex items-center bg-[#06070A] text-white"
    >
      <MediaFrame
        src={GENERATED_IMAGES.hero}
        alt="Gridline 暗黑极简工作台与计算单元"
        className="absolute inset-0 w-full h-full"
        imgClassName="opacity-75 scale-[1.01]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#06070A] via-[#06070A]/55 to-[#06070A]/80"
      />

      <div className="relative z-10 max-w-6xl mx-auto w-full">
        <div className="max-w-3xl space-y-6">
          <h1
            className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-white leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            每一条关键事件，精准送达
          </h1>
          <p className="text-base sm:text-lg lg:text-xl text-slate-300 max-w-xl leading-relaxed">
            企业级 Webhook 路由、Schema 校验与一键重放引擎。
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3.5">
            <Button size="lg" onClick={onOpenTryNow}>
              立即体验
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={onWatchVideo}
              className="border-white/25 bg-white/5 text-white hover:bg-white/15 hover:border-white/40 dark:border-white/25 dark:bg-white/5 dark:text-white dark:hover:bg-white/15"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              观看产品演示
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function VideoShowcaseSection() {
  return (
    <section
      id="video-demo"
      className="lg:h-screen lg:overflow-hidden py-16 lg:py-0 lg:pt-16 px-4 sm:px-6 flex flex-col justify-center bg-slate-50 dark:bg-[#06070A] border-y border-slate-200 dark:border-white/10"
    >
      <div className="max-w-5xl mx-auto w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <h2
            className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white"
            style={{ textWrap: 'balance' }}
          >
            全链路可视，毫秒级调度
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            实时接入、契约校验与故障重放，一屏掌控。
          </p>
        </div>

        <ProductVideoShowcase />
      </div>
    </section>
  );
}

export function CoreEngineSection() {
  const [activeId, setActiveId] = useState<string>(CORE_HIGHLIGHTS[0].id);

  return (
    <section
      id="core-engine"
      className="lg:h-screen lg:overflow-hidden py-16 lg:py-0 lg:pt-16 px-4 sm:px-6 flex items-center bg-white dark:bg-[#090B10]"
    >
      <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between gap-6 py-2">
          <div className="space-y-4">
            <h2
              className="text-3xl sm:text-4xl lg:text-[40px] font-semibold tracking-tight text-slate-900 dark:text-white leading-[1.15]"
              style={{ textWrap: 'balance' }}
            >
              严格校验，绝不将错误带入生产
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              无需编写冗余过滤脚本，异常载荷自动拦截并留存现场。
            </p>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-white/10 border-y border-slate-200 dark:border-white/10">
            {CORE_HIGHLIGHTS.map((item) => {
              const isSelected = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className="w-full py-4 text-left flex items-start gap-4 group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165DFF]"
                >
                  <span
                    className={`font-mono text-xs pt-1 tabular-nums transition-colors ${
                      isSelected
                        ? 'text-[#165DFF] font-semibold'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.index}
                  </span>
                  <div className="space-y-1">
                    <div
                      className={`text-base font-medium transition-colors ${
                        isSelected
                          ? 'text-slate-950 dark:text-white'
                          : 'text-slate-700 group-hover:text-slate-950 dark:text-slate-300 dark:group-hover:text-white'
                      }`}
                    >
                      {item.title}
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {item.caption}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 flex">
          <MediaFrame
            src={GENERATED_IMAGES.feature}
            alt="Gridline 硬件级精密路由模块与控制台展示"
            className="w-full min-h-[280px] lg:h-[460px] rounded-xl border border-slate-200 dark:border-white/10"
            imgClassName="transition-transform duration-500 hover:scale-[1.02]"
          />
        </div>
      </div>
    </section>
  );
}

export function PrecisionSection() {
  return (
    <section
      id="precision"
      className="relative lg:h-screen lg:overflow-hidden min-h-[600px] py-20 lg:py-0 px-4 sm:px-6 flex items-center bg-[#06070A] text-white"
    >
      <MediaFrame
        src={GENERATED_IMAGES.benefit}
        alt="精密钛金属散热鳍片与光学棱镜"
        className="absolute inset-0 w-full h-full"
        imgClassName="opacity-70"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#06070A] via-[#06070A]/80 to-transparent"
      />

      <div className="relative z-10 max-w-6xl mx-auto w-full">
        <div className="max-w-2xl space-y-8">
          <div className="space-y-4">
            <h2
              className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-white leading-[1.15]"
              style={{ textWrap: 'balance' }}
            >
              高并发削峰，稳态交付
            </h2>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
              平滑吸收十倍流量洪峰，按目标服务承载上限匀速分发，保护核心数据库。
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-6 border-t border-white/15 max-w-md">
            <div>
              <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-white tabular-nums">
                99.99%
              </div>
              <div className="mt-1 text-xs text-slate-400">事件持久零丢失</div>
            </div>
            <div>
              <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#165DFF] tabular-nums">
                &lt; 2 min
              </div>
              <div className="mt-1 text-xs text-slate-400">故障批量重放恢复</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SimplicitySection() {
  return (
    <section
      id="architecture"
      className="relative lg:h-screen lg:overflow-hidden min-h-[600px] py-20 lg:py-0 px-4 sm:px-6 flex flex-col justify-end bg-[#06070A] text-white"
    >
      <MediaFrame
        src={GENERATED_IMAGES.pain}
        alt="极简暗调钢构与烟熏玻璃建筑空间"
        className="absolute inset-0 w-full h-full"
        imgClassName="opacity-65"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#06070A] via-[#06070A]/65 to-[#06070A]/30"
      />

      <div className="relative z-10 max-w-6xl mx-auto w-full pb-8 lg:pb-16 space-y-10">
        <div className="max-w-2xl space-y-3">
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-white leading-[1.15]"
            style={{ textWrap: 'balance' }}
          >
            化繁为简，告别胶水代码
          </h2>
          <p className="text-base sm:text-lg text-slate-300">
            以单一声明式路由平面，取代散落的定时脚本与手写重试队列。
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-white/15">
          {ARCHITECTURE_PILLARS.map((pillar) => (
            <div key={pillar.index} className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs text-[#165DFF] tabular-nums">
                  {pillar.index}
                </span>
                <h3 className="text-base font-semibold text-white">{pillar.title}</h3>
              </div>
              <p className="text-sm text-slate-400">{pillar.caption}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function EnterpriseSection() {
  return (
    <section
      id="enterprise"
      className="relative lg:h-screen lg:overflow-hidden min-h-[600px] py-20 lg:py-0 px-4 sm:px-6 flex items-center bg-[#06070A] text-white"
    >
      <MediaFrame
        src={GENERATED_IMAGES.enterprise}
        alt="玄武岩与玻璃幕墙构建的私有化数据中心走廊"
        className="absolute inset-0 w-full h-full"
        imgClassName="opacity-70"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#06070A]/95 via-[#06070A]/55 to-[#06070A]/75"
      />

      <div className="relative z-10 max-w-6xl mx-auto w-full text-center flex flex-col items-center">
        <div className="max-w-2xl space-y-5">
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-white leading-[1.15]"
            style={{ textWrap: 'balance' }}
          >
            云端托管，亦支持私有化部署
          </h2>
          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
            支持部署至自有 Kubernetes 与 VPC 专有网络，原始载荷不出内网，全量配置支持 Terraform 导出。
          </p>
        </div>
      </div>
    </section>
  );
}

interface FinalCtaSectionProps {
  onOpenTryNow: () => void;
  onNavigate: (index: number) => void;
}

export function FinalCtaSection({ onOpenTryNow, onNavigate }: FinalCtaSectionProps) {
  return (
    <section
      id="cta"
      className="relative lg:h-screen lg:overflow-hidden pt-20 px-4 sm:px-6 flex flex-col justify-between bg-white dark:bg-[#06070A]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(22,93,255,0.10),transparent_60%)]"
      />

      <div className="relative z-10 flex-1 flex items-center justify-center py-20 lg:py-0">
        <div className="max-w-2xl w-full text-center space-y-7">
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white leading-[1.15]"
            style={{ textWrap: 'balance' }}
          >
            五分钟，接入您的第一条业务流
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400">
            立即获取免费测试接入点，体验零丢包事件路由。
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5">
            <Button size="lg" onClick={onOpenTryNow}>
              立即预约体验
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Button size="lg" variant="outline" onClick={() => onNavigate(1)}>
              回看产品演示
            </Button>
          </div>
        </div>
      </div>

      <footer className="relative z-10 max-w-6xl mx-auto w-full border-t border-slate-200 dark:border-white/10 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-900 dark:text-white">Gridline</span>
          <span aria-hidden="true">·</span>
          <span>© 2026 Gridline Systems</span>
        </div>

        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onNavigate(1)}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            视频演示
          </button>
          <button
            type="button"
            onClick={() => onNavigate(2)}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            核心能力
          </button>
          <button
            type="button"
            onClick={() => onNavigate(5)}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            私有部署
          </button>
          <button
            type="button"
            onClick={() => onNavigate(0)}
            className="inline-flex items-center gap-1 text-[#165DFF] hover:underline cursor-pointer"
          >
            返回顶部
            <ArrowUp className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </section>
  );
}
