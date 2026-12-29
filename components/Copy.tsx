import { CARDS } from "@/lib/site";
import type { Stop } from "@/lib/timeline";
import { ArrowDown, ArrowOut, Icon, Lines, OutLink } from "./ui";

type Go = { go: (stop: Stop) => void };

export function HeroCopy({ go }: Go) {
  return (
    <>
      <Lines as="h1" className="title-hero" lines={["O barbear", "levado a sério."]} />
      <div className="hero-side">
        <p className="body" data-intro>
        Cinco lâminas, corpo em alumínio e uma cabeça que acompanha o seu rosto.
      </p>
      <div className="actions" data-intro>
        <button className="pill" onClick={() => go("buy")}>
          Comprar agora <ArrowOut />
        </button>
        <button className="pill pill-ghost" onClick={() => go("engineering")}>
          Ver por dentro <ArrowDown />
        </button>
      </div>
      </div>
    </>
  );
}

export function EngineeringCopy() {
  return (
    <>
      <Lines className="title-section" lines={["Cinco lâminas.", "Uma passada."]} />
      <p className="body">
        Elas trabalham juntas, então você não precisa insistir no mesmo lugar.
      </p>
    </>
  );
}

export function Cards() {
  return (
    <ul className="cards">
      {CARDS.map((card) => (
        <li className="card" key={card.track} data-card={card.track}>
          <div className="card-top">
            <Icon name={card.track} />
            <span className="card-number">{card.number}</span>
          </div>
          <h3>{card.title}</h3>
          <p>{card.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function DesignCopy() {
  return (
    <>
      <Lines className="title-section" lines={["Firme na mão.", "Leve no rosto."]} />
      <p className="body">A microtextura firma a pegada. O alumínio cuida do resto.</p>
    </>
  );
}

export function FinalCopy() {
  return (
    <>
      <Lines className="title-hero" lines={["Seu espelho", "vai notar."]} />
      <p className="body">Leve a Laminex para a pia e aposente o barbeador antigo.</p>
      <div className="actions">
        <OutLink to="buy" className="pill">
          Comprar agora <ArrowOut />
        </OutLink>
      </div>
    </>
  );
}
