export type NavIconName =
  | "dashboard"
  | "entradas"
  | "saidas"
  | "gastos"
  | "compras"
  | "cartoes"
  | "historico"
  | "configuracoes"
  | "ajuda";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIconName;
}

export interface MobileTab {
  href: string;
  label: string;
  icon: NavIconName;
}

/**
 * Atalhos fixos da barra inferior no celular (o restante fica no menu "Mais").
 * Rótulos curtos por causa do espaço da barra; os rótulos completos continuam
 * na navegação principal (`NAV_ITEMS`).
 */
export const MOBILE_TABS: MobileTab[] = [
  { href: "/", label: "Início", icon: "dashboard" },
  { href: "/gastos", label: "Gastos", icon: "gastos" },
  { href: "/entradas", label: "Entradas", icon: "entradas" },
  { href: "/cartoes", label: "Cartões", icon: "cartoes" },
];

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/entradas", label: "Entradas", icon: "entradas" },
  { href: "/saidas", label: "Saídas fixas", icon: "saidas" },
  { href: "/gastos", label: "Gastos avulsos", icon: "gastos" },
  { href: "/compras", label: "Lista de compras", icon: "compras" },
  { href: "/cartoes", label: "Cartões", icon: "cartoes" },
  { href: "/historico", label: "Histórico", icon: "historico" },
  { href: "/configuracoes", label: "Configurações", icon: "configuracoes" },
  { href: "/ajuda", label: "Ajuda", icon: "ajuda" },
];

/**
 * Indica se `href` é a rota ativa para o `pathname` atual.
 *
 * A rota raiz (`/`) exige correspondência exata; as demais casam também com
 * subrotas (ex.: `/entradas/123` mantém "Entradas" ativo).
 */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
