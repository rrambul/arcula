/** Right-aligned action row that reads as a card footer. */
export function SettingsCardActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-6 flex flex-col border-t border-border pt-4 sm:flex-row sm:justify-end">
      {children}
    </div>
  );
}
