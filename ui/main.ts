import './style.css';
import { FamilyView } from './family-view';

declare global { interface Window { magelight?: { send(channel: string, payload: string): void }; lpReceive?: (payload: string) => void; lpGameLoaded?: () => void; lpBridgeReady?: () => void } }
const status = document.querySelector<HTMLElement>('#status')!;
const confirmation = document.querySelector<HTMLElement>('#discard-confirmation')!;
const cancel = document.querySelector<HTMLButtonElement>('#discard-cancel')!;
const accept = document.querySelector<HTMLButtonElement>('#discard-accept')!;
let dirty = false;
let ready = false;
let connectionTimer: ReturnType<typeof setTimeout> | undefined;
function waitForBridge(): void {
  clearTimeout(connectionTimer);
  status.textContent = 'Connecting to Skyrim';
  connectionTimer = setTimeout(() => { if (!ready) status.textContent = 'Connection unavailable. Close and reopen the journal.'; }, 10000);
}
let pending: (() => void) | undefined;
let mode: 'families' | 'personal' = 'families';
function dismiss(): void { confirmation.hidden = true; pending = undefined; }
function confirmDiscard(action: () => void): void {
  if (!dirty) { action(); return; }
  pending = action; confirmation.hidden = false; cancel.focus();
}
const view = new FamilyView(confirmDiscard, value => { dirty = value; });
cancel.addEventListener('click', dismiss);
accept.addEventListener('click', () => { const action = pending; dismiss(); action?.(); });
window.lpReceive = frame => view.receive(frame);
window.lpBridgeReady = () => {
  if (ready) return;
  ready = true; clearTimeout(connectionTimer); status.textContent = 'Your journal';
  if (document.visibilityState === 'visible') void view.open(mode);
};
window.lpGameLoaded = () => { ready = false; dirty = false; dismiss(); view.close(); waitForBridge(); };
for (const [id, target] of [['family-open', 'families'], ['personal-open', 'personal']] as const) {
  document.querySelector<HTMLButtonElement>('#' + id)!.addEventListener('click', () => confirmDiscard(() => {
    mode = target; dirty = false;
    if (ready) void view.open(mode);
  }));
}
document.querySelector<HTMLButtonElement>('#close')!.addEventListener('click', () => confirmDiscard(() => {
  dirty = false; view.close(); window.magelight?.send('lpClose', 'close');
}));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { dirty = false; clearTimeout(connectionTimer); dismiss(); view.close(); }
  else if (ready) void view.open(mode);
  else waitForBridge();
});
if (window.magelight) waitForBridge(); else status.textContent = 'Available in Skyrim';
