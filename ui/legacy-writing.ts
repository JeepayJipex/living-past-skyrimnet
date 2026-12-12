import { audienceField, audiences, originSuggestions, type AudienceId } from './legacy-audiences.ts';
import { limits, validateText, type Account, type AudienceContext, type LegacyEvent } from './legacy-client.ts';
import { bytes } from './protocol.ts';

export const guidanceLimit = 1024;
const responseLimit = 4096;
const staticIds = new Set<string>(audiences.map(({ id }) => id));

export function remainingAccounts(event: LegacyEvent): number {
  return Math.max(0, limits.accounts - event.accounts.length);
}

export function legacyWritingContext(event: LegacyEvent, guidance: string, context: AudienceContext, capacity: number) {
  validateText(event.title, 'The title', limits.title);
  validateText(event.truth, 'The private account', limits.truth, true);
  validateText(guidance, 'Your guidance', guidanceLimit, true);
  if (!event.truth.trim() && !guidance.trim()) throw new Error('Add a few notes about what happened before generating.');
  return {
    target: 'legacyEchoes',
    eventMaterial: { title: event.title, privateAccount: event.truth, guidance },
    existingAccounts: event.accounts.map(({ text, audienceIds }, index) => {
      validateText(text, 'Account ' + (index + 1), limits.account);
      return { text, audienceIds: audienceIds.filter(id => staticIds.has(id)) };
    }),
    capacity,
    audienceChoices: audiences.map(({ id, title }) => [id, title]),
    suggestedAudiences: originSuggestions(context),
  };
}

function fields(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

export function parseLegacyProposals(raw: string, capacity: number): Account[] {
  if (bytes(raw) > responseLimit) throw new Error('The Scribe response exceeds 4,096 UTF-8 bytes.');
  let response: unknown;
  // Some models put a complete JSON document in a Markdown code fence.
  const fenced = /^[ \t\r\n]*```json[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t\r\n]*$/i.exec(raw);
  try { response = JSON.parse(fenced ? fenced[1] : raw); }
  catch { throw new Error('The Scribe returned incomplete or invalid JSON.'); }
  if (!fields(response, ['accounts']) || !Array.isArray(response.accounts) ||
      !response.accounts.length || response.accounts.length > Math.min(limits.accounts, capacity)) {
    throw new Error('The Scribe returned an invalid number of proposals.');
  }
  return response.accounts.map((account: unknown, index: number) => {
    if (!fields(account, ['text', 'audienceIds']) || typeof account.text !== 'string' ||
        !account.text.trim() || /[\u2028\u2029]/u.test(account.text)) {
      throw new Error('Proposal ' + (index + 1) + ' must contain one non-empty paragraph.');
    }
    validateText(account.text, 'Proposal ' + (index + 1), limits.account);
    if (!Array.isArray(account.audienceIds) ||
        account.audienceIds.some(id => typeof id !== 'string' || !staticIds.has(id))) {
      throw new Error('Proposal ' + (index + 1) + ' contains an unsupported audience.');
    }
    const ids = account.audienceIds as AudienceId[];
    if (ids.length) audienceField(ids);
    return { text: account.text, audienceIds: ids };
  });
}
