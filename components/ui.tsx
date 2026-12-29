import type { AnchorHTMLAttributes, ReactNode } from "react";
import { LINKS } from "@/lib/site";

/** Título em linhas mascaradas: cada linha sobe de trás de um corte. */
export function Lines({ as: Tag = "h2", lines, className }: { as?: "h1" | "h2" | "p"; lines: string[]; className?: string }) {
  return (
    <Tag className={className}>
      {lines.map((line, i) => (
        <span className="line" key={line}>
          <span className="line-in">{line}{i < lines.length - 1 ? " " : ""}</span>
        </span>
      ))}
    </Tag>
  );
}

export function ArrowOut() {
  return (
    <svg className="arrow arrow-out" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.500 9.500 9.500 2.500M3.500 2.500H9.500V8.500" />
    </svg>
  );
}

export function ArrowDown() {
  return (
    <svg className="arrow arrow-down" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 1.500V10.500M2.500 7 6 10.500 9.500 7" />
    </svg>
  );
}

/** Link externo. Sem endereço configurado, vira um item inerte em vez de um link quebrado. */
export function OutLink({ to, children, ...rest }: { to: keyof typeof LINKS; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const href = LINKS[to];
  return (
    <a {...rest} {...(href ? { href } : { role: "link", "aria-disabled": true })}>
      {children}
    </a>
  );
}

const ICONS = {
  blades: <path d="M5 9.500 27 5.500M5 14 27 10M5 18.500 27 14.500M5 23 27 19M5 27.500 27 23.500" />,
  strip: <path d="M4 10.500h24v5H4zM4 22c4 0 4 3 8 3s4-3 8-3 4 3 8 3M9 10.500v5M14 10.500v5M19 10.500v5M24 10.500v5" />,
  pivot: <path d="M6 9 26 5M16 7v6.500M16 13.500a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM16 21.500V28M5.500 17A11 11 0 0 0 8 25M26.500 17A11 11 0 0 1 24 25" />,
} as const;

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="icon" viewBox="0 0 32 32" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
