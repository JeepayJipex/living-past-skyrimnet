import { BondClient } from './bond-client.ts';
import { FamilyClient } from './family-client.ts';
import { eventPayload, frameFields, LegacyClient } from './legacy-client.ts';
import { splitNarrative } from './narrative.ts';
import type { PortableChronicle } from './portable-format.mjs';

export const chapterNames = ['My Character', 'My Family', 'My Bonds', 'My Legacy'] as const;
export type Chapter = typeof chapterNames[number];
export type ReviewRow = { name: Chapter; ready: boolean; detail: string };
export type Preview = { document: PortableChronicle; state: string; rows: ReviewRow[] };
type Progress = (message: string) => void;

function actorId(actor: PortableChronicle['bonds'][number]['actor']): string {
  return actor.localFormId + ':' + actor.plugin;
}

export class PortableClient {
  private readonly bonds: BondClient;
  private readonly legacy: LegacyClient;
  constructor(private readonly bridge: FamilyClient) {
    this.bonds = new BondClient(bridge);
    this.legacy = new LegacyClient(bridge);
  }

  open(): Promise<string> { return this.bridge.request('O', 'portable'); }
  private command(payload: string): Promise<string> { return this.bridge.request('C', payload); }

  private async state() {
    const raw = await this.command('I');
    const parts = raw.split('|');
    if (parts.length !== 9 || parts.some(value => !/^(?:0|[1-9]\d{0,9})$/.test(value)) ||
      parts.slice(0, 4).some(value => Number(value) > 2147483647) || Number(parts[4]) > 128 ||
      parts.slice(5).some(value => value !== '0' && value !== '1')) {
      throw new Error('The saved journal state could not be verified.');
    }
    const [personal, profile, family, legacy, bonds, enabled, characterEmpty, familyEmpty, legacyEmpty] = parts.map(Number);
    return { raw, personal, profile, family, legacy, bonds, enabled, characterEmpty, familyEmpty, legacyEmpty };
  }

  async export(progress: Progress): Promise<PortableChronicle> {
    const initial = await this.state();
    const history = await this.bridge.read('Personal', initial.personal);
    const profile = await this.bridge.read('Profile', initial.profile);
    const packId = await this.bridge.read('FamilyId', initial.family);
    const family = packId ? {
      packId,
      role: await this.bridge.read('Role', initial.family),
      history: await this.bridge.read('History', initial.family),
      sharedPersonal: await this.bridge.read('SharedPersonal', initial.family),
    } : null;
    const listed = await this.bonds.list();
    if (listed.length !== initial.bonds) throw new Error('The saved bonds could not all be read.');
    const bonds: PortableChronicle['bonds'] = [];
    for (const [index, entry] of listed.entries()) {
      progress('Reading bond ' + (index + 1) + ' of ' + listed.length + '…');
      const bond = await this.bonds.read(entry.id);
      if (bond.revision <= 0 || bond.kind !== entry.kind || bond.nature !== entry.nature) {
        throw new Error('The saved bonds changed during export.');
      }
      const colon = entry.id.indexOf(':');
      bonds.push({
        actor: { localFormId: Number(entry.id.slice(0, colon)), plugin: entry.id.slice(colon + 1) },
        ...(bond.name ? { name: bond.name } : {}),
        kind: bond.kind,
        ...(bond.kind === 'custom' ? { nature: bond.nature } : {}),
        history: bond.history,
      });
    }
    const { revision, events } = await this.legacy.list();
    if (revision !== initial.legacy) throw new Error('The saved register changed during export.');
    const legacy: PortableChronicle['legacy'] = [];
    for (const [index, entry] of events.entries()) {
      progress('Reading event ' + (index + 1) + ' of ' + events.length + '…');
      const { title, truth, accounts } = await this.legacy.read(entry.id, revision);
      legacy.push({ title, truth, accounts });
    }
    if ((await this.state()).raw !== initial.raw) throw new Error('The saved journal changed during export.');
    return { schemaVersion: 1, character: { history, profile, profileEnabled: initial.enabled === 1 }, family, bonds, legacy };
  }

