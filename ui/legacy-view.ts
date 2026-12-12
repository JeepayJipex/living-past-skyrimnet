import { audienceField, audiences, isSpecific, type AudienceId } from './legacy-audiences.ts';
import { LegacyAudiencePicker } from './legacy-audience-picker.ts';
import { LegacyScribe } from './legacy-scribe.ts';
import { FamilyClient, randomSession } from './family-client.ts';
import { eventPayload, LegacyClient, limits, type EventSummary, type LegacyEvent } from './legacy-client.ts';

type Confirm = (title: string, message: string, label: string, action: () => void) => void;
type Mutation = { revision: number; id: string; event?: LegacyEvent };
const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const blank = (): LegacyEvent => ({ id: '', title: '', truth: '', accounts: [] });
const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

const audienceFieldOrEmpty = (ids: AudienceId[]) => ids.length ? audienceField(ids) : "";

function button(label: string, action: () => void, className = 'secondary'): HTMLButtonElement {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = className;
  item.textContent = label;
  item.addEventListener('click', action);
  return item;
}

export class LegacyView {
  private readonly root = element('legacy-panel');
  private readonly title = element<HTMLInputElement>('legacy-title');
  private readonly truth = element<HTMLTextAreaElement>('legacy-truth');
  private readonly list = element('legacy-entries');
  private readonly editor = element<HTMLFieldSetElement>('legacy-editor');
  private readonly accounts = element('legacy-accounts');
  private readonly newEvent = element<HTMLButtonElement>('legacy-new');
  private readonly add = element<HTMLButtonElement>('legacy-add');
  private readonly save = element<HTMLButtonElement>('legacy-save');
  private readonly discard = element<HTMLButtonElement>('legacy-discard');
  private readonly remove = element<HTMLButtonElement>('legacy-delete');
  private readonly retry = element<HTMLButtonElement>('legacy-retry');
  private readonly status = element('legacy-status');
  private client?: LegacyClient;
  private pickerBusy = false;
  private readonly recipientNames = new Map<string, string>();
  private readonly picker = new LegacyAudiencePicker(() => this.client, this.recipientNames, value => {
    this.pickerBusy = value;
    if (!value && this.client && !this.client.bridge.available) {
      this.status.textContent = 'Reconnect to read the saved register.';
      this.retry.hidden = false;
    }
    this.refreshControls();
  });
  private readonly askScribe = element<HTMLButtonElement>('legacy-ask-scribe');
  private readonly scribe = new LegacyScribe(() => {
    if (this.client && !this.client.bridge.available) {
      this.status.textContent = 'Reconnect to save or read the register. Your draft is still here.';
      this.retry.hidden = false;
    }
    this.refreshControls();
  });
  private events: EventSummary[] = [];
  private draft?: LegacyEvent;
  private pendingMutation?: Mutation;
  private revision = 0;
  private busy = false;
  private loaded = false;
  private dirty = false;
  private conflicted = false;

  constructor(private readonly onDirty: (dirty: boolean) => void, private readonly confirm: Confirm) {
    this.newEvent.addEventListener('click', () => this.go(() => this.show(blank(), true)));
    this.title.addEventListener('input', () => {
      if (!this.draft) return;
      this.draft.title = this.title.value;
      this.heading();
      this.markDirty(true);
    });
    this.truth.addEventListener('input', () => {
      if (!this.draft) return;
      this.draft.truth = this.truth.value;
      this.markDirty(true);
    });
    this.add.addEventListener('click', () => {
      if (!this.draft || this.draft.accounts.length >= limits.accounts) return;
      this.draft.accounts.push({ audienceIds: [], text: '' });
      this.renderAccounts();
      this.markDirty(true);
      this.accounts.querySelector<HTMLTextAreaElement>('article:last-child textarea')?.focus();
    });
    this.askScribe.addEventListener('click', () => this.openScribe());
    this.save.addEventListener('click', () => { void this.commit(); });
    this.discard.addEventListener('click', () => this.go(() => { void this.select(this.draft?.id); }));
    this.remove.addEventListener('click', () => {
      if (this.draft?.id) this.confirm('Delete this event?', 'Its private text and shared accounts will be removed from your register.', 'Delete event', () => { void this.commit(true); });
    });
    this.retry.addEventListener('click', () => { void this.open(true); });
  }

  private openScribe(): void {
    const { client, draft, revision } = this;
    if (!client?.bridge.available || !draft || this.bridgeBusy || this.conflicted) return;
    const snapshot = JSON.stringify(draft);
    this.scribe.open({
      client,
      event: JSON.parse(snapshot) as LegacyEvent,
      current: () => this.client === client && this.draft === draft && this.revision === revision &&
        !this.conflicted && JSON.stringify(draft) === snapshot,
      append: accounts => {
        draft.accounts.push(...accounts);
        this.renderAccounts();
        this.markDirty(true);
      },
    }, () => (this.askScribe.disabled && !this.retry.hidden ? this.retry : this.askScribe).focus());
  }

  dismissScribe(): boolean {
    if (!this.scribe.visible) return false;
    this.scribe.close();
    return true;
  }

