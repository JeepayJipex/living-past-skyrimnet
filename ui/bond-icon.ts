import type { BondKind } from './bond-client';

const motifs: Record<BondKind | 'crosshair' | 'person', string> = {
  friend: 'M12 20 4.5 12.5C0 8 7 2 12 8c5-6 12 0 7.5 4.5Z',
  mentor: 'M4 4h13v6H4z M9 10v10h3V10',
  rival: 'M4 4l16 16M20 4 4 20M4 4v6m16-6v6M3 16l5 5m8-5 5 5',
  love: 'M12 20 4.5 12.5C0 8 7 2 12 8c5-6 12 0 7.5 4.5Z M12 11v5m-2.5-2.5h5',
  arms: 'M4 5l8-2 8 2v7c0 3-4 7-8 9-4-2-8-6-8-9z M12 7v9m-3-6h6',
  colleague: 'M5 8h14v11H5z M9 8V5h6v3m-10 4h14m-9 0v2h4v-2',
  family: 'M3 11l9-7 9 7M6 9v11h12V9m-8 11v-6h4v6',
  enemy: 'M12 3 21 20H3z M12 9v4m0 3v.1',
  custom: 'M12 3l8 9-8 9-8-9z M12 9l2.5 3-2.5 3-2.5-3z',
  crosshair: 'M12 2v4m0 12v4M2 12h4m12 0h4 M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  person: 'M15.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z M5 21v-2a7 7 0 0 1 14 0v2Z',
};

export function bondIcon(name: keyof typeof motifs): SVGSVGElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'bond-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(namespace, 'path');
  path.setAttribute('d', motifs[name]);
  svg.append(path);
  return svg;
}
