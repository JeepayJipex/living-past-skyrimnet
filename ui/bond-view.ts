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
  private syncError = "";
  private connectionError = "";
  private entries: BondSummary[] = [];
  private client?: BondClient;
  private current?: Bond;
  private writingAbort?: AbortController;
  private epoch = 0;
  private connected = false;
  private screen: 'intro' | 'picker' | 'editor' = 'intro';
  private busy = false;
  private listing = false;
  private listingFailed = false;
  private rosterLoading = false;
  private rosterRefreshing = false;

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
    for (const [button, content] of [
      ['bonds-sync-settings', 'bonds-sync-options'],
      ['bond-sync-review', 'bond-sync-history-options'],
      ['bond-sync-link-options', 'bond-sync-link-controls'],
    ]) {
      node(button).addEventListener('click', () => this.disclose(button, content, Boolean(node(content).hidden)));
    }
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

  private disclose(button: string, content: string, expanded: boolean): void {
    node(content).hidden = !expanded;
    node(button).setAttribute('aria-expanded', String(expanded));
  }

  receive(frame: string): void { this.client?.bridge.receive(frame); }

  close(preserveDrafts = false): void {
    this.epoch++;
    if (!this.panel.hidden) this.writing.close();
    this.client?.bridge.close();
    this.client = undefined;
    this.connected = false;
    this.listing = false;
    this.listingFailed = false;
    this.rosterLoading = false;
    this.rosterRefreshing = false;
    this.relationshipClient = undefined;
    this.relationship = undefined;
    this.syncEnabled = false;
    this.syncError = '';
    this.connectionError = '';
    this.disclose('bonds-sync-settings', 'bonds-sync-options', false);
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
    const previous = this.listingFailed ? this.entries : [];
    this.close(true);
    this.entries = previous;
    this.panel.hidden = false;
    this.listing = true;
    this.show('intro', false);
    if (!window.magelight) {
      this.listing = false; this.renderList(); this.status.textContent = 'Available in Skyrim.'; this.controls(); return;
    }
    const client = new BondClient(new FamilyClient(randomSession(), frame => window.magelight!.send('lpEvent', frame)));
    this.client = client;
    const started = Date.now();
    await this.run('Reading your bonds…', async epoch => {
      let relationships: string;
      try {
        relationships = await client.open();
        const received: BondSummary[] = [];
        const entries = await client.list((page, next) => {
          if (epoch !== this.epoch) return;
          if (!received.length && (page.length || next < 0)) this.milestone('bonds_first_content', started, epoch);
          received.push(...page);
          this.entries = received;
          this.renderList();
        });
        if (epoch !== this.epoch) return;
        this.entries = entries;
      } catch (error) {
        if (epoch !== this.epoch) return;
        this.listingFailed = true;
        throw error;
      } finally {
        if (epoch === this.epoch) { this.listing = false; this.renderList(); }
      }
      if (epoch !== this.epoch) return;
      this.connected = true;
      node('bonds-relationships-controls').hidden = !relationships;
      node('bonds-sync-actions').hidden = !client.relationshipsVersionSupported;
      node('bonds-sync-connection').textContent = relationships;
      node('bonds-sync-status').textContent = '';
      this.renderList();
      this.status.textContent = '';
      if (client.relationshipsVersionSupported) {
        this.relationshipClient = new RelationshipsClient(client.bridge);
        this.status.textContent = 'Checking Relationships settings…';
        try {
          const enabled = await this.relationshipClient.setting();
          if (epoch !== this.epoch) return;
          this.syncEnabled = enabled;
          node<HTMLInputElement>('bonds-sync-enabled').checked = enabled;
          node('bonds-relationships-controls').hidden = false;
          node('bonds-sync-refresh').hidden = !enabled;
          this.reportRoster();
          this.status.textContent = '';
          if (enabled) await this.readRoster(epoch, true);
        } catch (error) {
          if (epoch === this.epoch) this.showConnectionError(error);
        }
      }
    });
  }

  private milestone(name: string, started: number, epoch: number): void {
    requestAnimationFrame(() => {
      if (epoch === this.epoch) console.debug(`[LivingPast performance] operation=${name} elapsed_ms=${Date.now() - started}`);
    });
  }

  private show(screen: typeof this.screen, focus = true): void {
    this.screen = screen;
    node('bonds-intro').hidden = screen !== 'intro';
    node('bonds-picker').hidden = screen !== 'picker';
    node('bond-editor').hidden = screen !== 'editor';
    node('bond-footer').hidden = screen !== 'editor';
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
    const unavailable = !this.connected || !this.client?.bridge.available || this.listingFailed;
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

  private makeRow(actor: Candidate, icon: Parameters<typeof bondIcon>[0], detail: string, distinct: boolean, candidate = false, standing = ''): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = candidate ? 'bond-row bond-candidate' : 'bond-row';
    button.disabled = this.busy;
    button.title = actor.id;
    const copy = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = actor.name;
    const caption = document.createElement('small');
    caption.textContent = distinct ? detail + ' · ' + actor.id : detail;
    copy.append(name, caption);
    if (standing) {
      const current = document.createElement('small');
      current.className = 'bond-row-standing';
      current.textContent = 'Current: ' + standing;
      copy.append(current);
    }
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
    const firstId = new Map<string, string>();
    const sharedNames = new Set<string>();
    for (const {id, name} of rows) {
      const previous = firstId.get(name);
      if (previous === undefined) firstId.set(name, id);
      else if (previous !== id) sharedNames.add(name);
    }
    this.established.replaceChildren(...this.entries.map(bond => this.makeRow(
      bond, bond.kind, [bond.nature, this.drafts.has(bond.id) ? 'Draft' : ''].filter(Boolean).join(' · '), sharedNames.has(bond.name), false, this.linked.get(bond.id)?.standing,
    )));
    this.unsaved.replaceChildren(...drafts.map(bond => this.makeRow(
      bond, bond.kind, 'Draft · ' + (bond.nature || bondKinds[bond.kind]), sharedNames.has(bond.name),
    )));
    node('bonds-draft-section').hidden = !drafts.length;
    node('bonds-linked').replaceChildren(...linked.map(actor => this.makeRow(actor, 'person', 'Imported from Relationships', sharedNames.has(actor.name), false, actor.standing)));
    node('bonds-linked-section').hidden = !this.syncEnabled || (!linked.length && this.rosterCursor < 0);
    node('bonds-sync-more').hidden = this.rosterCursor < 0;
    this.list.scrollTop = scroll;
    node('bonds-skeleton').hidden = !this.listing || this.entries.length > 0;
    node('bonds-intro-copy').textContent = this.listing || this.listingFailed
      ? this.entries.length + ' saved bonds loaded' + (this.listing ? ' so far.' : ' · list incomplete.')
      : this.entries.length || linked.length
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
      this.syncError = '';
      this.disclose('bond-sync-review', 'bond-sync-history-options', false);
      this.disclose('bond-sync-link-options', 'bond-sync-link-controls', false);
      let relationship: RelationshipState | undefined;
      if (this.syncEnabled && this.relationshipClient && bond.available) {
        try { relationship = await this.readRelationships(bond.id, epoch); }
        catch (error) { if (epoch === this.epoch) this.syncError = this.errorText(error); }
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
    node('bond-state').textContent = !bond.available ? 'Established bond · Character unavailable' : bond.revision > 0 ? 'Established bond' : this.relationship?.enrolled ? 'Imported link' : 'New bond';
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
    if (!bond || !client || this.busy) return;
    const button = node('bond-save');
    const idle = button.textContent;
    const started = Date.now();
    button.textContent = 'Saving bond…';
    void this.run('Saving your bond…', async epoch => {
      const saved = await client.save(bond);
      if (epoch !== this.epoch) return;
      this.milestone('bond_saved_locally', started, epoch);
      this.drafts.delete(saved.id);
      this.markDirty(this.drafts.size > 0);
      const index = this.entries.findIndex(entry => entry.id === saved.id);
      if (index >= 0) this.entries[index] = saved;
      else this.entries.push(saved);
      this.edit(saved, false);
      this.status.textContent = 'Bond saved locally. Save your game to keep it.';
      if (this.syncEnabled && saved.available && this.relationshipClient) {
        button.textContent = 'Syncing…';
        this.status.textContent = 'Bond saved locally. Syncing with Relationships… Save your game to keep your bond.';
        await this.transfer(saved, epoch);
      }
    }).finally(() => { button.textContent = idle; });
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
        this.connectionError = '';
        this.syncError = '';
        if (accepted) {
          await this.readRoster(epoch, true);
          if (epoch === this.epoch && this.current?.available) await this.readRelationships(this.current.id, epoch);
        } else {
          this.reportRoster();
          this.renderList();
        }
        if (epoch === this.epoch) this.status.textContent = '';
      } catch (error) {
        if (epoch === this.epoch) this.showConnectionError(error);
      } finally {
        if (epoch === this.epoch) node<HTMLInputElement>('bonds-sync-enabled').checked = this.syncEnabled;
      }
    });
  }

  private refreshRoster(reset = true): void {
    void this.run('Reading the Relationships roster…', async epoch => {
      try {
        await this.readRoster(epoch, reset);
      } catch (error) {
        if (epoch === this.epoch) this.showConnectionError(error);
        return;
      }
      if (reset && epoch === this.epoch && this.current?.available) {
        try {
          await this.readRelationships(this.current.id, epoch);
          if (epoch === this.epoch) {
            this.reportRoster();
            this.renderList();
          }
        } catch (error) {
          if (epoch === this.epoch) this.syncError = this.errorText(error);
        }
      }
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
    const started = Date.now();
    this.rosterLoading = true;
    this.rosterRefreshing = reset && this.linked.size > 0;
    this.connectionError = '';
    this.reportRoster();
    // Load in bounded groups. More roster entries remain reachable through Load more.
    try {
      for (let pageIndex = 0; pageIndex < 8 && cursor >= 0; pageIndex++) {
        const page = await client.page(cursor);
        if (epoch !== this.epoch) return;
        total = page.total;
        skipped += page.skipped;
        cursor = page.next;
        for (const actor of page.actors) rows.set(actor.id, actor);
        this.linked.clear();
        for (const [id, actor] of rows) this.linked.set(id, actor);
        this.rosterCursor = cursor;
        this.rosterTotal = total;
        this.rosterSkipped = skipped;
        this.reportRoster();
        this.renderList();
        if (pageIndex === 0) this.milestone('relationships_first_page', started, epoch);
      }
    } finally {
      if (epoch === this.epoch) {
        this.rosterLoading = false;
        this.rosterRefreshing = false;
        this.reportRoster();
      }
    }
  }

  private errorText(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  private showConnectionError(error: unknown): void {
    this.connectionError = this.errorText(error);
    this.reportRoster();
    this.status.textContent = '';
  }

  private reportRoster(): void {
    node('bonds-sync-connection').textContent = this.connectionError
      ? 'Relationships unavailable'
      : this.syncEnabled ? 'Relationships connected' : 'Relationships sync off';
    if (!this.syncEnabled) {
      node('bonds-sync-status').textContent = this.connectionError;
      return;
    }
    const progress = this.rosterCursor < 0 ? this.rosterTotal : this.rosterCursor;
    const skipped = this.rosterSkipped ? ' · ' + this.rosterSkipped + ' unsupported or unavailable' : '';
    const count = this.linked.size + (this.linked.size === 1 ? ' linked character' : ' linked characters');
    const roster = this.rosterCursor >= 0 ? ' · ' + progress + ' of ' + this.rosterTotal + ' checked' : '';
    const loading = this.rosterLoading ? (this.rosterRefreshing ? 'Refreshing roster… · ' : 'Loading roster… · ') : '';
    const issue = this.connectionError ? 'Roster incomplete · ' + this.connectionError + ' · ' : '';
    node('bonds-sync-status').textContent = loading + issue + count + roster + skipped + ' · Game running';
  }

  private async readRelationships(id: string, epoch: number): Promise<RelationshipState | undefined> {
    const client = this.relationshipClient;
    if (!client) return;
    const state = await client.read(id);
    if (epoch !== this.epoch) return;
    this.relationship = state;
    this.syncError = '';
    const actor = this.linked.get(id) ?? this.entries.find(entry => entry.id === id);
    if (actor && state.enrolled && !state.detached) {
      this.linked.set(id, { id, name: actor.name, standing: state.standing });
    }
    return state;
  }

  private updateRelationships(): void {
    const state = this.relationship;
    const bond = this.current;
    const details = !!(state && bond && this.syncEnabled);
    node('bond-standing').hidden = !details || !state?.enrolled || state.detached;
    node('bond-standing-name').textContent = state?.standing ?? '';
    node('bond-relationships').hidden = !this.relationshipClient || !bond;
    node('bond-sync-details').hidden = !details;
    node('bond-sync-state').textContent = this.syncError ? 'Sync error' : 'Local only';
    node('bond-relationships-status').textContent = this.syncError || (this.syncEnabled
      ? 'The current Relationships record is unavailable.' : 'Sharing is off for this playthrough.');
    if (!details || !state || !bond) return;

    node<HTMLInputElement>('bond-sync-linked').checked = !state.detached;
    node('bond-sync-existing').hidden = !state.history;
    node('bond-sync-history').textContent = state.history;
    node('bond-sync-preview').hidden = state.detached;
    node('bond-sync-review').hidden = state.detached && !state.history;
    const preview = node<HTMLTextAreaElement>('bond-sync-text');
    if (!this.customPreview) preview.value = bondHistoryPreview(bond);
    const normalized = sanitizeRelationshipHistory(preview.value);
    const length = bytes(normalized);
    const localHistory = bond.revision > 0 || this.drafts.has(bond.id);
    const conflict = !state.detached && localHistory && hasHistoryConflict(state, normalized);
    const tooLong = !state.detached && length > 400;
    const synced = state.enrolled && !!normalized && state.history === normalized;
    node('bond-sync-length').textContent = length + ' / 400 bytes. '
      + (tooLong ? 'Shorten this preview before sharing. Your full Living Past story is preserved.' : 'Relationships shares this history across saves of the same playthrough.');
    if (conflict || tooLong || (!state.detached && this.syncError)) {
      this.disclose('bond-sync-review', 'bond-sync-history-options', true);
    }
    node('bond-sync-state').textContent = this.syncError ? 'Sync error' : conflict ? 'History conflict'
      : state.detached ? 'Local only' : tooLong ? 'Preview too long'
      : !state.enrolled ? 'Enrollment pending' : !localHistory ? 'Imported'
      : synced ? 'Synchronized' : 'Transfer pending';
    const effect = state.enrolled
      ? 'Changing the shared history can trigger a Relationships reassessment and raise standing.'
      : 'Saving a linked bond shares its history and enrolls this character in Relationships.';
    const description = state.detached ? 'This bond is detached. Its Relationships record is preserved.'
      : conflict ? (state.history ? 'The current Relationships history differs. Review both accounts before replacing it.' : 'The Relationships history was cleared. Confirm before sharing again.') + ' ' + effect
      : synced ? 'Shared history is up to date. ' + effect
      : state.enrolled && !localHistory ? 'Imported from Relationships. Save a bond to add your own chronicle account. ' + effect : effect;
    node('bond-relationships-status').textContent = [this.syncError, description].filter(Boolean).join(' ');
    const cannotShare = this.busy || bond.revision <= 0 || this.drafts.has(bond.id) || state.detached || tooLong || !normalized;
    node('bond-sync-replace').hidden = !conflict;
    node<HTMLButtonElement>('bond-sync-retry').disabled = !!cannotShare || conflict;
    node<HTMLButtonElement>('bond-sync-replace').disabled = !!cannotShare;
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
      this.syncError = '';
      if (flag) this.linked.delete(bond.id);
      else if (state.enrolled) this.linked.set(bond.id, { id: bond.id, name: bond.name, standing: state.standing });
      this.reportRoster();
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
    void this.run('Syncing with Relationships…', epoch => this.transfer(bond, epoch, replace));
  }

  private async transfer(bond: Bond, epoch: number, replace = false): Promise<void> {
    this.syncError = '';
    try {
      if (!this.relationship) {
        await this.readRelationships(bond.id, epoch);
        if (epoch !== this.epoch) return;
        this.updateRelationships();
      }
      await this.applyRelationships(bond, epoch, replace);
    } catch (error) {
      if (epoch !== this.epoch) return;
      this.syncError = this.errorText(error);
      this.status.textContent = 'Bond saved locally. ' + this.syncError;
    }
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
    if ((replace && state.history !== seenHistory) || (!replace && hasHistoryConflict(state, normalized))) {
      this.status.textContent = state.history
        ? 'Bond saved locally. Review the current Relationships history before replacing it.'
        : 'Bond saved locally. The Relationships history was cleared. Confirm before sharing again.';
      return;
    }
    const verified = await client.apply(bond, state.history, preview);
    if (epoch !== this.epoch) return;
    this.relationship = verified;
    if (verified.enrolled) this.linked.set(bond.id, { id: bond.id, name: bond.name, standing: verified.standing });
    this.reportRoster();
    this.renderList();
    this.status.textContent = verified.enrolled
      ? 'Synchronized with Relationships. Save your game to keep your bond.'
      : 'Bond saved locally. Relationships enrollment could not be verified.';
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
