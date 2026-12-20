/**
 * Two-column shell: the section nav on the left on desktop. Below lg the nav
 * comes first and sticks to the top as a row of chips; it is a direct child of
 * this grid, which is as tall as the content, so it has room to stick.
 */
export function SettingsLayout({
  nav,
  children,
}: {
  nav: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8 xl:gap-10">
      {nav}
      <div className="motion-stagger min-w-0 space-y-6">{children}</div>
    </div>
  );
}
