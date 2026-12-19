/**
 * Carte ILLUSTRATIVE (SVG). Ce n'est pas un fond cartographique réel ni une
 * donnée radar : le littoral est schématique et les taches de pluie sont
 * fictives. À remplacer par une vraie carte (ex. MapLibre) lors de l'étape
 * « Cartes » de la roadmap.
 */
export function CoastMap({ large = false }: { large?: boolean }) {
  return (
    <figure className={`map${large ? " map-large" : ""}`}>
      <svg viewBox="0 0 400 240" role="img" aria-label="Carte schématique de la presqu'île du Cap-Vert avec des zones de pluie fictives" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sea" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0b2a4a" />
            <stop offset="100%" stopColor="#0a4a5c" />
          </linearGradient>
          <radialGradient id="rain1">
            <stop offset="0%" stopColor="#ff5a3c" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#ffd23c" stopOpacity="0.8" />
            <stop offset="70%" stopColor="#3cff7a" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#3c8cff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="rain2">
            <stop offset="0%" stopColor="#ffd23c" stopOpacity="0.85" />
            <stop offset="60%" stopColor="#3cff7a" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#3c8cff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="400" height="240" fill="url(#sea)" />
        <path
          d="M400 240 L400 70 C340 62 300 80 270 70 C235 58 205 70 175 92 C150 108 120 112 95 126 C70 140 40 150 0 150 L0 240 Z"
          fill="#1d4a3c"
          stroke="#3d7a63"
          strokeWidth="1.2"
        />
        <path d="M270 70 C250 100 236 120 200 150 C170 175 120 190 60 200" fill="none" stroke="#3d7a63" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.7" />
        <ellipse cx="290" cy="118" rx="62" ry="34" fill="url(#rain1)" />
        <ellipse cx="215" cy="150" rx="48" ry="26" fill="url(#rain2)" />
        <ellipse cx="340" cy="150" rx="40" ry="22" fill="url(#rain2)" opacity="0.8" />
        <g transform="translate(168 100)">
          <circle r="6" fill="#2f7bff" stroke="#fff" strokeWidth="2" />
          <text x="12" y="4" className="map-label">Dakar</text>
        </g>
      </svg>
      <figcaption>Carte illustrative · zones de pluie fictives</figcaption>
    </figure>
  );
}
