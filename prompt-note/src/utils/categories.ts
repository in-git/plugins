import { HomeSection, PromptCard, PromptCategory } from '../types/prompt';

/** 合并分类表与卡片上实际存在的标签，保证「未分类」等卡片标签也能被筛选 */
export function collectFilterCategories(
  taxonomy: PromptCategory[],
  prompts: PromptCard[]
): PromptCategory[] {
  const result = new Set<string>();

  taxonomy.forEach((name) => {
    const value = name?.trim();
    if (value) result.add(value);
  });

  prompts.forEach((prompt) => {
    prompt.categories?.forEach((name) => {
      const value = name?.trim();
      if (value) result.add(value);
    });
  });

  return Array.from(result);
}

/** 统计当前数据集中每个标签的卡片数量，用于只展示有数据的标签 */
export function countCategories(prompts: PromptCard[]): Record<string, number> {
  const counts: Record<string, number> = {};

  prompts.forEach((prompt) => {
    Array.from(new Set(prompt.categories ?? [])).forEach((name) => {
      const value = name?.trim();
      if (!value) return;
      counts[value] = (counts[value] ?? 0) + 1;
    });
  });

  return counts;
}

/** 栏目包含的标签集合（去重、去空白） */
export function sectionTags(section: HomeSection): string[] {
  const source = section.categories?.length ? section.categories : [section.category];
  return Array.from(
    new Set(
      source
        .filter((name): name is string => typeof name === 'string')
        .map((name) => name.trim())
        .filter(Boolean)
    )
  );
}

/** 卡片是否命中栏目：卡片标签与栏目标签集合有交集即可 */
export function matchesSection(prompt: PromptCard, section: HomeSection): boolean {
  const tags = sectionTags(section);
  if (!tags.length) return false;
  const cardTags = prompt.categories ?? [];
  return tags.some((tag) => cardTags.includes(tag));
}

/** 反查某个标签所属的栏目，用于旧的 ?category= 链接自动归位 */
export function findSectionByTag(
  sections: HomeSection[],
  tagName: string
): HomeSection | undefined {
  const target = tagName?.trim();
  if (!target) return undefined;
  return sections.find((section) => sectionTags(section).includes(target));
}

/** 已归属到某个栏目的标签集合 */
export function collectAssignedTags(sections: HomeSection[]): Set<string> {
  const assigned = new Set<string>();
  sections.forEach((section) => {
    sectionTags(section).forEach((tag) => assigned.add(tag));
  });
  return assigned;
}

/** 未归属任何栏目的标签：全局分类 + 卡片标签中，减去已归属的部分 */
export function collectUnassignedTags(
  sections: HomeSection[],
  taxonomy: PromptCategory[],
  prompts: PromptCard[]
): PromptCategory[] {
  const assigned = collectAssignedTags(sections);
  const unassigned: string[] = [];
  const seen = new Set<string>();

  const push = (name: string) => {
    const value = name?.trim();
    if (!value || assigned.has(value) || seen.has(value)) return;
    seen.add(value);
    unassigned.push(value);
  };

  taxonomy.forEach(push);
  prompts.forEach((prompt) => prompt.categories?.forEach(push));

  return unassigned;
}
