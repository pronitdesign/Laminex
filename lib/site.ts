import type { Stop } from "./timeline";

/** Links externos. Enquanto estiverem vazios, os itens aparecem no site mas não navegam. */
export const LINKS = {
  buy: "",
  faq: "",
  support: "",
  returns: "",
  about: "",
  instagram: "",
  privacy: "",
};

export const NAV: { label: string; stop: Stop }[] = [
  { label: "Visão geral", stop: "overview" },
  { label: "Engenharia", stop: "engineering" },
  { label: "Design", stop: "design" },
];

export const CARDS = [
  {
    track: "blades",
    number: "01",
    title: "Cinco lâminas em paralelo",
    text: "Aço inoxidável para um corte rente e por igual.",
  },
  {
    track: "strip",
    number: "02",
    title: "Desliza sem puxar",
    text: "A fita lubrificante facilita o caminho na pele.",
  },
  {
    track: "pivot",
    number: "03",
    title: "Acompanha o rosto",
    text: "A cabeça se ajusta no queixo, no pescoço e na mandíbula.",
  },
] as const;

export const CALLOUTS = [
  { track: "joint", label: "Articulação de precisão", from: 20.2, to: 21.6 },
  { track: "body", label: "Corpo em alumínio anodizado", from: 21.8, to: 23.1 },
  { track: "grip", label: "Empunhadura microtexturizada", from: 23.3, to: 24.7 },
  { track: "finish", label: "Acabamento preto e vinho", from: 24.9, to: 26.2 },
] as const;
