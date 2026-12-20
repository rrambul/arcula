import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { FAQ_NUMBERS, LandingPage } from "@/features/marketing";
import { SITE_URL } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing");
  const title = t("metaTitle");
  const description = t("metaDescription");
  return {
    // `absolute` opts out of the "%s · Arcula" template — the landing title is
    // already fully branded.
    title: { absolute: title },
    description,
    // Both `/` (rewritten) and `/welcome` serve this page; consolidate on `/`.
    alternates: { canonical: "/" },
    openGraph: {
      title,
      description,
      url: "/",
      type: "website",
      siteName: "Arcula",
      // Defining openGraph here opts out of the file-convention auto-image, so
      // reference the generated /opengraph-image route explicitly.
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
  };
}

export default async function WelcomePage() {
  const t = await getTranslations("landing");
  const locale = await getLocale();

  // The page renders in whichever locale was resolved, so the structured data
  // has to declare that one — not a hardcoded pt-BR.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "Arcula",
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web, iOS, Android",
        inLanguage: locale,
        url: SITE_URL,
        description: t("metaDescription"),
        offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
      },
      {
        "@type": "FAQPage",
        inLanguage: locale,
        mainEntity: FAQ_NUMBERS.map((n) => ({
          "@type": "Question",
          name: t(`faqQ${n}`),
          acceptedAnswer: { "@type": "Answer", text: t(`faqA${n}`) },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingPage />
    </>
  );
}
