import { audienceCategories, audiences, isSpecific, originSuggestions, type AudienceId } from './legacy-audiences.ts';
import { type Candidate } from './bond-client.ts';
import { type AudienceContext, type LegacyClient } from './legacy-client.ts';

type Choice = { id: AudienceId; title: string };
const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export class LegacyAudiencePicker {
  private readonly modal = element('legacy-audience-dialog');
  private readonly search = element<HTMLInputElement>('legacy-audience-search');
  private readonly selections = element('legacy-audience-selections');
  private readonly suggestions = element('legacy-audience-suggestions');
  private readonly results = element('legacy-audience-results');
  private readonly status = element('legacy-audience-status');
  private readonly openGroups = new Set<string>();
  private chosen: AudienceId[] = [];
  private context?: AudienceContext;
  private characters = new Map<string, Candidate>();
  private discovered = false;
  private nextBond = 0;
  private discoveryStatus = '';
  private trigger?: HTMLElement;
  private accept?: (ids: AudienceId[]) => void;
  private busy = false;

  constructor(
    private readonly client: () => LegacyClient | undefined,
    private readonly names: Map<string, string>,
    private readonly setBusy: (busy: boolean) => void,
  ) {
    this.search.addEventListener('input', () => this.render());
    element('legacy-audience-cancel').addEventListener('click', () => this.close());
    element('legacy-audience-done').addEventListener('click', () => {
      if (this.busy) return;
      const accept = this.accept;
      const chosen = this.chosen.slice();
      const trigger = this.trigger;
      this.close(false);
      accept?.(chosen);
      trigger?.focus();
    });
    this.modal.addEventListener('keydown', event => {
      if (event.key === 'Escape' || event.key === 'Insert') {
        event.preventDefault();
        event.stopPropagation();
        this.close();
      } else if (event.key === 'Tab') {
        const choices = [...this.modal.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), summary')]
          .filter(control => control.getClientRects().length > 0);
        const first = choices[0];
        const last = choices.at(-1);
        const current = document.activeElement;
        if ((event.shiftKey && current === first) || (!event.shiftKey && current === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }
    });
  }

  get visible(): boolean { return !this.modal.hidden; }

  open(ids: AudienceId[], trigger: HTMLElement, accept: (ids: AudienceId[]) => void): void {
    this.chosen = ids.slice();
    this.trigger = trigger;
    this.accept = accept;
    this.context = undefined;
    this.characters.clear();
    this.nextBond = 0;
    this.discovered = false;
    this.discoveryStatus = '';
    this.search.value = '';
    this.modal.hidden = false;
    this.results.scrollTop = 0;
    this.search.focus();
    void this.load('Reading suggestions…', async client => {
      const context = await client.context();
      if (this.accept === accept) this.context = context;
    });
  }

  close(restoreFocus = true): void {
    this.modal.hidden = true;
    if (restoreFocus) this.trigger?.focus();
    this.trigger = undefined;
    this.accept = undefined;
  }

  private async load(message: string, operation: (client: LegacyClient) => Promise<void>): Promise<void> {
    const client = this.client();
    const accept = this.accept;
    if (!client || !accept || this.busy) return;
    this.busy = true;
    this.setBusy(true);
    this.status.textContent = message;
    this.render();
    try {
      await operation(client);
      if (this.accept === accept) this.status.textContent = '';
    } catch (error) {
      if (this.accept === accept) this.status.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      this.busy = false;
      this.setBusy(false);
      if (this.accept === accept) this.render();
    }
  }

  private choose(id: AudienceId): void {
    if (this.chosen.includes(id)) {
      this.chosen = this.chosen.filter(current => current !== id);
    } else {
      if (this.excluded(id)) return;
      this.chosen.push(id);
    }
    this.render(id);
  }

  private excluded(id: AudienceId): boolean {
    if (this.chosen.includes(id)) return false;
    return this.chosen.length >= 4 || (id === 'everyone' && this.chosen.length > 0) || this.chosen.includes('everyone');
  }

  private reason(id: AudienceId): string {
    if (id === 'everyone' || this.chosen.includes('everyone')) return 'Everyone must stand alone. Remove the current selection first.';
    return 'You can choose up to four audiences.';
  }

  private selectionTitle(id: AudienceId): string {
    if (isSpecific(id)) return this.names.get(id) || 'Unavailable character';
    return audiences.find(choice => choice.id === id)?.title ?? id;
  }

  private option(choice: Choice, suggested = false): HTMLElement {
    const label = document.createElement('label');
    label.className = 'legacy-circle-option';
    const control = document.createElement('input');
    control.type = 'checkbox';
    control.dataset.circle = choice.id;
    control.checked = this.chosen.includes(choice.id);
    control.disabled = this.excluded(choice.id);
    if (control.disabled) label.title = this.reason(choice.id);
    if (suggested) control.dataset.suggested = 'true';
    control.addEventListener('change', () => this.choose(choice.id));
    label.append(control, document.createTextNode(choice.title));
    return label;
  }

  private action(label: string, callback: () => void): HTMLButtonElement {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'secondary';
    control.textContent = label;
    control.addEventListener('click', callback);
    control.disabled = this.busy;
    return control;
  }

  private group(label: string, query: string): HTMLDetailsElement {
    const group = document.createElement('details');
    group.open = !!query || this.openGroups.has(label);
    const heading = document.createElement('summary');
    heading.textContent = label;
    heading.addEventListener('click', () => {
      if (group.open) this.openGroups.delete(label);
      else this.openGroups.add(label);
    });
    group.append(heading);
    return group;
  }

  private addCharacters(characters: Candidate[]): void {
    for (const candidate of characters) {
      const id = '@' + candidate.id;
      if (!isSpecific(id)) continue;
      this.characters.set(id, candidate);
      this.names.set(id, candidate.name);
    }
  }

  private async discover(client: LegacyClient): Promise<void> {
    const active = this.accept;
    const discovery = await client.characters().discover();
    if (this.accept !== active) return;
    this.discovered = true;
    this.addCharacters(discovery.target ? [discovery.target, ...discovery.nearby] : discovery.nearby);
    this.discoveryStatus = discovery.targetState === 'unstable' ? 'The opening target has no durable reference.' : '';
    if (discovery.nearbyState === 'unavailable' || discovery.nearbyState === 'error') {
      this.discoveryStatus += ' Nearby discovery is unavailable.';
    }
    if (!this.characters.size && !this.discoveryStatus) this.discoveryStatus = 'No eligible target or nearby characters.';
  }

  private async moreBonds(client: LegacyClient): Promise<void> {
    const active = this.accept;
    const { page, next } = await client.characters().listPage(this.nextBond);
    if (this.accept !== active) return;
    this.nextBond = next;
    this.addCharacters(page);
  }

  private characterControls(query: string): HTMLElement {
    const section = document.createElement('section');
    section.className = 'legacy-circle-characters';
    const title = document.createElement('h3');
    title.textContent = 'Specific characters';
    section.append(title);
    if (!this.discovered) {
      section.append(this.action('Find target and nearby characters', () => {
        void this.load('Finding nearby characters…', client => this.discover(client));
      }));
    }
    if (this.context?.bonds && this.nextBond !== -1) {
      section.append(this.action(this.nextBond === 0 ? 'Browse established bonds' : 'More established bonds', () => {
        void this.load('Reading established bonds…', client => this.moreBonds(client));
      }));
    }
    if (this.discoveryStatus) {
      const note = document.createElement('p');
      note.className = 'hint';
      note.textContent = this.discoveryStatus.trim();
      section.append(note);
    }
    for (const [id, candidate] of this.characters) {
      if (!isSpecific(id) || !candidate.name.toLowerCase().includes(query)) continue;
      section.append(this.option({ id, title: candidate.name }));
    }
    return section;
  }

  private render(focus?: AudienceId): void {
    const before = document.activeElement as HTMLElement | null;
    const fromSuggestion = before?.dataset.suggested;
    const query = this.search.value.trim().toLowerCase();
    const selected = this.chosen.map(id => {
      const title = this.selectionTitle(id);
      const chip = this.action(title + ' ×', () => this.choose(id));
      chip.className = 'legacy-chip';
      chip.setAttribute('aria-label', 'Remove ' + title);
      return chip;
    });
    element('legacy-audience-count').textContent = 'Selected · ' + this.chosen.length + ' / 4';
    this.selections.replaceChildren(...selected);
    const suggestions = this.context ? originSuggestions(this.context) : [];
    this.suggestions.replaceChildren(...audiences.filter(choice =>
      suggestions.includes(choice.id) && choice.title.toLowerCase().includes(query)
    ).map(choice => this.option(choice, true)));
    element('legacy-audience-suggested').hidden = !this.suggestions.childElementCount;

    this.results.replaceChildren();
    const universal = audiences[0];
    if (universal.title.toLowerCase().includes(query)) this.results.append(this.option(universal));
    let anyMatch = this.results.childElementCount > 0;
    for (const category of audienceCategories) {
      const choices = audiences.filter(choice => choice.category === category && choice.title.toLowerCase().includes(query));
      const characterMatch = [...this.characters.values()].some(candidate => candidate.name.toLowerCase().includes(query));
      if (!choices.length && (category !== 'Personal' || (query && !characterMatch && !'specific characters'.includes(query)))) continue;
      const group = this.group(category, query);
      for (const choice of choices) group.append(this.option(choice));
      if (category === 'Geographic' || category === 'Personal') {
        const help = document.createElement('p');
        help.className = 'hint';
        help.textContent = category === 'Geographic'
          ? 'Local and hold ties follow Skyrim’s factions. Travel alone does not change them.'
          : 'Family and bond changes update who knows an account after SkyrimNet refreshes. ' +
            (this.context && !this.context.family ? 'No active family. ' : '') +
            (this.context && !this.context.bonds ? 'No established bonds.' : '');
        group.append(help);
      }
      if (category === 'Personal') group.append(this.characterControls(query));
      this.results.append(group);
      anyMatch = true;
    }
    if (!anyMatch) {
      const empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = 'No circles match your search.';
      this.results.append(empty);
    }
    element<HTMLButtonElement>('legacy-audience-done').disabled = this.busy;
    if (focus) {
      const candidates = [...this.modal.querySelectorAll<HTMLInputElement>('input[data-circle]')];
      (candidates.find(control => control.dataset.circle === focus && control.dataset.suggested === fromSuggestion && !control.disabled) ??
        candidates.find(control => control.dataset.circle === focus && !control.disabled && control.getClientRects().length > 0) ??
        this.search).focus({ preventScroll: true });
    } else if (before && !before.isConnected) this.search.focus();
  }
}
