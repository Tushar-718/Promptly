"use client";

import { Composer } from "@/components/assistant/composer";
import { ResultPanel } from "@/components/assistant/result-panel";
import { useGenerate } from "@/hooks/use-generate";

export function AssistantScreen() {
  const generate = useGenerate();

  return (
    <div className="space-y-6">
      <Composer onSubmit={(input) => generate.mutate(input)} isPending={generate.isPending} />
      <ResultPanel result={generate.data} error={generate.error} isPending={generate.isPending} />
    </div>
  );
}
