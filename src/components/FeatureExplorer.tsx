import { useState } from "react";
import type { Copy } from "../lib/copy";

export function FeatureExplorer({ copy }: { copy: Copy }) {
  const [active, setActive] = useState(copy.featureCards[0]?.id ?? "geo");
  const current = copy.featureCards.find((card) => card.id === active) ?? copy.featureCards[0];

  return (
    <div className="feature-explorer">
      <div>
        {copy.featureCards.map((card) => (
          <button
            key={card.id}
            type="button"
            aria-pressed={card.id === current.id}
            onClick={() => setActive(card.id)}
          >
            {card.title}
          </button>
        ))}
      </div>
      <div className="panel">
        <h3>{current.title}</h3>
        <p>{current.body}</p>
        <div className="grid two">
          {copy.featureCards.map((card) => (
            <article key={card.id} className="card">
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
