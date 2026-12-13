import './style.css';
import { FamilyView } from './family-view';
import { BondView } from './bond-view';
import { LegacyView } from './legacy-view';
import { PortableView } from './portable-view';

declare global { interface Window { magelight?: { send(channel: string, payload: string): void }; lpReceive?: (payload: string) => void; lpGameLoaded?: () => void; lpBridgeReady?: () => void; lpBridgePending?: () => void } }
const status = document.querySelector<HTMLElement>('#status')!;
const bridgeWait = document.querySelector<HTMLElement>('#bridge-wait')!;
const bridgeMessage = document.querySelector<HTMLElement>('#bridge-message')!;
const confirmation = document.querySelector<HTMLElement>('#discard-confirmation')!;
const cancel = document.querySelector<HTMLButtonElement>('#discard-cancel')!;
const accept = document.querySelector<HTMLButtonElement>('#discard-accept')!;
let familyDirty = false;
let bondDirty = false;
let legacyDirty = false;
const dirty = () => familyDirty || bondDirty || legacyDirty;
const updateStatus = () => { if (ready) status.textContent = dirty() ? 'Unsaved changes' : 'Your journal'; };
let ready = false;
let connectionTimer: ReturnType<typeof setTimeout> | undefined;
function showBridgeStatus(message: string): void {
  status.textContent = message;
  bridgeMessage.textContent = message;
  bridgeWait.hidden = onHome || ready;
}
function waitForBridge(initializing = false): void {
  clearTimeout(connectionTimer);
  showBridgeStatus(initializing ? 'Checking your saved chronicle…' : 'Connecting to Skyrim…');
  connectionTimer = setTimeout(() => {
    if (!ready) showBridgeStatus('Connection unavailable. Press Escape and reopen the journal.');
  }, initializing ? 65000 : 10000);
}
let pending: (() => void) | undefined;
let mode: 'families' | 'personal' | 'bonds' | 'legacy' = 'families';
let returnFocus: HTMLElement | undefined;
const home = document.querySelector<HTMLElement>('#journal-home');
let onHome = !!home;
if (home) document.body.classList.add('home-active');
function resetHomeSummary(): void {
  for (const id of ['home-character-state', 'home-family-state']) {
    const item = document.getElementById(id);
    if (item) item.textContent = 'Reading your chronicle…';
  }
}
function loadHome(): void { if (home && ready) { resetHomeSummary(); void view.openHome(); } }
function showHome(): void {
  if (!canLeaveChapter()) return;
  if (legacyDirty) { confirmDiscard(goHome); return; }
  goHome();
}
function goHome(): void {
  onHome = true;
  legacy.close();
  document.body.classList.remove('legacy-active');
  bridgeWait.hidden = true;
  bonds.close(true);
  view.close(true, true);
  if (home) home.hidden = false;
  document.body.classList.add('home-active');
  loadHome();
  for (const [id] of sections) document.querySelector('#' + id)?.classList.remove('active');
}
function dismiss(): void {
  confirmation.hidden = true;
  pending = undefined;
  returnFocus?.focus();
  returnFocus = undefined;
}
function confirm(title: string, message: string, label: string, action: () => void): void {
  const heading = document.querySelector<HTMLElement>('#discard-title');
  const copy = document.querySelector<HTMLElement>('#discard-message');
  if (heading) heading.textContent = title;
  if (copy) copy.textContent = message;
  accept.textContent = label;
  returnFocus = document.activeElement as HTMLElement | undefined;
  pending = action;
  confirmation.hidden = false;
  cancel.focus();
}
function confirmDiscard(action: () => void): void {
  if (!dirty()) { action(); return; }
  confirm('Discard unsaved changes?', 'Your edits have not been saved.', 'Discard changes', action);
}
const view = new FamilyView(confirmDiscard, value => {
  familyDirty = value;
  updateStatus();
}, (personal, family) => {
  const character = document.querySelector<HTMLElement>('#home-character-state');
  const origin = document.querySelector<HTMLElement>('#home-family-state');
  if (character) character.textContent = personal ? 'A story is saved' : 'Your story awaits';
  if (origin) origin.textContent = family || 'No family origin yet';
});
const bonds = new BondView(view.writing, value => {
  bondDirty = value;
  updateStatus();
}, confirm);
const legacy = new LegacyView(value => {
  legacyDirty = value;
  updateStatus();
}, confirm);

const portable = new PortableView(loadHome);
for (const mode of ['import', 'export'] as const) {
  document.getElementById('portable-' + mode)?.addEventListener('click', () => {
    if (!ready) { showBridgeStatus('The journal must be connected to Skyrim.'); return; }
    if (!onHome || !canLeaveChapter()) return;
    view.close();
    portable.open(mode);
  });
}

