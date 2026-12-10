import { FamilyClient } from './family-client';
import { WritingAssistant } from './writing-assistant';
import type { WritingAction, WritingTarget } from './writing-session';
import { bytes } from './protocol';
import { splitNarrative } from './narrative';
import { validateLabel } from './chronicle-client';

const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!;
const randomSession = (): string => {
  const random = new Uint8Array(8);
  crypto.getRandomValues(random);
  return Array.from(random, value => value.toString(16).padStart(2, '0')).join('');
};

type Family = { index: number; id: string; name: string; location: string; description: string; emblem: string; accent: string };
const rightsLabels: Readonly<Record<string, string>> = {
  available: 'Available',
  active: 'Active',
  existing: 'Active · existing membership',
  unavailable: 'Unavailable',
  blocked: 'Unavailable · relinquish rights from the previous household first',
  changed: 'Changed outside Living Past',
  partial: 'Needs attention · the saved change could not be verified',
  error: 'Could not verify household rights',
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
  private familyContext = '';
  private familyMembers = '';
  private knownPersonal = '';
  private knownFamilyName = '';
  private knownRole = '';
  private readonly writing: WritingAssistant;
  private writingAbort?: AbortController;
  private selected?: Family;
  private families: Family[] = [];
  private dirty = false;
  private mode: 'families' | 'personal' = 'families';
  private personalDraft?: { history: string; profile: string };
  private familyDrafts = new Map<string, { role: string; custom: string; history: string; shared: string }>();
  private cachedIndex = false;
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
    }, (target: WritingTarget, draft: string, guidance: string, action: WritingAction) => ({
      target, draft, guidance, action, saveEpoch: this.generation,
      familyId: this.selected?.id ?? this.activeId,
      familyName: this.selected?.name ?? this.knownFamilyName, familyContext: this.familyContext,
      familyMembers: this.familyMembers, role: this.selected ? (this.role.value === 'custom' ? this.custom.value : this.role.value) : this.knownRole,
      personalHistory: this.personal.hidden ? this.knownPersonal : this.personalHistory.value
    }), () => { this.writingAbort?.abort(); this.client?.cancelWriting(); });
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
    element('profile-save').addEventListener('click', () => void this.saveProfile());
    element('profile-select').addEventListener('click', () => { this.profile.focus(); this.profile.select(); });
    element('profile-stop').addEventListener('click', () => { element('profile-stop-confirm').hidden = false; });
    element('profile-stop-cancel').addEventListener('click', () => { element('profile-stop-confirm').hidden = true; });
    element('profile-stop-accept').addEventListener('click', () => void this.stopProjection());
    element('family-key').addEventListener('click', () => void this.deliverKey());
    element('household-action').addEventListener('click', () => {
      element('household-confirm-text').textContent = this.rightsAction === 'claim'
        ? 'Claim household rights for this origin?'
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
  close(preserveDrafts = false): void {
    if (preserveDrafts) this.captureDraft();
    const retain = preserveDrafts && this.cachedIndex && !this.busy && !!this.client;
    ++this.generation; this.writing.close();
    if (!retain) { this.client?.close(); this.client = undefined; this.cachedIndex = false; this.cachedProfile = false; }
    this.panel.hidden = true; this.editor.hidden = true; this.personal.hidden = true;
    this.confirmation.hidden = true; element('family-replace-confirm').hidden = true; this.history.value = ''; this.shared.value = '';
    this.personalHistory.value = ''; this.profile.value = ''; this.custom.value = ''; this.selected = undefined;
    if (!retain) { this.families = []; this.knownFamilyName = ''; this.knownRole = ''; this.familyContext = ''; this.familyMembers = ''; this.knownPersonal = ''; this.recordedRightsFamily = ''; }
    this.dirty = false; this.busy = false;
    if (!preserveDrafts) { this.personalDraft = undefined; this.familyDrafts.clear(); }
    this.updateDirty();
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
    for (const button of this.panel.querySelectorAll<HTMLButtonElement>('button')) button.disabled = value;
  }
  async open(mode: 'families' | 'personal'): Promise<void> {
    return this.measure(mode === 'families' ? 'family_list' : 'personal_load', () => this.openInternal(mode));
  }
  private async openInternal(mode: 'families' | 'personal'): Promise<void> {
    this.captureDraft(); this.close(true); this.mode = mode; const turn = ++this.generation;
    this.panel.hidden = false; this.browse.hidden = mode !== 'families'; this.editor.hidden = true; this.personal.hidden = mode !== 'personal';
    this.feedback.textContent = 'Loading your journal…'; this.setBusy(true);
    if (!window.magelight) { this.feedback.textContent = 'Available in Skyrim.'; this.setBusy(false); return; }
    const client = this.client ?? new FamilyClient(randomSession(), frame => window.magelight!.send('lpEvent', frame));
    this.client = client;
    try {
      if (this.cachedIndex && mode === 'families') {
        this.renderFamilies();
        this.reportSummary(!!this.knownPersonal, this.families.find(family => family.id === this.activeId)?.name ?? (this.activeId ? 'Saved origin unavailable' : ''));
        this.feedback.textContent = ''; this.updateDirty(); this.setBusy(false); return;
      }
      if (this.cachedIndex && mode === 'personal' && this.cachedProfile) {
        this.personalHistory.value = this.personalDraft?.history ?? this.savedPersonal;
        this.profile.value = this.personalDraft?.profile ?? this.savedProfile;
        this.dirty = !!this.personalDraft; this.feedback.textContent = ''; this.updateDirty(); this.setBusy(false); return;
      }
      const summary = await client.request('O');
      const match = /^(\d+)\|(\d+)\|(\d+)\|(\d+)(?:\|([a-z0-9._-]{3,96}))?$/.exec(summary);
      if (!match || Number(match[1]) > 32) throw new Error('Invalid family index');
      this.revision = Number(match[2]);
      this.personalRevision = Number(match[3]);
      this.profileRevision = Number(match[4]);
      this.recordedRightsFamily = match[5] ?? '';
      this.activeId = await client.read('FamilyId', this.revision);
      this.knownPersonal = await client.read('Personal', this.personalRevision);
      if (mode === 'personal') {
        if (this.activeId) {
          this.knownRole = await client.read('Role', this.revision);
          const cachedFamily = this.families.find(family => family.id === this.activeId);
          const indices = cachedFamily ? [cachedFamily.index] : Array.from({length: Number(match[1])}, (_, index) => index);
          for (const index of indices) {
            try {
              const family = cachedFamily;
              if (!family && await client.request('F', String(index)) !== this.activeId) continue;
              const details = await client.familyDetails(index);
              if (details.id !== this.activeId) continue;
              this.knownFamilyName = family?.name ?? await client.request('G', 'name');
              this.familyContext = details.description;
              this.familyMembers = details.members.join(', ');
              break;
            } catch { /* Missing packs do not prevent editing the character. */ }
          }
        }
        const text = this.knownPersonal;
        const profile = await client.read('Profile', this.profileRevision);
        if (turn !== this.generation) return;
        this.personalHistory.value = text;
        this.profile.value = profile;
        this.savedPersonal = text; this.savedProfile = profile; this.cachedProfile = true;
        if (this.personalDraft) { this.personalHistory.value = this.personalDraft.history; this.profile.value = this.personalDraft.profile; }
      } else {
        const problems: string[] = [];
        for (let index = 0; index < Number(match[1]); index++) {
          try {
            const [id, name, location, description, emblem, accent] = await client.familySummary(index);
            this.families.push({index, id, name, location, description, emblem, accent});
          } catch (error) { problems.push(String(error)); }
        }
        if (turn !== this.generation) return;
        this.cachedIndex = true;
        this.renderFamilies();
        this.reportSummary(!!this.knownPersonal, this.families.find(family => family.id === this.activeId)?.name ?? (this.activeId ? 'Saved origin unavailable' : ''));
        this.feedback.textContent = '';
        if (problems.length) this.feedback.textContent = problems.join(' · ');
        else if (!this.families.length) this.feedback.textContent = 'No family packs were found.';
      }
      if (mode === 'personal') this.feedback.textContent = '';
      this.dirty = mode === 'personal' && !!this.personalDraft; this.updateDirty();
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
  private renderFamilies(): void {
    const activeAvailable = this.families.some(family => family.id === this.activeId);
    element('missing-family').hidden = !this.activeId || activeAvailable;
    element('household-recovery').hidden = !this.recordedRightsFamily || (this.recordedRightsFamily === this.activeId && activeAvailable);
    const container = element<HTMLElement>('families');
    container.replaceChildren(...this.families.map(family => {
      const button = document.createElement('button'); button.className = 'person'; button.type = 'button';
      const title = document.createElement('span'); title.textContent = family.name;
      const detail = document.createElement('small'); detail.textContent = family.location + (family.id === this.activeId ? ' · ACTIVE ORIGIN' : ' · AVAILABLE');
      const description = document.createElement('p'); description.textContent = family.description;
      const emblem = document.createElement('i');
      const motif = ['sun', 'forge', 'knot'].includes(family.emblem) ? family.emblem : 'knot';
      const accent = ['gold', 'silver', 'red'].includes(family.accent) ? family.accent : 'gold';
      emblem.className = 'family-emblem emblem-' + motif + ' accent-' + accent;
      emblem.setAttribute('aria-hidden', 'true');
      if (family.id === this.activeId) button.className += ' active-family';
      button.append(emblem, title, detail, description); button.addEventListener('click', () => { this.captureDraft(); void this.measure('family_open', () => this.choose(family)); });
      return button;
    }));
  }
  private showBrowse(): void {
    this.captureDraft(); this.clean(); this.selected = undefined; this.editor.hidden = true; this.browse.hidden = false;
    this.feedback.textContent = ''; this.renderFamilies();
  }
  private async choose(family: Family): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    const turn = this.generation; this.setBusy(true);
    try {
      const details = await client.familyDetails(family.index);
      if (details.id !== family.id) throw new Error('Family packs changed. Reopen the journal.');
      const {description, home, keyStatus, members} = details;
      let role = '', history = '', shared = '';
      if (family.id === this.activeId) {
        role = await client.read('Role', this.revision); history = await client.read('History', this.revision); shared = await client.read('SharedPersonal', this.revision);
      }
      if (turn !== this.generation) return;
      this.familyContext = description; this.familyMembers = members.join(', ');
      this.selected = family; this.browse.hidden = true; this.editor.hidden = false;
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
    if (turn === this.generation) this.setBusy(false);
  }
  private renderKey(status: string): void {
    const active = this.selected?.id === this.activeId;
    element('family-key-row').hidden = !active || (status !== '1' && status !== '2');
    this.key.hidden = !active || status !== '1';
    element('family-key-received').hidden = !active || status !== '2';
  }
  private renderRights(status: string): void {
    const action = element<HTMLButtonElement>('household-action');
    element('household-confirm').hidden = true;
    element('household-status').textContent = Object.hasOwn(rightsLabels, status) ? rightsLabels[status] : rightsLabels.error;
    this.rightsAction = status === 'available' ? 'claim' : undefined;
    if (['active', 'existing', 'changed', 'partial'].includes(status) && this.recordedRightsFamily === this.selected?.id) this.rightsAction = 'release';
    action.hidden = !this.rightsAction;
    action.textContent = this.rightsAction === 'claim' ? 'Claim household rights' : 'Relinquish household rights';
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
    if (previous !== next && this.recordedRightsFamily === previous && match[2] !== 'partial') this.recordedRightsFamily = '';
    if (match[2] === 'partial') return ' Previous household rights need attention. Open Browse families to retry.';
    if (match[2] === 'preserved') return ' Existing or externally changed household membership was preserved.';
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
        active: 'Household rights claimed.',
        existing: 'Your existing membership was recorded.',
        released: 'Household rights relinquished.',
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
    if (turn === this.generation) this.setBusy(false);
  }
  private async savePersonal(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    const submitted = this.personalHistory.value;
    try { if (submitted) splitNarrative(submitted); }
    catch (error) { this.feedback.textContent = String(error); return; }
    const turn = this.generation; this.setBusy(true);
    try {
      await client.write('Personal', submitted);
      const revision = await client.request('P', String(this.personalRevision));
      if (Number(revision) !== this.personalRevision + 1) throw new Error('Unexpected backstory revision');
      this.personalRevision = Number(revision);
      if (turn !== this.generation) return;
      this.savedPersonal = submitted; this.knownPersonal = submitted;
      this.dirty = this.personalHistory.value !== this.savedPersonal || this.profile.value !== this.savedProfile;
      this.personalDraft = this.dirty ? {history: this.personalHistory.value, profile: this.profile.value} : undefined; this.updateDirty();
      this.feedback.textContent = 'Your backstory is saved. Save your game to keep it.';
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
  private async saveProfile(): Promise<void> {
    const client = this.client; if (!client || this.busy) return;
    const submitted = this.profile.value;
    try { if (submitted) splitNarrative(submitted); }
    catch (error) { this.feedback.textContent = String(error); return; }
    const turn = this.generation; this.setBusy(true);
    try {
      await client.write('Profile', submitted);
      const revision = await client.request('U', String(this.profileRevision));
      if (turn !== this.generation) return;
      if (Number(revision) !== this.profileRevision + 1) throw new Error('Unexpected profile revision');
      this.profileRevision = Number(revision); this.savedProfile = submitted;
      this.dirty = this.personalHistory.value !== this.savedPersonal || this.profile.value !== this.savedProfile;
      this.personalDraft = this.dirty ? {history: this.personalHistory.value, profile: this.profile.value} : undefined; this.updateDirty();
      this.feedback.textContent = 'Your Living Past profile is active. Save your game to keep it.';
    } catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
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
        this.renderKey('2');
        this.feedback.textContent = result;
      }
    }
    catch (error) { if (turn === this.generation) this.feedback.textContent = String(error); }
    if (turn === this.generation) this.setBusy(false);
  }
}
