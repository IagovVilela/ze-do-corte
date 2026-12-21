import type { Metadata } from "next";
import { Archivo, IBM_Plex_Mono } from "next/font/google";

import { VagaPerdidaLanding } from "@/components/vaga-perdida-landing";

const display = Archivo({
  subsets: ["latin"],
  variable: "--font-vp-display",
  display: "swap",
  axes: ["wdth"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-vp-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vaga Perdida — guia para donos de barbearia | BARBERNEGON",
  description:
    "Guia prático de 27 páginas para parar de perder horário vazio na barbearia: diagnóstico, os 5 vazamentos da agenda, mensagens prontas e plano de 7 dias.",
  robots: { index: false, follow: false },
};

export default function VagaPerdidaPage() {
  return (
    <VagaPerdidaLanding
      className={`${display.variable} ${mono.variable}`}
    />
  );
}
