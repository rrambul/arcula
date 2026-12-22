import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/**
 * `generateMetadata` for a signed-in page: its title, from the sidebar's name
 * for it (`nav.*`) unless another namespace is given. The pages are client
 * components and cannot export metadata, so each route has a pass-through
 * layout that does. The root layout's template turns "Transações" into
 * "Transações · Arcula", so each browser tab and history entry says where it is.
 */
export function pageMetadata(key: string, namespace = "nav"): () => Promise<Metadata> {
  return async () => {
    const t = await getTranslations(namespace);
    return { title: t(key) };
  };
}
