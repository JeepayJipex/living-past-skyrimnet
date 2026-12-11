import type { Bond, Candidate } from './bond-client.ts';
import { bondKinds } from './bond-client.ts';
import { decodeFields, type FamilyClient } from './family-client.ts';
import { bytes } from './protocol.ts';

export type LinkedActor = Candidate & { standing: string };
export type RelationshipState = {
  enrolled: boolean;
  standing: string;
  history: string;
  lastShared: string;
  detached: boolean;
};

function readState(response: string): RelationshipState {
  const values = decodeFields(response, 5);
  const [enrolled, standing, history, lastShared, detached] = values;
  if (values.length !== 5 || !/^[01]$/.test(enrolled) || !/^[01]$/.test(detached)) throw new Error('Invalid Relationships response.');
  return { enrolled: enrolled === '1', standing, history, lastShared, detached: detached === '1' };
}

export function sanitizeRelationshipHistory(value: string): string {
  return value.trim().replaceAll('{', '(').replaceAll('}', ')');
}

export function bondHistoryPreview(bond: Bond): string {
  const nature = bond.kind === 'custom' ? bond.nature : bondKinds[bond.kind];
  return sanitizeRelationshipHistory(bond.history.trim() ? nature + ': ' + bond.history : nature);
}

export function hasHistoryConflict(state: RelationshipState, preview: string): boolean {
  return state.history !== state.lastShared && state.history !== preview;
}

export class RelationshipsClient {
  private readonly bridge: FamilyClient;
  constructor(bridge: FamilyClient) { this.bridge = bridge; }

  async setting(enabled?: boolean): Promise<boolean> {
    const value = await this.bridge.request('J', 'ZI' + (enabled === undefined ? '' : enabled ? '1' : '0'));
    if (!/^[01]$/.test(value)) throw new Error('Invalid Relationships setting.');
    return value === '1';
  }

  async page(cursor: number) {
    const [nextValue, totalValue, skippedValue, ...rows] = decodeFields(await this.bridge.request('J', 'ZP' + cursor), 27);
    if (!/^(?:-1|\d+)$/.test(nextValue) || !/^\d+$/.test(totalValue) || !/^[0-8]$/.test(skippedValue) || rows.length % 3) {
      throw new Error('Invalid Relationships roster.');
    }
    const next = Number(nextValue);
    const total = Number(totalValue);
    if (!Number.isSafeInteger(total) || (next !== -1 && (next <= cursor || next > total))) throw new Error('Invalid Relationships roster position.');
    const actors: LinkedActor[] = [];
    for (let index = 0; index < rows.length; index += 3) {
      const [id, name, standing] = rows.slice(index, index + 3);
      if (!/^[1-9]\d{0,7}:[^|:]+$/u.test(id) || !name || !standing) throw new Error('Invalid linked Relationships actor.');
      actors.push({ id, name, standing });
    }
    return { next, total, skipped: Number(skippedValue), actors };
  }

  async read(id: string): Promise<RelationshipState> {
    return readState(await this.bridge.request('J', 'ZG' + id));
  }

  async detach(id: string, value: boolean): Promise<RelationshipState> {
    return readState(await this.bridge.request('J', 'ZT' + id + '|' + (value ? '1' : '0')));
  }

  async apply(bond: Bond, expected: string, editedPreview: string): Promise<RelationshipState> {
    const preview = sanitizeRelationshipHistory(editedPreview);
    if (!preview || bytes(preview) > 400 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(preview)) {
      throw new Error('Review the preview and keep it within 400 UTF-8 bytes.');
    }
    if (bytes(expected) > 400) throw new Error('The previous Relationships history exceeds the supported transfer limit.');
    const header = [bond.id, bond.revision, bytes(expected)].join('|') + '|';
    return readState(await this.bridge.request('J', 'ZA' + header + expected + preview));
  }
}
