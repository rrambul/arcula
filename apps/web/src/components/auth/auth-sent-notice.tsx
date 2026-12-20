/**
 * What an auth page shows once it has sent an e-mail (reset link, sign-up
 * confirmation): a hint for when it does not arrive, then the actions. The
 * page heading above says what happened (AuthShell moves focus to it); this box
 * adds no heading of its own.
 */
export function AuthSentNotice({ hint, children }: { hint: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4 rounded-xl border border-border p-4">
      <p role="status" className="text-sm text-muted-foreground">
        {hint}
      </p>
      <div className="space-y-2">{children}</div>
    </div>
  );
}
