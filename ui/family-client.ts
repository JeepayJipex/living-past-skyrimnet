import { bytes } from './protocol.ts';
import { splitNarrative } from './narrative.ts';

type Pending = { id: string; op: string; resolve: (value: string) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };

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
  close(): void {
    this.closed = true;
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(new Error('Session closed; reopen to check saved data'));
      this.pending = undefined;
    }
  }
  request(op: string, value = ''): Promise<string> {
    if (this.closed || this.pending || !/^[OFGMRBDKXPY]$/.test(op) || bytes(value) > 160 || this.sequence >= 9999) return Promise.reject(new Error('Family bridge unavailable'));
    const id = this.session + String(++this.sequence).padStart(4, '0');
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending = undefined; this.closed = true; reject(new Error('No response; reopen to check saved data')); }, 5000);
      this.pending = {id, op, resolve, reject, timer};
      try { this.send(`5|${id}|${op}|Q|${String(bytes(value)).padStart(4, '0')}|${value}`); }
      catch { this.close(); }
    });
  }
  receive(frame: string): void {
    const match = /^5\|([0-9a-f]{16}[0-9]{4})\|([OFGMRBDKXPY])\|([SE])\|(\d{4})\|/.exec(frame);
    const pending = this.pending;
    if (!match || !pending || match[1] !== pending.id || match[2] !== pending.op) return;
    const value = frame.slice(match[0].length);
    if (bytes(value) !== Number(match[4]) || bytes(value) > 4096) return;
    this.pending = undefined;
    clearTimeout(pending.timer);
    if (match[3] === 'E') pending.reject(new Error(value || 'Game rejected the request'));
    else pending.resolve(value);
  }
  async read(field: 'FamilyId' | 'Role' | 'History' | 'SharedPersonal' | 'Personal', revision: number): Promise<string> {
    let value = '';
    for (;;) {
      const part = await this.request('R', field + '|' + bytes(value) + '|' + revision);
      if (!part) return value;
      if (bytes(part) > 128 || bytes(value + part) > 2048) throw new Error('Invalid saved data response');
      value += part;
    }
  }
  async write(field: 'Role' | 'History' | 'SharedPersonal' | 'Personal', value: string): Promise<void> {
    const chunks = value ? splitNarrative(value) : [];
    if (field === 'Role' && bytes(value) > 96) throw new Error('Keep the relationship to 96 UTF-8 bytes or fewer.');
    await this.request('B', field);
    for (const chunk of chunks) {
      const payload = field + '|' + chunk;
      if (await this.request('D', payload) !== payload) throw new Error('Draft transfer could not be verified');
    }
  }
}
