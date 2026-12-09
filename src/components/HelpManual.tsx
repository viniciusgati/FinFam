/* eslint-disable @next/next/no-img-element -- prints locais servidos pelo próprio app em /docs/screens/, sem otimizador/CDN. */
import { GLOSSARY, glossaryHref } from "@/lib/glossary";
import {
  HELP_GETTING_STARTED,
  HELP_GETTING_STARTED_TITLE,
  HELP_GLOSSARY_ID,
  HELP_GLOSSARY_TITLE,
  HELP_INDEX_ID,
  HELP_INDEX_TITLE,
  HELP_LABELS,
  HELP_SECTIONS,
  HELP_TITLE,
  helpSectionAnchor,
} from "@/lib/help";

const linkClass =
  "rounded-md text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

/**
 * Manual de uso do FinFam (`/ajuda`): índice, 11 seções de tela, prints e o
 * glossário preservado. Server component puro — sem hooks, estado ou relógio;
 * o conteúdo vem de `src/lib/help.ts` e `src/lib/glossary.ts`.
 *
 * As imagens usam `<img>` de propósito: os prints são arquivos locais em
 * `public/docs/screens/`, servidos pelo caminho autenticado do app. O
 * `next/image` adicionaria um otimizador/CDN que o requisito proíbe.
 */
