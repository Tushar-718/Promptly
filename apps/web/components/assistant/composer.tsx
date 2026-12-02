"use client";

import {
  LANGUAGES,
  LIMITS,
  SUMMARY_FORMATS,
  SUMMARY_LENGTHS,
  TONES,
  generateSchema,
  type GenerateInput,
} from "@promptly/shared";
import { useState, type FormEvent } from "react";
import { SelectField, toOptions } from "@/components/assistant/select-field";
import { toFieldErrors, type FieldErrors } from "@/lib/form-errors";

const OPERATIONS = [
  { value: "summarize", label: "Summarize" },
  { value: "rewrite", label: "Rewrite" },
  { value: "change_tone", label: "Change tone" },
  { value: "translate", label: "Translate" },
  { value: "fix_grammar", label: "Fix grammar" },
] as const;

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
] as const satisfies readonly { value: (typeof LANGUAGES)[number]; label: string }[];

type Operation = (typeof OPERATIONS)[number]["value"];

type Options = {
  length: (typeof SUMMARY_LENGTHS)[number];
  format: (typeof SUMMARY_FORMATS)[number];
  tone: (typeof TONES)[number];
  targetLanguage: (typeof LANGUAGES)[number];
};

// Only the options of the chosen operation are sent.
function buildRequest(operation: Operation, input: string, options: Options) {
  switch (operation) {
    case "summarize":
      return { operation, input, options: { length: options.length, format: options.format } };
    case "change_tone":
      return { operation, input, options: { tone: options.tone } };
    case "translate":
      return { operation, input, options: { targetLanguage: options.targetLanguage } };
    default:
      return { operation, input };
  }
}

type ComposerProps = {
  onSubmit: (input: GenerateInput) => void;
  isPending: boolean;
};

export function Composer({ onSubmit, isPending }: ComposerProps) {
  const [operation, setOperation] = useState<Operation>("summarize");
  const [text, setText] = useState("");
  const [options, setOptions] = useState<Options>({
    length: "medium",
    format: "paragraph",
    tone: "professional",
    targetLanguage: "en",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const tooLong = text.length > LIMITS.MAX_INPUT_CHARS;

  function setOption<K extends keyof Options>(key: K, value: Options[K]) {
    setOptions((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = generateSchema.safeParse(buildRequest(operation, text, options));

    if (!result.success) {
      setFieldErrors(toFieldErrors(result.error.issues));
      return;
    }

    setFieldErrors({});
    onSubmit(result.data);
  }

  return (
    <form method="post" onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1">
        <label htmlFor="input" className="block text-sm font-medium">
          Your text
        </label>
        <textarea
          id="input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={8}
          aria-invalid={fieldErrors.input ? true : undefined}
          aria-describedby="input-help"
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-900 aria-invalid:border-red-500"
        />
        <div id="input-help" className="flex justify-between gap-4 text-sm">
          <span className="text-neutral-500">
            Your text is sent to Google&apos;s Gemini API. Don&apos;t paste private or sensitive text.
          </span>
          <span className={tooLong ? "shrink-0 font-medium text-red-600" : "shrink-0 text-neutral-500"}>
            {text.length.toLocaleString("en-US")} / {LIMITS.MAX_INPUT_CHARS.toLocaleString("en-US")}
          </span>
        </div>
        {fieldErrors.input && <p className="text-sm text-red-600">{fieldErrors.input}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField label="What should I do?" value={operation} options={OPERATIONS} onChange={setOperation} />

        {operation === "summarize" && (
          <>
            <SelectField
              label="Length"
              value={options.length}
              options={toOptions(SUMMARY_LENGTHS)}
              onChange={(value) => setOption("length", value)}
            />
            <SelectField
              label="Format"
              value={options.format}
              options={toOptions(SUMMARY_FORMATS)}
              onChange={(value) => setOption("format", value)}
            />
          </>
        )}

        {operation === "change_tone" && (
          <SelectField
            label="Tone"
            value={options.tone}
            options={toOptions(TONES)}
            onChange={(value) => setOption("tone", value)}
          />
        )}

        {operation === "translate" && (
          <SelectField
            label="Translate into"
            value={options.targetLanguage}
            options={LANGUAGE_OPTIONS}
            onChange={(value) => setOption("targetLanguage", value)}
          />
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {isPending ? "Working…" : "Run"}
      </button>
    </form>
  );
}
