"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/ui/page-header";
import { ChatPanel } from "@/features/chat";

/**
 * Reads the `?ask=<question>` deep-link param (set by a feature guide's "Ask the
 * assistant" chips) and prefills the composer with it — the user still has to
 * press send. useSearchParams() requires a
 * Suspense boundary in Next 15, so this thin reader is wrapped below.
 */
function ChatPanelWithAsk() {
  const searchParams = useSearchParams();
  const ask = searchParams.get("ask")?.trim() || undefined;
  return <ChatPanel initialAsk={ask} />;
}

export default function ChatPage() {
  const t = useTranslations("chat");
  return (
    // `data-fill-height` makes the dashboard's <main> a column (see the layout),
    // so this page takes exactly the height left under the beta notice and the
    // header: the composer starts on screen, above the phone's bottom nav, and
    // only the conversation scrolls. Below 28rem the page scrolls instead.
    <div data-fill-height className="motion-stagger flex min-h-[28rem] flex-1 flex-col gap-4">
      <PageHeader
        title={t("title")}
        description={t("description")}
        guide="assistant"
        descriptionClassName="hidden sm:block"
      />
      <Suspense fallback={<ChatPanel />}>
        <ChatPanelWithAsk />
      </Suspense>
    </div>
  );
}
