import { BondClient, bondKinds, type Bond, type BondKind, type BondSummary, type Candidate } from './bond-client';
import { bondIcon } from './bond-icon';
import { FamilyClient, randomSession } from './family-client';
import { bytes } from './protocol';
import { RelationshipsClient, bondHistoryPreview, hasHistoryConflict, sanitizeRelationshipHistory, type LinkedActor, type RelationshipState } from './relationships-client';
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
  private readonly linked = new Map<string, LinkedActor>();
  private relationshipClient?: RelationshipsClient;
  private relationship?: RelationshipState;
  private syncEnabled = false;
  private rosterCursor = -1;
  private rosterTotal = 0;
  private rosterSkipped = 0;
  private customPreview = false;
  private syncConflict = false;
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
    node('bonds-sync-enabled').addEventListener('change', () => this.changeSync());
    node('bonds-sync-refresh').addEventListener('click', () => this.refreshRoster());
    node('bonds-sync-more').addEventListener('click', () => this.refreshRoster(false));
    node('bond-sync-linked').addEventListener('change', () => this.detach());
    node('bond-sync-import').addEventListener('click', () => this.useExternalHistory());
    node('bond-sync-text').addEventListener('input', () => { this.customPreview = true; this.updateRelationships(); });
    node('bond-sync-retry').addEventListener('click', () => this.retrySync());
    node('bond-sync-replace').addEventListener('click', () => this.confirm(
      'Replace Relationships history?', 'Apply the preview to this playthrough. An enrolled character may be reassessed and gain standing.', 'Replace history', () => this.retrySync(true),
    ));
  }

  receive(frame: string): void { this.client?.bridge.receive(frame); }

  close(preserveDrafts = false): void {
    this.epoch++;
    if (!this.panel.hidden) this.writing.close();
    this.client?.bridge.close();
    this.client = undefined;
    this.connected = false;
    this.relationshipClient = undefined;
    this.relationship = undefined;
    this.syncEnabled = false;
    this.rosterCursor = -1;
    this.linked.clear();
    this.current = undefined;
    this.entries = [];
    this.established.replaceChildren();
    this.unsaved.replaceChildren();
    node('bonds-linked').replaceChildren();
    node('bonds-relationships-controls').hidden = true;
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
      if (client.relationshipsVersionSupported) {
        this.relationshipClient = new RelationshipsClient(client.bridge);
        try {
          const enabled = await this.relationshipClient.setting();
          if (epoch !== this.epoch) return;
          this.syncEnabled = enabled;
          node<HTMLInputElement>('bonds-sync-enabled').checked = enabled;
          node('bonds-relationships-controls').hidden = false;
          node('bonds-sync-refresh').hidden = !enabled;
          node('bonds-sync-status').textContent = '';
          if (enabled) await this.readRoster(epoch, true);
        } catch (error) {
          if (epoch === this.epoch) this.status.textContent = String(error instanceof Error ? error.message : error);
        }
      }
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
    if (!this.busy) this.updateRelationships();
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
    const linked = [...this.linked.values()].filter(actor => !savedIds.has(actor.id) && !this.drafts.has(actor.id));
    const rows = [...this.entries, ...drafts, ...linked];
    const sameName = (bond: Candidate) => rows.some(other => other.id !== bond.id && other.name === bond.name);
    this.established.replaceChildren(...this.entries.map(bond => this.makeRow(
      bond, bond.kind, [bond.nature, this.linked.get(bond.id)?.standing, this.drafts.has(bond.id) ? 'Draft' : ''].filter(Boolean).join(' · '), sameName(bond),
    )));
    this.unsaved.replaceChildren(...drafts.map(bond => this.makeRow(
      bond, bond.kind, 'Draft · ' + (bond.nature || bondKinds[bond.kind]), sameName(bond),
    )));
    node('bonds-draft-section').hidden = !drafts.length;
    node('bonds-linked').replaceChildren(...linked.map(actor => this.makeRow(actor, 'person', actor.standing, sameName(actor))));
    node('bonds-linked-section').hidden = !this.syncEnabled || (!linked.length && this.rosterCursor < 0);
    node('bonds-sync-more').hidden = this.rosterCursor < 0;
    this.list.scrollTop = scroll;
    node('bonds-intro-copy').textContent = this.entries.length || linked.length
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
      const draft = this.drafts.get(id);
      const bond = draft ?? await client.read(id);
      if (epoch !== this.epoch) return;
      this.relationship = undefined;
      this.customPreview = false;
      this.syncConflict = false;
      let relationship: RelationshipState | undefined;
      if (this.syncEnabled && this.relationshipClient && bond.available) {
        try { relationship = await this.readRelationships(bond.id, epoch); }
        catch (error) { if (epoch === this.epoch) node('bonds-sync-status').textContent = String(error instanceof Error ? error.message : error); }
      }
      if (epoch !== this.epoch) return;
      const linked = relationship?.enrolled || this.linked.has(id);
      this.edit(!draft && bond.revision <= 0 && linked ? { ...bond, kind: 'custom', nature: '' } : bond);
    });
  }

  private edit(bond: Bond, focus = true): void {
    this.current = bond;
    this.kind.value = bond.kind;
    this.nature.value = bond.kind === 'custom' ? bond.nature : '';
    this.history.value = bond.history;
    node('bond-name').textContent = bond.name;
    node('bond-state').textContent = !bond.available ? 'Established bond · Character unavailable' : bond.revision > 0 ? 'Established bond' : this.relationship?.enrolled ? 'Relationships link' : 'New bond';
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
    this.updateRelationships();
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
      if (this.syncEnabled && saved.available && this.relationshipClient) {
        if (!this.relationship) await this.readRelationships(saved.id, epoch);
        if (epoch === this.epoch && this.relationship && !this.relationship.detached) await this.applyRelationships(saved, epoch);
      }
    });
  }

  private remove(): void {
    const bond = this.current;
    const client = this.client;
    if (!bond || !client) return;
    this.confirm('Remove this bond?', 'Remove your Living Past entry for ' + bond.name + '? Their Relationships record remains in its roster.', 'Remove bond', () => void this.run('Removing bond…', async epoch => {
      await client.remove(bond);
      if (epoch !== this.epoch) return;
      this.entries = this.entries.filter(entry => entry.id !== bond.id);
      this.drafts.delete(bond.id);
      this.markDirty(this.drafts.size > 0);
      this.show('intro');
      this.status.textContent = 'Bond removed.';
    }));
  }

  private changeSync(): void {
    const client = this.relationshipClient;
    if (!client) return;
    const enabled = node<HTMLInputElement>('bonds-sync-enabled').checked;
    void this.run('Updating Relationships settings…', async epoch => {
      try {
        const accepted = await client.setting(enabled);
        if (epoch !== this.epoch) return;
        this.syncEnabled = accepted;
        node('bonds-sync-refresh').hidden = !accepted;
        this.linked.clear();
        this.relationship = undefined;
        this.rosterCursor = -1;
        if (accepted) {
          await this.readRoster(epoch, true);
          if (epoch === this.epoch && this.current?.available) await this.readRelationships(this.current.id, epoch);
        } else {
          node('bonds-sync-status').textContent = '';
          this.renderList();
        }
        if (epoch === this.epoch) this.status.textContent = '';
      } finally {
        if (epoch === this.epoch) node<HTMLInputElement>('bonds-sync-enabled').checked = this.syncEnabled;
      }
    });
  }

  private refreshRoster(reset = true): void {
    void this.run('Reading the Relationships roster…', async epoch => {
      await this.readRoster(epoch, reset);
      if (reset && epoch === this.epoch && this.current?.available) await this.readRelationships(this.current.id, epoch);
      if (epoch === this.epoch) this.status.textContent = '';
    });
  }

  private async readRoster(epoch: number, reset: boolean): Promise<void> {
    const client = this.relationshipClient;
    if (!client || !this.syncEnabled) return;
    let cursor = reset ? 0 : this.rosterCursor;
    if (cursor < 0) return;
    const rows = new Map(reset ? [] : this.linked);
    let total = reset ? 0 : this.rosterTotal;
    let skipped = reset ? 0 : this.rosterSkipped;
    // Load in bounded groups. More roster entries remain reachable through Load more.
    for (let pageIndex = 0; pageIndex < 8 && cursor >= 0; pageIndex++) {
      const page = await client.page(cursor);
      if (epoch !== this.epoch) return;
      total = page.total;
      skipped += page.skipped;
      cursor = page.next;
      for (const actor of page.actors) rows.set(actor.id, actor);
    }
    this.linked.clear();
    for (const [id, actor] of rows) this.linked.set(id, actor);
    this.rosterCursor = cursor;
    this.rosterTotal = total;
    this.rosterSkipped = skipped;
    this.reportRoster();
    this.renderList();
  }

  private reportRoster(): void {
    const progress = this.rosterCursor < 0 ? this.rosterTotal : this.rosterCursor;
    const remaining = this.rosterCursor < 0 ? '' : ' More entries are available.';
    const skipped = this.rosterSkipped ? ' ' + this.rosterSkipped + ' unsupported or unavailable.' : '';
    node('bonds-sync-status').textContent = progress + ' of ' + this.rosterTotal + ' roster entries checked.' + skipped + remaining + ' The game runs while sync is enabled.';
  }

  private async readRelationships(id: string, epoch: number): Promise<RelationshipState | undefined> {
    const client = this.relationshipClient;
    if (!client) return;
    const state = await client.read(id);
    if (epoch !== this.epoch) return;
    this.relationship = state;
    this.updateRelationships();
    return state;
  }

  private updateRelationships(): void {
    const state = this.relationship;
    const bond = this.current;
    const usable = !!(state && bond && this.syncEnabled);
    node('bond-sync-details').hidden = !usable;
    if (!usable || !state || !bond) return;
    node<HTMLInputElement>('bond-sync-linked').checked = !state.detached;
    node('bond-sync-standing').textContent = state.enrolled
      ? 'Current standing: ' + state.standing + '. Sharing changed history can trigger a re-read and raise standing.'
      : 'Saving a linked bond shares its history and enrolls this character in Relationships.';
    node('bond-sync-existing').hidden = !state.history;
    node('bond-sync-history').textContent = state.history;
    node('bond-sync-preview').hidden = state.detached;
    const preview = node<HTMLTextAreaElement>('bond-sync-text');
    if (!this.customPreview) preview.value = bondHistoryPreview(bond);
    const length = bytes(sanitizeRelationshipHistory(preview.value));
    node('bond-sync-length').textContent = length + ' / 400 bytes. '
      + (length > 400 ? 'Shorten this preview before sharing. Your full Living Past story is preserved.' : 'Relationships shares this history across saves of the same playthrough.');
    const conflict = hasHistoryConflict(state, sanitizeRelationshipHistory(preview.value));
    node('bond-sync-replace').hidden = !(this.syncConflict && conflict);
    node<HTMLButtonElement>('bond-sync-retry').disabled = this.busy || bond.revision <= 0 || this.drafts.has(bond.id) || state.detached;
    node<HTMLButtonElement>('bond-sync-replace').disabled = this.busy || bond.revision <= 0 || this.drafts.has(bond.id) || state.detached;
  }

  private detach(): void {
    const client = this.relationshipClient;
    const bond = this.current;
    if (!client || !bond) return;
    const flag = !node<HTMLInputElement>('bond-sync-linked').checked;
    void this.run('Updating this link…', async epoch => {
      const state = await client.detach(bond.id, flag);
      if (epoch !== this.epoch) return;
      this.relationship = state;
      if (flag) this.linked.delete(bond.id);
      else if (state.enrolled) this.linked.set(bond.id, { id: bond.id, name: bond.name, standing: state.standing });
      this.renderList();
      this.status.textContent = flag ? 'Detached from Living Past sync. The Relationships record remains.' : 'Linked. Save or sync this bond to share the preview.';
    });
  }

  private useExternalHistory(): void {
    const remote = this.relationship?.history;
    if (!remote || !this.current) return;
    this.history.value = remote;
    this.customPreview = true;
    node<HTMLTextAreaElement>('bond-sync-text').value = remote;
    this.changed();
    this.history.focus();
  }

  private retrySync(replace = false): void {
    const bond = this.current;
    if (!bond || bond.revision <= 0 || this.drafts.has(bond.id)) return;
    void this.run('Syncing with Relationships…', epoch => this.applyRelationships(bond, epoch, replace));
  }

  private async applyRelationships(bond: Bond, epoch: number, replace = false): Promise<void> {
    const client = this.relationshipClient;
    if (!client || !this.syncEnabled || !this.relationship || this.relationship.detached) return;
    const preview = node<HTMLTextAreaElement>('bond-sync-text').value;
    const seenHistory = this.relationship.history;
    const state = await client.read(bond.id);
    if (epoch !== this.epoch) return;
    this.relationship = state;
    if (state.detached) {
      this.status.textContent = 'Bond saved locally. This character is detached.';
      return;
    }
    const normalized = sanitizeRelationshipHistory(preview);
    // A replacement authorizes only the upstream value shown in the confirmation.
    if (hasHistoryConflict(state, normalized) && (!replace || state.history !== seenHistory)) {
      this.syncConflict = true;
      this.status.textContent = state.history
        ? 'Bond saved locally. Review the current Relationships history before replacing it.'
        : 'Bond saved locally. The Relationships history was cleared. Confirm before sharing again.';
      return;
    }
    const verified = await client.apply(bond, state.history, preview);
    if (epoch !== this.epoch) return;
    this.relationship = verified;
    this.syncConflict = false;
    if (verified.enrolled) this.linked.set(bond.id, { id: bond.id, name: bond.name, standing: verified.standing });
    this.renderList();
    this.status.textContent = verified.enrolled ? 'Relationships history and enrollment verified.' : 'Relationships enrollment could not be verified.';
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
