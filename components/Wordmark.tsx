/** Logotipo desenhado a partir da gravação no cabo: traço reto, caixa alta, bem espaçado. */
export default function Wordmark({ id, metal = false, className }: { id: string; metal?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 684 100" className={className} role="img" aria-label="Laminex">
      {metal && (
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
            <stop offset="0" stopColor="#d9d9de" />
            <stop offset="0.42" stopColor="#77777d" />
            <stop offset="0.5" stopColor="#2c2c30" />
            <stop offset="0.62" stopColor="#4a4a50" />
            <stop offset="1" stopColor="#121214" />
          </linearGradient>
        </defs>
      )}
      <g fill="none" stroke={metal ? `url(#${id})` : "currentColor"} strokeWidth="13" strokeMiterlimit="10">
        <path d="M6.5 0V93.5H60" />
        <path d="M80 112 125 -4M121 -4 166 112M97 68H149" />
        <path d="M200.500 112V14L247 82L293.500 14V112" />
        <path d="M338.500 0V100" />
        <path d="M383.500 112V14L458.500 86V-12" />
        <path d="M562 6.500H509.500V93.500H562M509.500 50H556" />
        <path d="M592 -8 676 108M676 -8 592 108" />
      </g>
    </svg>
  );
}
