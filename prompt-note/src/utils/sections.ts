import { HomeSection, PromptCard, PromptCategory } from '../types/prompt';
import { collectUnassignedTags } from './categories';

/** 「其它」虚拟专题：收纳未归属任何专题的标签 */
export const OTHER_SECTION_ID = '__other__';

/**
 * 组装前台展示的完整专题列表：
 * 后台配置的专题 + 「其它」虚拟专题（仅当存在未归属标签时追加）。
 */
export function buildTopicSections(
  sections: HomeSection[],
  taxonomy: PromptCategory[],
  prompts: PromptCard[]
): HomeSection[] {
  const unassignedTags = collectUnassignedTags(sections, taxonomy, prompts);
  if (!unassignedTags.length) return sections;

  const otherSection: HomeSection = {
    id: OTHER_SECTION_ID,
    name: '其它',
    category: unassignedTags[0] ?? '',
    categories: unassignedTags,
    sortOrder: Number.MAX_SAFE_INTEGER,
  };

  return [...sections, otherSection];
}
