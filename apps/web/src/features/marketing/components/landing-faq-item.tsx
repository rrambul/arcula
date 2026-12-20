// See landing-page.tsx for why the icons come from the SSR build and state their own weight.
import { IconChevronDown } from "@tabler/icons-react";

/** One question in the FAQ, folded until opened. */
export function LandingFaqItem({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="group px-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
        {question}
        <IconChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{answer}</p>
    </details>
  );
}
