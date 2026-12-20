import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { LegalPage } from "@/features/legal/components/legal-page";
import { getLegalContent } from "@/features/legal/content";

export async function generateMetadata(): Promise<Metadata> {
  const doc = getLegalContent(await getLocale()).privacy;
  return { title: doc.title };
}

export default async function PrivacyPage() {
  const doc = getLegalContent(await getLocale()).privacy;
  return <LegalPage doc={doc} />;
}
