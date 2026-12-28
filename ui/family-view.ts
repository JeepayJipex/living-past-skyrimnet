import { FamilyClient, decodeFields, randomSession, type FamilySummary } from './family-client';
import { makeCrest } from './heraldry';
import { WritingAssistant } from './writing-assistant';
import type { WritingAction, WritingTarget } from './writing-session';
import { bytes } from './protocol';
import { splitNarrative } from './narrative';
import { validateLabel } from './chronicle-client';

const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!;

type Family = FamilySummary;
const rightsLabels: Readonly<Record<string, string>> = {
  available: 'Available',
  'available-existing': 'Available · existing membership will be preserved',
  active: 'Active',
  existing: 'Active · existing membership',
  unavailable: 'Unavailable',
  'no-home': 'Unavailable · no verified family property',
  unsupported: 'Unavailable · family rights have not been approved for this property',
  incompatible: 'Unavailable · the family pack or loaded records differ from the approved property',
  blocked: 'Unavailable · relinquish rights from the previous family first',
  changed: 'Changed outside Living Past',
  partial: 'Needs attention · the saved change could not be verified',
  upgrade: 'Additional properties available · relinquish and claim again to include them',
  error: 'Could not verify family rights',
};
export class FamilyView {
  private client?: FamilyClient;
  private generation = 0;
  private revision = 0;
  private personalRevision = 0;
  private profileRevision = 0;
  private activeId = '';
  private recordedRightsFamily = '';
  private rightsAction?: 'claim' | 'release';
  private knownPersonal = '';
  private activeWriting?: {id: string; name: string; role: string; description: string; members: string};
  private selectedWriting?: {id: string; name: string; description: string; members: string};
  private page = 0;
  private pageCount = 0;
  private catalogProblem = '';
  private catalogTotal = 0;
  private layout = element<HTMLElement>('family-layout');
  readonly writing: WritingAssistant;
  private writingAbort?: AbortController;
  private selected?: Family;
  private families: Family[] = [];
  private dirty = false;
  private mode: 'families' | 'personal' = 'families';
  private opening?: Promise<void>;
  private navigation = 0;
  private personalDraft?: { history: string; profile: string };
  private familyDrafts = new Map<string, { role: string; custom: string; history: string; shared: string }>();
  private cachedIndex = false;
  private catalogLoading = false;
  private catalogUsable = false;
  private registerHeaderReady = false;
  private catalogCursor = 0;
  private catalogSkipped = 0;
  private cachedProfile = false;
  private savedPersonal = '';
  private savedProfile = '';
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
  private profile = element<HTMLTextAreaElement>('profile-history');
  private key = element<HTMLButtonElement>('family-key');
  private deactivate = element<HTMLButtonElement>('family-deactivate');
  private confirmation = element<HTMLElement>('family-deactivate-confirm');
  private readonly requestDiscard: (action: () => void) => void;
  private readonly markDirty: (dirty: boolean) => void;
  private readonly reportSummary: (personal: boolean, family: string) => void;
  constructor(requestDiscard: (action: () => void) => void, markDirty: (dirty: boolean) => void, reportSummary: (personal: boolean, family: string) => void = () => {}) {
    this.requestDiscard = requestDiscard;
    this.markDirty = markDirty;
    this.reportSummary = reportSummary;
    this.writing = new WritingAssistant(context => {
      if (!this.client) return Promise.reject(new Error('Journal is unavailable.'));
      this.writingAbort = new AbortController();
      return this.client.requestWriting(context, this.writingAbort.signal);
    }, (target, draft, guidance, action) => this.writingContext(target, draft, guidance, action), () => { this.writingAbort?.abort(); this.client?.cancelWriting(); });
    this.bindRegister();
    const editors: [WritingTarget, HTMLInputElement | HTMLTextAreaElement][] = [
      ['relationship', this.custom], ['family', this.history], ['shared', this.shared],
      ['personal', this.personalHistory], ['profile', this.profile]
    ];
    for (const [target, editor] of editors) {
      element('write-' + target).addEventListener('click', () => this.writing.open(target, editor, 'generate'));
      const toolbar = element('ai-' + target);
      toolbar.addEventListener('click', event => {
        const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-writing-action]');
        if (button) this.writing.open(target, editor, button.dataset.writingAction as WritingAction);
      });
    }
    this.role.addEventListener('change', () => { this.custom.hidden = this.role.value !== 'custom'; element('ai-relationship').hidden = this.custom.hidden; this.change(); });
    for (const input of [this.custom, this.history, this.shared, this.personalHistory, this.profile]) input.addEventListener('input', () => this.change());
    element('family-save').addEventListener('click', () => {
      if (this.activeId && this.selected?.id !== this.activeId) element('family-replace-confirm').hidden = false;
      else void this.measure('family_save', () => this.save());
    });
    element('family-replace-cancel').addEventListener('click', () => { element('family-replace-confirm').hidden = true; });
    element('family-replace-accept').addEventListener('click', () => { element('family-replace-confirm').hidden = true; void this.measure('family_save', () => this.save()); });
    element('personal-save').addEventListener('click', () => void this.measure('personal_save', () => this.savePersonal()));
    element('personal-retry').addEventListener('click', () => void this.openInternal('personal'));
    element('profile-save').addEventListener('click', () => void this.saveProfile());
    element('profile-select').addEventListener('click', () => { this.profile.focus(); this.profile.select(); });
    element('profile-stop').addEventListener('click', () => { element('profile-stop-confirm').hidden = false; });
    element('profile-stop-cancel').addEventListener('click', () => { element('profile-stop-confirm').hidden = true; });
    element('profile-stop-accept').addEventListener('click', () => void this.stopProjection());
    element('family-key').addEventListener('click', () => void this.deliverKey());
    element('household-action').addEventListener('click', () => {
      element('household-confirm-text').textContent = this.rightsAction === 'claim'
        ? 'Claim family rights for this origin?'
        : 'Relinquish the change recorded by Living Past?';
      element('household-confirm').hidden = false;
      element('household-accept').focus();
    });
    element('household-cancel').addEventListener('click', () => {
      element('household-confirm').hidden = true;
      element('household-action').focus();
    });
    element('household-accept').addEventListener('click', () => {
      if (this.rightsAction && this.selected) void this.changeRights(this.rightsAction, this.selected.id);
    });
    element('household-recover').addEventListener('click', () => void this.changeRights('release', this.recordedRightsFamily));
    element('family-back').addEventListener('click', () => this.showBrowse());
    this.deactivate.addEventListener('click', () => { this.confirmation.hidden = false; });
    element('missing-deactivate').addEventListener('click', () => { this.confirmation.hidden = false; });
    element('family-deactivate-cancel').addEventListener('click', () => { this.confirmation.hidden = true; });
    element('family-deactivate-accept').addEventListener('click', () => void this.deactivateOrigin());
  }
  get bridgeBusy(): boolean { return this.busy || this.client?.inFlight === true; }

  receive(frame: string): void { this.client?.receive(frame); }
  private async measure(name: string, operation: () => Promise<void>): Promise<void> {
    const started = Date.now();
    const previousClient = this.client;
    const before = previousClient?.requestCount ?? 0;
    try { await operation(); }
    finally {
      const client = this.client;
      const messages = (client?.requestCount ?? 0) - (client === previousClient ? before : 0);
      console.debug(`[LivingPast performance] operation=${name} elapsed_ms=${Date.now() - started} messages=${messages}`);
    }
  }
  private captureDraft(): void {
    if (!this.dirty) return;
    if (this.mode === 'personal') this.personalDraft = {history: this.personalHistory.value, profile: this.profile.value};
    else if (this.selected) this.familyDrafts.set(this.selected.id, {role: this.role.value, custom: this.custom.value, history: this.history.value, shared: this.shared.value});
  }
  private updateDirty(): void { this.markDirty(this.dirty || !!this.personalDraft || this.familyDrafts.size > 0); }
  close(preserveDrafts = false, releaseBridge = false): void {
    if (releaseBridge) this.navigation++;
    if (preserveDrafts) this.captureDraft();
    const retain = preserveDrafts && !releaseBridge && !this.bridgeBusy && this.client?.available;
    ++this.generation; this.writing.close();
    if (!retain) {
      this.client?.close(); this.client = undefined;
      this.cachedProfile = false; this.registerHeaderReady = false;
    }
    this.panel.hidden = true; this.layout.hidden = true; this.editor.hidden = true; this.personal.hidden = true;
    this.confirmation.hidden = true; element('family-replace-confirm').hidden = true; this.history.value = ''; this.shared.value = '';
    this.personalHistory.value = ''; this.profile.value = ''; this.custom.value = ''; this.selected = undefined;
    if (!retain) { this.activeId = ''; this.activeWriting = undefined; this.knownPersonal = ''; this.recordedRightsFamily = ''; }
    this.catalogLoading = false;
    this.catalogUsable = false;
    this.selectedWriting = undefined;
    if (!preserveDrafts) { this.navigation++; this.page = 0; this.resetFilters(); }
    this.dirty = false; this.busy = false;
    if (!preserveDrafts) { this.personalDraft = undefined; this.familyDrafts.clear(); }
    this.updateDirty();
  }
  invalidateCatalog(): void {
    this.families = [];
    this.cachedIndex = false;
    this.catalogProblem = '';
    this.catalogTotal = 0;
    this.catalogCursor = 0;
    this.catalogSkipped = 0;
  }
  async openHome(): Promise<void> {
    if (!window.magelight || this.bridgeBusy) return;
    this.close(true, true);
    const turn = this.generation;
    const started = Date.now();
    const client = new FamilyClient(randomSession(), frame => window.magelight!.send('lpEvent', frame));
    this.client = client;
    try {
      const [personal, family] = decodeFields(await client.request('O', 'home'), 2);
      if ((personal !== '0' && personal !== '1') || family === undefined) throw new Error('Invalid chronicle summary');
      if (turn === this.generation) {
        this.reportSummary(personal === '1', family);
        this.milestone('home_first_content', started, turn);
      }
    } catch {
      if (turn === this.generation) {
        for (const id of ['home-character-state', 'home-family-state']) {
          element(id).textContent = 'Summary unavailable · open chapter to retry';
        }
      }
    } finally {
      if (this.client === client) { client.close(); this.client = undefined; }
    }
  }
  private milestone(name: string, started: number, turn: number): void {
    requestAnimationFrame(() => {
      if (turn === this.generation) console.debug(`[LivingPast performance] operation=${name} elapsed_ms=${Date.now() - started}`);
    });
  }
  private change(): void {
    this.dirty = true; this.updateDirty();
    element('family-count').textContent = `${bytes(this.history.value)} / 2048 bytes`;
    element('personal-count').textContent = `${bytes(this.personalHistory.value)} / 2048 bytes`;
    element('profile-count').textContent = `${bytes(this.profile.value)} / 2048 bytes`;
  }
  private clean(): void { this.dirty = false; this.updateDirty(); }
  private setBusy(value: boolean): void {
    this.busy = value;
    for (const button of this.panel.querySelectorAll<HTMLButtonElement>('button')) {
      button.disabled = value || (!this.catalogUsable && button.classList.contains('family-entry'));
    }
    element<HTMLButtonElement>('family-clear-filters').disabled = value && !this.catalogLoading;
    this.updateRegisterControls();
  }
  async open(mode: 'families' | 'personal'): Promise<void> {
    const navigation = ++this.navigation;
    if (this.opening) await this.opening;
    if (navigation !== this.navigation) return;
    if (this.client?.available && mode === this.mode && !this.panel.hidden && (mode === 'families' ? this.cachedIndex && !this.browse.hidden : this.cachedProfile && !this.personal.hidden)) return;
    const opening = this.measure(mode === 'families' ? 'family_list' : 'personal_load', () => this.openInternal(mode));
    this.opening = opening;
    try { await opening; }
    finally { if (this.opening === opening) this.opening = undefined; }
  }
  private async openInternal(mode: 'families' | 'personal', refresh = false): Promise<void> {
    const started = Date.now();
    this.captureDraft();
    if (refresh) {
      this.cachedIndex = false;
      this.cachedProfile = false;
      this.registerHeaderReady = false;
      this.catalogCursor = 0;
      this.catalogSkipped = 0;
    }
    this.close(true); this.mode = mode; const turn = ++this.generation;
    this.panel.hidden = false; this.layout.hidden = mode !== 'families'; this.browse.hidden = mode !== 'families'; this.editor.hidden = true; this.personal.hidden = true;
    element('personal-loading').hidden = mode !== 'personal';
    element('personal-retry').hidden = true;
    this.feedback.textContent = mode === 'personal' ? 'Loading your journal…' : '';
    if (!this.cachedIndex && mode === 'families') {
      this.catalogLoading = true;
      this.registerProgress(0, undefined, refresh);
    }
    if (mode === 'families') this.renderFamilies();
    this.setBusy(true);
    if (!window.magelight) {
      element('family-loading').hidden = true; element('personal-loading').hidden = true;
      this.catalogLoading = false; this.feedback.textContent = 'Available in Skyrim.'; this.setBusy(false); return;
    }
    const client = this.client ?? new FamilyClient(randomSession(), frame => window.magelight!.send('lpEvent', frame));
    this.client = client;
    try {
      if (mode === 'families' && this.cachedIndex && this.registerHeaderReady) {
        this.catalogUsable = true;
        this.renderFamilies();
        this.milestone('register_first_content', started, turn);
        this.setBusy(false);
        return;
      }
      if (mode === 'personal' && this.cachedProfile) {
        this.personalHistory.value = this.personalDraft?.history ?? this.savedPersonal;
        this.profile.value = this.personalDraft?.profile ?? this.savedProfile;
        this.personal.hidden = false;
        element('personal-loading').hidden = true;
        this.feedback.textContent = '';
        this.dirty = !!this.personalDraft; this.updateDirty();
        this.milestone('personal_first_content', started, turn);
        this.setBusy(false);
        return;
      }
      const header = await client.request('O', mode === 'personal' ? 'personal' : refresh ? 'refresh' : '');
      const match = /^(-1|\d+)\|(\d+)\|(\d+)\|(\d+)\|([a-z0-9._-]{3,96})?\|(-1|\d+)$/i.exec(header);
      if (!match) throw new Error('Invalid family index');
      const count = Number(match[1]);
      const activeIndex = Number(match[6]);
      if (!Number.isSafeInteger(count) || (count >= 0 ? activeIndex >= count : activeIndex !== -1)) throw new Error('Invalid family index');
      const revision = Number(match[2]);
      const personalRevision = Number(match[3]);
      const profileRevision = Number(match[4]);
      if (turn !== this.generation) return;
      if (mode === 'families' && this.catalogLoading && count > 0) {
        const cursor = count === this.catalogTotal ? this.catalogCursor : 0;
        this.registerProgress(cursor, count, refresh);
      }
      this.revision = revision;
      this.personalRevision = personalRevision;
      this.profileRevision = profileRevision;
      if (mode === 'families') this.recordedRightsFamily = match[5] ?? '';
      const personal = await client.read('Personal', personalRevision);
      const activeId = await client.read('FamilyId', revision);
      if (turn !== this.generation) return;
      this.knownPersonal = personal;
      this.activeId = activeId;
      if (mode === 'personal') {
        this.activeWriting = undefined;
        const profile = await client.read('Profile', profileRevision);
        if (turn !== this.generation) return;
        this.savedPersonal = personal;
        this.savedProfile = profile;
        this.personalHistory.value = this.personalDraft?.history ?? this.savedPersonal;
        this.profile.value = this.personalDraft?.profile ?? this.savedProfile;
        this.cachedProfile = true;
        element('personal-loading').hidden = true;
        this.personal.hidden = false;
        this.milestone('personal_first_content', started, turn);
        if (activeId) {
          this.feedback.textContent = 'Reading active origin context…';
          try {
            const details = await client.familyDetails('active');
            if (details.id === activeId) {
              const name = await client.request('G', 'name');
              const role = await client.read('Role', revision);
              if (turn !== this.generation) return;
              this.activeWriting = {id: activeId, name, role, description: details.description, members: details.members.join(', ')};
            }
          } catch { /* An unavailable family leaves the personal editor usable. */ }
        }
      } else {
        if (!this.cachedIndex || this.catalogTotal !== count) {
          this.cachedIndex = false;
          this.catalogLoading = true;
          if (this.catalogTotal !== count) {
            this.catalogCursor = 0;
            this.catalogSkipped = 0;
          }
          this.catalogTotal = Math.max(0, count);
          const entries = this.catalogCursor ? this.families.slice() : [];
          for (; this.catalogCursor < count;) {
            const page = await client.familyPage(this.catalogCursor, count);
            if (turn !== this.generation) return;
            if (entries.length === 0 && page.entries.length) this.milestone('register_first_content', started, turn);
            entries.push(...page.entries);
            this.families = entries;
            this.catalogProblem = '';
            this.catalogSkipped += page.unavailable;
            this.catalogCursor = page.next;
            this.registerProgress(this.catalogCursor, count, refresh);
            this.renderFamilies();
          }
          if (count === 0) this.families = [];
          this.cachedIndex = count >= 0;
          this.catalogProblem = count < 0 ? 'The game could not index the family folder.' : this.catalogSkipped ? this.families.length + ' loaded of ' + count + ' · ' + this.catalogSkipped + ' skipped.' : '';
        } else {
          this.milestone('register_first_content', started, turn);
        }
        this.catalogUsable = count >= 0;
        this.registerHeaderReady = count >= 0;
        this.catalogLoading = false;
        this.renderFamilies();
      }
      this.feedback.textContent = '';
      this.dirty = mode === 'personal' && !!this.personalDraft; this.updateDirty();
    } catch (error) {
      if (turn === this.generation) {
        this.feedback.textContent = String(error);
        this.catalogLoading = false;
        if (mode === 'personal' && this.personal.hidden) element('personal-retry').hidden = false;
        if (mode === 'families') {
          const count = this.catalogTotal ? ' ' + this.families.length + ' loaded of ' + this.catalogTotal + '.' : '';
          this.catalogProblem = 'The register could not finish loading.' + count;
          this.renderFamilies();
        }
      }
    }
    if (turn === this.generation) {
      this.catalogLoading = false;
      element('personal-loading').hidden = true;
      element('family-loading').hidden = true;
      this.setBusy(false);
    }
  }
  private writingContext(target: WritingTarget, draft: string, guidance: string, action: WritingAction) {
    const personal = target === 'personal' || target === 'profile';
    const family = personal ? this.activeWriting : this.selectedWriting;
    const role = personal ? this.activeWriting?.role : this.role.value === 'custom' ? this.custom.value : this.role.value;
    return {
      target, draft, guidance, action, saveEpoch: this.generation,
      familyId: family?.id ?? (personal ? this.activeId : ''),
      familyName: family?.name ?? '', familyContext: family?.description ?? '',
      familyMembers: family?.members ?? '', role: family ? role ?? '' : '',
      personalHistory: personal ? this.personalHistory.value : this.knownPersonal,
    };
  }
  private input(id: string): HTMLInputElement {
    return element<HTMLInputElement>(id);
  }
  private resetFilters(): void {
    this.input('family-search').value = '';
    this.input('family-region').value = '';
    this.input('family-category').value = '';
    this.input('family-sort').value = 'az';
  }
  private registerProgress(cursor: number, total?: number, refresh = false): void {
    element('family-loading').hidden = false;
    const bar = element<HTMLProgressElement>('family-progress');
    if (total) { bar.max = total; bar.value = cursor; }
    else bar.removeAttribute('value');
    const status = refresh ? 'Refreshing the register…' : 'Loading the register…';
    element('family-progress-text').textContent = total
      ? status + ' ' + cursor + ' / ' + total + ' checked'
      : 'Indexing family packs… Large collections can take longer.';
    element('family-skeleton').hidden = this.families.length > 0;
  }
  private bindRegister(): void {
    for (const [id, event] of [['family-search', 'input'], ['family-region', 'change'], ['family-category', 'change'], ['family-sort', 'change']]) {
      element(id).addEventListener(event, () => { this.page = 0; this.renderFamilies(); });
    }
    element('family-clear-filters').addEventListener('click', () => {
      this.resetFilters(); this.page = 0; this.renderFamilies(); element('family-search').focus();
    });
    element('family-previous').addEventListener('click', () => this.movePage(-1));
    element('family-next').addEventListener('click', () => this.movePage(1));
    element('family-retry').addEventListener('click', () => void this.openInternal('families', this.catalogCursor === 0 || this.cachedIndex));
    element('family-refresh').addEventListener('click', () => void this.openInternal('families', true));
    element('family-open-register').addEventListener('click', () => { if (!this.busy) this.showBrowse(); });
    for (const id of ['family-open-active', 'family-nav-origin']) {
      element(id).addEventListener('click', () => {
        const active = this.families.find(family => family.id === this.activeId);
        if (!active || this.busy) return;
        if (this.selected?.id === active.id && !this.editor.hidden) {
          element('family-name').focus();
          return;
        }
        this.captureDraft();
        void this.measure('family_open', () => this.choose(active));
      });
    }
  }
  private movePage(offset: number): void {
    this.page += offset;
    this.renderFamilies();
    const current = element<HTMLButtonElement>(offset < 0 ? 'family-previous' : 'family-next');
    if (current.disabled) element(offset < 0 ? 'family-next' : 'family-previous').focus();
  }
  private updateRegisterControls(): void {
    for (const id of ['family-search', 'family-region', 'family-category', 'family-sort']) this.input(id).disabled = this.busy && !this.catalogLoading;
    const previous = element<HTMLButtonElement>('family-previous');
    const next = element<HTMLButtonElement>('family-next');
    previous.disabled = (this.busy && !this.catalogLoading) || this.page === 0;
    next.disabled = (this.busy && !this.catalogLoading) || this.page + 1 >= this.pageCount;
  }
  private updateFilterOptions(id: string, label: string, values: string[]): void {
    const select = element<HTMLSelectElement>(id);
    const previous = select.value;
    select.replaceChildren(...['', ...Array.from(new Set(values)).sort()].map(value => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value || label;
      return option;
    }));
    select.value = values.includes(previous) ? previous : '';
  }
  private renderSidebar(): void {
    const active = this.families.find(family => family.id === this.activeId);
    const originLink = element('family-nav-origin');
    const registerLink = element('family-open-register');
    originLink.hidden = !active;
    element('family-open-active').hidden = !active;
    const originState = element('family-origin-state');
    originState.hidden = !!active;
    originState.textContent = this.activeId ? 'Saved origin' : !this.cachedIndex && !this.catalogProblem ? 'Reading saved origin…' : 'No active origin';
    element('family-origin-name').textContent = active?.name ?? '';
    element('family-origin-place').textContent = active?.location ?? '';
    element('family-origin-crest').replaceChildren(...(active ? [makeCrest(active.emblem, active.accent)] : []));
    element('missing-family').hidden = (!this.cachedIndex && !this.catalogProblem) || !this.activeId || !!active;
    element('household-recovery').hidden = !this.recordedRightsFamily || (this.recordedRightsFamily === this.activeId && !!active);
    registerLink.setAttribute('aria-current', this.browse.hidden ? 'false' : 'page');
    originLink.setAttribute('aria-current', active && this.selected?.id === active.id && !this.editor.hidden ? 'page' : 'false');
  }
  private renderFamilies(): void {
    this.renderSidebar();
    element('family-catalog-notice').hidden = !this.catalogProblem;
    element('family-retry').hidden = !this.catalogProblem;
    element('family-catalog-problem').textContent = this.catalogProblem;
    if (!this.cachedIndex && !this.catalogProblem && !this.families.length) {
      element('families').hidden = true;
      element('families').replaceChildren();
      element('family-pagination').hidden = true;
      element('family-results').textContent = '';
      return;
    }
    this.updateFilterOptions('family-region', 'All regions', this.families.map(family => family.region || 'Unclassified'));
    this.updateFilterOptions('family-category', 'All types', this.families.map(family => family.category || 'Unclassified'));
    const terms = this.input('family-search').value.toLocaleLowerCase('en').trim().split(/\s+/).filter(Boolean);
    const region = this.input('family-region').value;
    const category = this.input('family-category').value;
    const direction = this.input('family-sort').value === 'za' ? -1 : 1;
    const results = this.families.filter(family => {
      const searchable = [family.name, family.location, family.region, family.keywords].join(' ').toLocaleLowerCase('en');
      return (!region || (family.region || 'Unclassified') === region)
        && (!category || (family.category || 'Unclassified') === category)
        && terms.every(term => searchable.includes(term));
    }).sort((left, right) => direction * (left.name.localeCompare(right.name, 'en') || left.id.localeCompare(right.id, 'en')));
    const pageSize = 6;
    this.pageCount = Math.ceil(results.length / pageSize);
    this.page = Math.max(0, Math.min(this.page, this.pageCount - 1));
    element('family-pagination').hidden = this.pageCount <= 1;
    element('family-page').textContent = (this.page + 1) + ' / ' + this.pageCount;
    const count = element('family-results');
    count.textContent = this.cachedIndex || this.catalogProblem || this.families.length
      ? results.length ? results.length + ' of ' + this.families.length + (this.catalogLoading ? ' families loaded so far · ' : ' families · ') + (direction === 1 ? 'A–Z' : 'Z–A')
        : this.families.length ? 'No families match these filters.' : 'No family packs are available.'
      : '';
    const container = element<HTMLElement>('families');
    container.hidden = !results.length;
    container.replaceChildren(...results.slice(this.page * pageSize, (this.page + 1) * pageSize).map(family => {
      const button = document.createElement('button');
      button.className = 'family-entry';
      button.type = 'button';
      button.disabled = this.busy || !this.catalogUsable;
      const title = document.createElement('strong');
      title.textContent = family.name;
      const detail = document.createElement('small');
      detail.textContent = family.location + ' · ' + (family.category || 'Unclassified');
      const status = document.createElement('small');
      status.className = 'family-card-status';
      status.textContent = [family.id === this.activeId ? 'Active origin' : '', family.provenance !== 'official' ? 'Community pack' : ''].filter(Boolean).join(' · ') || 'View family';
      if (family.id === this.activeId) button.className += ' active-family';
      const copy = document.createElement('span');
      copy.append(title, detail, status);
      const chevron = document.createElement('span');
      chevron.className = 'register-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      chevron.textContent = '›';
      button.append(makeCrest(family.emblem, family.accent), copy, chevron);
      button.addEventListener('click', () => { this.captureDraft(); void this.measure('family_open', () => this.choose(family)); });
      return button;
    }));
    container.scrollTop = 0;
    this.updateRegisterControls();
  }
  private showBrowse(): void {
    this.captureDraft(); this.clean(); this.selected = undefined; this.selectedWriting = undefined; this.editor.hidden = true; this.browse.hidden = false;
    this.feedback.textContent = ''; this.renderFamilies();
    element('family-content').scrollTop = 0;
    element('family-search').focus();
  }
  private async choose(family: Family): Promise<void> {
    const client = this.client; if (!client || this.busy || !this.catalogUsable) return;
    const turn = this.generation; this.setBusy(true);
    this.feedback.textContent = 'Loading family details…';
    try {
      const details = await client.familyDetails(family.index);
      if (details.id !== family.id) throw new Error('Family packs changed. Reopen the journal.');
      const {description, home, keyStatus, members} = details;
      let role = '', history = '', shared = '';
      if (family.id === this.activeId) {
        role = await client.read('Role', this.revision); history = await client.read('History', this.revision); shared = await client.read('SharedPersonal', this.revision);
      }
      if (turn !== this.generation) return;
      this.selectedWriting = {id: family.id, name: family.name, description, members: members.join(', ')};
      this.selected = family; this.browse.hidden = true; this.editor.hidden = false;
      this.renderSidebar();
      element('family-detail-scroll').scrollTop = 0;
      element('family-detail-crest').replaceChildren(makeCrest(family.emblem, family.accent));
      element('family-name').textContent = family.name;
      element('family-location').textContent = family.location + (family.id === this.activeId ? ' · Active origin' : '');
      element('family-description').textContent = description; element('family-home').textContent = home;
      element('family-members').replaceChildren(...members.map(name => { const li = document.createElement('li'); li.textContent = name; return li; }));
      const predefined = ['Adopted child', 'Brother or sister', 'Cousin', 'Raised by the family'];
      this.role.value = predefined.includes(role) ? role : role ? 'custom' : predefined[0];
      this.custom.hidden = this.role.value !== 'custom'; element('ai-relationship').hidden = this.custom.hidden; this.custom.value = this.role.value === 'custom' ? role : '';
      this.history.value = history; this.shared.value = shared;
      const draft = this.familyDrafts.get(family.id);
      if (draft) { this.role.value = draft.role; this.custom.value = draft.custom; this.custom.hidden = draft.role !== 'custom'; element('ai-relationship').hidden = this.custom.hidden; this.history.value = draft.history; this.shared.value = draft.shared; }
      this.renderKey(keyStatus);
      this.deactivate.hidden = family.id !== this.activeId;
      element('household-feedback').textContent = '';
      this.renderRights('unavailable');
      element('family-count').textContent = `${bytes(this.history.value)} / 2048 bytes`;
      this.feedback.textContent = ''; this.dirty = !!draft; this.updateDirty();
      await this.refreshRights(client, turn);
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) {
      this.setBusy(false);
      if (!this.editor.hidden) element('family-name').focus();
    }
  }
  private renderKey(status: string): void {
    const active = this.selected?.id === this.activeId;
    const doorUnverified = status === '4' || status === '5';
    element('family-key-row').hidden = !active || !['0', '1', '2', '3', '4', '5'].includes(status);
    this.key.hidden = !active || (status !== '1' && status !== '4');
    element('family-key-received').hidden = !active || (status !== '2' && status !== '5');
    const unavailable = element('family-key-unavailable');
    unavailable.hidden = !active || (status !== '0' && status !== '3' && !doorUnverified);
    if (doorUnverified) unavailable.textContent = 'Official keys · some locks or key records could not be verified';
    else if (status === '3') unavailable.textContent = 'Unavailable · the loaded door and key could not be verified';
    else unavailable.textContent = 'Unavailable · no verified key for this origin';
  }
  private renderRights(status: string): void {
    const action = element<HTMLButtonElement>('household-action');
    element('household-confirm').hidden = true;
    element('household-status').textContent = Object.hasOwn(rightsLabels, status) ? rightsLabels[status] : rightsLabels.error;
    this.rightsAction = ['available', 'available-existing'].includes(status) ? 'claim' : undefined;
    if (['active', 'existing', 'changed', 'partial', 'upgrade'].includes(status) && this.recordedRightsFamily === this.selected?.id) this.rightsAction = 'release';
    action.hidden = !this.rightsAction;
    action.textContent = this.rightsAction === 'claim' ? 'Claim family rights' : 'Relinquish family rights';
    element('household-save-reminder').hidden = !this.rightsAction;
  }
  private async refreshRights(client: FamilyClient, turn: number): Promise<string> {
    if (this.selected?.id !== this.activeId) return 'unavailable';
    const status = await client.request('H', 'status').then(value => value.toLowerCase(), () => 'error');
    if (turn === this.generation) this.renderRights(status);
    return status;
  }
  private applyOriginResult(result: string, previous: string, next: string): string {
    const match = /^(\d+)(?:\|(partial|preserved))?$/.exec(result.toLowerCase());
    if (!match || Number(match[1]) !== this.revision + 1) throw new Error('Unexpected origin revision');
    this.revision = Number(match[1]);
    this.activeId = next;
    this.activeWriting = undefined;
    if (previous !== next && this.recordedRightsFamily === previous && match[2] !== 'partial') this.recordedRightsFamily = '';
    this.renderSidebar();
    if (match[2] === 'partial') return ' Previous family rights need attention. Open Browse families to retry.';
    if (match[2] === 'preserved') return ' Existing or externally changed family membership was preserved.';
    return '';
  }
  private async changeRights(action: 'claim' | 'release', familyId: string): Promise<void> {
    const client = this.client;
    if (!client || this.busy || !familyId) return;
    const output = this.selected ? element('household-feedback') : this.feedback;
    const turn = this.generation;
    element('household-confirm').hidden = true;
    this.setBusy(true);
    try {
      let result = (await client.request('H', `${action}|${this.revision}|${familyId}`)).toLowerCase();
      if (turn !== this.generation) return;
      if (action === 'claim' && ['active', 'existing', 'partial', 'changed'].includes(result)) this.recordedRightsFamily = familyId;
      if (['released', 'preserved'].includes(result)) this.recordedRightsFamily = '';
      if (!this.selected) {
        this.renderFamilies();
      } else if (action === 'claim' && (result === 'active' || result === 'existing')) {
        this.renderRights(result);
      } else {
        const status = await this.refreshRights(client, turn);
        if (action === 'claim' && result === 'partial' && (status === 'active' || status === 'existing')) result = status;
      }
      if (turn !== this.generation) return;
      const messages: Readonly<Record<string, string>> = {
        active: 'Family rights claimed.',
        existing: 'Your existing membership was recorded.',
        released: 'Family rights relinquished.',
        preserved: 'Existing or externally changed membership was preserved.',
        partial: 'The change could not be verified. The record was retained.',
      };
      if (Object.hasOwn(messages, result)) {
        output.textContent = messages[result];
        if (this.selected) element('household-save-reminder').hidden = false;
        else output.textContent += ' Save your game to keep this change.';
      } else {
        output.textContent = Object.hasOwn(rightsLabels, result) ? rightsLabels[result] : 'The requested change could not be confirmed.';
      }
    } catch (error) {
      if (turn === this.generation) output.textContent = String(error);
    } finally {
      if (turn === this.generation) this.setBusy(false);
    }
  }
  private async save(): Promise<void> {
    const client = this.client; if (!client || !this.selected || this.busy) return;
    const role = this.role.value === 'custom' ? this.custom.value : this.role.value;
    const history = this.history.value; const shared = this.shared.value;
    try { validateLabel(role); if (history) splitNarrative(history); if (shared) splitNarrative(shared); }
    catch (error) { this.feedback.textContent = String(error); return; }
    const turn = this.generation; this.setBusy(true);
    const label = element('family-save');
    const idle = label.textContent;
    label.textContent = 'Saving origin…';
    this.feedback.textContent = 'Saving your family origin…';
    try {
      await client.write('Role', role); await client.write('History', history); await client.write('SharedPersonal', shared);
      const result = await client.request('K', String(this.revision));
      if (turn !== this.generation) return;
      const cleanup = this.applyOriginResult(result, this.activeId, this.selected.id);
      this.cachedProfile = false; this.familyDrafts.delete(this.selected.id);
      const currentRole = this.role.value === 'custom' ? this.custom.value : this.role.value;
      this.dirty = currentRole !== role || this.history.value !== history || this.shared.value !== shared;
      this.updateDirty();
      this.deactivate.hidden = false;
      element('family-location').textContent = this.selected.location + ' · Active origin';
      this.feedback.textContent = 'Your family origin is active. Save your game to keep it.' + cleanup;
      const keyStatus = await client.request('G', 'key').catch(() => '');
      if (turn !== this.generation) return;
      this.renderKey(keyStatus);
      await this.refreshRights(client, turn);
    } catch (error) { if (turn === this.generation) this.feedback.textContent = `Could not confirm activation. Reopen to check your saved origin. ${String(error)}`; }
    finally { label.textContent = idle; }
    if (turn === this.generation) this.setBusy(false);
  }
  private async savePersonal(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    const submitted = this.personalHistory.value;
    if (submitted === this.savedPersonal) {
      this.dirty = this.profile.value !== this.savedProfile;
      this.personalDraft = this.dirty ? {history: submitted, profile: this.profile.value} : undefined;
      this.updateDirty();
      this.feedback.textContent = 'Your backstory is already saved.';
      return;
    }
    try { if (submitted) splitNarrative(submitted); }
    catch (error) { this.feedback.textContent = String(error); return; }
    const turn = this.generation; this.setBusy(true);
    const label = element('personal-save');
    const idle = label.textContent;
    label.textContent = 'Saving backstory…';
    this.feedback.textContent = 'Saving your backstory…';
    try {
      await client.write('Personal', submitted);
      const revision = await client.request('P', String(this.personalRevision));
      if (Number(revision) !== this.personalRevision + 1) throw new Error('Unexpected backstory revision');
      if (turn !== this.generation) return;
      this.personalRevision = Number(revision);
      this.savedPersonal = submitted; this.knownPersonal = submitted;
      this.dirty = this.personalHistory.value !== this.savedPersonal || this.profile.value !== this.savedProfile;
      this.personalDraft = this.dirty ? {history: this.personalHistory.value, profile: this.profile.value} : undefined; this.updateDirty();
      this.feedback.textContent = 'Your backstory is saved. Save your game to keep it.';
    } catch (error) {
      if (turn === this.generation) {
        this.feedback.textContent = String(error);
        this.cachedProfile = false;
        element('personal-retry').hidden = false;
      }
    } finally { label.textContent = idle; }
    if (turn === this.generation) this.setBusy(false);
  }
  private async saveProfile(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    const submitted = this.profile.value;
    try { if (submitted) splitNarrative(submitted); }
    catch (error) { this.feedback.textContent = String(error); return; }
    const turn = this.generation; this.setBusy(true);
    const label = element('profile-save');
    const idle = label.textContent;
    label.textContent = 'Saving profile…';
    this.feedback.textContent = 'Saving your profile…';
    try {
      await client.write('Profile', submitted);
      const revision = await client.request('U', String(this.profileRevision));
      if (turn !== this.generation) return;
      if (Number(revision) !== this.profileRevision + 1) throw new Error('Unexpected profile revision');
      this.profileRevision = Number(revision); this.savedProfile = submitted;
      this.dirty = this.personalHistory.value !== this.savedPersonal || this.profile.value !== this.savedProfile;
      this.personalDraft = this.dirty ? {history: this.personalHistory.value, profile: this.profile.value} : undefined; this.updateDirty();
      this.feedback.textContent = 'Your Living Past profile is active. Save your game to keep it.';
    } catch (error) {
      if (turn === this.generation) {
        this.feedback.textContent = String(error);
        this.cachedProfile = false;
        element('personal-retry').hidden = false;
      }
    } finally { label.textContent = idle; }
    if (turn === this.generation) this.setBusy(false);
  }
  private async stopProjection(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    element('profile-stop-confirm').hidden = true;
    const turn = this.generation; this.setBusy(true);
    try {
      if (await client.request('T', 'disable') !== 'disabled') throw new Error('Could not confirm profile projection');
      if (turn === this.generation) this.feedback.textContent = 'Profile projection stopped. Save your game to keep this change.';
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
  private async deactivateOrigin(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    this.confirmation.hidden = true; const turn = this.generation; this.setBusy(true);
    try {
      const revision = await client.request('X', String(this.revision));
      if (turn !== this.generation) return;
      const cleanup = this.applyOriginResult(revision, this.activeId, '');
      this.cachedProfile = false; this.clean(); this.showBrowse();
      this.feedback.textContent = 'Your family origin is deactivated. Save your game to keep this change.' + cleanup;
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
  private async deliverKey(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    const turn = this.generation; this.setBusy(true);
    try {
      const result = await client.request('Y');
      if (turn === this.generation) {
        this.renderKey(result);
        this.feedback.textContent = 'Available family keys received.';
      }
    }
    catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
}
