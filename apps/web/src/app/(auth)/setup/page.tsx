"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { setupAdmin } from "@/lib/auth/auth-api";
import { AuthShell } from "@/components/auth/auth-shell";
import { NewAccountForm } from "@/components/auth/new-account-form";

/** First run: the middleware sends every visitor here until the first account exists. */
export default function SetupPage() {
  const router = useRouter();
  const t = useTranslations("auth");

  return (
    <AuthShell view="form" title={t("setupTitle")} subtitle={t("setupDescription")}>
      <NewAccountForm
        form="setup"
        submitLabel={t("setupSubmit")}
        loadingLabel={t("settingUp")}
        onCreate={async (values) => {
          await setupAdmin(values);
          router.push("/");
          router.refresh();
        }}
      />
    </AuthShell>
  );
}
