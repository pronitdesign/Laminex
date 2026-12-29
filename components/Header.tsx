"use client";

import { useEffect, useState } from "react";
import { NAV } from "@/lib/site";
import type { Stop } from "@/lib/timeline";
import { ArrowOut } from "./ui";
import Wordmark from "./Wordmark";

export default function Header({ go }: { go: (stop: Stop) => void }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const visit = (stop: Stop) => {
    setOpen(false);
    go(stop);
  };

  return (
    <header className="header" data-header data-open={open || undefined}>
      <button className="header-logo" onClick={() => visit("overview")} aria-label="Laminex, voltar ao início">
        <Wordmark id="logo-header" />
      </button>
      <nav id="menu" className="header-nav" aria-label="Principal">
        {NAV.map((item) => (
          <button key={item.stop} data-nav={item.stop} onClick={() => visit(item.stop)}>
            {item.label}
          </button>
        ))}
      </nav>
      <div className="header-actions">
        <button className="pill pill-small" onClick={() => visit("buy")}>
          Comprar agora <ArrowOut />
        </button>
        <button className="menu-toggle" aria-label="Menu" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}
