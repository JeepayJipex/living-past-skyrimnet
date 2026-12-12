import { audienceField, isSpecific, type AudienceId } from './legacy-audiences.ts';
import { BondClient } from './bond-client.ts';
import { decodeFields, type FamilyClient } from './family-client.ts';
import { bytes } from './protocol.ts';

export const limits = { events: 12, accounts: 3, title: 96, truth: 2048, account: 320 };
export type Account = { audienceIds: AudienceId[]; text: string };
export type LegacyEvent = { id: string; title: string; truth: string; accounts: Account[] };
export type EventSummary = { id: string; title: string; count: number };
export type AudienceContext = { family: boolean; place: string; region: string; bonds: boolean };
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function validateText(value: string, label: string, max: number, multiline = false): void {
  if (bytes(value) > max) throw new Error(label + ' must fit within ' + max + ' UTF-8 bytes.');
  const controls = multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u : /[\u0000-\u001f\u007f-\u009f]/u;
  if (controls.test(value) || decoder.decode(encoder.encode(value)) !== value) {
    throw new Error(label + ' contains unsupported characters.');
  }
}

export function eventPayload(revision: number, event: LegacyEvent): string {
  if (!event.title.trim()) throw new Error('Enter an event title.');
  validateText(event.title, 'The title', limits.title);
  validateText(event.truth, 'The private account', limits.truth, true);
  if (event.accounts.length > limits.accounts) throw new Error('An event can have up to three shared accounts.');
  const fields = [String(revision), event.id, event.title, event.truth];
  for (const [index, account] of event.accounts.entries()) {
    if (!account.text.trim()) throw new Error('Enter text for account ' + (index + 1) + '.');
    validateText(account.text, 'Account ' + (index + 1), limits.account);
    if (!account.audienceIds.length) throw new Error('Select an audience for account ' + (index + 1) + '.');
    fields.push(audienceField(account.audienceIds), account.text);
  }
  while (fields.length < 10) fields.push('');
  return frameFields(fields);
}

export function frameFields(fields: string[]): string {
  return fields.map(field => bytes(field) + ':' + field).join('');
}

function revisionNumber(value: string): number {
  const number = Number(value);
  if (!/^(?:0|[1-9]\d{0,9})$/.test(value) || number > 2147483647) throw new Error('Invalid register revision.');
  return number;
}

function checkId(id: string, revision: number): void {
  if (revisionNumber(id) < 1 || Number(id) > revision) throw new Error('Invalid event ID.');
}

function brief(id: string, title: string, count: string, revision: number): EventSummary {
  checkId(id, revision);
  validateText(title, 'The title', limits.title);
  if (!title.trim() || !/^[0-3]$/.test(count)) throw new Error('Invalid event summary.');
  return { id, title, count: Number(count) };
}

export class LegacyClient {
  readonly bridge: FamilyClient;

  constructor(bridge: FamilyClient) { this.bridge = bridge; }

  async open(): Promise<void> {
    await this.bridge.request('O', 'legacy');
  }

  async list(): Promise<{ revision: number; events: EventSummary[] }> {
    const [head, ...rows] = decodeFields(await this.bridge.request('E', 'L'), 37);
    const revision = revisionNumber(head);
    if (rows.length % 3) throw new Error('Incomplete event list.');
    const events: EventSummary[] = [];
    const ids = new Set<string>();
    for (let index = 0; index < rows.length; index += 3) {
      const row = brief(rows[index], rows[index + 1], rows[index + 2], revision);
      if (ids.has(row.id)) throw new Error('Repeated event ID.');
      ids.add(row.id);
      events.push(row);
    }
    return { revision, events };
  }

  async read(id: string, expected: number): Promise<LegacyEvent> {
    const privateFields = decodeFields(await this.bridge.request('E', 'R' + id), 4);
    const publicFields = decodeFields(await this.bridge.request('E', 'A' + id), 8);
    const [head, actual, title, truth] = privateFields;
    const [sharedHead, sharedId, ...rows] = publicFields;
    const revision = revisionNumber(head);
    checkId(actual, revision);
    if (revision !== expected || id !== actual || head !== sharedHead || id !== sharedId || privateFields.length !== 4 || rows.length !== 6) {
      throw new Error('The saved register changed. Reconnect to check your edits.');
    }
    const accounts: Account[] = [];
    let ended = false;
    for (let index = 0; index < rows.length; index += 2) {
      const [field, text] = rows.slice(index, index + 2);
      if (!field && !text) ended = true;
      else {
        // Papyrus can reuse the spelling of an already interned identifier.
        const legacyPair = field.toLowerCase() === 'companions,circle';
        const ids = (legacyPair ? ['companions', 'circle'] : field.split('|')).map(id => isSpecific(id) ? id : id.toLowerCase());
        if (ended) throw new Error('Invalid saved account.');
        const audienceIds = audienceField(ids).split('|') as AudienceId[];
        accounts.push({ audienceIds, text });
      }
    }
    const event = { id, title, truth, accounts };
    eventPayload(revision, event);
    return event;
  }

  async context(): Promise<AudienceContext> {
    const [family, place, region, bonds] = decodeFields(await this.bridge.request('E', 'G'), 4);
    if (!/^[01]$/.test(bonds)) throw new Error('Could not read the audience suggestions.');
    return { family: !!family, place, region, bonds: bonds === '1' };
  }

  characters(): BondClient {
    return new BondClient(this.bridge, command => this.bridge.request('E', command === 'D' ? 'Q' : 'T' + command.slice(1)));
  }

  name(id: string): Promise<string> {
    if (!isSpecific(id)) throw new Error('Invalid character reference.');
    return this.bridge.request('E', 'N' + id);
  }

  async save(revision: number, event: LegacyEvent): Promise<string> {
    const payload = eventPayload(revision, event);
    await this.bridge.request('E', 'B');
    let chunk = '';
    let size = 0;
    for (const character of payload) {
      const width = bytes(character);
      if (size + width > 1024) {
        await this.sendChunk(chunk);
        chunk = '';
        size = 0;
      }
      chunk += character;
      size += width;
    }
    if (chunk) await this.sendChunk(chunk);
    return this.ack(await this.bridge.request('E', 'S'), revision, event.id);
  }

  async remove(revision: number, id: string): Promise<void> {
    checkId(id, revision);
    this.ack(await this.bridge.request('E', 'X' + frameFields([String(revision), id])), revision, id);
  }

  private async sendChunk(chunk: string): Promise<void> {
    if (await this.bridge.request('E', 'D' + chunk) !== chunk) throw new Error('The game could not verify the draft transfer.');
  }

  private ack(response: string, revision: number, id: string): string {
    const fields = decodeFields(response, 2);
    const [next, saved] = fields;
    if (fields.length !== 2 || revisionNumber(next) !== revision + 1 || saved !== (id || next)) {
      throw new Error('The game returned an unexpected save response. Reconnect to check saved data.');
    }
    return saved;
  }
}
