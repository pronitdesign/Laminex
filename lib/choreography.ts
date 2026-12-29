import gsap from "gsap";
import { CALLOUTS, CARDS } from "./site";
import { DURATION } from "./timeline";

/**
 * Timeline mestra da interface. 1 segundo da timeline = 1 segundo do vídeo,
 * então os tempos abaixo são os mesmos do briefing.
 */
export function choreograph(root: HTMLElement, portrait: boolean) {
  const q = gsap.utils.selector(root);
  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });

  const enter = (name: string, at: number) => {
    const el = `[data-block="${name}"]`;
    tl.fromTo(q(el), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, at);
    tl.fromTo(q(`${el} .line-in`), { yPercent: 110 }, { yPercent: 0, duration: 0.9, stagger: 0.14, ease: "power3.out" }, at);
    const rest = q(`${el} > :not(.title-section, .title-hero, .title-beat)`);
    if (rest.length) {
      tl.fromTo(rest, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.16, ease: "power2.out" }, at + 0.3);
    }
  };
  const leave = (name: string, at: number, duration = 0.7) =>
    tl.to(q(`[data-block="${name}"]`), { autoAlpha: 0, y: -70, duration, ease: "power1.in" }, at);
  const scrim = (name: string, from: number, to: number) => {
    tl.fromTo(q(`[data-scrim="${name}"]`), { opacity: 0 }, { opacity: 1, duration: 0.8 }, from);
    tl.to(q(`[data-scrim="${name}"]`), { opacity: 0, duration: 0.8 }, to);
  };

  // 01. Apresentação. O texto sai antes de o aparelho girar por cima dele.
  tl.to(q("[data-hint]"), { autoAlpha: 0, duration: 0.3 }, 0.08);
  leave("hero", 0.3, 0.6);
  enter("beat-design", 3.1);
  leave("beat-design", 5);
  enter("beat-engineering", 5.6);
  leave("beat-engineering", 7.7);

  // 02. Engenharia.
  enter("engineering", 10.3);
  leave("engineering", 12.8);
  scrim(portrait ? "bottom" : "right", 10, 12.7);
  CARDS.forEach((card, i) => {
    const at = 13.9 + i * 1.5;
    const el = q(`[data-card="${card.track}"]`);
    const pin = q(`[data-pin="${card.track}"]`);
    tl.fromTo(el, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: "power2.out" }, at);
    tl.fromTo(pin, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, at + 0.1);
    tl.fromTo(q(`[data-pin="${card.track}"] > span`), { scale: 0.4 }, { scale: 1, duration: 0.45, ease: "back.out(2)" }, at + 0.1);
    // Em telas em pé os cards se revezam no mesmo lugar.
    const out = portrait && i < CARDS.length - 1 ? at + 1.2 : 18.5 + i * 0.12;
    tl.to(el, { autoAlpha: 0, y: -40, duration: portrait ? 0.35 : 0.6, ease: "power1.in" }, out);
    tl.to(pin, { autoAlpha: 0, duration: 0.3 }, portrait ? out : 18.4);
  });

  // 03. Design e conversão.
  CALLOUTS.forEach(({ track, from, to }) => {
    const pin = q(`[data-pin="${track}"]`);
    tl.fromTo(pin, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, from);
    tl.fromTo(q(`[data-pin="${track}"] .callout-line`), { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "power2.out" }, from);
    tl.fromTo(q(`[data-pin="${track}"] .callout-label`), { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.4, ease: "power2.out" }, from + 0.2);
    tl.to(pin, { autoAlpha: 0, duration: 0.25 }, to);
  });
  enter("design", 22.5);
  leave("design", 25.6);
  scrim(portrait ? "bottom" : "left", 22.2, 25.7);

  enter("final", 26.9);
  if (portrait) tl.to(q('[data-scrim="bottom"]'), { opacity: 1, duration: 0.8 }, 26.8);
  tl.fromTo(q('[data-scrim="floor"]'), { opacity: 0 }, { opacity: 1, duration: 1 }, DURATION - 1);

  return tl;
}
