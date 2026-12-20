import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { LegalPage } from "@/features/legal/components/legal-page";
import { getLegalContent } from "@/features/legal/content";

export async function generateMetadata(): Promise<Metadata> {
  const doc = getLegalContent(await getLocale()).terms;
  return { title: doc.title };
}

export default async function TermsPage() {
  const doc = getLegalContent(await getLocale()).terms;
  return <LegalPage doc={doc} />;
}
