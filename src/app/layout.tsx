import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter, Press_Start_2P } from "next/font/google";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import { THEME_BOOTSTRAP_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Fonte principal do app (self-hosted pelo next/font, funciona offline).
// A variável `--font-sans` alimenta o body e o utilitário `font-sans`.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

// Fonte pixel do tema Neon 8-bit (`data-theme="cyber"`): títulos, % do herói
// e marca. Também auto-hospedada pelo next/font.
const pressStart = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pixel",
});

export const metadata: Metadata = {
  title: "FinFam — Controle financeiro residencial",
  description:
    "Dashboard familiar que mostra quanto da renda do mês já foi consumido.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "FinFam",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4f0" },
    { media: "(prefers-color-scheme: dark)", color: "#141210" },
  ],
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${pressStart.variable}`} suppressHydrationWarning>
      <head>
        {/* Aplica a classe dark antes do primeiro paint (sem flash de tema). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body className="bg-canvas text-foreground">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
