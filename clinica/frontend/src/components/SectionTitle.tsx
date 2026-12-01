/** Título de secção no esquema do site da Sofia: linha leve por cima e título grande por baixo. */
export function SectionTitle({ overline, id, children, showDivider = true, as:Heading = 'h2' }: { as?: 'h1' | 'h2'; overline?: string; id?: string; children: React.ReactNode; showDivider?: boolean }) {
  return (
    <div className="mb-10 text-center md:mb-14">
      {overline && <p className="mb-2 text-lg font-light">{overline}</p>}
      <Heading id={id} className="text-3xl font-semibold uppercase tracking-wide md:text-4xl">
        {children}
      </Heading>
      {showDivider && <div className="mx-auto mt-5 h-0.5 w-12 bg-gold" aria-hidden="true" />}
    </div>
  );
}
