/**
 * Centered title + subtitle that opens a landing section. Only the sections
 * the header nav links to carry an eyebrow, so a visitor who jumped there sees
 * the nav word they clicked.
 */
export function LandingSectionHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && (
        <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-primary">{eyebrow}</p>
      )}
      <h2 className="font-display text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h2>
      <p className="mt-3 text-pretty text-muted-foreground">{subtitle}</p>
    </div>
  );
}
