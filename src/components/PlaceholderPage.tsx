import LinkButton from "@/components/ui/LinkButton";

interface PlaceholderPageProps {
  title: string;
  message?: string;
}

export default function PlaceholderPage({
  title,
  message,
}: PlaceholderPageProps) {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-2xl border border-dashed border-border-strong bg-surface p-8 text-center">
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      <p className="text-foreground-muted">
        {message ??
          "O cadastro desta seção chega em breve. Estamos preparando tudo para você."}
      </p>
      <LinkButton href="/">Ir para o Dashboard</LinkButton>
    </section>
  );
}
