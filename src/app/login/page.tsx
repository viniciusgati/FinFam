"use client";

import { useState, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import BrandMark from "@/components/BrandMark";
import { fieldClass } from "@/components/ui/field";
import { useRouter } from "next/navigation";

type LoginError = { message: string; kind: "credential" | "config" };

export default function LoginPage() {
  const router = useRouter();
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState<LoginError | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, pass }),
      });

      if (response.ok) {
        router.push("/");
        router.refresh();
        return;
      }

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
      };

      if (data.code === "CONFIG_ERROR") {
        setError({
          message:
            data.error ??
            "Serviço indisponível: falta configurar o FinFam. Avise quem administra o FinFam.",
          kind: "config",
        });
        return;
      }

      setError({
        message: data.error ?? "Não foi possível entrar.",
        kind: "credential",
      });
    } catch {
      setError({
        message: "Erro de conexão. Tente novamente.",
        kind: "credential",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-5 rounded-2xl border border-border bg-surface p-8 shadow-xl"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <BrandMark size={44} />
          <h1 className="text-2xl font-bold text-foreground">FinFam</h1>
          <p className="text-sm text-subtle">Acesso da família</p>
        </div>

        <label className="block space-y-1">
          <span className="text-sm font-medium text-foreground-muted">
            Usuário
          </span>
          <input
            id="login-user"
            name="user"
            type="text"
            value={user}
            onChange={(event) => setUser(event.target.value)}
            autoComplete="username"
            required
            className={fieldClass}
          />
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-medium text-foreground-muted">Senha</span>
          <input
            id="login-pass"
            name="pass"
            type="password"
            value={pass}
            onChange={(event) => setPass(event.target.value)}
            autoComplete="current-password"
            required
            className={fieldClass}
          />
        </label>

        {error &&
          (error.kind === "config" ? (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2 rounded-lg border border-status-warn/30 bg-status-warn/10 px-3 py-2 text-sm text-status-warn"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="mt-0.5 h-4 w-4 flex-shrink-0"
              >
                <path
                  fillRule="evenodd"
                  d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>{error.message}</span>
            </div>
          ) : (
            <p
              role="alert"
              aria-live="polite"
              className="rounded-lg bg-status-danger/10 px-3 py-2 text-sm text-status-danger"
            >
              {error.message}
            </p>
          ))}

        <Button
          type="submit"
          variant="primary"
          disabled={loading}
          className="w-full px-4 py-2 text-base"
        >
          {loading ? "Entrando..." : "Entrar"}
        </Button>
      </form>
    </main>
  );
}
