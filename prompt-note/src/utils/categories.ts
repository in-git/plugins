import { PromptCard, PromptCategory } from '../types/prompt';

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
