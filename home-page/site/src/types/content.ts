export type MediaTone = 'blue' | 'green' | 'purple' | 'pink' | 'sky' | 'amber';

export type TabIcon = 'folder' | 'search' | 'toolbox';

export interface ActionLink {
  label: string;
  href: string;
}

export interface NavItem {
  label: string;
  href: string;
}

export interface SiteInfo {
  name: string;
  description: string;
  keywords: string[];
  logo: string;
  author: string;
  version: string;
  url: string;
  webAppUrl: string;
  githubUrl: string;
  bilibiliUrl: string;
  bilibiliIcon: string;
  icp: string;
  icpUrl: string;
  icpIcon: string;
  copyright: string;
  nav: NavItem[];
  navCta: NavItem;
}

export interface HeroContent {
  markLabel: string;
  title1: string;
  title2: string;
  description: string;
  primaryAction: ActionLink;
  secondaryAction: ActionLink;
  previewLabel: string;
}

export interface FeatureTabContent {
  key: string;
  label: string;
  description?: string;
  icon?: TabIcon;
  tone: MediaTone;
  image?: string;
  gallery?: string[];
  mediaType?: 'block' | 'gallery';
}

export interface FeatureContent {
  id: string;
  layout: 'skill' | 'delivery' | 'computer' | 'creative';
  title: string;
  description: string;
  descWidth?: number;
  assetLabel?: string;
  image?: string;
  tone?: MediaTone;
  tabs?: FeatureTabContent[];
}

export interface CaseItem {
  title: string;
  prompt: string;
}

export interface UseCasesContent {
  title: string;
  description: string;
  rows: CaseItem[][];
}

export interface CtaContent {
  title: string;
  description: string;
  primaryAction: ActionLink;
}

export interface HomeContent {
  hero: HeroContent;
  features: FeatureContent[];
  useCases: UseCasesContent;
  cta: CtaContent;
}
