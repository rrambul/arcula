"use client";

import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Toaster as SonnerToaster } from "sonner";

type SonnerTheme = "light" | "dark" | "system";

function isSonnerTheme(value: string | undefined): value is SonnerTheme {
  return value === "light" || value === "dark" || value === "system";
}

export function Toaster() {
  const { theme } = useTheme();
  // On the chat the composer and its send button sit at the bottom right,
  // where a toast would cover them right after the user confirmed something.
  const onChat = usePathname().startsWith("/chat");

  return (
    <SonnerToaster
      position={onChat ? "top-center" : "bottom-right"}
      richColors
      closeButton
      theme={isSonnerTheme(theme) ? theme : "system"}
      toastOptions={{ duration: 4000 }}
    />
  );
}
