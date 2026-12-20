import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

type AuthTitleKey = "metaSignIn" | "metaSignUp" | "metaReset" | "metaUpdate" | "metaSetup";

/**
 * `generateMetadata` for an auth route. The pages are client components and
 * cannot export metadata, so each route has a pass-through layout that does.
 * The root layout's template turns "Entrar" into "Entrar · Arcula".
 */
export function authMetadata(key: AuthTitleKey): () => Promise<Metadata> {
  return async () => {
    const t = await getTranslations("auth");
    return { title: t(key) };
  };
}
