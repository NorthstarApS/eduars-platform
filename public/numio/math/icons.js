/** Original Numio tool marks. Simple geometry, not a third-party icon set. */
const S = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

export const ICONS = {
  move: S('<path d="M12 3v18M3 12h18"/><path d="M12 3l-2.2 2.2M12 3l2.2 2.2M12 21l-2.2-2.2M12 21l2.2-2.2M3 12l2.2-2.2M3 12l2.2 2.2M21 12l-2.2-2.2M21 12l-2.2 2.2"/>'),
  point: S('<circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/>'),
  pointOn: S('<path d="M4 18L20 6"/><circle cx="13" cy="11" r="2.4" fill="currentColor" stroke="none"/>'),
  segment: S('<path d="M5 18L19 6"/><circle cx="5" cy="18" r="1.8" fill="currentColor" stroke="none"/><circle cx="19" cy="6" r="1.8" fill="currentColor" stroke="none"/>'),
  line: S('<path d="M3 19L21 5"/>'),
  ray: S('<path d="M5 18L20 6"/><circle cx="5" cy="18" r="1.8" fill="currentColor" stroke="none"/>'),
  vector: S('<path d="M5 18L17 7"/><path d="M17 7l-5 1.2M17 7l-1.2 5"/>'),
  polygon: S('<path d="M12 4l8 6-3 9H7L4 10z"/>'),
  circle: S('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
  circleR: S('<circle cx="12" cy="12" r="7"/><path d="M12 12h7"/>'),
  midpoint: S('<path d="M4 12h16"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>'),
  parallel: S('<path d="M5 16L19 8M5 20L19 12"/>'),
  perp: S('<path d="M5 19h14M12 19V6"/><path d="M12 15h4v4"/>'),
  bisector: S('<path d="M4 18L20 18M12 18V5"/><path d="M9 18a3 3 0 0 0 6 0"/>'),
  intersect: S('<path d="M5 19L19 5M5 5l14 14"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>'),
  distance: S('<path d="M4 12h16M4 9v6M20 9v6"/>'),
  radius: S('<circle cx="12" cy="12" r="7"/><path d="M12 12l5-3"/>'),
  angle: S('<path d="M5 19h14M5 19L16 6"/><path d="M10 19a6 6 0 0 0-2.2-4.6"/>'),
  area: S('<path d="M5 18L12 5l7 13z"/><path d="M8.5 14h7"/>'),
  peri: S('<path d="M6 7h12v10H6z"/><path d="M6 7l2-2M18 7l2-2"/>'),
  angleBisector: S('<path d="M5 19L12 5L19 19"/><path d="M12 5v14"/>'),
  reflect: S('<path d="M12 3v18"/><path d="M7 8l-3 4 3 4"/><path d="M17 8l3 4-3 4"/>'),
  translate: S('<path d="M4 16h10"/><path d="M14 16l-3-3M14 16l-3 3"/><path d="M10 8h10"/><path d="M10 8l3-3M10 8l3 3"/>'),
  rotate: S('<path d="M12 5a7 7 0 1 1-6.2 3.8"/><path d="M5 5v4h4"/>'),
};
