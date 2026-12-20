"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconCopy as Copy } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * A one-time link in a read-only field with a Copy button. The clipboard API
 * exists only on HTTPS or localhost, and a self-hosted install is often plain
 * HTTP on the home network: there the text is selected for the user to copy.
 */
export function CopyLinkField({ id, url }: { id: string; url: string }) {
  const t = useTranslations("admin");
  const inputRef = useRef<HTMLInputElement>(null);

  function selectLink() {
    inputRef.current?.focus();
    inputRef.current?.select();
  }

  async function handleCopy() {
    try {
      // Undefined outside a secure context, whatever the types say.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- see above
      if (!navigator.clipboard) throw new Error("No clipboard");
      await navigator.clipboard.writeText(url);
      toast.success(t("copied"));
    } catch {
      selectLink();
      toast.error(t("copyFailed"));
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t("link")}</Label>
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          id={id}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="font-mono text-xs"
        />
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          onClick={() => void handleCopy()}
        >
          <Copy aria-hidden className="mr-2 h-4 w-4" />
          {t("copy")}
        </Button>
      </div>
    </div>
  );
}
