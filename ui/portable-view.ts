import schema from '../docs/portable-chronicle/chronicle-v1.schema.json';
import { FamilyClient, randomSession } from './family-client.ts';
import { PortableClient, type Chapter, type Preview } from './portable-client.ts';
import { createChronicleValidator } from './portable-format.mjs';

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

export class PortableView {
  private readonly modal = element('portable-dialog');
  private readonly title = element('portable-title');
  private readonly help = element('portable-help');
  private readonly source = element<HTMLTextAreaElement>('portable-json');
  private readonly reviewList = element('portable-review');
  private readonly feedback = element('portable-feedback');
  private readonly reviewButton = element<HTMLButtonElement>('portable-validate');
  private readonly selectButton = element<HTMLButtonElement>('portable-select');
  private readonly applyButton = element<HTMLButtonElement>('portable-apply');
  private readonly closeButton = element<HTMLButtonElement>('portable-close');
  private readonly background = document.querySelector<HTMLElement>('.chronicle')!;
  private validate?: ReturnType<typeof createChronicleValidator>;
  private bridge?: FamilyClient;
  private preview?: Preview;
  private reviewedText = '';
  private selected = new Set<Chapter>();
  private generation = 0;
  private busy = false;
  private applying = false;
  private mode: 'import' | 'export' = 'import';
  private returnFocus?: HTMLElement;

  constructor(private readonly onClose: () => void) {
    this.source.addEventListener('input', () => { this.invalidate(); this.feedback.textContent = ''; });
    this.closeButton.addEventListener('click', () => this.close());
    this.selectButton.addEventListener('click', () => { this.source.focus(); this.source.select(); });
    this.reviewButton.addEventListener('click', () => void this.review());
    this.applyButton.addEventListener('click', () => void this.apply());
    this.modal.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const focusable = [...this.modal.querySelectorAll<HTMLElement>('button:not(:disabled):not([hidden]),textarea:not([disabled]),input:not(:disabled)')];
      const first = focusable[0];
      const last = focusable.at(-1);
      const active = document.activeElement;
      if ((event.shiftKey && active === first) || (!event.shiftKey && active === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    });
  }

  get active(): boolean { return !this.modal.hidden; }
  receive(frame: string): void { this.bridge?.receive(frame); }

  open(mode: 'import' | 'export'): void {
    if (this.active) return;
    this.mode = mode;
    this.returnFocus = document.activeElement as HTMLElement | undefined;
    this.modal.hidden = false;
    this.background.inert = true;
    this.title.textContent = mode === 'import' ? 'Import chronicle' : 'Export chronicle';
    this.help.textContent = mode === 'import'
      ? 'Paste a Portable Chronicle v1 JSON document with Ctrl+V. Then validate it and review the chapters you can import.'
      : 'Select all and press Ctrl+C. Paste the result into a text editor to save a JSON file. It includes private stories and profile text.';
    this.source.value = '';
    this.source.readOnly = mode === 'export';
    this.source.disabled = false;
    this.feedback.textContent = '';
    this.reviewButton.hidden = mode === 'export';
    this.selectButton.hidden = mode === 'import';
    this.selectButton.disabled = true;
    this.invalidate();
    if (mode === 'import') this.source.focus();
    else {
      this.closeButton.focus();
      void this.export();
    }
  }

  close(force = false): boolean {
    if (!this.active) return false;
    if (this.applying && !force) return true;
    this.generation++;
    this.bridge?.close();
    this.bridge = undefined;
    this.modal.hidden = true;
    this.background.inert = false;
    this.source.value = '';
    this.feedback.textContent = '';
    this.setBusy(false, false);
    this.invalidate();
    if (!force) {
      this.returnFocus?.focus();
      this.onClose();
    }
    this.returnFocus = undefined;
    return true;
  }

  private invalidate(): void {
    this.preview = undefined;
    this.reviewedText = '';
    this.selected.clear();
    this.reviewList.replaceChildren();
    this.reviewList.hidden = true;
    this.applyButton.hidden = true;
    this.applyButton.disabled = true;
    this.modal.classList.remove('portable-reviewed');
  }

