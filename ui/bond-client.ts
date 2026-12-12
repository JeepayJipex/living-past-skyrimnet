import { decodeFields, type FamilyClient } from './family-client.ts';
import { validateLabel } from './chronicle-client.ts';

export const bondKinds = {
  friend: 'Childhood friend',
  mentor: 'Former mentor',
  rival: 'Old rival',
  love: 'Former love',
  arms: 'Companion-in-arms',
  colleague: 'Former colleague',
  family: 'Family friend',
  enemy: 'Old enemy',
  custom: 'Custom',
} as const;

export type BondKind = keyof typeof bondKinds;
export type Candidate = { id: string; name: string };
export type BondSummary = Candidate & { kind: BondKind; nature: string };
export type Bond = BondSummary & { revision: number; available: boolean; history: string };

function candidate(id: string, name: string): Candidate {
  if (!/^[1-9]\d{0,7}:[^|:]+$/u.test(id) || !name) throw new Error('Invalid character in journal response.');
  return { id, name };
}

function bondKind(value: string): BondKind {
  const kind = value.toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(bondKinds, kind)) throw new Error('Invalid bond nature in journal response.');
  return kind as BondKind;
}

function readBond(id: string, response: string): Bond {
  const values = decodeFields(response, 6);
  if (values.length !== 6) throw new Error('Incomplete bond.');
  const [revision, available, name, kind, nature, history] = values;
  if (!/^-?\d{1,10}$/.test(revision) || !/^[01]$/.test(available)) throw new Error('Invalid bond revision.');
  return { ...candidate(id, name), kind: bondKind(kind), nature, history, available: available === '1', revision: Number(revision) };
}

export class BondClient {
  readonly bridge: FamilyClient;
  relationshipsVersionSupported = false;
  private readonly browse: (command: string) => Promise<string>;

  constructor(bridge: FamilyClient, browse = (command: string) => bridge.request('J', command)) {
    this.bridge = bridge;
    this.browse = browse;
  }

  async open(): Promise<string> {
    const version = Number(await this.bridge.request('O', 'bonds'));
    if (!Number.isInteger(version) || version <= 0) return '';
    const packed = version >>> 0;
    this.relationshipsVersionSupported = packed === 0x02060010;
    const numbers = [packed >>> 24, (packed >>> 16) & 255, (packed >>> 4) & 4095];
    const label = numbers[0] > 0 ? ' (' + numbers.join('.') + ')' : '';
    return 'Relationships detected' + label + '. Bond state is managed in Relationships.';
  }

  async list(onPage?: (page: BondSummary[], next: number) => void): Promise<BondSummary[]> {
    const result: BondSummary[] = [];
    let cursor = 0;
    do {
      const { page, next } = await this.listPage(cursor);
      cursor = next;
      result.push(...page);
      onPage?.(page, cursor);
    } while (cursor !== -1);
    return result;
  }

  async listPage(cursor: number): Promise<{ page: BondSummary[]; next: number }> {
    const [next, ...rows] = decodeFields(await this.browse('L' + cursor), 33);
    if (!/^(?:-1|\d{1,3})$/.test(next) || rows.length % 4) throw new Error('Invalid bond list.');
    const position = Number(next);
    if (position !== -1 && (position <= cursor || position > 128)) throw new Error('Invalid bond cursor.');
    const page: BondSummary[] = [];
    for (let i = 0; i < rows.length; i += 4) {
      page.push({ ...candidate(rows[i], rows[i + 1]), kind: bondKind(rows[i + 2]), nature: rows[i + 3] });
    }
    return { page, next: position };
  }

  async discover() {
    const [rawTargetState, id, name, rawNearbyState, ...rows] = decodeFields(await this.browse('D'), 20);
    // Papyrus strings can retain the casing of an already interned value.
    const targetState = rawTargetState?.toLowerCase();
    if (targetState !== 'none' && targetState !== 'unstable' && targetState !== 'ready') {
      throw new Error('Could not read the opening target.');
    }
    const target = targetState === 'ready' ? candidate(id, name) : undefined;
    const nearbyState = rawNearbyState?.toLowerCase();
    if (!nearbyState || !['unavailable', 'ready', 'limited', 'filtered'].includes(nearbyState) || rows.length % 2) {
      return { target, targetState, nearby: [], nearbyState: 'error' };
    }
    const seen = new Set(target ? [target.id] : []);
    const nearby: Candidate[] = [];
    try {
      for (let i = 0; i < rows.length; i += 2) {
        const actor = candidate(rows[i], rows[i + 1]);
        if (!seen.has(actor.id)) nearby.push(actor);
        seen.add(actor.id);
      }
    } catch {
      return { target, targetState, nearby: [], nearbyState: 'error' };
    }
    return { target, targetState, nearby, nearbyState };
  }

  async read(id: string): Promise<Bond> {
    return readBond(id, await this.bridge.request('J', 'R' + id));
  }

  async save(bond: Bond): Promise<Bond> {
    const custom = bond.kind === 'custom' ? bond.nature : '';
    if (custom) validateLabel(custom);
    else if (bond.kind === 'custom') throw new Error('Enter a custom nature before saving.');
    await this.bridge.write('BondHistory', bond.history);
    const payload = [bond.id, bond.revision, bond.kind, custom].join('|');
    return readBond(bond.id, await this.bridge.request('J', 'S' + payload));
  }

  async remove(bond: Bond): Promise<void> {
    await this.bridge.request('J', 'X' + bond.id + '|' + bond.revision);
  }
}
