import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("errors");
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="text-muted-foreground">{t("pageNotFound")}</p>
      <Link href="/" className="text-primary underline hover:text-primary/80">
        {t("goHome")}
      </Link>
    </div>
  );
}
