"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { IconUpload as Upload, IconCircleCheckFilled } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/**
 * The file picker: a drop zone that also opens the system picker on click or
 * Enter. `onFile` answers whether it took the file; a refused pick is cleared
 * so the same file can be picked again after the user fixes it.
 */
export function ImportFileDrop({
  fileName,
  maxMb,
  onFile,
}: {
  fileName: string;
  maxMb: number;
  onFile: (file: File) => boolean;
}) {
  const t = useTranslations("import");
  const [dragging, setDragging] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file && !onFile(file)) e.target.value = "";
  }

  function handleDrop(e: React.DragEvent<HTMLLabelElement>) {
    // Without this the browser opens the dropped file and leaves the app.
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  }

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        "flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-6 py-10 text-center transition-colors hover:border-primary/40 hover:bg-primary/5",
        // The input is visually hidden, so its keyboard focus shows on the zone.
        "has-[:focus-visible]:border-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
        dragging && "border-primary bg-primary/5",
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Upload className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="text-sm font-medium">{t("chooseFile")}</span>
      <span className="text-xs text-muted-foreground">{t("fileHint", { max: maxMb })}</span>
      {fileName && (
        <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <IconCircleCheckFilled className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          {t("selectedFile", { name: fileName })}
        </span>
      )}
      <input type="file" accept=".csv,text/csv" onChange={handleChange} className="sr-only" />
    </label>
  );
}
