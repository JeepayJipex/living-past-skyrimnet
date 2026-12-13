import type { BondKind } from './bond-client.ts';
import type { AudienceId } from './legacy-audiences.ts';

export interface PortableChronicle {
  schemaVersion: 1;
  name?: string;
  character: { history: string; profile: string; profileEnabled: boolean };
  family: { packId: string; role: string; history: string; sharedPersonal: string } | null;
  bonds: {
    actor: { plugin: string; localFormId: number };
    name?: string;
    kind: BondKind;
    nature?: string;
    history: string;
  }[];
  legacy: { title: string; truth: string; accounts: { audienceIds: AudienceId[]; text: string }[] }[];
}

export function createChronicleValidator(schema: object): (source: string) => PortableChronicle;
