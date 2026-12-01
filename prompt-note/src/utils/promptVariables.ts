export function extractPromptVariables(template: string): string[] {
  const regex = /\{\{([^}]+)\}\}/g;
  const seen = new Set<string>();
  const variables: string[] = [];

  let match: RegExpExecArray | null;
  while ((match = regex.exec(template)) !== null) {
    const key = match[1].trim();
    if (key && !seen.has(key)) {
      seen.add(key);
      variables.push(key);
    }
  }
  return variables;
}

export function interpolatePromptTemplate(
  template: string,
  values: Record<string, string>
): string {
  return template.replace(/\{\{([^}]+)\}\}/g, (fullMatch, rawKey: string) => {
    const key = rawKey.trim();
    const replacement = values[key]?.trim();
    return replacement ? replacement : fullMatch;
  });
}
