import Link from "next/link";

/**
 * The line under an auth form ("No account? Create account"). The link is
 * 44px tall, so it is easy to tap even though the text stays small.
 */
export function AuthFooter({
  prompt,
  href,
  label,
}: {
  prompt?: string;
  href: string;
  label: string;
}) {
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-1 text-sm text-muted-foreground">
      {prompt && <span>{prompt}</span>}
      <Link
        href={href}
        className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
      >
        {label}
      </Link>
    </p>
  );
}