  async review(document: PortableChronicle, progress: Progress): Promise<Preview> {
    const state = await this.state();
    const { character, family, bonds, legacy } = document;
    const missing = new Map<string, boolean>();
    const unavailable = async (ids: Iterable<string>): Promise<string[]> => {
      const unique = [...new Set(ids)];
      const result: string[] = [];
      for (const [index, id] of unique.entries()) {
        if (!missing.has(id.toLowerCase())) {
          progress('Checking character ' + (index + 1) + ' of ' + unique.length + '…');
          const reply = await this.command('N' + id);
          if (!/^[01]$/.test(reply)) throw new Error('Could not verify a character reference.');
          missing.set(id.toLowerCase(), reply === '0');
        }
        if (missing.get(id.toLowerCase())) result.push(id);
      }
      return result;
    };
    const pack = family ? await this.command('P' + family.packId) : '1';
    if (!/^[01]$/.test(pack)) throw new Error('Could not verify the family pack.');
    const absentBonds = await unavailable(bonds.map(bond => actorId(bond.actor)));
    const absentLegacy = await unavailable(legacy.flatMap(event => event.accounts.flatMap(account =>
      account.audienceIds.filter(id => id.startsWith('@')).map(id => id.slice(1)),
    )));
    if ((await this.state()).raw !== state.raw) throw new Error('The saved journal changed during review.');
    const hasCharacter = !!character.history || !!character.profile || !character.profileEnabled;
    const accountCount = legacy.reduce((total, event) => total + event.accounts.length, 0);
    const row = (name: Chapter, content: boolean, empty: boolean, description: string, unavailable = ''): ReviewRow => ({
      name, ready: content && empty && !unavailable,
      detail: !content ? 'No data in the pasted chronicle.' :
        [description, !empty ? 'This chapter already has saved data.' : '', unavailable].filter(Boolean).join(' '),
    });
    const describeMissing = (ids: string[]) => ids.length
      ? 'Unavailable references (' + ids.length + '): ' + ids.slice(0, 4).join(', ') + (ids.length > 4 ? ', …' : '') + '.'
      : '';
    return {
      document, state: state.raw,
      rows: [
        row(chapterNames[0], hasCharacter, !!state.characterEmpty, character.profileEnabled ? 'Personal history and profile.' : 'Personal history and profile with projection disabled.'),
        row(chapterNames[1], !!family, !!state.familyEmpty, family ? family.packId + '.' : '', pack === '0' ? 'The family pack is missing, invalid or duplicated.' : ''),
        row(chapterNames[2], !!bonds.length, !state.bonds, bonds.length + ' bonds.', describeMissing(absentBonds)),
        row(chapterNames[3], !!legacy.length, !!state.legacyEmpty, legacy.length + ' events, ' + accountCount + ' shared accounts.', describeMissing(absentLegacy)),
      ],
    };
  }

  async apply(preview: Preview, selected: ReadonlySet<Chapter>, progress: Progress): Promise<string> {
    const confirmed: string[] = [];
    const wanted = chapterNames.filter(name => selected.has(name));
    if (!wanted.length || wanted.some(name => !preview.rows.some(row => row.name === name && row.ready))) {
      throw new Error('Select one or more ready chapters.');
    }
    const flags = chapterNames.map(name => selected.has(name) ? '1' : '0').join('');
    const current = await this.review(preview.document, progress);
    if (current.state !== preview.state || current.rows.some(row => selected.has(row.name) && !row.ready)) {
      throw new Error('The saved journal or a dependency changed. Review the pasted chronicle again.');
    }
    await this.command('A' + flags + preview.state);
    const { character, family, bonds, legacy } = preview.document;
    let active: Chapter | undefined;
    let bondCount = 0;
    try {
      if (selected.has(chapterNames[0])) {
        active = chapterNames[0];
        progress('Importing My Character…');
        await this.record('C', frameFields([character.history, character.profile, character.profileEnabled ? '1' : '0']));
        confirmed.push(active);
      }
      if (selected.has(chapterNames[1]) && family) {
        active = chapterNames[1];
        progress('Importing My Family…');
        await this.record('F', frameFields([family.packId, family.role, family.history, family.sharedPersonal]));
        confirmed.push(active);
      }
      if (selected.has(chapterNames[2])) {
        active = chapterNames[2];
        for (const [index, bond] of bonds.entries()) {
          progress('Importing bond ' + (index + 1) + ' of ' + bonds.length + '…');
          await this.record('J', frameFields([actorId(bond.actor), bond.kind, bond.nature ?? '', bond.history]));
          bondCount++;
        }
        confirmed.push(active);
      }
      if (selected.has(chapterNames[3])) {
        active = chapterNames[3];
        for (const [index, event] of legacy.entries()) {
          progress('Validating event ' + (index + 1) + ' of ' + legacy.length + ' in the game…');
          await this.record('L', eventPayload(0, { ...event, id: '' }));
        }
        await this.command('W');
        confirmed.push(active);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The game could not finish the import.';
      const completed = confirmed.length ? 'Confirmed: ' + confirmed.join(', ') + '. ' : '';
      const nextBond = bonds[bondCount];
      const bondStatus = active === chapterNames[2] ? bondCount + ' of ' + bonds.length + ' bonds confirmed. ' +
        (nextBond ? 'Check ' + actorId(nextBond.actor) + '. ' : '') : '';
      const pending = wanted.filter(name => name !== active && !confirmed.includes(name));
      const remaining = pending.length ? 'Unattempted: ' + pending.join(', ') + '. ' : '';
      throw new Error(completed + bondStatus + (active ? 'Stopped at ' + active + '. ' : '') +
        message + ' ' + remaining + 'Reopen the chapter to verify its saved state before retrying.');
    }
    return 'Imported ' + confirmed.join(', ') + '. Save your game to keep these changes.';
  }

  private async record(chapter: string, payload: string): Promise<void> {
    await this.command('B');
    for (const chunk of splitNarrative(payload, 1024, 5211)) {
      if (await this.command('D' + chunk) !== chunk) throw new Error('Could not verify the record transfer.');
    }
    await this.command('S' + chapter);
  }
}
