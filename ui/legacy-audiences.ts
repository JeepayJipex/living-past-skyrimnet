// Keep predicate IDs in sync with LP_Legacy and the Legacy speaker prompt.
export const audiences = [
  { id: "everyone", title: "Everyone", category: "" },
  { id: "companions", title: "The Companions", category: "Organizations" },
  { id: "circle", title: "The Circle", category: "Organizations" },
  { id: "family", title: "My family", category: "Personal" },
  { id: "bonds", title: "My established bonds", category: "Personal" },
  { id: "whiterun-city", title: "Whiterun local ties", category: "Geographic" },
  { id: "whiterun-hold", title: "Whiterun Hold ties", category: "Geographic" },
  { id: "riften", title: "Riften local ties", category: "Geographic" },
  { id: "rift", title: "The Rift ties", category: "Geographic" },
  { id: "windhelm", title: "Windhelm local ties", category: "Geographic" },
  { id: "eastmarch", title: "Eastmarch ties", category: "Geographic" },
  { id: "solitude", title: "Solitude local ties", category: "Geographic" },
  { id: "haafingar", title: "Haafingar ties", category: "Geographic" },
  { id: "markarth", title: "Markarth local ties", category: "Geographic" },
  { id: "reach", title: "The Reach ties", category: "Geographic" },
  { id: "morthal", title: "Morthal local ties", category: "Geographic" },
  { id: "hjaalmarch", title: "Hjaalmarch ties", category: "Geographic" },
  { id: "dawnstar", title: "Dawnstar local ties", category: "Geographic" },
  { id: "pale", title: "The Pale ties", category: "Geographic" },
  { id: "falkreath-town", title: "Falkreath local ties", category: "Geographic" },
  { id: "falkreath-hold", title: "Falkreath Hold ties", category: "Geographic" },
  { id: "winterhold-town", title: "Winterhold local ties", category: "Geographic" },
  { id: "winterhold-hold", title: "Winterhold Hold ties", category: "Geographic" },
  { id: "riverwood", title: "Riverwood local ties", category: "Geographic" },
  { id: "rorikstead", title: "Rorikstead local ties", category: "Geographic" },
  { id: "ivarstead", title: "Ivarstead local ties", category: "Geographic" },
  { id: "dragon-bridge", title: "Dragon Bridge local ties", category: "Geographic" },
  { id: "shors-stone", title: "Shor’s Stone local ties", category: "Geographic" },
  { id: "thieves-guild", title: "The Thieves Guild", category: "Organizations" },
  { id: "college", title: "College of Winterhold", category: "Organizations" },
  { id: "dark-brotherhood", title: "The Dark Brotherhood", category: "Organizations" },
  { id: "imperial-legion", title: "The Imperial Legion", category: "Organizations" },
  { id: "stormcloaks", title: "The Stormcloaks", category: "Organizations" },
  { id: "dawnguard", title: "The Dawnguard", category: "Organizations" },
  { id: "volkihar", title: "The Volkihar clan", category: "Organizations" },
  { id: "merchants", title: "Merchants and traders", category: "Professions" },
  { id: "innkeepers", title: "Innkeepers", category: "Professions" },
  { id: "guards", title: "Guards", category: "Professions" },
  { id: "bards", title: "Bards", category: "Professions" },
  { id: "blacksmiths", title: "Blacksmiths", category: "Professions" },
] as const;

export const audienceCategories = ['Geographic', 'Personal', 'Organizations', 'Professions'] as const;
export type AudienceId = typeof audiences[number]['id'] | `@${string}`;

const order = new Map<string, number>(audiences.map(({ id }, index) => [id, index]));

export function isSpecific(id: string): id is `@${string}` {
  if (!/^@[1-9]\d{0,7}:[^|:\p{Cc}]+$/u.test(id)) return false;
  const colon = id.indexOf(':');
  return Number(id.slice(1, colon)) <= 16777215 && new TextEncoder().encode(id.slice(colon + 1)).length <= 160;
}

export function audienceField(ids: readonly string[]): string {
  const keys = new Set(ids.map(id => id.toLowerCase()));
  if (!ids.length || ids.length > 4 || keys.size !== ids.length ||
    (keys.has('everyone') && ids.length !== 1) || ids.some(id => !order.has(id) && !isSpecific(id))) {
    throw new Error('Choose up to four supported audiences. Everyone must stand alone.');
  }
  return ids.slice().sort((a, b) => {
    const sequence = (order.get(a) ?? order.size) - (order.get(b) ?? order.size);
    return sequence || a.toLowerCase().localeCompare(b.toLowerCase(), 'en');
  }).join('|');
}

const localOrigins = new Map<string, AudienceId>([
  ["whiterun", "whiterun-city"],
  ["riften", "riften"],
  ["windhelm", "windhelm"],
  ["solitude", "solitude"],
  ["markarth", "markarth"],
  ["morthal", "morthal"],
  ["dawnstar", "dawnstar"],
  ["falkreath", "falkreath-town"],
  ["winterhold", "winterhold-town"],
  ["riverwood", "riverwood"],
  ["rorikstead", "rorikstead"],
  ["ivarstead", "ivarstead"],
  ["dragon bridge", "dragon-bridge"],
  ["shor's stone", "shors-stone"],
]);
const holdOrigins = new Map<string, AudienceId>([
  ["whiterun", "whiterun-hold"],
  ["rift", "rift"],
  ["eastmarch", "eastmarch"],
  ["haafingar", "haafingar"],
  ["reach", "reach"],
  ["hjaalmarch", "hjaalmarch"],
  ["pale", "pale"],
  ["falkreath", "falkreath-hold"],
  ["winterhold", "winterhold-hold"],
]);

export function originSuggestions(context: { family: boolean; place: string; region: string; bonds: boolean }): AudienceId[] {
  const result: AudienceId[] = [];
  if (context.family) result.push('family');
  const local = localOrigins.get(context.place.trim().toLowerCase());
  const hold = holdOrigins.get(context.region.trim().toLowerCase());
  if (local) result.push(local);
  if (hold) result.push(hold);
  if (context.bonds) result.push('bonds');
  return result;
}
