import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Manifesto do PWA (`public/manifest.webmanifest`): ele define como o app
 * instalado se comporta no celular/tablet, então os campos que afetam a
 * abertura do app ficam cobertos aqui.
 */

interface Manifest {
  name?: string;
  short_name?: string;
  start_url?: string;
  scope?: string;
  id?: string;
  display?: string;
  orientation?: string;
  icons?: Array<{ src?: string; sizes?: string; type?: string; purpose?: string }>;
}

function readManifest(): Manifest {
  const path = fileURLToPath(
    new URL("../../public/manifest.webmanifest", import.meta.url),
  );
  return JSON.parse(readFileSync(path, "utf8")) as Manifest;
}

describe("manifest.webmanifest", () => {
  it("não trava a orientação (regressão: app abria deitado no celular)", () => {
    expect(readManifest().orientation).toBeUndefined();
  });

  it("abre como app próprio, na raiz do escopo, com identidade estável", () => {
    const manifest = readManifest();
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    // `id` explícito: o Chrome usa esse valor como identidade do app instalado.
    expect(manifest.id).toBe("/");
  });

  it("declara ícone PNG 192 e 512 para o Android criar o WebAPK", () => {
    const icons = readManifest().icons ?? [];
    const sizes = icons
      .filter((icon) => icon.type === "image/png" && icon.purpose !== "maskable")
      .map((icon) => icon.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
  });
});