  dismissAudiencePicker(): boolean {
    if (!this.picker.visible) return false;
    this.picker.close();
    return true;
  }

  get bridgeBusy(): boolean { return this.busy || this.pickerBusy || this.scribe.locked; }

  receive(frame: string): void { this.client?.bridge.receive(frame); }

  close(): void {
    this.scribe.close(false);
    this.picker.close(false);
    this.recipientNames.clear();
    this.client?.bridge.close();
    this.client = undefined;
    this.busy = false;
    this.conflicted = false;
    this.events = [];
    this.loaded = false;
    this.draft = undefined;
    this.pendingMutation = undefined;
    this.markDirty(false);
    this.root.hidden = true;
  }

  async open(recover = false): Promise<void> {
    if (this.bridgeBusy) return;
    if (!recover) this.close();
    this.root.hidden = false;
    if (!recover) this.show(undefined);
    const client = new LegacyClient(new FamilyClient(randomSession(), frame => window.magelight?.send('lpEvent', frame)));
    this.client?.bridge.close();
    this.client = client;
    await this.run('Reading the register…', async current => {
      await current.open();
      const { revision, events } = await current.list();
      if (current !== this.client) return;
      this.events = events;
      this.loaded = true;
      this.revision = revision;
      this.status.textContent = '';
      if (this.pendingMutation && revision !== this.pendingMutation.revision) {
        const previous = this.pendingMutation;
        if (revision === previous.revision + 1) {
          const id = previous.id || String(revision);
          if (!previous.event && !events.some(event => event.id === id)) {
            this.show(undefined);
            this.status.textContent = 'Event deleted.';
          } else if (previous.event && events.some(event => event.id === id)) {
            const saved = await this.read(current, id, revision);
            if (current !== this.client) return;
            if (eventPayload(revision, saved) === eventPayload(revision, { ...previous.event, id })) {
              this.show(saved);
              this.status.textContent = 'Event saved.';
            }
          }
        }
        if (this.pendingMutation && this.draft) {
          this.conflicted = true;
          this.status.textContent = 'The saved register changed. Discard this draft to load the latest version.';
        }
      }
      this.pendingMutation = undefined;
      this.renderList();
      if (!this.draft && !this.status.textContent) this.show(undefined);
      else this.refreshControls();
    });
  }

  private go(action: () => void): void {
    if (this.bridgeBusy) return;
    if (this.dirty) this.confirm('Discard unsaved changes?', 'Your event edits have not been saved.', 'Discard changes', action);
    else action();
  }

  private async select(id?: string): Promise<void> {
    if (!id || !this.events.some(event => event.id === id)) {
      this.status.textContent = '';
      this.show(undefined);
      this.newEvent.focus();
      return;
    }
    await this.run('Reading the event…', async client => {
      const event = await this.read(client, id, this.revision);
      if (client !== this.client) return;
      this.show(event);
      this.status.textContent = '';
      element('legacy-heading').focus();
    });
  }

  private async read(client: LegacyClient, id: string, revision: number): Promise<LegacyEvent> {
    const event = await client.read(id, revision);
    const specific = new Set(event.accounts.flatMap(account => account.audienceIds.filter(isSpecific)));
    for (const audience of specific) {
      if (client !== this.client) break;
      const name = await client.name(audience);
      if (client === this.client) this.recipientNames.set(audience, name);
    }
    return event;
  }

  private async commit(deleting = false): Promise<void> {
    const event = this.draft;
    if (!event || this.conflicted || this.scribe.locked) return;
    await this.run(deleting ? 'Deleting the event…' : 'Saving the event…', async client => {
      const revision = this.revision;
      if (!deleting) eventPayload(revision, event);
      this.pendingMutation = { revision, id: event.id, event: deleting ? undefined : event };
      if (deleting) {
        await client.remove(revision, event.id);
        if (client !== this.client) return;
        this.events = this.events.filter(entry => entry.id !== event.id);
        this.revision++;
        this.show(undefined);
        this.status.textContent = 'Event deleted.';
        this.newEvent.focus();
      } else {
        const id = await client.save(revision, event);
        if (client !== this.client) return;
        const summary = { id, title: event.title, count: event.accounts.length };
        const position = this.events.findIndex(entry => entry.id === id);
        if (position === -1) this.events.push(summary);
        else this.events[position] = summary;
        this.revision++;
        this.show({ ...event, id });
        this.status.textContent = 'Event saved.';
      }
    });
  }

  private async run(label: string, operation: (client: LegacyClient) => Promise<void>): Promise<void> {
    const client = this.client;
    if (this.bridgeBusy || !client?.bridge.available) return;
    this.busy = true;
    this.status.textContent = label;
    this.retry.hidden = true;
    this.refreshControls();
    try {
      await operation(client);
    } catch (error) {
      if (client !== this.client) return;
      this.status.textContent = errorMessage(error);
      this.retry.hidden = false;
    } finally {
      if (client === this.client) {
        this.busy = false;
        this.refreshControls();
      }
    }
  }

