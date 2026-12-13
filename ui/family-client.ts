import { bytes } from './protocol.ts';
import { splitNarrative } from './narrative.ts';

export type FamilySummary = {index: number; id: string; name: string; location: string; emblem: string; accent: string; region: string; category: string; keywords: string; provenance: string};

type Pending = { id: string; op: string; resolve: (value: string) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout>; started: number; requestBytes: number };

export function randomSession(): string {
  const random = new Uint8Array(8);
  crypto.getRandomValues(random);
  return Array.from(random, value => value.toString(16).padStart(2, '0')).join('');
}
export function decodeFields(response: string, maximum: number): string[] {
  const data = new TextEncoder().encode(response);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const fields: string[] = [];
  let offset = 0;
  while (offset < data.length && fields.length < maximum) {
    const colon = data.indexOf(58, offset);
    if (colon < 0) throw new Error('Invalid journal response');
    const header = decoder.decode(data.slice(offset, colon));
    if (!/^(0|[1-9]\d*)$/.test(header)) throw new Error('Invalid journal response');
    const end = colon + 1 + Number(header);
    if (end > data.length) throw new Error('Incomplete journal response');
    fields.push(decoder.decode(data.slice(colon + 1, end)));
    offset = end;
  }
  if (!fields.length || offset !== data.length) throw new Error('Incomplete journal response');
  return fields;
}

