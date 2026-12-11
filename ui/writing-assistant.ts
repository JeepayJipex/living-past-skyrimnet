import { bytes } from './protocol';
import { splitNarrative } from './narrative';
import { validateLabel } from './chronicle-client';
import { WritingSession, type WritingAction, type WritingContext, type WritingTarget } from './writing-session';

type Editor = HTMLTextAreaElement | HTMLInputElement;
type ContextProvider = (target: WritingTarget, draft: string, guidance: string, action: WritingAction) => WritingContext & Record<string, unknown>;

type WritingSource = {
  request(context: object): Promise<string>;
  provideContext: ContextProvider;
  cancel(): void;
};

const isLabel = (target: WritingTarget) => target === 'relationship' || target === 'bondNature';

/** A proposal remains isolated until the player accepts it. */
export class WritingAssistant {
  private session?: WritingSession;
  private editor?: Editor;
  private context?: WritingContext;
  private readonly modal = document.querySelector<HTMLElement>('#writing-dialog')!;
  private readonly guidance = document.querySelector<HTMLTextAreaElement>('#writing-guidance')!;
  private readonly proposal = document.querySelector<HTMLTextAreaElement>('#writing-proposal')!;
  private readonly status = document.querySelector<HTMLElement>('#writing-status')!;
  private readonly action = document.querySelector<HTMLSelectElement>('#writing-action')!;
  private readonly generateButton = document.querySelector<HTMLButtonElement>('#writing-generate')!;
  private readonly acceptButton = document.querySelector<HTMLButtonElement>('#writing-accept')!;
  private target: WritingTarget = 'personal';
  private token = 0;
  private returnFocus?: HTMLElement;
  private source?: WritingSource;

  constructor(private readonly request: (context: object) => Promise<string>, private readonly provideContext: ContextProvider, private readonly cancelRequest: () => void) {
    this.modal.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(); }
    });
    this.generateButton.addEventListener('click', () => void this.generate());
    for (const button of this.modal.querySelectorAll<HTMLButtonElement>('[data-intent]')) {
      button.addEventListener('click', () => this.selectIntention(button.dataset.intent as WritingAction));
    }
    this.acceptButton.addEventListener('click', () => this.accept());
    document.querySelector<HTMLButtonElement>('#writing-cancel')!.addEventListener('click', () => this.close());
  }
  open(target: WritingTarget, editor: Editor, action: WritingAction = 'generate', endpoint?: WritingSource): void {
    this.close(); this.returnFocus = document.activeElement as HTMLElement | undefined; this.target = target; this.editor = editor; this.source = endpoint; this.selectIntention(action);
    this.guidance.value = ''; this.proposal.value = ''; this.status.textContent = '';
    const labels: Record<WritingTarget, string> = { relationship: 'Family relationship', family: 'Shared family history', shared: 'Family knowledge', personal: 'Personal history', profile: 'Player profile', bondNature: 'Nature of the bond', bondHistory: 'Shared history' };
    const title = document.querySelector<HTMLElement>('#writing-title');
    if (title) title.textContent = labels[target];
    const source = document.querySelector<HTMLElement>('#writing-source');
    if (source) source.textContent = editor.value ? 'Current draft: ' + editor.value : 'Start with a few notes below.';
    this.acceptButton.disabled = true; this.generateButton.disabled = false; this.generateButton.textContent = 'Generate proposal'; this.modal.hidden = false;
    this.session = new WritingSession(context => this.source ? this.source.request(context) : this.request(context));
    this.guidance.focus?.();
  }
  private selectIntention(action: WritingAction): void {
    this.action.value = action;
    for (const button of this.modal.querySelectorAll<HTMLButtonElement>('[data-intent]')) {
      const selected = button.dataset.intent === action;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
  }
  close(): void {
    this.token += 1; this.session?.cancel();
    if (this.source) this.source.cancel();
    else this.cancelRequest();
    this.source = undefined;
    this.session = undefined;
    this.editor = undefined; this.context = undefined; this.modal.hidden = true;
    this.returnFocus?.focus?.(); this.returnFocus = undefined;
  }
  private async generate(): Promise<void> {
    if (!this.editor || !this.session) return;
    const token = ++this.token;
    const context = (this.source?.provideContext ?? this.provideContext)(this.target, this.editor.value, this.guidance.value, this.action.value as WritingAction);
    this.context = context; this.acceptButton.disabled = true; this.generateButton.disabled = true; this.status.textContent = 'Writing…';
    try {
      const limit = isLabel(this.target) ? 96 : 2048;
      const sections = isLabel(this.target) ? 1 : 2;
      const text = await this.session.generate({ ...context, sectionCount: sections }, limit, sections);
      if (token !== this.token) return;
      this.proposal.value = text; this.acceptButton.disabled = false; this.generateButton.textContent = 'Regenerate'; this.status.textContent = 'Review and edit the proposal before using it.';
    } catch (error) { if (token === this.token) this.status.textContent = String(error); }
    finally { if (token === this.token) this.generateButton.disabled = false; }
  }
  private accept(): void {
    if (!this.editor || !this.session || !this.context) return;
    try {
      const current = (this.source?.provideContext ?? this.provideContext)(this.target, this.editor.value, this.guidance.value, this.action.value as WritingAction);
      if (isLabel(this.target)) validateLabel(this.proposal.value);
      else splitNarrative(this.proposal.value);
      if (bytes(this.proposal.value) > (isLabel(this.target) ? 96 : 2048)) throw new Error('The proposal exceeds the field limit.');
      this.session.accept(current);
      this.editor.value = this.proposal.value;
      this.editor.dispatchEvent(new Event('input', { bubbles: true }));
      this.close();
    } catch (error) { this.status.textContent = String(error); }
  }
}