  private setBusy(busy: boolean, applying = false): void {
    this.busy = busy;
    this.applying = applying;
    this.source.readOnly = busy || this.mode === 'export';
    this.reviewButton.disabled = busy;
    this.closeButton.disabled = applying;
    this.applyButton.disabled = busy || !this.selected.size;
    for (const check of this.reviewList.querySelectorAll<HTMLInputElement>('input[data-ready]')) {
      check.disabled = busy;
    }
  }

  private async connect(): Promise<PortableClient> {
    this.bridge?.close();
    const bridge = new FamilyClient(randomSession(), frame => window.magelight?.send('lpEvent', frame));
    this.bridge = bridge;
    const client = new PortableClient(bridge);
    await client.open();
    return client;
  }

  private progress(turn: number, message: string): void {
    if (turn === this.generation) this.feedback.textContent = message;
  }

  private parse(text: string) {
    this.validate ??= createChronicleValidator(schema);
    return this.validate(text);
  }

  private async export(): Promise<void> {
    const turn = ++this.generation;
    this.setBusy(true);
    this.progress(turn, 'Reading the saved chronicle…');
    try {
      const client = await this.connect();
      const data = await client.export(message => this.progress(turn, message));
      if (turn !== this.generation) return;
      const text = JSON.stringify(data, null, 2);
      this.parse(text);
      this.source.value = text;
      this.selectButton.disabled = false;
      this.progress(turn, 'The saved chronicle is ready to copy.');
    } catch (error) {
      this.progress(turn, error instanceof Error ? error.message : 'Could not export the chronicle.');
    } finally {
      if (turn === this.generation) this.setBusy(false);
    }
  }

  private async review(): Promise<void> {
    if (this.busy) return;
    const turn = ++this.generation;
    this.invalidate();
    const text = this.source.value;
    this.setBusy(true);
    this.progress(turn, 'Validating the pasted chronicle…');
    try {
      const document = this.parse(text);
      const client = await this.connect();
      const preview = await client.review(document, message => this.progress(turn, message));
      if (turn !== this.generation || this.source.value !== text) return;
      this.preview = preview;
      this.reviewedText = text;
      this.render(preview);
      this.progress(turn, 'Save your game before importing. You can save again after checking the result.');
    } catch (error) {
      this.progress(turn, error instanceof Error ? error.message : 'Could not validate the chronicle.');
    } finally {
      if (turn === this.generation) this.setBusy(false);
    }
  }

  private render(preview: Preview): void {
    const heading = document.createElement('p');
    heading.className = 'portable-document-name';
    heading.textContent = (preview.document.name || 'Pasted chronicle') + ' · Format version 1';
    this.reviewList.append(heading);
    for (const row of preview.rows) {
      const line = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.disabled = !row.ready;
      if (row.ready) checkbox.dataset.ready = '';
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) this.selected.add(row.name);
        else this.selected.delete(row.name);
        this.applyButton.disabled = !this.selected.size;
      });
      const copy = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = row.name;
      const detail = document.createElement('small');
      detail.textContent = row.detail;
      copy.append(name, detail);
      line.append(checkbox, copy);
      this.reviewList.append(line);
    }
    const note = document.createElement('p');
    note.textContent = 'My family and My established bonds audiences follow the active family and bonds in this save.';
    this.reviewList.append(note);
    this.reviewList.hidden = false;
    this.applyButton.hidden = false;
    this.modal.classList.add('portable-reviewed');
  }

  private async apply(): Promise<void> {
    if (this.busy || !this.bridge || !this.preview || !this.selected.size) return;
    if (this.source.value !== this.reviewedText) { this.invalidate(); return; }
    const turn = ++this.generation;
    const client = new PortableClient(this.bridge);
    this.setBusy(true, true);
    try {
      const summary = await client.apply(this.preview, new Set(this.selected), message => this.progress(turn, message));
      if (turn !== this.generation) return;
      this.source.value = '';
      this.progress(turn, summary);
    } catch (error) {
      this.progress(turn, error instanceof Error ? error.message : 'Could not finish the import.');
    } finally {
      if (turn === this.generation) {
        this.bridge?.close();
        this.bridge = undefined;
        this.invalidate();
        this.setBusy(false);
        this.closeButton.focus();
      }
    }
  }
}
