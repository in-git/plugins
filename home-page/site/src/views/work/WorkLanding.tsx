'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Swiper as SwiperType } from 'swiper';
import { A11y, Keyboard, Mousewheel, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/pagination';
import type { HomeContent, SiteInfo } from '@/types/content';
import { BottomCta } from './BottomCta';
import { FeatureSection } from './FeatureSection';
import { UseCasesSection } from './UseCasesSection';
import { WorkFooter } from './WorkFooter';
import { WorkHeader } from './WorkHeader';
import { WorkHero } from './WorkHero';

interface WorkLandingProps {
  site: SiteInfo;
  content: HomeContent;
}

const FULLPAGE_QUERY = '(min-width: 761px)';

export function WorkLanding({ site, content }: WorkLandingProps) {
  const swiperRef = useRef<SwiperType | null>(null);
  const [isFullpage, setIsFullpage] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const query = window.matchMedia(FULLPAGE_QUERY);
    const update = () => setIsFullpage(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const slideIds = useMemo(
    () => ['top', ...content.features.map((feature) => feature.id), 'cases', 'download'],
    [content.features],
  );

  const activeHash = `#${slideIds[activeIndex] ?? 'top'}`;

  const goTo = useCallback(
    (href: string) => {
      if (!href.startsWith('#') || href === '#') return;
      const index = slideIds.indexOf(href.slice(1));
      if (index < 0) return;
      if (isFullpage) {
        swiperRef.current?.slideTo(index);
        return;
      }
      document.getElementById(href.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    },
    [isFullpage, slideIds],
  );

  const slides = [
    <WorkHero key="hero" content={content.hero} logo={site.logo} onNavigate={goTo} />,
    ...content.features.map((feature) => <FeatureSection key={feature.id} content={feature} />),
    <UseCasesSection key="cases" content={content.useCases} />,
    <div key="cta" className="work-slide-cta">
      <BottomCta content={content.cta} onNavigate={goTo} />
      <WorkFooter site={site} />
    </div>,
  ];

  return (
    <main className="work-page">
      <div className="work-background" aria-hidden />
      <WorkHeader
        site={site}
        secondaryAction={content.hero.secondaryAction}
        activeHash={activeHash}
        onNavigate={goTo}
      />
      {isFullpage ? (
        <Swiper
          modules={[Mousewheel, Keyboard, Pagination, A11y]}
          direction="vertical"
          slidesPerView={1}
          speed={750}
          mousewheel={{ forceToAxis: true, thresholdDelta: 4, sensitivity: 1 }}
          keyboard={{ enabled: true }}
          pagination={{ clickable: true }}
          a11y={{ enabled: true }}
          onSwiper={(swiper) => {
            swiperRef.current = swiper;
          }}
          onSlideChange={(swiper) => setActiveIndex(swiper.activeIndex)}
          className="work-pager"
        >
          {slides.map((slide, index) => (
            <SwiperSlide key={slideIds[index] ?? index}>{slide}</SwiperSlide>
          ))}
        </Swiper>
      ) : (
        <div className="work-flow">{slides}</div>
      )}
    </main>
  );
}