function canLeaveChapter(): boolean {
  if (portable.active) return false;
  if (!view.bridgeBusy && !bonds.bridgeBusy && !legacy.bridgeBusy) return true;
  status.textContent = 'Finishing a journal request. Try again in a moment.';
  return false;
}
function openSection(): void {
  updateStatus();
  if (mode === 'bonds') void bonds.open();
  else if (mode === 'legacy') void legacy.open();
  else void view.open(mode);
}
cancel.addEventListener('click', dismiss);
accept.addEventListener('click', () => { const action = pending; dismiss(); action?.(); });
window.lpReceive = frame => {
  if (portable.active) portable.receive(frame);
  else if (mode === 'bonds' && !onHome) bonds.receive(frame);
  else if (mode === 'legacy' && !onHome) legacy.receive(frame);
  else view.receive(frame);
};
window.lpBridgePending = () => { if (!ready) waitForBridge(true); };
window.lpBridgeReady = () => {
  if (ready) return;
  ready = true; bridgeWait.hidden = true; clearTimeout(connectionTimer); status.textContent = 'Your journal';
  if (document.visibilityState === 'visible') { if (onHome) loadHome(); else openSection(); }
};
window.lpGameLoaded = () => {
  portable.close(true);
  if (home) resetHomeSummary();
  ready = false;
  dismiss();
  bonds.close();
  legacy.close();
  view.close();
  view.invalidateCatalog();
  waitForBridge();
};
const sections = [['family-open', 'families'], ['personal-open', 'personal'], ['bonds-open', 'bonds'], ['legacy-open', 'legacy']] as const;
for (const [id, target] of sections) {
  document.querySelector<HTMLButtonElement>('#' + id)?.addEventListener('click', () => {
    if (!canLeaveChapter() || (!onHome && mode === target && (target === 'bonds' || target === 'legacy') && ready)) return;
    if (legacyDirty) confirmDiscard(activate);
    else activate();
  });
  function activate(): void {
    if (target === 'bonds' || target === 'legacy') view.close(true, true);
    if (target !== 'bonds') bonds.close(true);
    if (target !== 'legacy') legacy.close();
    mode = target;
    onHome = false;
    document.body.classList.toggle('legacy-active', target === 'legacy');
    if (home) { home.hidden = true; document.body.classList.remove('home-active'); }
    for (const [buttonId, section] of sections) document.querySelector('#' + buttonId)?.classList.toggle('active', target === section);
    if (ready) openSection();
    else bridgeWait.hidden = false;
  }
}
document.querySelector<HTMLButtonElement>('#close')!.addEventListener('click', () => {
  if (!canLeaveChapter()) return;
  confirmDiscard(() => {
    bonds.close();
    legacy.close();
    view.close();
    window.magelight?.send('lpClose', 'close');
  });
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { portable.close(true); if (home) resetHomeSummary(); clearTimeout(connectionTimer); dismiss(); bonds.close(); legacy.close(); view.close(); }
  else if (ready) { if (onHome) loadHome(); else openSection(); }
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
document.querySelector('#chapter-bonds')?.addEventListener('click', () => document.querySelector<HTMLButtonElement>('#bonds-open')!.click());
document.querySelector('#chapter-legacy')?.addEventListener('click', () => document.querySelector<HTMLButtonElement>('#legacy-open')!.click());
document.querySelector('.brand')?.addEventListener('click', showHome);

document.addEventListener('keydown', event => {
  if (event.key === 'Tab' && !confirmation.hidden && (document.activeElement === cancel || document.activeElement === accept)) {
    event.preventDefault();
    (document.activeElement === cancel ? accept : cancel).focus();
    return;
  }
  if (event.repeat || (event.key !== 'Escape' && event.key !== 'Insert')) return;
  if (portable.close()) { event.preventDefault(); return; }
  for (const [dialogId, cancelId] of [['discard-confirmation', 'discard-cancel'], ['family-replace-confirm', 'family-replace-cancel'], ['family-deactivate-confirm', 'family-deactivate-cancel']] as const) {
    const dialog = document.getElementById(dialogId);
    if (dialog && !dialog.hidden) { document.getElementById(cancelId)?.click(); event.preventDefault(); return; }
  }
  if (legacy.dismissScribe() || legacy.dismissAudiencePicker()) { event.preventDefault(); return; }
  if (!document.getElementById('writing-dialog')?.hidden) return;
  document.querySelector<HTMLButtonElement>('#close')?.click();
  event.preventDefault();
});
