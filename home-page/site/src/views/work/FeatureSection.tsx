'use client';

import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';
import { FolderClosed, Search, Wrench } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FeatureContent, FeatureTabContent, MediaTone, TabIcon } from '@/types/content';
import { MediaBlock } from './MediaBlock';

const TAB_ICONS: Record<TabIcon, typeof FolderClosed> = {
  folder: FolderClosed,
  search: Search,
  toolbox: Wrench,
};

const TAB_AUTOPLAY_MS = 4000;
const GALLERY_DURATION_MS = 12000;

const GALLERY_TONES: MediaTone[][] = [
  ['blue', 'purple', 'pink'],
  ['green', 'amber', 'sky', 'blue'],
  ['purple', 'pink', 'green'],
];

function copyStyle(descWidth?: number): CSSProperties | undefined {
  return descWidth
    ? ({ '--work-section-desc-width': `${descWidth}px` } as CSSProperties)
    : undefined;
}

function useSectionVisible<T extends HTMLElement>(threshold: number) {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setVisible(entries[0].isIntersecting),
      { threshold },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, visible };
}

function StaticSection({ content }: { content: FeatureContent }) {
  const isSkill = content.layout === 'skill';

  return (
    <section
      id={content.id}
      className={cn('work-section', isSkill ? 'work-section-skill' : 'work-section-computer')}
    >
      <div className="work-section-content">
        <div className="work-section-controls">
          <div className="work-section-copy" style={copyStyle(content.descWidth)}>
            <h2>{content.title}</h2>
            <p>{content.description}</p>
          </div>
        </div>
        <MediaBlock
          label={content.assetLabel ?? content.title}
          tone={content.tone}
          image={content.image}
          imageSizes="(max-width: 761px) 100vw, 1200px"
          className="work-section-asset"
        />
      </div>
    </section>
  );
}

