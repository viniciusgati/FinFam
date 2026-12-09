import type { Metadata } from "next";
import HelpManual from "@/components/HelpManual";

export const metadata: Metadata = { title: "Ajuda — FinFam" };

export default function AjudaPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10">
      <HelpManual />
    </div>
  );
}