export class FamilyClient {
  private sequence = 0;
  private pending?: Pending;
  private closed = false;
  private readonly session: string;
  private readonly send: (frame: string) => void;
  constructor(session: string, send: (frame: string) => void) {
    this.session = session;
    this.send = send;
    if (!/^[0-9a-f]{16}$/.test(session)) throw new Error('Invalid session');
  }
  get available(): boolean { return !this.closed; }
  get inFlight(): boolean { return !!this.pending; }
  get requestCount(): number { return this.sequence; }
  close(): void {
    this.closed = true;
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(new Error('Session closed; reopen to check saved data'));
      this.pending = undefined;
    }
  }
  request(op: string, value = ''): Promise<string> {
    if (this.closed || this.pending || !/^[OFGMLRBDKXPUYNQTVHJEC]$/.test(op) || bytes(value) > 1200 || this.sequence >= 9999) return Promise.reject(new Error('Family bridge unavailable'));
    const id = this.session + String(++this.sequence).padStart(4, '0');
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending = undefined; this.closed = true; reject(new Error('No response; reopen to check saved data')); }, op === 'N' ? 120000 : op === 'O' ? 60000 : op === 'J' ? (value.startsWith('Z') ? 45000 : 15000) : (op === 'E' || op === 'C') ? 20000 : 5000);
      this.pending = {id, op, resolve, reject, timer, started: Date.now(), requestBytes: bytes(value)};
      try { this.send(`5|${id}|${op}|Q|${String(bytes(value)).padStart(4, '0')}|${value}`); }
      catch { this.close(); }
    });
  }
  receive(frame: string): void {
    const match = /^5\|([0-9a-f]{16}[0-9]{4})\|([OFGMLRBDKXPUYNQTVHJEC])\|([SE])\|(\d{4})\|/.exec(frame);
    const pending = this.pending;
    if (!match || !pending || match[1] !== pending.id || match[2] !== pending.op) return;
    const value = frame.slice(match[0].length);
    if (bytes(value) !== Number(match[4]) || bytes(value) > 4096) return;
    this.pending = undefined;
    clearTimeout(pending.timer);
    console.debug(`[LivingPast performance] op=${pending.op} elapsed_ms=${Date.now() - pending.started} request_bytes=${pending.requestBytes} response_bytes=${bytes(value)} status=${match[3]}`);
    if (match[3] !== 'E') { pending.resolve(value); return; }
    if (value === 'BRIDGE_BUSY' || value === 'BRIDGE_SESSION') {
      this.close();
      pending.reject(new Error(value === 'BRIDGE_BUSY'
        ? 'The journal is still finishing a request. Reopen this chapter to check saved data.'
        : 'The journal session ended. Reopen this chapter to check saved data.'));
      return;
    }
    pending.reject(new Error(value || 'Game rejected the request'));
  }
  async read(field: 'FamilyId' | 'Role' | 'History' | 'SharedPersonal' | 'Personal' | 'Profile', revision: number): Promise<string> {
    const response = await this.request('L', field + '|' + revision);
    const separator = response.indexOf('|');
    if (separator < 1 || !/^\d+$/.test(response.slice(0, separator))) throw new Error('Invalid saved data response');
    const length = Number(response.slice(0, separator));
    const value = response.slice(separator + 1);
    if (length > 2048 || bytes(value) !== length) throw new Error('Invalid saved data response');
    return value;
  }
  async familyPage(cursor: number, count: number): Promise<{next: number; entries: FamilySummary[]; unavailable: number}> {
    const response = await this.request('Q', String(cursor));
    const [end, ...rows] = decodeFields(response, 13);
    const next = Number(end);
    if (String(next) !== end || !Number.isInteger(next) || next > count || next <= cursor || rows.length !== next - cursor) {
      throw new Error('Incomplete family page');
    }
    const entries: FamilySummary[] = [];
    let unavailable = 0;
    rows.forEach((row, offset) => {
      const [index, id, name, location, emblem, accent, region, category, keywords, provenance] = decodeFields(row, 10);
      if (index !== String(cursor + offset)) throw new Error('Unexpected family entry');
      if (id === undefined) { unavailable++; return; }
      if (!/^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9._-]*$/i.test(id) || !name || !location || provenance === undefined) {
        throw new Error('Invalid family entry');
      }
      entries.push({index: Number(index), id, name, location, emblem, accent, region, category, keywords, provenance});
    });
    return {next, entries, unavailable};
  }
  async familyDetails(index: number | 'active'): Promise<{id:string; description:string; home:string; keyStatus:string; members:string[]}> {
    const response = await this.request('V', String(index));
    const [id, description, home, key, count, ...members] = decodeFields(response, 21);
    if (!id || !/^[012]$/.test(key) || !/^(?:[1-9]|1[0-6])$/.test(count) || Number(count) !== members.length || members.some(value => !/^[01]\|/.test(value))) throw new Error('Invalid family details');
    return {id, description, home, keyStatus:key, members:members.map(value => value.slice(2) + (value.startsWith('1|') ? '' : ' · unavailable'))};
  }
  cancelWriting(): void {
    if (this.pending?.op !== 'N') return;
    const pending = this.pending; this.pending = undefined;
    clearTimeout(pending.timer); pending.reject(new Error('Writing cancelled.'));
  }
  async requestWriting(context: object, signal?: AbortSignal, clearOnFailure = false): Promise<string> {
    const check = () => { if (signal?.aborted) throw new Error('Writing cancelled.'); };
    check();
    const preparationStarted = Date.now();
    const initialSequence = this.sequence;
    const json = JSON.stringify(context);
    if (bytes(json) > 12000) throw new Error('Writing context exceeds the supported size.');
    try {
      await this.request('B', 'AIContext');
      check();
      let chunk = '';
      for (const character of json) {
        if (bytes(chunk + character) > 1024) {
          const payload = 'AIContext|' + chunk;
          if (await this.request('D', payload) !== payload) throw new Error('Writing context transfer failed.');
          check();
          chunk = '';
        }
        chunk += character;
      }
      if (chunk) {
        const payload = 'AIContext|' + chunk;
        if (await this.request('D', payload) !== payload) throw new Error('Writing context transfer failed.');
      }
      check();
    } catch (error) {
      // Wait for the last chunk acknowledgement before resetting the preparation buffer.
      if (clearOnFailure && this.available) {
        try { await this.request('B', 'AIContext'); }
        catch { this.close(); }
      }
      throw error;
    }
    console.debug(`[LivingPast performance] ai_prepare_ms=${Date.now() - preparationStarted} messages=${this.sequence - initialSequence} bytes=${bytes(json)}`);
    const response = this.request('N');
    if (!clearOnFailure || !signal) return response;
    const cancel = () => this.cancelWriting();
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
    try { return await response; }
    finally { signal.removeEventListener('abort', cancel); }
  }
  async write(field: 'Role' | 'History' | 'SharedPersonal' | 'Personal' | 'Profile' | 'BondHistory', value: string): Promise<void> {
    const chunks = value ? splitNarrative(value, 1024) : [''];
    if (field === 'Role' && bytes(value) > 96) throw new Error('Keep the relationship to 96 UTF-8 bytes or fewer.');
    for (const [index, chunk] of chunks.entries()) {
      const payload = (index === 0 ? '=' : '') + field + '|' + chunk;
      if (await this.request('D', payload) !== payload) throw new Error('Draft transfer could not be verified');
    }
  }
}
