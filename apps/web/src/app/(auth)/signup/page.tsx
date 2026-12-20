"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { signUp } from "@/lib/auth/auth-api";
import { useAuthStatus } from "@/lib/auth/use-auth-status";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthFooter } from "@/components/auth/auth-footer";
import { NewAccountForm } from "@/components/auth/new-account-form";

export default function SignupPage() {
  const router = useRouter();
  const t = useTranslations("auth");
  // /invite/<token> forwards here with the token, so the link works signed out.
  const inviteToken = useSearchParams().get("invite") ?? undefined;
  const status = useAuthStatus();

  const footer = <AuthFooter prompt={t("alreadyHaveAccount")} href="/login" label={t("signIn")} />;

  // Without an invite, sign-up is only for installs whose admin opened it.
  if (!inviteToken && status.data && !status.data.signupOpen) {
    return (
      <AuthShell
        view="invite-only"
        title={t("inviteOnlyTitle")}
        subtitle={t("inviteOnlyDescription")}
        footer={footer}
      >
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">{t("backToSignIn")}</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      view="form"
      title={t("createAccount")}
      subtitle={inviteToken ? t("invitedDescription") : t("createAccountDescription")}
      footer={footer}
    >
      <NewAccountForm
        form="signup"
        submitLabel={t("createAccount")}
        loadingLabel={t("creatingAccount")}
        onCreate={async (values) => {
          await signUp({
            displayName: values.displayName,
            email: values.email,
            password: values.password,
            inviteToken,
          });
          router.push("/");
          router.refresh();
        }}
      />
    </AuthShell>
  );
}
