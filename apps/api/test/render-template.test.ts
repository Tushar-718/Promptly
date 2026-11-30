import { describe, expect, it } from "vitest";
import { renderTemplate } from "../src/llm/prompts/render-template.js";

describe("renderTemplate", () => {
  it("fills every placeholder, including repeated ones", () => {
    const result = renderTemplate("{{tone}}: {{input}} {{input}}", { tone: "formal", input: "hi" });

    expect(result).toBe("formal: hi hi");
  });

  it("accepts an empty string as a value", () => {
    expect(renderTemplate("[{{input}}]", { input: "" })).toBe("[]");
  });

  it("does not replace placeholders typed by the user", () => {
    const result = renderTemplate("{{input}}", { input: "keep {{tone}}", tone: "formal" });

    expect(result).toBe("keep {{tone}}");
  });

  it("keeps dollar patterns exactly as typed", () => {
    expect(renderTemplate("{{input}}", { input: "cost $& and $$5" })).toBe("cost $& and $$5");
  });

  it("throws when a value is missing", () => {
    expect(() => renderTemplate("{{tone}}", {})).toThrow("Missing value");
  });

  it.each(["{{password}}", "{{constructor}}", "{{ input }}", "{{target-language}}"])(
    "throws for the unknown placeholder %s",
    (template) => {
      expect(() => renderTemplate(template, { input: "hi" })).toThrow("Unknown placeholder");
    },
  );
});
