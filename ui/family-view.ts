import { FamilyClient } from './family-client';
import { bytes } from './protocol';
import { splitNarrative } from './narrative';
import { validateLabel } from './chronicle-client';

const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!;
const randomSession = (): string => {
  const random = new Uint8Array(8);
  crypto.getRandomValues(random);
  return Array.from(random, value => value.toString(16).padStart(2, '0')).join('');
};

type Family = { index: number; id: string; name: string; location: string };
export class FamilyView {
  private client?: FamilyClient;
  private generation = 0;
  private revision = 0;
  private personalRevision = 0;
  private activeId = '';
  private selected?: Family;
  private families: Family[] = [];
  private dirty = false;
  private busy = false;
  private panel = element<HTMLElement>('family-panel');
  private browse = element<HTMLElement>('family-browse');
  private editor = element<HTMLElement>('family-editor');
  private personal = element<HTMLElement>('personal-editor');
  private feedback = element<HTMLElement>('family-feedback');
  private role = element<HTMLSelectElement>('family-role');
  private custom = element<HTMLInputElement>('family-custom');
  private history = element<HTMLTextAreaElement>('family-history');
  private shared = element<HTMLTextAreaElement>('family-shared');
  private personalHistory = element<HTMLTextAreaElement>('personal-history');
  private key = element<HTMLButtonElement>('family-key');
  private deactivate = element<HTMLButtonElement>('family-deactivate');
  private confirmation = element<HTMLElement>('family-deactivate-confirm');
  private readonly requestDiscard: (action: () => void) => void;
  private readonly markDirty: (dirty: boolean) => void;
  constructor(requestDiscard: (action: () => void) => void, markDirty: (dirty: boolean) => void) {
    this.requestDiscard = requestDiscard;
    this.markDirty = markDirty;
    this.role.addEventListener('change', () => { this.custom.hidden = this.role.value !== 'custom'; this.change(); });
    for (const input of [this.custom, this.history, this.shared, this.personalHistory]) input.addEventListener('input', () => this.change());
    element('family-save').addEventListener('click', () => {
      if (this.activeId && this.selected?.id !== this.activeId) element('family-replace-confirm').hidden = false;
      else void this.save();
    });
    element('family-replace-cancel').addEventListener('click', () => { element('family-replace-confirm').hidden = true; });
    element('family-replace-accept').addEventListener('click', () => { element('family-replace-confirm').hidden = true; void this.save(); });
    element('personal-save').addEventListener('click', () => void this.savePersonal());
    element('family-key').addEventListener('click', () => void this.deliverKey());
    element('family-back').addEventListener('click', () => this.requestDiscard(() => this.showBrowse()));
    this.deactivate.addEventListener('click', () => { this.confirmation.hidden = false; });
    element('missing-deactivate').addEventListener('click', () => { this.confirmation.hidden = false; });
    element('family-deactivate-cancel').addEventListener('click', () => { this.confirmation.hidden = true; });
    element('family-deactivate-accept').addEventListener('click', () => void this.deactivateOrigin());
  }
  receive(frame: string): void { this.client?.receive(frame); }
  close(): void {
    ++this.generation; this.client?.close(); this.client = undefined;
    this.panel.hidden = true; this.editor.hidden = true; this.personal.hidden = true;
    this.confirmation.hidden = true; element('family-replace-confirm').hidden = true; this.history.value = ''; this.shared.value = '';
    this.personalHistory.value = ''; this.custom.value = ''; this.selected = undefined;
    this.families = []; this.dirty = false; this.busy = false;
  }
  private change(): void {
    this.dirty = true; this.markDirty(true);
    element('family-count').textContent = `${bytes(this.history.value)} / 2048 bytes`;
    element('personal-count').textContent = `${bytes(this.personalHistory.value)} / 2048 bytes`;
  }
  private clean(): void { this.dirty = false; this.markDirty(false); }
  private setBusy(value: boolean): void {
    this.busy = value;
    for (const button of this.panel.querySelectorAll<HTMLButtonElement>('button')) button.disabled = value;
  }
  async open(mode: 'families' | 'personal'): Promise<void> {
    this.close(); const turn = ++this.generation;
    this.panel.hidden = false; this.browse.hidden = mode !== 'families'; this.editor.hidden = true; this.personal.hidden = mode !== 'personal';
    this.feedback.textContent = ''; this.setBusy(true);
    if (!window.magelight) { this.feedback.textContent = 'Available in Skyrim.'; this.setBusy(false); return; }
    const client = new FamilyClient(randomSession(), frame => window.magelight!.send('lpEvent', frame));
    this.client = client;
    try {
      const summary = await client.request('O');
      const match = /^(\d+)\|(\d+)\|(\d+)$/.exec(summary);
      if (!match || Number(match[1]) > 32) throw new Error('Invalid family index');
      this.revision = Number(match[2]);
      this.personalRevision = Number(match[3]);
      this.activeId = await client.read('FamilyId', this.revision);
      if (mode === 'personal') {
        const text = await client.read('Personal', this.personalRevision);
        if (turn !== this.generation) return;
        this.personalHistory.value = text;
      } else {
        const problems: string[] = [];
        for (let index = 0; index < Number(match[1]); index++) {
          try {
            const id = await client.request('F', String(index));
            const name = await client.request('G', 'name');
            const location = await client.request('G', 'location');
            this.families.push({index, id, name, location});
          } catch (error) { problems.push(String(error)); }
        }
        if (turn !== this.generation) return;
        this.renderFamilies();
        if (problems.length) this.feedback.textContent = problems.join(' · ');
        else if (!this.families.length) this.feedback.textContent = 'No family packs were found.';
      }
      this.clean();
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
  private renderFamilies(): void {
    element('missing-family').hidden = !this.activeId || this.families.some(family => family.id === this.activeId);
    const container = element<HTMLElement>('families');
    container.replaceChildren(...this.families.map(family => {
      const button = document.createElement('button'); button.className = 'person'; button.type = 'button';
      const title = document.createElement('span'); title.textContent = family.name;
      const detail = document.createElement('small'); detail.textContent = family.location + (family.id === this.activeId ? ' · Active' : '');
      button.append(title, detail); button.addEventListener('click', () => this.requestDiscard(() => void this.choose(family)));
      return button;
    }));
  }
  private showBrowse(): void {
    this.clean(); this.selected = undefined; this.editor.hidden = true; this.browse.hidden = false;
    this.feedback.textContent = ''; this.renderFamilies();
  }
  private async choose(family: Family): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    const turn = this.generation; this.setBusy(true);
    try {
      if (await client.request('F', String(family.index)) !== family.id) throw new Error('Family packs changed. Reopen the journal.');
      const description = await client.request('G', 'description');
      const home = await client.request('G', 'home.name');
      const memberCount = Number(await client.request('G', 'members'));
      const hasKey = await client.request('G', 'key') === '1';
      const members: string[] = [];
      for (let i = 0; i < memberCount; i++) {
        const result = await client.request('M', String(i));
        members.push(result.slice(2) + (result.startsWith('1|') ? '' : ' · unavailable'));
      }
      let role = '', history = '', shared = '';
      if (family.id === this.activeId) {
        role = await client.read('Role', this.revision); history = await client.read('History', this.revision); shared = await client.read('SharedPersonal', this.revision);
      }
      if (turn !== this.generation) return;
      this.selected = family; this.browse.hidden = true; this.editor.hidden = false;
      element('family-name').textContent = family.name; element('family-location').textContent = family.location;
      element('family-description').textContent = description; element('family-home').textContent = home;
      element('family-members').replaceChildren(...members.map(name => { const li = document.createElement('li'); li.textContent = name; return li; }));
      const predefined = ['Adopted child', 'Brother or sister', 'Cousin', 'Raised by the family'];
      this.role.value = predefined.includes(role) ? role : role ? 'custom' : predefined[0];
      this.custom.hidden = this.role.value !== 'custom'; this.custom.value = this.role.value === 'custom' ? role : '';
      this.history.value = history; this.shared.value = shared;
      this.key.hidden = !hasKey || family.id !== this.activeId;
      this.deactivate.hidden = family.id !== this.activeId;
      element('family-count').textContent = `${bytes(history)} / 2048 bytes`;
      this.feedback.textContent = ''; this.clean();
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
  private async save(): Promise<void> {
    const client = this.client; if (!client || !this.selected || this.busy) return;
    const role = this.role.value === 'custom' ? this.custom.value : this.role.value;
    try { validateLabel(role); splitNarrative(this.history.value); if (this.shared.value) splitNarrative(this.shared.value); }
    catch (error) { this.feedback.textContent = String(error); return; }
    const turn = this.generation; this.setBusy(true);
    try {
      await client.write('Role', role); await client.write('History', this.history.value); await client.write('SharedPersonal', this.shared.value);
      const result = await client.request('K', String(this.revision));
      if (turn !== this.generation) return;
      if (!/^\d+$/.test(result) || Number(result) !== this.revision + 1) throw new Error('Unexpected origin revision');
      this.revision = Number(result); this.activeId = this.selected.id; this.clean();
      this.deactivate.hidden = false; this.key.hidden = await client.request('G', 'key') !== '1';
      this.feedback.textContent = 'Your family origin is active. Save your game to keep it.';
    } catch (error) { if (turn === this.generation) this.feedback.textContent = `Could not confirm activation. Reopen to check your saved origin. ${String(error)}`; }
    if (turn === this.generation) this.setBusy(false);
  }
  private async savePersonal(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    try { if (this.personalHistory.value) splitNarrative(this.personalHistory.value); }
    catch (error) { this.feedback.textContent = String(error); return; }
    const turn = this.generation; this.setBusy(true);
    try {
      await client.write('Personal', this.personalHistory.value);
      const revision = await client.request('P', String(this.personalRevision));
      if (Number(revision) !== this.personalRevision + 1) throw new Error('Unexpected backstory revision');
      this.personalRevision = Number(revision);
      if (turn !== this.generation) return;
      this.clean(); this.feedback.textContent = 'Your backstory is saved. Save your game to keep it.';
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
  private async deactivateOrigin(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    this.confirmation.hidden = true; const turn = this.generation; this.setBusy(true);
    try {
      const revision = await client.request('X', String(this.revision));
      if (turn !== this.generation) return;
      if (Number(revision) !== this.revision + 1) throw new Error('Unexpected origin revision');
      this.revision = Number(revision); this.activeId = ''; this.clean(); this.showBrowse();
      this.feedback.textContent = 'Your family origin is deactivated. Save your game to keep this change.';
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
  private async deliverKey(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    const turn = this.generation; this.setBusy(true);
    try { const result = await client.request('Y'); if (turn === this.generation) this.feedback.textContent = result; }
    catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
}
