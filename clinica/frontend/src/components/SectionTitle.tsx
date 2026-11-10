/** Título de secção no esquema do site da Sofia: linha leve por cima e título grande por baixo. */
export function SectionTitle({ overline, id, children }: { overline: string; id?: string; children: React.ReactNode }) {
  return (
    <div className="mb-10 text-center md:mb-14">
      <p className="mb-2 text-lg font-light">{overline}</p>
      <h2 id={id} className="text-3xl font-semibold uppercase tracking-wide md:text-4xl">
        {children}
      </h2>
      <div className="mx-auto mt-5 h-0.5 w-12 bg-gold" aria-hidden="true" />
    </div>
  );
}
