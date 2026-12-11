import { bytes } from './protocol.ts';

export type WritingAction = 'generate' | 'improve' | 'expand' | 'alternative';
export type WritingTarget = 'personal' | 'family' | 'shared' | 'relationship' | 'profile' | 'bondNature' | 'bondHistory';
export type WritingContext = { target: WritingTarget; action: WritingAction; draft: string; guidance: string; familyId?: string; bondId?: string; saveEpoch: number; section?: number; sectionCount?: number; maxBytes?: number; previousSections?: string };

/** Keeps asynchronous proposals separate from the editor until the player accepts them. */
export class WritingSession {
  private epoch = 0;
  private proposal?: { text: string; context: WritingContext; editorRevision: number };
  private editorRevision = 0;

  private readonly request: (context: WritingContext) => Promise<string>;
  constructor(request: (context: WritingContext) => Promise<string>) { this.request = request; }

  edited(): void { this.editorRevision += 1; this.proposal = undefined; }
  cancel(): void { this.epoch += 1; this.proposal = undefined; }

  async generate(context: WritingContext, maxBytes: number, sectionCount = 1): Promise<string> {
    if (!Number.isInteger(sectionCount) || sectionCount < 1 || sectionCount > 3) throw new Error('Invalid section count.');
    const epoch = ++this.epoch;
    const editorRevision = this.editorRevision;
    this.proposal = undefined;
    const sections: string[] = [];
    for (let section = 1; section <= sectionCount; section++) {
      const result = await this.request({ ...context, maxBytes, section, previousSections: sections.join('\n\n') });
      if (epoch !== this.epoch || editorRevision !== this.editorRevision) throw new Error('Generation was cancelled or the draft changed.');
      if (!result.trim() || Array.from(result).length >= 750 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(result)) {
        throw new Error('The generated text is empty, incomplete or exceeds the field limit.');
      }
      if (new TextDecoder('utf-8', { fatal: true }).decode(new TextEncoder().encode(result)) !== result) throw new Error('The generated text contains invalid Unicode.');
      const normalized = result.trim().toLocaleLowerCase();
      if (sections.some(part => part.trim().toLocaleLowerCase() === normalized)) throw new Error('The generated sections repeat.');
      sections.push(result.trim());
      if (bytes(sections.join('\n\n')) > maxBytes) throw new Error('The generated text exceeds the field limit.');
    }
    const text = sections.join('\n\n');
    this.proposal = { text, context: { ...context }, editorRevision };
    return text;
  }

  accept(current: WritingContext): string {
    const proposal = this.proposal;
    if (!proposal || proposal.editorRevision !== this.editorRevision || proposal.context.saveEpoch !== current.saveEpoch || proposal.context.familyId !== current.familyId || proposal.context.bondId !== current.bondId || proposal.context.target !== current.target || proposal.context.draft !== current.draft) {
      throw new Error('The proposal is no longer current.');
    }
    this.proposal = undefined;
    this.editorRevision += 1;
    return proposal.text;
  }
}
