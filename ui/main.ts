import './style.css';
import { FamilyView } from './family-view';

declare global { interface Window { magelight?: { send(channel: string, payload: string): void }; lpReceive?: (payload: string) => void; lpGameLoaded?: () => void; lpBridgeReady?: () => void; lpBridgePending?: () => void } }
const status = document.querySelector<HTMLElement>('#status')!;
const bridgeWait = document.querySelector<HTMLElement>('#bridge-wait')!;
const bridgeMessage = document.querySelector<HTMLElement>('#bridge-message')!;
const confirmation = document.querySelector<HTMLElement>('#discard-confirmation')!;
const cancel = document.querySelector<HTMLButtonElement>('#discard-cancel')!;
const accept = document.querySelector<HTMLButtonElement>('#discard-accept')!;
let dirty = false;
let ready = false;
let connectionTimer: ReturnType<typeof setTimeout> | undefined;
function showBridgeStatus(message: string): void {
  status.textContent = message;
  bridgeMessage.textContent = message;
  bridgeWait.hidden = onHome || ready;
}
function waitForBridge(initializing = false): void {
  clearTimeout(connectionTimer);
  showBridgeStatus(initializing ? 'Preparing your family register…' : 'Connecting to Skyrim…');
  connectionTimer = setTimeout(() => {
    if (!ready) showBridgeStatus('Connection unavailable. Press Escape and reopen the journal.');
  }, initializing ? 65000 : 10000);
}
let pending: (() => void) | undefined;
let mode: 'families' | 'personal' = 'families';
const home = document.querySelector<HTMLElement>('#journal-home');
let onHome = !!home;
if (home) document.body.classList.add('home-active');
function resetHomeSummary(): void {
  for (const id of ['home-character-state', 'home-family-state']) {
    const item = document.getElementById(id);
    if (item) item.textContent = 'Reading your chronicle…';
  }
}
function loadHome(): void { if (home && ready) { resetHomeSummary(); void view.open('families'); } }
function showHome(): void { onHome = true; bridgeWait.hidden = true; view.close(true); if (home) home.hidden = false; document.body.classList.add('home-active'); loadHome(); document.querySelector('#family-open')?.classList.remove('active'); document.querySelector('#personal-open')?.classList.remove('active'); }
function dismiss(): void { confirmation.hidden = true; pending = undefined; }
function confirmDiscard(action: () => void): void {
  if (!dirty) { action(); return; }
  pending = action; confirmation.hidden = false; cancel.focus();
}
const view = new FamilyView(confirmDiscard, value => {
  dirty = value;
  if (ready) status.textContent = dirty ? 'Unsaved changes' : 'Your journal';
}, (personal, family) => {
  const character = document.querySelector<HTMLElement>('#home-character-state');
  const origin = document.querySelector<HTMLElement>('#home-family-state');
  if (character) character.textContent = personal ? 'A story is saved' : 'Your story awaits';
  if (origin) origin.textContent = family || 'No family origin yet';
});
cancel.addEventListener('click', dismiss);
accept.addEventListener('click', () => { const action = pending; dismiss(); action?.(); });
window.lpReceive = frame => view.receive(frame);
window.lpBridgePending = () => { if (!ready) waitForBridge(true); };
window.lpBridgeReady = () => {
  if (ready) return;
  ready = true; bridgeWait.hidden = true; clearTimeout(connectionTimer); status.textContent = 'Your journal';
  if (document.visibilityState === 'visible') { if (onHome) loadHome(); else void view.open(mode); }
};
window.lpGameLoaded = () => { if (home) resetHomeSummary(); ready = false; dirty = false; dismiss(); view.close(); waitForBridge(); };
for (const [id, target] of [['family-open', 'families'], ['personal-open', 'personal']] as const) {
  document.querySelector<HTMLButtonElement>('#' + id)!.addEventListener('click', () => {
    mode = target; onHome = false; if (home) { home.hidden = true; document.body.classList.remove('home-active'); }
    document.querySelector('#family-open')?.classList.toggle('active', target === 'families');
    document.querySelector('#personal-open')?.classList.toggle('active', target === 'personal');
    if (ready) void view.open(mode);
    else bridgeWait.hidden = false;
  });
}
document.querySelector<HTMLButtonElement>('#close')!.addEventListener('click', () => confirmDiscard(() => {
  dirty = false; view.close(); window.magelight?.send('lpClose', 'close');
}));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (home) resetHomeSummary(); dirty = false; clearTimeout(connectionTimer); dismiss(); view.close(); }
  else if (ready) { if (onHome) loadHome(); else void view.open(mode); }
  else waitForBridge();
});
if (window.magelight) waitForBridge(); else status.textContent = 'Available in Skyrim';

for (const familyTabs of document.querySelectorAll<HTMLElement>('.section-tabs')) familyTabs.addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-section]');
  if (!button) return;
  for (const tab of familyTabs.querySelectorAll<HTMLButtonElement>('button[data-section]')) {
    const selected = tab === button;
    tab.classList.toggle('active', selected);
    document.getElementById(tab.dataset.section!)!.hidden = !selected;
  }
});

document.querySelector('#chapter-character')?.addEventListener('click', () => document.querySelector<HTMLButtonElement>('#personal-open')!.click());
document.querySelector('#chapter-family')?.addEventListener('click', () => document.querySelector<HTMLButtonElement>('#family-open')!.click());
document.querySelector('.brand')?.addEventListener('click', showHome);

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  for (const [dialogId, cancelId] of [['discard-confirmation', 'discard-cancel'], ['family-replace-confirm', 'family-replace-cancel'], ['family-deactivate-confirm', 'family-deactivate-cancel']] as const) {
    const dialog = document.getElementById(dialogId);
    if (dialog && !dialog.hidden) { document.getElementById(cancelId)?.click(); event.preventDefault(); return; }
  }
  if (!document.getElementById('writing-dialog')?.hidden) return;
  document.querySelector<HTMLButtonElement>('#close')?.click();
  event.preventDefault();
});
