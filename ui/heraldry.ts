const motifs: Readonly<Record<string, string>> = {
  sun: 'M20 17a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM20 12v2m0 18v2M9 23h2m18 0h2M12 15l2 2m12 12 2 2m0-16-2 2M14 29l-2 2',
  anvil: 'M8 16h24l-5 6-5 1v5l6 2v3H12v-3l6-2v-5l-5-1Z',
  briar: 'M20 36c-10-7 12-15 1-24M17 31l-7-7 1-4 5 4m4 2 9-6 2 4m-9-5-5-6 2-3',
  waves: 'M8 19q4-6 8 0t8 0 8 0M8 25q4-6 8 0t8 0 8 0M11 31q3-5 7 0t8 0l3-2',
  'split-shield': 'M13 13h14l2 9c-1 6-4 10-9 13-5-3-8-7-9-13ZM22 13l-6 9 7 1-6 6 3 6',
  snowflake: 'M20 11v24m-10-18 20 12m0-12L10 29m7-16 3 3 3-3m-6 20 3-3 3 3M11 20l5 1-1-5m10 13-1-5 5 1m-18 2 5-1-1 5m10-15-1 5 5-1',
  wheat: 'M20 36V14m0 8c-5 0-8-3-8-7 5 0 8 3 8 7Zm0 6c-5 0-8-3-8-7m8 13c-5 0-8-3-8-7m8-3c5 0 8-3 8-7-5 0-8 3-8 7Zm0 6c5 0 8-3 8-7',
  scales: 'M20 13v20m-7 0h14M9 17h22m-20 1-4 9h8Zm18 0-4 9h8Z',
  hearth: 'M9 23l11-11 11 11m-18-3v13h14V20M18 33v-7h4v7',
  knot: 'M20 13 9 23l11 11 11-11-8-7m-3 2-5 5 5 5 5-5',
};

const accents: Readonly<Record<string, string>> = {
  gold: '#e3c991', silver: '#c4ceca', red: '#d79182', teal: '#9dbec0', ice: '#c7dce5', bronze: '#d3ac83',
};

export function isCrestMotif(value: string): boolean {
  return value === 'forge' || Object.hasOwn(motifs, value);
}

export function isCrestAccent(value: string): boolean {
  return Object.hasOwn(accents, value);
}

export function makeCrest(emblem: string, accent: string): SVGSVGElement {
  const motif = isCrestMotif(emblem) ? emblem === 'forge' ? 'anvil' : emblem : 'knot';
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'register-crest');
  svg.setAttribute('viewBox', '0 0 40 46');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('data-motif', motif);
  svg.setAttribute('color', isCrestAccent(accent) ? accents[accent] : accents.gold);
  const shield = document.createElementNS(ns, 'path');
  shield.setAttribute('d', 'M3 3h34v23c-2 8-7 12-17 17C10 38 5 34 3 26Z');
  shield.setAttribute('class', 'crest-shield');
  const device = document.createElementNS(ns, 'path');
  device.setAttribute('d', motifs[motif]);
  device.setAttribute('class', 'crest-device');
  svg.append(shield, device);
  return svg;
}
