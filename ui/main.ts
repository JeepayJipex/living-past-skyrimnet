import './style.css';
import { ChronicleClient, validateLabel } from './chronicle-client';
import { bytes } from './protocol';
import { splitNarrative } from './narrative';
import { FamilyView } from './family-view';

declare global { interface Window { magelight?: { send(channel: string, payload: string): void }; lpReceive?: (payload: string) => void; lpGameLoaded?: () => void } }
const actors = [{ id: '1', name: 'Ysolda' }, { id: '2', name: 'Carlotta Valentia' }];
const people = document.querySelector<HTMLElement>('#people')!;
const status = document.querySelector<HTMLElement>('#status')!;
const feedback = document.querySelector<HTMLElement>('#feedback')!;
const editor = document.querySelector<HTMLElement>('#editor')!;
const empty = document.querySelector<HTMLElement>('#empty')!;
const name = document.querySelector<HTMLElement>('#name')!;
const label = document.querySelector<HTMLInputElement>('#label')!;
const description = document.querySelector<HTMLTextAreaElement>('#description')!;
const count = document.querySelector<HTMLElement>('#count')!;
const apply = document.querySelector<HTMLButtonElement>('#apply')!;
const close = document.querySelector<HTMLButtonElement>('#close')!;
const confirmation = document.querySelector<HTMLElement>('#discard-confirmation')!;
const discardCancel = document.querySelector<HTMLButtonElement>('#discard-cancel')!;
const discardAccept = document.querySelector<HTMLButtonElement>('#discard-accept')!;
let pendingDiscard: (() => void) | undefined;
function confirmDiscard(action: () => void): void {
  if (!dirty) { action(); return; }
  pendingDiscard = action;
  confirmation.hidden = false;
  discardCancel.focus();
}
function dismissConfirmation(): void {
  confirmation.hidden = true;
  pendingDiscard = undefined;
}
discardCancel.addEventListener('click', dismissConfirmation);
discardAccept.addEventListener('click', () => {
  const action = pendingDiscard;
  dismissConfirmation();
  action?.();
});
const familyView = new FamilyView(confirmDiscard, value => { dirty = value; });
const familyOpen = document.querySelector<HTMLButtonElement>('#family-open')!;
const personalOpen = document.querySelector<HTMLButtonElement>('#personal-open')!;
let client: ChronicleClient | undefined;
let generation = 0;
let selected = '';
let revision = 0;
let dirty = false;
let busy = false;
let originalText = '';
let textEdited = false;
const index = new Map<string, { revision: number; label: string }>();
function session(): ChronicleClient {
  const random = new Uint8Array(8); crypto.getRandomValues(random);
  return new ChronicleClient(Array.from(random, n => n.toString(16).padStart(2, '0')).join(''), frame => window.magelight!.send('lpEvent', frame));
}
window.lpReceive = frame => { if (frame.startsWith('5|')) familyView.receive(frame); else client?.receive(frame); };
window.lpGameLoaded = () => { clearView(); if (document.visibilityState === 'visible') void open(); };
function clearView(): void {
  ++generation;
  dismissConfirmation();
  familyView.close();
  client?.close(); client = undefined;
  selected = ''; revision = 0; dirty = false; busy = false;
  originalText = ''; textEdited = false; index.clear();
  label.value = ''; description.value = ''; name.textContent = '';
  editor.hidden = true; empty.hidden = false; feedback.textContent = '';
  render();
}
function render(): void {
  people.replaceChildren(...actors.map(actor => {
    const button = document.createElement('button');
    button.className = 'person'; button.type = 'button'; button.disabled = busy;
    const title = document.createElement('span'); title.textContent = actor.name;
    const detail = document.createElement('small'); detail.textContent = index.get(actor.id)?.label || 'Add a shared history';
    button.append(title, detail); button.setAttribute('aria-current', String(selected === actor.id));
    button.addEventListener('click', () => confirmDiscard(() => void choose(actor.id))); return button;
  }));
  familyOpen.disabled = busy; personalOpen.disabled = busy;
  apply.disabled = busy || !selected;
  count.textContent = `${bytes(description.value)} / 2048 bytes`;
}
async function open(): Promise<void> {
  const turn = ++generation; client?.close(); selected = ''; dirty = false; busy = true; index.clear(); editor.hidden = true; empty.hidden = false; render();
  if (!window.magelight) { status.textContent = 'Available in Skyrim'; busy = false; render(); return; }
  try {
    for (const actor of actors) {
      client?.close(); const current = session(); client = current;
      const entry = await current.openIndex(actor.id);
      if (turn !== generation) return;
      index.set(actor.id, entry);
    }
    status.textContent = 'Your chronicle'; feedback.textContent = '';
  } catch (error) { if (turn !== generation) return; status.textContent = 'Unavailable'; feedback.textContent = String(error); }
  busy = false; render();
}
async function choose(id: string): Promise<void> {
  if (busy) return;
  familyView.close();
  const entry = index.get(id); if (!entry) return;
  const turn = generation; busy = true; render();
  client?.close(); let current = session(); client = current;
  try {
    const fresh = await current.openIndex(id);
    let text = '';
    if (fresh.revision) {
      const result = await current.loadPreferred(id, fresh.revision, () => {
        if (turn !== generation) throw new Error('View session changed');
        current = session(); client = current; return current;
      });
      text = result.text;
    }
    if (turn !== generation) return;
    selected = id; revision = fresh.revision; index.set(id, fresh);
    name.textContent = actors.find(actor => actor.id === id)!.name;
    label.value = fresh.label; description.value = text; originalText = text; textEdited = false; dirty = false;
    editor.hidden = false; empty.hidden = true; feedback.textContent = '';
  } catch (error) { if (turn !== generation) return; feedback.textContent = `Could not load this history. ${String(error)}`; }
  busy = false; render();
}
apply.addEventListener('click', async () => {
  const current = client; const id = selected; const turn = generation;
  if (!current || !id || busy) return;
  const text = textEdited ? description.value : originalText;
  try { validateLabel(label.value); splitNarrative(text); } catch (error) { feedback.textContent = error instanceof Error ? error.message : String(error); return; }
  busy = true; render();
  try {
    await current.activate(label.value, text);
    if (turn !== generation) return;
    revision += 1; index.set(id, { revision, label: label.value }); originalText = text; textEdited = false; dirty = false;
    feedback.textContent = 'Your history is active. Save your game to keep it.';
  } catch (error) { if (turn !== generation) return; feedback.textContent = `Could not confirm the save. Copy your draft and reopen the chronicle to check the active history. ${String(error)}`; client?.close(); }
  busy = false; render();
});
for (const input of [label, description]) input.addEventListener('input', () => { dirty = true; render(); });
description.addEventListener('input', () => { textEdited = true; });
for (const [button, mode] of [[familyOpen, 'families'], [personalOpen, 'personal']] as const) {
  button.addEventListener('click', () => confirmDiscard(() => {
    ++generation; client?.close(); client = undefined; selected = ''; editor.hidden = true; empty.hidden = true; dirty = false;
    void familyView.open(mode); render();
  }));
}
close.addEventListener('click', () => confirmDiscard(() => { clearView(); window.magelight?.send('lpClose', 'close'); }));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void open(); else clearView(); });
if (document.visibilityState === 'visible') void open();
