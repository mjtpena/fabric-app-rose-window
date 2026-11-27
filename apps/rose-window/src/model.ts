import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type ControlDomain = 'access' | 'change' | 'data' | 'vendor' | 'continuity' | 'security';
export type ControlFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annual';
export type RemediationStatus = 'open' | 'done';

export const DOMAINS: readonly ControlDomain[] = [
  'access',
  'change',
  'data',
  'vendor',
  'continuity',
  'security',
] as const;

export const FREQUENCIES: readonly ControlFrequency[] = [
  'daily',
  'weekly',
  'monthly',
  'quarterly',
  'annual',
] as const;

export const limits = {
  controlCode: { min: 2, max: 20 },
  controlTitle: { min: 3, max: 120 },
  evidenceNote: { max: 300 },
  remediationTitle: { min: 3, max: 120 },
  fieldworkName: { min: 3, max: 80 },
  weight: { min: 1, max: 3 },
} as const;

export interface Control {
  id: string;
  code: string;
  title: string;
  domain: ControlDomain;
  frequency: ControlFrequency;
  populationSize: number;
  weight: number;
  createdBy: string;
}

export interface Evidence {
  id: string;
  controlId: string;
  collectedOn: string;
  sampleSize: number;
  exceptions: number;
  note: string | null;
  createdBy: string;
}

export interface Remediation {
  id: string;
  controlId: string;
  title: string;
  dueOn: string;
  status: RemediationStatus;
  createdBy: string;
}

export interface Fieldwork {
  id: string;
  name: string;
  startsOn: string;
  createdBy: string;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Control: Control;
  Evidence: Evidence;
  Remediation: Remediation;
  Fieldwork: Fieldwork;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Control: {
    name: 'Control',
    fields: {
      id: 'uuid',
      code: 'text',
      title: 'text',
      domain: 'text',
      frequency: 'text',
      populationSize: 'int',
      weight: 'int',
      createdBy: 'text',
    },
  },
  Evidence: {
    name: 'Evidence',
    fields: {
      id: 'uuid',
      controlId: 'uuid',
      collectedOn: 'date',
      sampleSize: 'int',
      exceptions: 'int',
      note: 'text',
      createdBy: 'text',
    },
  },
  Remediation: {
    name: 'Remediation',
    fields: {
      id: 'uuid',
      controlId: 'uuid',
      title: 'text',
      dueOn: 'date',
      status: 'text',
      createdBy: 'text',
    },
  },
  Fieldwork: {
    name: 'Fieldwork',
    fields: {
      id: 'uuid',
      name: 'text',
      startsOn: 'date',
      createdBy: 'text',
    },
  },
};
