import { CALLOUTS } from "@/lib/site";
import type { Stop } from "@/lib/timeline";
import { Cards, DesignCopy, EngineeringCopy, FinalCopy, HeroCopy } from "./Copy";

/** Versão sem animação: movimento reduzido no sistema ou navegador sem WebGL. Quadros inteiros, sem corte. */
export default function StaticExperience({ go }: { go: (stop: Stop) => void }) {
  const still = (frame: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/frames/desktop/${frame}.webp?v=1`} width={1920} height={1080} alt="" loading="lazy" />
  );
  return (
    <main className="static">
      <section id="overview">{still("0000")}<div><HeroCopy go={go} /></div></section>
      <section id="engineering">{still("0360")}<div><EngineeringCopy /></div><Cards /></section>
      <section id="design">
        {still("0588")}
        <div>
          <DesignCopy />
          <ul className="static-list">{CALLOUTS.map((c) => <li key={c.track}>{c.label}</li>)}</ul>
        </div>
      </section>
      <section id="buy">{still("0720")}<div><FinalCopy /></div></section>
    </main>
  );
}