export default function HelpManual() {
  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-foreground">{HELP_TITLE}</h1>
        <p className="text-foreground-muted">
          Este é o manual de uso do FinFam: o que cada tela faz, como navegar e
          quais são os estados de cada fluxo. Os prints usam os dados de
          exemplo do seed — os números da sua família serão diferentes.
        </p>
      </header>

      <section
        id="antes-de-comecar"
        aria-labelledby="antes-de-comecar-titulo"
        className="scroll-mt-24 space-y-4 rounded-2xl border border-border bg-surface p-6"
      >
        <h2
          id="antes-de-comecar-titulo"
          className="text-xl font-bold text-foreground"
        >
          {HELP_GETTING_STARTED_TITLE}
        </h2>
        <dl className="space-y-4">
          {HELP_GETTING_STARTED.map((item) => (
            <div key={item.label} className="space-y-1">
              <dt className="font-semibold text-foreground">{item.label}</dt>
              <dd className="text-foreground-muted">{item.description}</dd>
            </div>
          ))}
        </dl>
      </section>

      <nav
        id={HELP_INDEX_ID}
        aria-label={HELP_INDEX_TITLE}
        className="scroll-mt-24 space-y-3"
      >
        <h2 className="text-xl font-bold text-foreground">
          {HELP_INDEX_TITLE}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {HELP_SECTIONS.map((section) => (
            <li key={section.id}>
              <a
                href={`#${helpSectionAnchor(section.id)}`}
                className={`inline-flex rounded-full border border-border bg-surface px-3 py-1 text-sm text-foreground-muted hover:text-foreground ${linkClass}`}
              >
                {section.title}
              </a>
            </li>
          ))}
          <li>
            <a
              href={`#${HELP_GLOSSARY_ID}`}
              className={`inline-flex rounded-full border border-border bg-surface px-3 py-1 text-sm text-foreground-muted hover:text-foreground ${linkClass}`}
            >
              {HELP_GLOSSARY_TITLE}
            </a>
          </li>
        </ul>
      </nav>

      <div className="space-y-10">
        {HELP_SECTIONS.map((section) => {
          const anchor = helpSectionAnchor(section.id);
          const headingId = `${anchor}-titulo`;
          return (
            <section
              key={section.id}
              id={anchor}
              aria-labelledby={headingId}
              className="scroll-mt-24 space-y-4 rounded-2xl border border-border bg-surface p-6"
            >
              <h2 id={headingId} className="text-xl font-bold text-foreground">
                {section.title}
              </h2>

              <div className="space-y-1">
                <h3 className="font-semibold text-foreground">
                  {HELP_LABELS.purpose}
                </h3>
                <p className="text-foreground-muted">{section.purpose}</p>
              </div>

              <div className="space-y-1">
                <h3 className="font-semibold text-foreground">
                  {HELP_LABELS.access}
                </h3>
                <p className="text-foreground-muted">
                  <span className="font-medium text-foreground">
                    {HELP_LABELS.route}:{" "}
                  </span>
                  <code>{section.route}</code>
                </p>
                <p className="text-foreground-muted">{section.access}</p>
              </div>

              <div className="space-y-1">
                <h3 className="font-semibold text-foreground">
                  {HELP_LABELS.steps}
                </h3>
                <ol className="list-decimal space-y-1 pl-5 text-foreground-muted">
                  {section.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-foreground">
                  {HELP_LABELS.fields}
                </h3>
                <dl className="space-y-2">
                  {section.fields.map((field) => (
                    <div key={field.label}>
                      <dt className="font-medium text-foreground">
                        {field.label}
                      </dt>
                      <dd className="text-foreground-muted">
                        {field.description}
                      </dd>
                    </div>
                  ))}
                </dl>
                <ul className="list-disc space-y-1 pl-5 text-foreground-muted">
                  {section.actions.map((action) => (
                    <li key={action.label}>
                      <span className="font-medium text-foreground">
                        {action.label}:
                      </span>{" "}
                      {action.description}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-foreground">
                  {HELP_LABELS.states}
                </h3>
                <h4 className="text-sm font-semibold text-foreground">
                  {HELP_LABELS.empty}
                </h4>
                <ul className="list-disc space-y-1 pl-5 text-foreground-muted">
                  {section.emptyStates.map((state) => (
                    <li key={state}>{state}</li>
                  ))}
                </ul>
                <h4 className="text-sm font-semibold text-foreground">
                  {HELP_LABELS.error}
                </h4>
                <ul className="list-disc space-y-1 pl-5 text-foreground-muted">
                  {section.errorStates.map((state) => (
                    <li key={state}>{state}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1">
                <h3 className="font-semibold text-foreground">
                  {HELP_LABELS.tip}
                </h3>
                <p className="text-foreground-muted">{section.tip}</p>
              </div>

              <div className="space-y-4">
                {section.screenshots.map((shot) => (
                  <figure key={shot.src} className="space-y-2">
                    <img
                      src={shot.src}
                      alt={shot.alt}
                      width={shot.width}
                      height={shot.height}
                      loading="lazy"
                      decoding="async"
                      className="h-auto w-full rounded-xl border border-border"
                    />
                    <figcaption className="text-sm text-foreground-muted">
                      {shot.caption ?? shot.alt}
                    </figcaption>
                  </figure>
                ))}
              </div>

              <a href={`#${HELP_INDEX_ID}`} className={`text-sm ${linkClass}`}>
                {HELP_LABELS.backToIndex}
              </a>
            </section>
          );
        })}
      </div>

      <section
        id={HELP_GLOSSARY_ID}
        aria-labelledby={`${HELP_GLOSSARY_ID}-titulo`}
        className="scroll-mt-24 space-y-4"
      >
        <h2
          id={`${HELP_GLOSSARY_ID}-titulo`}
          className="text-xl font-bold text-foreground"
        >
          {HELP_GLOSSARY_TITLE}
        </h2>
        <p className="text-foreground-muted">
          Glossário dos conceitos usados no FinFam. Toque em um termo para ver a
          definição e um exemplo.
        </p>

        <nav aria-label="Índice do glossário">
          <ul className="flex flex-wrap gap-2">
            {GLOSSARY.map((term) => (
              <li key={term.id}>
                <a
                  href={`#${term.id}`}
                  className={`inline-flex rounded-full border border-border bg-surface px-3 py-1 text-sm text-foreground-muted hover:text-foreground ${linkClass}`}
                >
                  {term.term}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-col gap-8">
          {GLOSSARY.map((term) => (
            <section
              key={term.id}
              id={term.id}
              aria-labelledby={`${term.id}-titulo`}
              className="scroll-mt-24 space-y-2"
            >
              <h3
                id={`${term.id}-titulo`}
                className="text-lg font-semibold text-foreground"
              >
                {term.term}
              </h3>
              <p className="text-foreground-muted">{term.definition}</p>
              <p className="text-sm text-foreground-muted">
                <span className="font-medium text-foreground">Exemplo: </span>
                {term.example}
              </p>
              <a href={glossaryHref(term.id)} className={`text-sm ${linkClass}`}>
                Link direto para este termo
              </a>
            </section>
          ))}
        </div>

        <a href={`#${HELP_INDEX_ID}`} className={`text-sm ${linkClass}`}>
          {HELP_LABELS.backToIndex}
        </a>
      </section>
    </div>
  );
}
