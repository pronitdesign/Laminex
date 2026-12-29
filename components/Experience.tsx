"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { choreograph } from "@/lib/choreography";
import { FrameStore } from "@/lib/frame-store";
import { CALLOUTS, CARDS } from "@/lib/site";
import { DURATION, FPS, STOPS, TRACKS, filmRect, progressAt, sample, timeAt, type Stop, type TrackId } from "@/lib/timeline";
import { Cards, DesignCopy, EngineeringCopy, FinalCopy, HeroCopy } from "./Copy";
import Footer from "./Footer";
import Header from "./Header";
import StaticExperience from "./StaticExperience";
import { Lines } from "./ui";
import Wordmark from "./Wordmark";

const hasWebGL = () => {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
};

export default function Experience() {
  const root = useRef<HTMLDivElement>(null);
  const goRef = useRef<(stop: Stop) => void>(() => {});
  const [mode, setMode] = useState<"film" | "static">("film");

  const go = useCallback((stop: Stop) => goRef.current(stop), []);

  // Movimento reduzido (inclusive se mudar com o site aberto) ou sem WebGL: versão estática.
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const pick = () => setMode(query.matches || !hasWebGL() ? "static" : "film");
    pick();
    query.addEventListener("change", pick);
    return () => query.removeEventListener("change", pick);
  }, []);

  useEffect(() => {
    if (mode !== "static") return;
    goRef.current = (stop) => document.getElementById(stop)?.scrollIntoView();
  }, [mode]);

  useEffect(() => {
    if (mode !== "film" || matchMedia("(prefers-reduced-motion: reduce)").matches || !hasWebGL()) return;
    const el = root.current!;
    let disposed = false;
    let cleanup = () => {};

    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!;
    const stage = $("[data-stage]");
    const track = $("[data-track]");
    const canvas = $<HTMLCanvasElement>("canvas");
    const header = $("[data-header]");
    const percent = $("[data-percent]");
    const bar = $("[data-bar]");
    const navs = [...el.querySelectorAll<HTMLElement>("[data-nav]")];
    const pins = [...el.querySelectorAll<HTMLElement>("[data-pin]")];

    // Preloader: o número persegue o carregamento real, nunca passa dele.
    const load = { real: 0, shown: 0 };
    const showLoad = () => {
      percent.textContent = String(Math.round(load.shown * 100));
      bar.style.transform = `scaleX(${load.shown})`;
    };

    const small = matchMedia("(max-width: 820px)").matches && Math.min(screen.width, screen.height) < 820;
    const store = new FrameStore(small ? "mobile" : "desktop", small ? 26 : 40, (p) => {
      load.real = p;
      gsap.to(load, { shown: p, duration: 0.6, ease: "power2.out", overwrite: true, onUpdate: showLoad });
    });

    // Import sob demanda: o Three.js não atrasa a primeira pintura do preloader.
    const begin = async () => {
      const [{ Film }] = await Promise.all([import("@/lib/film"), store.start(), document.fonts.ready]);
      if (disposed) return;

      const film = new Film(canvas, store);
      const lenis = new Lenis({ lerp: 0.1, stopInertiaOnNavigate: true });
      lenis.stop();

      let vw = 0;
      let vh = 0;
      let tl = choreograph(el, false);
      let portrait = false;
      const resize = () => {
        vw = stage.clientWidth;
        vh = stage.clientHeight;
        film.resize(vw, vh);
        if (vw < vh !== portrait) {
          portrait = !portrait;
          const at = tl.time();
          tl.revert();
          tl = choreograph(el, portrait);
          tl.time(at);
        }
      };
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(stage);

      let visible = true;
      const trigger = ScrollTrigger.create({
        trigger: track,
        start: "top top",
        end: "bottom bottom",
      });
      const gate = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
      gate.observe(stage);
      lenis.on("scroll", ScrollTrigger.update);

      const pointer = { x: 0, y: 0, light: 0 };
      const aim = { x: 0, y: 0, light: 0 };
      const move = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        aim.x = e.clientX;
        aim.y = e.clientY;
        if (!aim.light) [pointer.x, pointer.y] = [aim.x, aim.y];
        aim.light = 0.55;
      };
      const rest = () => (aim.light = 0);
      window.addEventListener("pointermove", move, { passive: true });
      document.documentElement.addEventListener("pointerleave", rest);

      // Na roda e no trackpad o Lenis já suaviza; somar outra inércia aqui deixaria o vídeo atrasado.
      // No toque o scroll é nativo, então a suavização fica por conta deste relógio.
      const follow = matchMedia("(pointer: coarse)").matches ? 14 : 45;
      let now = 0;
      let settle = 1;
      const tick = (time: number, delta: number) => {
        lenis.raf(time * 1000);
        const dt = Math.min(delta, 50) / 1000;
        // Posição fracionária do Lenis: scrollY arredonda para pixels inteiros e faz o vídeo tremer devagar.
        const progress = gsap.utils.clamp(0, 1, (lenis.animatedScroll - trigger.start) / (trigger.end - trigger.start));
        const target = timeAt(progress);
        const before = now;
        now += (target - now) * (1 - Math.exp(-dt * follow));
        if (Math.abs(target - now) < 0.0015) now = target;

        const frame = now * FPS;
        const velocity = frame - before * FPS;
        store.seek(frame, velocity);

        // Parado, a imagem assenta no frame inteiro mais próximo e fica 100% nítida.
        const still = Math.abs(velocity) < 0.004;
        settle += ((still ? 1 : 0) - settle) * (1 - Math.exp(-dt * (still ? 4 : 14)));
        const shown = frame + (Math.round(frame) - frame) * settle;

        const k = 1 - Math.exp(-dt * 6);
        pointer.x += (aim.x - pointer.x) * k;
        pointer.y += (aim.y - pointer.y) * k;
        pointer.light += (aim.light - pointer.light) * k;

        // Fundo no menu: sobre o estúdio branco e quando o conteúdo final passa por trás.
        header.toggleAttribute("data-solid", (now > 19.4 && now < 21.8) || lenis.animatedScroll > trigger.end + 8);

        if (!visible) return;
        const rect = filmRect(vw, vh, now);
        film.render(shown, time, rect, pointer, velocity);
        if (now !== before || tl.time() !== now) tl.time(now);
        for (const pin of pins) {
          const [x, y] = sample(TRACKS[pin.dataset.pin as TrackId], now);
          pin.style.translate = `${rect.x + x * rect.w}px ${rect.y + y * rect.h}px`;
        }

        const p = progress * 3;
        navs.forEach((nav, i) => {
          nav.style.setProperty("--fill", String(gsap.utils.clamp(0, 1, p - i)));
          nav.toggleAttribute("data-active", i === Math.min(2, Math.floor(p)));
        });
      };
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      goRef.current = (stop) => {
        const top = track.offsetTop;
        const y = top + progressAt(STOPS[stop]) * (track.offsetHeight - vh);
        const distance = Math.abs(y - window.scrollY) / (track.offsetHeight - vh);
        lenis.scrollTo(y, {
          duration: 1.6 + distance * 3.4,
          easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
        });
      };

      const mark = $("[data-footer-mark]");
      const footerMark = gsap.fromTo(
        mark,
        { yPercent: 38, opacity: 0 },
        { yPercent: 0, opacity: 1, ease: "none", scrollTrigger: { trigger: mark, start: "top bottom", end: "bottom bottom", scrub: true } },
      );

      const intro = gsap
        .timeline({ delay: 0.45 })
        .to("[data-load]", { opacity: 0, duration: 0.4, ease: "power1.out" })
        .to("[data-load-mark]", { scale: 1.12, duration: 1.3, ease: "power2.inOut" }, "<")
        .to("[data-load-mark]", { opacity: 0, duration: 0.6, ease: "power1.in" }, "<0.6")
        .to(".preloader", { autoAlpha: 0, duration: 0.7 }, "<0.3")
        .to(film, { reveal: 1, duration: 1.8, ease: "power2.inOut" }, "<")
        .to(header, { opacity: 1, y: 0, duration: 0.9, ease: "power3.out" }, "<0.5")
        .add(() => {
          document.documentElement.removeAttribute("data-loading");
          lenis.start();
          ScrollTrigger.refresh();
        }, "<")
        .fromTo('[data-block="hero"] .line-in', { yPercent: 110, y: 0 }, { yPercent: 0, y: 0, duration: 1.3, stagger: 0.11, ease: "expo.out" }, "<0.1")
        .to('[data-block="hero"] [data-intro]', { opacity: 1, y: 0, duration: 1, stagger: 0.12, ease: "power3.out" }, "<0.25")
        .to("[data-hint] > *", { opacity: 1, duration: 1 }, "<0.6");

      cleanup = () => {
        intro.kill();
        footerMark.scrollTrigger?.kill();
        footerMark.kill();
        gsap.ticker.remove(tick);
        trigger.kill();
        observer.disconnect();
        gate.disconnect();
        window.removeEventListener("pointermove", move);
        document.documentElement.removeEventListener("pointerleave", rest);
        tl.revert();
        lenis.destroy();
        film.dispose();
      };
    };

    document.documentElement.setAttribute("data-loading", "");
    begin().catch((error) => {
      console.error(error);
      if (!disposed) setMode("static");
    });

    return () => {
      disposed = true;
      gsap.killTweensOf(load);
      cleanup();
      store.dispose();
      document.documentElement.removeAttribute("data-loading");
    };
  }, [mode]);

  if (mode === "static") {
    return (
      <div className="is-static">
        <Header go={go} />
        <StaticExperience go={go} />
        <Footer go={go} />
      </div>
    );
  }

  return (
    <div ref={root}>
      <div className="preloader" role="status" aria-label="Carregando">
        <div className="preloader-mark" data-load-mark>
          <Wordmark id="logo-load" />
        </div>
        <div className="preloader-bar" data-load><span data-bar /></div>
        <p className="preloader-percent" data-load aria-hidden="true"><span data-percent>0</span>%</p>
      </div>

      <Header go={go} />

      <main>
        <div className="track" data-track>
          <div className="stage" data-stage>
            <canvas aria-hidden="true" />
            <div className="scrim scrim-top" />
            <div className="scrim scrim-left" data-scrim="left" />
            <div className="scrim scrim-right" data-scrim="right" />
            <div className="scrim scrim-bottom" data-scrim="bottom" />
            <div className="scrim scrim-floor" data-scrim="floor" />

            <section className="block block-hero" data-block="hero"><HeroCopy go={go} /></section>
            <div className="hint" data-hint aria-hidden="true"><i /></div>

            <div className="block block-beat-design" data-block="beat-design">
              <Lines as="p" className="title-beat" lines={["Bonita parada.", "Melhor em uso."]} />
            </div>
            <div className="block block-beat-engineering" data-block="beat-engineering">
              <Lines as="p" className="title-beat" lines={["Cada peça", "tem um motivo."]} />
            </div>

            <section className="block block-engineering" data-block="engineering"><EngineeringCopy /></section>
            {CARDS.map((c) => (
              <div className="pin" data-pin={c.track} key={c.track} aria-hidden="true"><span>{c.number}</span></div>
            ))}
            <Cards />

            {CALLOUTS.map((c) => (
              <div className="callout" data-pin={c.track} key={c.track}>
                <i className="callout-dot" />
                <i className="callout-line" />
                <span className="callout-label">{c.label}</span>
              </div>
            ))}
            <section className="block block-design" data-block="design"><DesignCopy /></section>
            <section className="block block-final" data-block="final"><FinalCopy /></section>
          </div>
        </div>
      </main>

      <Footer go={go} />
    </div>
  );
}

// Confere em desenvolvimento que o relógio cobre o vídeo inteiro.
if (process.env.NODE_ENV !== "production" && Math.abs(timeAt(1) - DURATION) > 1e-6) {
  throw new Error("A linha do tempo não chega ao último frame.");
}
