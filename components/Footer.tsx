import type { Stop } from "@/lib/timeline";
import { OutLink } from "./ui";
import Wordmark from "./Wordmark";

export default function Footer({ go }: { go: (stop: Stop) => void }) {
  return (
    <footer className="footer">
      <div className="footer-columns">
        <div>
          <h2>Produto</h2>
          <button onClick={() => go("overview")}>Laminex</button>
          <button onClick={() => go("engineering")}>Tecnologia</button>
          <button onClick={() => go("design")}>Design</button>
        </div>
        <div>
          <h2>Suporte</h2>
          <OutLink to="faq">Perguntas frequentes</OutLink>
          <OutLink to="support">Atendimento</OutLink>
          <OutLink to="returns">Trocas e devoluções</OutLink>
        </div>
        <div>
          <h2>Institucional</h2>
          <OutLink to="about">Sobre nós</OutLink>
          <OutLink to="instagram">Instagram</OutLink>
          <OutLink to="privacy">Privacidade</OutLink>
        </div>
      </div>
      <div className="footer-mark" data-footer-mark>
        <Wordmark id="logo-footer" metal />
      </div>
    </footer>
  );
}
