"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { isActivePath, MOBILE_TABS, NAV_ITEMS } from "@/lib/navigation";
import { readNavExpanded, writeNavExpanded } from "@/lib/nav-collapse";
import BrandMark from "@/components/BrandMark";
import InstallAppButton from "@/components/InstallAppButton";
import { CollapseIcon, MenuIcon, NAV_ICONS, NAV_ICONS_FILLED } from "@/components/NavIcons";
interface AppNavProps {
  footer?: ReactNode;
  /** Sair (botão compacto) exibido apenas no trilho colapsado (≥768px). */
  railFooter?: ReactNode;
  /** Estado inicial do trilho (≥768px). Padrão de produção: expandido. */
  initialExpanded?: boolean;
}

/**
 * Navegação do app.
 *
 * - Celular (<768px): barra inferior fixa com os 4 atalhos de
 *   `MOBILE_TABS` + botão "Mais", que abre o menu completo em tela cheia
 *   (`#app-menu`; fecha com Escape ou no botão Fechar).
 * - Tablet/desktop (≥768px): rail lateral sticky, recolhível, com
 *   preferência persistida (`nav-collapse`).
 */
export default function AppNav({
  footer,
  railFooter,
  initialExpanded = true,
}: AppNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(initialExpanded);

  // Preferência persistida é aplicada só após a hidratação: o primeiro paint
  // é idêntico entre servidor e cliente (sem mismatch).
  useEffect(() => {
    setExpanded(readNavExpanded());
  }, []);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  // Escolher um item fecha o menu: o clique navega e o menu completo do
  // celular não pode cobrir a nova página. Vale para qualquer mudança de
  // rota enquanto ele está aberto (inclui voltar/avançar do navegador).
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function toggleExpanded() {
    const next = !expanded;
    setExpanded(next);
    writeNavExpanded(next);
  }

  const collapseLabel = expanded ? "Recolher menu" : "Expandir menu";

  return (
    <>
      {/* Topbar do celular: marca + instalação do PWA. O menu abre na barra
          inferior (botão "Mais"); o aviso automático do Chrome não reaparece
          após desinstalar, então o app oferece o diálogo explicitamente. */}
      <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-3 md:hidden">
        <span className="pixel flex items-center gap-2 text-lg font-bold text-foreground">
          <BrandMark size={24} />
          FinFam
        </span>
        <InstallAppButton className="px-2.5 py-1.5" />
      </div>

      {/* Barra inferior do celular: atalhos fixos + "Mais" abre o menu completo. */}
      <nav
        aria-label="Atalhos"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="flex">
          {MOBILE_TABS.map((tab) => {
            const active = isActivePath(pathname, tab.href);
            return (
              <li key={tab.href} className="flex-1">
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                    active
                      ? "text-primary dark:text-primary-hover"
                      : "text-subtle hover:text-foreground"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200 ${
                      active ? "bg-primary/15" : ""
                    }`}
                  >
                    {active ? NAV_ICONS_FILLED[tab.icon] : NAV_ICONS[tab.icon]}
                  </span>
                  {tab.label}
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              aria-controls="app-menu"
              className="flex w-full flex-col items-center gap-1 px-1 pb-2 pt-3 text-[11px] font-medium text-subtle transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              <span aria-hidden="true" className="flex items-center justify-center">
                <MenuIcon className="h-5 w-5" />
              </span>
              <span className="sr-only">Abrir menu</span>
              Mais
            </button>
          </li>
        </ul>
      </nav>

      <nav
        id="app-menu"
        aria-label="Navegação principal"
        className={`${
          open
            ? "fixed inset-0 z-50 flex flex-col overflow-y-auto bg-canvas p-4"
            : "hidden"
        } md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:flex-col md:overflow-y-auto md:border-r md:border-border md:bg-surface md:p-2 ${
          expanded ? "md:w-64 md:p-4" : "md:w-16"
        }`}
      >
        <header className="flex items-center justify-between gap-4 md:mb-2 md:px-3">
          <span className="pixel flex items-center gap-2 text-lg font-bold text-foreground">
            <BrandMark size={24} />
            <span className={expanded ? undefined : "md:hidden"}>FinFam</span>
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg border border-border-strong px-3 py-1.5 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:hidden"
          >
            Fechar menu
          </button>
        </header>

        <button
          type="button"
          onClick={toggleExpanded}
          aria-expanded={expanded}
          aria-controls="app-menu"
          title={collapseLabel}
          className={`mb-2 hidden items-center gap-2 rounded-lg border border-border-strong px-3 py-2 text-sm font-medium text-foreground-muted transition hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex ${
            expanded ? "" : "md:justify-center md:px-0"
          }`}
        >
          <CollapseIcon
            className={`h-5 w-5 shrink-0 transition-transform ${
              expanded ? "" : "rotate-180"
            }`}
          />
          <span className="sr-only">{collapseLabel}</span>
        </button>

        <ul className="flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  title={item.label}
                  className={`flex items-center gap-3 rounded-lg border-l-4 px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    expanded ? "" : "md:px-0"
                  } ${
                    active
                      ? "border-primary bg-primary/15 font-bold text-primary dark:text-primary-hover"
                      : "border-transparent text-foreground-muted hover:bg-surface-raised hover:text-foreground"
                  } ${expanded ? "" : "md:justify-center md:px-2"}`}
                >
                  <span
                    aria-hidden="true"
                    className="flex shrink-0 items-center justify-center"
                  >
                    {NAV_ICONS[item.icon]}
                  </span>
                  <span className={expanded ? undefined : "md:sr-only"}>
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {footer && (
          <div
            className={`mt-4 border-t border-border pt-4 ${
              expanded ? "" : "md:hidden"
            }`}
          >
            {footer}
          </div>
        )}

        {railFooter && (
          <div
            className={`mt-4 border-t border-border pt-4 ${
              expanded ? "hidden" : "hidden md:block"
            }`}
          >
            {railFooter}
          </div>
        )}
      </nav>
    </>
  );
}