function DeliverySection({ content, tabs }: { content: FeatureContent; tabs: FeatureTabContent[] }) {
  const { ref, visible } = useSectionVisible<HTMLElement>(0.1);
  const progressRef = useRef<HTMLSpanElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [cycle, setCycle] = useState(0);
  const activeTab = tabs[activeIndex] ?? tabs[0];

  useEffect(() => {
    if (!visible || tabs.length <= 1) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / TAB_AUTOPLAY_MS, 1);
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${progress})`;
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      setActiveIndex((index) => (index + 1) % tabs.length);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, activeIndex, cycle, tabs.length]);

  return (
    <section id={content.id} ref={ref} className="work-section work-section-delivery">
      <div className="work-section-content">
        <div className="work-section-controls">
          <div className="work-section-copy" style={copyStyle(content.descWidth)}>
            <h2>{content.title}</h2>
            <p>{content.description}</p>
          </div>
          <div className="work-tab-list" role="tablist">
            {tabs.map((tab, index) => {
              const active = index === activeIndex;
              const Icon = tab.icon ? TAB_ICONS[tab.icon] : null;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={cn('work-tab', active && 'is-active')}
                  onClick={() => {
                    setActiveIndex(index);
                    setCycle((value) => value + 1);
                  }}
                >
                  <span className="work-tab-text">
                    <span className="work-tab-title-row">
                      {Icon ? <Icon className="work-tab-icon" aria-hidden /> : null}
                      <span>{tab.label}</span>
                    </span>
                    {tab.description ? <small>{tab.description}</small> : null}
                  </span>
                  <span
                    key={active ? `progress-${cycle}` : 'progress'}
                    ref={active ? progressRef : null}
                    className="work-tab-progress"
                    aria-hidden
                    style={{ transform: 'scaleX(0)' }}
                  />
                </button>
              );
            })}
          </div>
        </div>
        {activeTab ? (
          <MediaBlock
            key={activeTab.key}
            label={`${activeTab.label}界面`}
            tone={activeTab.tone}
            image={activeTab.image}
            imageSizes="(max-width: 761px) 100vw, 764px"
            className="work-section-asset work-section-asset-fade"
          />
        ) : null}
      </div>
    </section>
  );
}

function CreativeShowcase({ tabs }: { tabs: FeatureTabContent[] }) {
  const { ref, visible } = useSectionVisible<HTMLDivElement>(0.2);
  const progressRef = useRef<HTMLSpanElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [cycle, setCycle] = useState(0);
  const activeTab = tabs[activeIndex] ?? tabs[0];
  const isGallery = activeTab?.mediaType === 'gallery';
  const galleryImages = activeTab?.gallery ?? [];
  const galleryColumns = GALLERY_TONES.map((tones, columnIndex) => {
    const offset = GALLERY_TONES.slice(0, columnIndex).reduce((sum, column) => sum + column.length, 0);
    return tones.map((tone, itemIndex) => ({
      tone,
      image: galleryImages.length
        ? galleryImages[(offset + itemIndex) % galleryImages.length]
        : undefined,
    }));
  });

  useEffect(() => {
    if (!visible || !activeTab) return;
    const duration = isGallery ? GALLERY_DURATION_MS : TAB_AUTOPLAY_MS;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${progress})`;
      if (isGallery) {
        const track = trackRef.current;
        const viewport = viewportRef.current;
        if (track && viewport) {
          const offset = Math.max(track.getBoundingClientRect().height - viewport.clientHeight, 0);
          track.style.transform = `translate3d(0, ${-offset * progress}px, 0)`;
        }
      }
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      setActiveIndex((index) => (index + 1) % tabs.length);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (trackRef.current) trackRef.current.style.transform = 'translate3d(0, 0, 0)';
    };
  }, [visible, activeIndex, cycle, activeTab, isGallery, tabs.length]);

  return (
    <div ref={ref} className="work-showcase">
      <div className="work-showcase-tabs" role="tablist">
        {tabs.map((tab, index) => {
          const active = index === activeIndex;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              className={cn('work-showcase-tab', active && 'is-active')}
              onClick={() => {
                setActiveIndex(index);
                setCycle((value) => value + 1);
              }}
            >
              <span>{tab.label}</span>
              <span
                key={active ? `progress-${cycle}` : 'progress'}
                ref={active ? progressRef : null}
                className="work-showcase-progress"
                aria-hidden
              >
                <span
                  className="work-showcase-progress-bar"
                  style={{ transform: 'scaleX(0)' }}
                />
              </span>
            </button>
          );
        })}
      </div>
      {activeTab ? (
        <div
          id={`creative-panel-${activeTab.key}`}
          role="tabpanel"
          className={cn('work-showcase-panel', isGallery && 'work-showcase-gallery-panel')}
        >
          {tabs.map((tab) =>
            tab.mediaType === 'gallery' ? null : (
              <MediaBlock
                key={tab.key}
                label={tab.label}
                tone={tab.tone}
                image={tab.image}
                imageSizes="(max-width: 761px) 100vw, 960px"
                className={cn('work-showcase-media', activeTab.key === tab.key && 'is-visible')}
              />
            ),
          )}
          {isGallery ? (
            <div ref={viewportRef} className="work-gallery-viewport">
              <div ref={trackRef} className="work-gallery-track">
                {galleryColumns.map((column, columnIndex) => (
                  <div
                    key={columnIndex}
                    className={cn('work-gallery-column', columnIndex === 1 && 'is-offset')}
                  >
                    {column.map((item, itemIndex) => (
                      <MediaBlock
                        key={itemIndex}
                        label="主题预设预览"
                        tone={item.tone}
                        image={item.image}
                        imageSizes="310px"
                        className="work-gallery-item"
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function CreativeSection({ content, tabs }: { content: FeatureContent; tabs: FeatureTabContent[] }) {
  return (
    <section id={content.id} className="work-section work-section-creative">
      <div className="work-section-content">
        <div className="work-section-controls">
          <div className="work-section-copy" style={copyStyle(content.descWidth)}>
            <h2>{content.title}</h2>
            <p>{content.description}</p>
          </div>
        </div>
        <div className="work-creative-showcase">
          <CreativeShowcase tabs={tabs} />
        </div>
      </div>
    </section>
  );
}

export function FeatureSection({ content }: { content: FeatureContent }) {
  const tabs = content.tabs ?? [];

  if (content.layout === 'delivery' && tabs.length > 0) {
    return <DeliverySection content={content} tabs={tabs} />;
  }

  if (content.layout === 'creative' && tabs.length > 0) {
    return <CreativeSection content={content} tabs={tabs} />;
  }

  return <StaticSection content={content} />;
}