  private show(event?: LegacyEvent, created = false): void {
    this.conflicted = false;
    this.pendingMutation = undefined;
    this.draft = event;
    this.editor.hidden = !event;
    element('legacy-intro').hidden = !!event;
    element('legacy-intro-copy').textContent = this.events.length
      ? 'Choose an event from your register or create another.'
      : 'Create your first event to keep a private account or share what others have heard.';
    this.title.value = event?.title ?? '';
    this.truth.value = event?.truth ?? '';
    this.heading();
    this.renderAccounts();
    this.renderList();
    this.markDirty(created);
    element('legacy-scroll').scrollTop = 0;
    if (created) {
      this.status.textContent = '';
      this.title.focus();
    }
  }

  private heading(): void {
    element('legacy-heading').textContent = this.draft?.title || 'New event';
  }

  private markDirty(dirty: boolean): void {
    this.dirty = dirty;
    if (dirty && this.status.textContent === 'Event saved.') this.status.textContent = '';
    this.onDirty(dirty);
    this.refreshControls();
  }

  private refreshControls(): void {
    const available = this.loaded && !!this.client?.bridge.available;
    this.root.setAttribute('aria-busy', String(this.bridgeBusy));
    this.editor.disabled = this.bridgeBusy;
    for (const row of this.list.querySelectorAll('button')) row.disabled = this.bridgeBusy || !available;
    this.newEvent.disabled = this.bridgeBusy || !available || this.events.length >= limits.events;
    this.askScribe.disabled = this.bridgeBusy || !available || this.conflicted;
    this.retry.disabled = this.bridgeBusy;
    this.add.disabled = (this.draft?.accounts.length ?? 0) >= limits.accounts;
    this.save.disabled = this.bridgeBusy || !available || this.conflicted || !this.dirty;
    this.discard.disabled = this.bridgeBusy || (!this.dirty && !this.conflicted) || !available;
    this.remove.disabled = this.bridgeBusy || !available || this.conflicted;
    this.remove.hidden = !this.draft?.id;
    element('legacy-footer').hidden = !this.draft;
    element('legacy-feedback').hidden = !this.status.textContent && this.retry.hidden;
    element('legacy-intro').hidden = !!this.draft || !this.loaded;
  }

  private renderList(): void {
    this.list.replaceChildren(...this.events.map(event => {
      const item = button('', () => this.go(() => { void this.select(event.id); }), 'legacy-row');
      const name = document.createElement('strong');
      const detail = document.createElement('small');
      name.textContent = event.title;
      detail.textContent = event.count ? event.count + (event.count === 1 ? ' account' : ' accounts') : 'Private event';
      item.append(name, detail);
      if (this.draft?.id === event.id) item.setAttribute('aria-current', 'true');
      return item;
    }));
  }

  private renderAccounts(): void {
    const accounts = this.draft?.accounts ?? [];
    this.accounts.replaceChildren(...accounts.map((account, index) => {
      const card = document.createElement('article');
      const head = document.createElement('div');
      head.className = 'legacy-account-header';
      const label = document.createElement('label');
      label.htmlFor = 'legacy-account-' + index;
      label.textContent = 'Account ' + (index + 1);
      const remove = button('Remove', () => {
        accounts.splice(index, 1);
        this.renderAccounts();
        this.markDirty(true);
        this.add.focus();
      });
      remove.setAttribute('aria-label', 'Remove account ' + (index + 1));
      head.append(label, remove);
      const text = document.createElement('textarea');
      text.rows = 2;
      text.id = label.htmlFor;
      text.value = account.text;
      text.addEventListener('input', () => { account.text = text.value; this.markDirty(true); });
      const audienceRow = document.createElement('div');
      audienceRow.className = 'legacy-audiences';
      const knownBy = document.createElement('span');
      knownBy.textContent = 'Known by';
      const chips = document.createElement('span');
      chips.className = 'legacy-chips';
      const open = button('+ Audience', () => {
        this.picker.open(account.audienceIds, open, ids => {
          if (audienceFieldOrEmpty(ids) === audienceFieldOrEmpty(account.audienceIds)) return;
          account.audienceIds = ids;
          renderAudiences();
          this.markDirty(true);
        });
      });
      open.setAttribute('aria-label', 'Edit audiences for account ' + (index + 1));
      const renderAudiences = () => {
        chips.replaceChildren(...account.audienceIds.map(id => {
          const label = isSpecific(id) ? this.recipientNames.get(id) || 'Unavailable character' :
            audiences.find(audience => audience.id === id)?.title ?? id;
          const chip = button(label + ' ×', () => {
            account.audienceIds = account.audienceIds.filter(value => value !== id);
            renderAudiences();
            this.markDirty(true);
            open.focus();
          }, 'legacy-chip');
          chip.setAttribute('aria-label', 'Remove ' + label + ' from account ' + (index + 1));
          return chip;
        }));
      };
      renderAudiences();
      audienceRow.append(knownBy, chips, open);
      card.append(head, text, audienceRow);
      return card;
    }));
  }
}
