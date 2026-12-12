import { audiences } from './legacy-audiences.ts';
import type { Account, LegacyClient, LegacyEvent } from './legacy-client.ts';
import { legacyWritingContext, parseLegacyProposals, remainingAccounts } from './legacy-writing.ts';

type Draft = {
  client: LegacyClient;
  event: LegacyEvent;
  current: () => boolean;
  append: (accounts: Account[]) => void;
};

const element = <T extends HTMLElement = HTMLElement>(suffix: string) => document.getElementById('legacy-scribe-' + suffix) as T;

export class LegacyScribe {
  private readonly modal = element('dialog');
  private readonly guidance = element<HTMLTextAreaElement>('guidance');
  private readonly generate = element<HTMLButtonElement>('generate');
  private readonly add = element<HTMLButtonElement>('add');
  private readonly cancel = element<HTMLButtonElement>('cancel');
  private readonly status = element('status');
  private readonly results = element('results');
  private draft?: Draft;
  private transfer?: AbortController;
  private returnFocus?: () => void;
  private proposals: Account[] = [];
  private capacity = 0;

  constructor(private readonly onChange: () => void) {
    this.generate.addEventListener('click', () => { void this.request(); });
    this.cancel.addEventListener('click', () => this.close());
    this.guidance.addEventListener('input', () => {
      if (!this.proposals.length && !this.transfer) this.status.textContent = '';
      this.update();
    });
    this.results.addEventListener('change', () => this.update());
    this.add.addEventListener('click', () => {
      if (this.transfer || !this.draft) return;
      const selected = this.selected();
      if (!selected.length) return;
      if (!this.draft.current() || selected.length > this.capacity) {
        this.status.textContent = 'This event changed. Close the Scribe and open it again.';
        return;
      }
      this.draft.append(selected);
      this.close();
    });
    this.modal.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const controls = Array.from(this.modal.querySelectorAll<HTMLElement>('summary, button:not(:disabled), textarea:not(:disabled), input:not(:disabled)'));
      const first = controls[0];
      const last = controls.at(-1);
      const active = document.activeElement;
      if (!controls.some(control => control === active) || (!event.shiftKey && active === last) || (event.shiftKey && active === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    });
  }

  get visible(): boolean { return !this.modal.hidden; }
  get locked(): boolean { return this.visible || !!this.transfer; }

  open(draft: Draft, returnFocus: () => void): void {
    if (this.locked) return;
    this.draft = draft;
    this.returnFocus = returnFocus;
    this.capacity = remainingAccounts(draft.event);
    this.guidance.value = '';
    this.clearProposals();
    this.generate.textContent = 'Generate proposals';
    this.status.textContent = this.capacity === 0 ? 'Remove an account from the event to make room for a proposal.' : '';
    element('event').textContent = draft.event.title.trim() || 'Untitled event';
    element('source').textContent = draft.event.truth.trim() ? draft.event.truth : 'No private account entered.';
    element('capacity').textContent = this.capacity + (this.capacity === 1 ? ' account slot available' : ' account slots available');
    this.modal.hidden = false;
    element('body').scrollTop = 0;
    this.update();
    this.onChange();
    (this.capacity ? this.guidance : this.cancel).focus();
  }

  close(restoreFocus = true): void {
    if (this.visible) {
      this.modal.hidden = true;
      this.draft = undefined;
      this.guidance.value = '';
      element('event').textContent = '';
      element('source').textContent = '';
      this.status.textContent = '';
      this.clearProposals();
    }
    this.transfer?.abort();
    if (!restoreFocus) {
      this.returnFocus = undefined;
      this.transfer = undefined;
    }
    this.onChange();
    this.restoreFocus();
  }

  private restoreFocus(): void {
    if (this.locked) return;
    this.returnFocus?.();
    this.returnFocus = undefined;
  }

  private selected(): Account[] {
    const checked = Array.from(this.results.querySelectorAll<HTMLInputElement>('input'));
    return this.proposals.filter((_, index) => checked[index]?.checked);
  }

  private clearProposals(): void {
    this.proposals = [];
    this.results.replaceChildren();
  }

  private update(): void {
    const working = !!this.transfer;
    const count = this.selected().length;
    this.guidance.disabled = working || !this.capacity;
    this.generate.disabled = working || !this.capacity;
    this.add.disabled = working || count === 0;
    this.add.textContent = count ? 'Add ' + count + (count === 1 ? ' account' : ' accounts') : 'Add selected accounts';
    this.cancel.textContent = working ? 'Cancel request' : 'Cancel';
  }

  private async request(): Promise<void> {
    const draft = this.draft;
    if (!draft || this.transfer || !this.capacity) return;
    const guidance = this.guidance.value;
    if (!draft.event.truth.trim() && !guidance.trim()) {
      this.status.textContent = 'Add a few notes about what happened before generating.';
      this.guidance.focus();
      return;
    }
    if (!draft.current()) {
      this.status.textContent = 'This event changed. Close the Scribe and open it again.';
      return;
    }

    const capacity = this.capacity;
    const transfer = new AbortController();
    const active = () => !transfer.signal.aborted && this.draft === draft;
    this.transfer = transfer;
    this.clearProposals();
    this.status.textContent = 'The Scribe is preparing proposals…';
    this.update();
    this.cancel.focus();
    try {
      const audienceContext = await draft.client.context();
      if (!active()) return;
      if (!draft.current()) throw new Error('This event changed. Close the Scribe and open it again.');
      const context = legacyWritingContext(draft.event, guidance, audienceContext, capacity);
      const raw = await draft.client.bridge.requestWriting(context, transfer.signal, true);
      if (!active()) return;
      if (!draft.current()) throw new Error('This event changed. Close the Scribe and open it again.');
      this.proposals = parseLegacyProposals(raw, capacity);
      this.renderProposals();
      this.status.textContent = 'Review the text and audiences before sharing.';
    } catch (error) {
      if (active()) this.status.textContent = error instanceof Error ? error.message : 'The Scribe is unavailable.';
    } finally {
      if (this.transfer === transfer) {
        this.transfer = undefined;
        if (active()) {
          this.generate.textContent = 'Regenerate proposals';
          this.update();
          if (document.activeElement === this.cancel) {
            (this.results.querySelector<HTMLInputElement>('input') ?? this.generate).focus();
          }
        }
        this.onChange();
        this.restoreFocus();
      }
    }
  }

  private renderProposals(): void {
    for (const [index, proposal] of this.proposals.entries()) {
      const card = document.createElement('label');
      const heading = document.createElement('span');
      heading.className = 'legacy-scribe-choice';
      const checked = document.createElement('input');
      checked.type = 'checkbox';
      heading.append(checked, 'Account ' + (index + 1));
      const story = document.createElement('span');
      story.className = 'legacy-scribe-story';
      story.textContent = proposal.text;
      const suggested = document.createElement('small');
      suggested.textContent = proposal.audienceIds.length
        ? 'Suggested audiences · ' + proposal.audienceIds.map(id => audiences.find(audience => audience.id === id)?.title).join(' · ')
        : 'Choose an audience after adding this account.';
      card.append(heading, story, suggested);
      this.results.append(card);
    }
  }
}
