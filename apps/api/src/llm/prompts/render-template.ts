const allowedPlaceholders = new Set([
  "input",
  "tone",
  "length",
  "format",
  "targetLanguage",
  "resume",
  "jobDescription",
]);

export function renderTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{([^{}]+)\}\}/g, (_match, name: string) => {
    if (!allowedPlaceholders.has(name)) {
      throw new Error(`Unknown placeholder: ${name}`);
    }

    if (!Object.hasOwn(values, name)) {
      throw new Error(`Missing value for placeholder: ${name}`);
    }

    return values[name]!;
  });
}
