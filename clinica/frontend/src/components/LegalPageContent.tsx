import type { ReactNode } from 'react';

export type LegalDocument = {
  title: string;
  intro: string;
  updated: string;
  sections: { id: string; title: string; content: ReactNode }[];
};

export function LegalPageContent({ document }: { document: LegalDocument }) {
  const updateLabel = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(document.updated));

  return (
    <div className="bg-white">
      <article data-legal-document className="mx-auto w-full max-w-5xl px-6 py-10 md:px-8 md:py-14">
        <header className="border border-border bg-background p-6 md:p-8">
          <p className="text-xs font-medium uppercase tracking-[0.22em] text-gold-deep">Informação legal</p>
          <h1 className="mt-3 text-3xl font-semibold text-[#93714B] md:text-4xl">{document.title}</h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-muted-foreground md:text-base">{document.intro}</p>
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Última atualização <time dateTime={document.updated}>{updateLabel}</time>
          </p>
        </header>

        <section className="mt-8 border border-border p-6 md:p-8">
          <h2 id="legal-index" className="text-lg font-semibold">Índice</h2>
          <nav aria-labelledby="legal-index" className="mt-4">
            <ol className="grid gap-2 md:grid-cols-2">
              {document.sections.map((section, index) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="block h-full border border-border px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-background hover:text-gold-deep">
                    {index + 1}. {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </section>

        <div className="mt-8 space-y-6">
          {document.sections.map(section => (
            <section key={section.id} id={section.id} tabIndex={-1} aria-labelledby={`${section.id}-title`} className="scroll-mt-4 border border-border p-6 md:p-8">
              <h2 id={`${section.id}-title`} className="text-xl font-semibold">{section.title}</h2>
              <div className="mt-4 space-y-3 text-sm leading-7 text-muted-foreground md:text-base">
                {section.content}
              </div>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
