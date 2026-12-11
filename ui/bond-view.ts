import { BondClient, bondKinds, type Bond, type BondKind, type BondSummary, type Candidate } from './bond-client';
import { bondIcon } from './bond-icon';
import { FamilyClient, randomSession } from './family-client';
import { bytes } from './protocol';
import type { WritingAssistant } from './writing-assistant';
import type { WritingAction, WritingTarget } from './writing-session';

const node = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export class BondView {
  private readonly panel = node('bonds-panel');
  private readonly list = node('bonds-entries');
  private readonly established = node('bonds-established');
  private readonly unsaved = node('bonds-drafts');
  private readonly status = node('bonds-status');
  private readonly kind = node<HTMLSelectElement>('bond-kind');
  private readonly nature = node<HTMLInputElement>('bond-nature');
  private readonly history = node<HTMLTextAreaElement>('bond-history');
  private readonly retry = node<HTMLButtonElement>('bonds-retry');
  private readonly drafts = new Map<string, Bond>();
  private entries: BondSummary[] = [];
  private client?: BondClient;
  private current?: Bond;
  private writingAbort?: AbortController;
  private epoch = 0;
  private connected = false;
  private screen: 'intro' | 'picker' | 'editor' = 'intro';
  private busy = false;

  get bridgeBusy(): boolean { return this.busy || this.client?.bridge.inFlight === true; }

  constructor(
    private readonly writing: WritingAssistant,
    private readonly markDirty: (dirty: boolean) => void,
    private readonly confirm: (title: string, message: string, label: string, action: () => void) => void,
  ) {
    for (const [kind, label] of Object.entries(bondKinds)) this.kind.add(new Option(label, kind));
    node('bonds-list').addEventListener('click', () => this.show('intro'));
    node('bonds-new').addEventListener('click', () => this.pick());
    node('bond-refresh').addEventListener('click', () => this.pick(false));
    this.retry.addEventListener('click', () => void this.open());
    this.kind.addEventListener('change', () => this.changed());
    this.nature.addEventListener('input', () => this.changed());
    this.history.addEventListener('input', () => this.changed());
    node('bond-save').addEventListener('click', () => this.save());
    node('bond-remove').addEventListener('click', () => this.remove());
    node('bond-discard').addEventListener('click', () => this.discard());
    node('bond-scribe-nature').addEventListener('click', () => this.scribe('bondNature', this.nature));
    node('bond-scribe-history').addEventListener('click', () => this.scribe('bondHistory', this.history));
  }

  receive(frame: string): void { this.client?.bridge.receive(frame); }

  close(preserveDrafts = false): void {
    this.epoch++;
    if (!this.panel.hidden) this.writing.close();
    this.client?.bridge.close();
    this.client = undefined;
    this.connected = false;
    this.current = undefined;
    this.entries = [];
    this.established.replaceChildren();
    this.unsaved.replaceChildren();
    this.nature.value = '';
    this.history.value = '';
    node('bond-name').textContent = '';
    node('bond-crosshair').replaceChildren();
    node('bond-nearby').replaceChildren();
    this.panel.hidden = true;
    this.busy = false;
    if (!preserveDrafts) this.drafts.clear();
    this.markDirty(this.drafts.size > 0);
  }

  async open(): Promise<void> {
    this.close(true);
    this.panel.hidden = false;
    this.show('intro', false);
    if (!window.magelight) { this.status.textContent = 'Available in Skyrim.'; this.controls(); return; }
    const client = new BondClient(new FamilyClient(randomSession(), frame => window.magelight!.send('lpEvent', frame)));
    this.client = client;
    await this.run('Reading your bonds…', async epoch => {
      const relationships = await client.open();
      const entries = await client.list();
      if (epoch !== this.epoch) return;
      this.connected = true;
      this.entries = entries;
      node('bond-relationships').hidden = !relationships;
      node('bond-relationships-status').textContent = relationships;
      this.renderList();
      this.status.textContent = '';
    });
  }

  private show(screen: typeof this.screen, focus = true): void {
    this.screen = screen;
    node('bonds-intro').hidden = screen !== 'intro';
    node('bonds-picker').hidden = screen !== 'picker';
    node('bond-editor').hidden = screen !== 'editor';
    for (const [id, active] of [['bonds-list', screen !== 'picker'], ['bonds-new', screen === 'picker']] as const) {
      if (active) node(id).setAttribute('aria-current', 'page');
      else node(id).removeAttribute('aria-current');
    }
    if (screen !== 'editor') this.current = undefined;
    this.renderList();
    this.status.textContent = '';
    if (focus) node(screen === 'intro' ? 'bonds-intro-title' : screen === 'picker' ? 'bonds-picker-title' : 'bond-name').focus();
  }

  private controls(): void {
    const unavailable = !this.connected || !this.client?.bridge.available;
    for (const control of Array.from(this.panel.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('button, input, select, textarea'))) {
      control.disabled = this.busy || (control !== this.retry && control.id !== 'bond-discard' && unavailable);
    }
    this.retry.hidden = this.busy || !unavailable || !window.magelight;
    this.panel.setAttribute('aria-busy', String(this.busy));
  }

  private async run(message: string, work: (epoch: number) => Promise<void>): Promise<void> {
    if (this.busy) return;
    const epoch = this.epoch;
    this.busy = true;
    this.controls();
    this.status.textContent = message;
    try {
      await work(epoch);
    } catch (error) {
      if (epoch === this.epoch) this.status.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      if (epoch === this.epoch) { this.busy = false; this.controls(); }
    }
  }

  private makeRow(actor: Candidate, icon: Parameters<typeof bondIcon>[0], detail: string, distinct: boolean, candidate = false): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = candidate ? 'bond-row bond-candidate' : 'bond-row';
    button.title = actor.id;
    const copy = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = actor.name;
    const caption = document.createElement('small');
    caption.textContent = distinct ? detail + ' · ' + actor.id : detail;
    copy.append(name, caption);
    button.append(bondIcon(icon), copy);
    button.addEventListener('click', () => this.select(actor.id));
    if (actor.id === this.current?.id && this.screen === 'editor') button.setAttribute('aria-current', 'true');
    return button;
  }

  private renderList(): void {
    const scroll = this.list.scrollTop;
    const savedIds = new Set(this.entries.map(bond => bond.id));
    const drafts = Array.from(this.drafts.values()).filter(bond => !savedIds.has(bond.id));
    const rows = [...this.entries, ...drafts];
    const sameName = (bond: BondSummary) => rows.some(other => other.id !== bond.id && other.name === bond.name);
    this.established.replaceChildren(...this.entries.map(bond => this.makeRow(
      bond, bond.kind, this.drafts.has(bond.id) ? bond.nature + ' · Draft' : bond.nature, sameName(bond),
    )));
    this.unsaved.replaceChildren(...drafts.map(bond => this.makeRow(
      bond, bond.kind, 'Draft · ' + (bond.nature || bondKinds[bond.kind]), sameName(bond),
    )));
    node('bonds-draft-section').hidden = !drafts.length;
    this.list.scrollTop = scroll;
    node('bonds-intro-copy').textContent = this.entries.length
      ? 'Choose an established bond or start a new one.'
      : 'Your journal has no established bonds yet.';
  }

  private pick(focus = true): void {
    const client = this.client;
    if (!client || this.busy) return;
    this.show('picker', focus);
    node('bond-crosshair').textContent = 'Reading opening target…';
    node('bond-nearby').replaceChildren();
    node('bond-nearby-note').textContent = '';
    void this.run('Looking for nearby characters…', async epoch => {
      try {
        const { target, targetState, nearby, nearbyState } = await client.discover();
        if (epoch !== this.epoch) return;
        const crosshair = node('bond-crosshair');
        const actors = target ? [target, ...nearby] : nearby;
        const ambiguous = (actor: Candidate) => actors.some(other => other.id !== actor.id && other.name === actor.name);
        if (target) {
          crosshair.replaceChildren(this.makeRow(target, 'crosshair', this.entries.some(row => row.id === target.id) ? 'Existing bond · Open' : 'At journal opening', ambiguous(target), true));
        } else {
          crosshair.textContent = targetState === 'unstable' ? 'The targeted character is unavailable or has no supported durable identity.' : 'No character was targeted when the journal opened.';
        }
        node('bond-nearby').replaceChildren(...nearby.map(actor =>
          this.makeRow(actor, 'person', this.entries.some(row => row.id === actor.id) ? 'Existing bond · Open' : 'Nearby', ambiguous(actor), true)));
        const notes = [];
        if (nearbyState === 'error') notes.push('Could not read nearby characters. Try Refresh.');
        else if (nearbyState === 'unavailable') notes.push('Nearby discovery requires powerofthree’s Papyrus Extender.');
        else if (!nearby.length) notes.push('No other eligible characters nearby.');
        if (nearbyState === 'limited') notes.push('The local search reached its candidate limit.');
        if (nearbyState === 'filtered') notes.push('Characters without a supported durable identity were skipped.');
        node('bond-nearby-note').textContent = notes.join(' ');
        this.status.textContent = '';
      } catch (error) {
        if (epoch === this.epoch) node('bond-crosshair').textContent = 'The opening target could not be read.';
        throw error;
      }
    });
  }

  private select(id: string): void {
    const client = this.client;
    if (!client) return;
    void this.run('Reading the bond…', async epoch => {
      const bond = this.drafts.get(id) ?? await client.read(id);
      if (epoch !== this.epoch) return;
      this.edit(bond);
    });
  }

  private edit(bond: Bond, focus = true): void {
    this.current = bond;
    this.kind.value = bond.kind;
    this.nature.value = bond.kind === 'custom' ? bond.nature : '';
    this.history.value = bond.history;
    node('bond-name').textContent = bond.name;
    node('bond-state').textContent = !bond.available ? 'Established bond · Character unavailable' : bond.revision > 0 ? 'Established bond' : 'New bond';
    node('bond-remove').hidden = bond.revision <= 0;
    this.updateEditor();
    this.show('editor', focus);
  }

  private updateEditor(): void {
    node('bond-custom').hidden = this.kind.value !== 'custom';
    node('bond-emblem').replaceChildren(bondIcon(this.kind.value as BondKind));
    node('bond-discard').hidden = !this.current || this.current.revision > 0 || !this.drafts.has(this.current.id);
    node('bond-nature-count').textContent = bytes(this.nature.value) + ' / 96 bytes';
    node('bond-history-count').textContent = bytes(this.history.value) + ' / 2048 bytes';
  }

  private changed(): void {
    if (!this.current) return;
    const kind = this.kind.value as BondKind;
    const firstEdit = !this.drafts.has(this.current.id);
    this.current = { ...this.current, kind, nature: this.nature.value, history: this.history.value };
    this.drafts.set(this.current.id, this.current);
    if (firstEdit) this.renderList();
    this.markDirty(true);
    this.updateEditor();
  }

  private discard(): void {
    const bond = this.current;
    if (!bond || bond.revision > 0 || !this.drafts.has(bond.id)) return;
    this.confirm('Discard this draft?', 'Discard your unsaved bond with ' + bond.name + '?', 'Discard draft', () => {
      this.drafts.delete(bond.id);
      this.markDirty(this.drafts.size > 0);
      this.show('intro');
      this.status.textContent = 'Draft discarded.';
    });
  }

  private save(): void {
    const bond = this.current;
    const client = this.client;
    if (!bond || !client) return;
    void this.run('Saving bond…', async epoch => {
      const saved = await client.save(bond);
      if (epoch !== this.epoch) return;
      this.drafts.delete(saved.id);
      this.markDirty(this.drafts.size > 0);
      const index = this.entries.findIndex(entry => entry.id === saved.id);
      if (index >= 0) this.entries[index] = saved;
      else this.entries.push(saved);
      this.edit(saved, false);
      this.status.textContent = 'Bond saved.';
    });
  }

  private remove(): void {
    const bond = this.current;
    const client = this.client;
    if (!bond || !client) return;
    this.confirm('Remove this bond?', 'Remove your established bond with ' + bond.name + ' from this playthrough?', 'Remove bond', () => void this.run('Removing bond…', async epoch => {
      await client.remove(bond);
      if (epoch !== this.epoch) return;
      this.entries = this.entries.filter(entry => entry.id !== bond.id);
      this.drafts.delete(bond.id);
      this.markDirty(this.drafts.size > 0);
      this.show('intro');
      this.status.textContent = 'Bond removed.';
    }));
  }

  private scribe(target: 'bondNature' | 'bondHistory', editor: HTMLInputElement | HTMLTextAreaElement): void {
    const bond = this.current;
    const client = this.client;
    if (!bond || !client) return;
    const epoch = this.epoch;
    this.writing.open(target, editor, editor.value ? 'improve' : 'generate', {
      request: context => {
        if (epoch !== this.epoch || bond.id !== this.current?.id) return Promise.reject(new Error('The active bond changed.'));
        this.writingAbort = new AbortController();
        return client.bridge.requestWriting(context, this.writingAbort.signal);
      },
      provideContext: (field: WritingTarget, draft: string, guidance: string, action: WritingAction) => ({
        target: field, draft, guidance, action, saveEpoch: epoch, bondId: bond.id, bondName: bond.name,
        bondNature: this.kind.value === 'custom' ? this.nature.value : bondKinds[this.kind.value as BondKind],
      }),
      cancel: () => { this.writingAbort?.abort(); client.bridge.cancelWriting(); },
    });
  }
}
