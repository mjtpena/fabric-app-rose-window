import type { DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import {
  DOMAINS,
  FREQUENCIES,
  limits,
  type Control,
  type ControlDomain,
  type ControlFrequency,
  type Evidence,
  type Fieldwork,
  type Remediation,
  type Schema,
} from '../model';

export class RuleError extends Error {
  readonly category = 'validation';
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

export class PermissionError extends Error {
  readonly category = 'permission';
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

export interface ProgrammeData {
  controls: Control[];
  evidence: Evidence[];
  remediations: Remediation[];
  fieldwork: Fieldwork | null;
}

export async function loadProgramme(store: DataStore<Schema>): Promise<ProgrammeData> {
  const [controls, evidence, remediations, fieldworks] = await Promise.all([
    store.repo('Control').list(),
    store.repo('Evidence').list(),
    store.repo('Remediation').list(),
    store.repo('Fieldwork').list(),
  ]);
  const sortedControls = [...controls].sort((a, b) => a.code.localeCompare(b.code));
  const sortedFieldwork = [...fieldworks].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  return {
    controls: sortedControls,
    evidence,
    remediations,
    fieldwork: sortedFieldwork[0] ?? null,
  };
}

export async function createControl(
  store: DataStore<Schema>,
  user: Person,
  input: {
    code: string;
    title: string;
    domain: ControlDomain;
    frequency: ControlFrequency;
    populationSize: number;
    weight: number;
  },
): Promise<Control> {
  const code = input.code.trim().toUpperCase();
  const title = input.title.trim();
  if (code.length < limits.controlCode.min || code.length > limits.controlCode.max) {
    throw new RuleError(`Control code must be ${limits.controlCode.min}–${limits.controlCode.max} characters.`);
  }
  if (title.length < limits.controlTitle.min || title.length > limits.controlTitle.max) {
    throw new RuleError(`Control title must be ${limits.controlTitle.min}–${limits.controlTitle.max} characters.`);
  }
  if (!DOMAINS.includes(input.domain)) throw new RuleError('Invalid control domain.');
  if (!FREQUENCIES.includes(input.frequency)) throw new RuleError('Invalid control frequency.');
  if (!Number.isInteger(input.populationSize) || input.populationSize < 1) {
    throw new RuleError('Population size must be a positive integer.');
  }
  if (!Number.isInteger(input.weight) || input.weight < limits.weight.min || input.weight > limits.weight.max) {
    throw new RuleError('Weight must be 1, 2, or 3.');
  }
  return store.repo('Control').create({
    code,
    title,
    domain: input.domain,
    frequency: input.frequency,
    populationSize: input.populationSize,
    weight: input.weight,
    createdBy: user.sub,
  });
}

export async function updateControlWeight(
  store: DataStore<Schema>,
  user: Person,
  controlId: string,
  weight: number,
): Promise<Control> {
  const existing = await store.repo('Control').get(controlId);
  if (!existing) throw new RuleError('Control not found.');
  if (!user.isAdmin && existing.createdBy !== user.sub) {
    throw new PermissionError('Only the control owner or compliance lead can update this control.');
  }
  if (!Number.isInteger(weight) || weight < limits.weight.min || weight > limits.weight.max) {
    throw new RuleError('Weight must be 1, 2, or 3.');
  }
  return store.repo('Control').update(controlId, { weight });
}

export async function logEvidence(
  store: DataStore<Schema>,
  user: Person,
  input: {
    controlId: string;
    collectedOn: string;
    sampleSize: number;
    exceptions: number;
    note?: string;
  },
): Promise<Evidence> {
  if (!input.controlId) throw new RuleError('Select a control.');
  if (!input.collectedOn) throw new RuleError('Collection date is required.');
  if (!Number.isInteger(input.sampleSize) || input.sampleSize < 1) {
    throw new RuleError('Sample size must be at least 1.');
  }
  if (!Number.isInteger(input.exceptions) || input.exceptions < 0 || input.exceptions > input.sampleSize) {
    throw new RuleError('Exceptions must be between 0 and sample size.');
  }
  const note = input.note?.trim() ?? '';
  if (note.length > limits.evidenceNote.max) {
    throw new RuleError(`Note must be at most ${limits.evidenceNote.max} characters.`);
  }
  return store.repo('Evidence').create({
    controlId: input.controlId,
    collectedOn: input.collectedOn,
    sampleSize: input.sampleSize,
    exceptions: input.exceptions,
    note: note || null,
    createdBy: user.sub,
  });
}

export async function importEvidenceCsv(
  store: DataStore<Schema>,
  user: Person,
  controls: Control[],
  csvText: string,
): Promise<{ imported: number; errors: string[] }> {
  const byCode = new Map(controls.map((c) => [c.code.toUpperCase(), c]));
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new RuleError('CSV is empty.');
  const startIdx = lines[0].toLowerCase().startsWith('code,') ? 1 : 0;
  let imported = 0;
  const errors: string[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => p.trim());
    if (parts.length < 4) {
      errors.push(`Line ${i + 1}: expected code,collectedOn,sampleSize,exceptions[,note]`);
      continue;
    }
    const [codeRaw, collectedOn, sampleRaw, excRaw, ...noteRest] = parts;
    const ctrl = byCode.get(codeRaw.toUpperCase());
    if (!ctrl) {
      errors.push(`Line ${i + 1}: unknown control code "${codeRaw}"`);
      continue;
    }
    const sampleSize = Number.parseInt(sampleRaw, 10);
    const exceptions = Number.parseInt(excRaw, 10);
    try {
      await logEvidence(store, user, {
        controlId: ctrl.id,
        collectedOn,
        sampleSize,
        exceptions,
        note: noteRest.join(','),
      });
      imported++;
    } catch (err) {
      errors.push(`Line ${i + 1}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return { imported, errors };
}

export async function createRemediation(
  store: DataStore<Schema>,
  user: Person,
  input: { controlId: string; title: string; dueOn: string },
): Promise<Remediation> {
  const title = input.title.trim();
  if (title.length < limits.remediationTitle.min || title.length > limits.remediationTitle.max) {
    throw new RuleError(
      `Remediation title must be ${limits.remediationTitle.min}–${limits.remediationTitle.max} characters.`,
    );
  }
  if (!input.dueOn) throw new RuleError('Due date is required.');
  return store.repo('Remediation').create({
    controlId: input.controlId,
    title,
    dueOn: input.dueOn,
    status: 'open',
    createdBy: user.sub,
  });
}

/** Remediation closure approval is admin-only in the domain. */
export async function approveRemediationClosure(
  store: DataStore<Schema>,
  user: Person,
  remediationId: string,
): Promise<Remediation> {
  if (!user.isAdmin) {
    throw new PermissionError('Only the compliance lead can approve remediation closure.');
  }
  return store.repo('Remediation').update(remediationId, { status: 'done' });
}

/** Fieldwork date is admin-only in the domain. */
export async function saveFieldwork(
  store: DataStore<Schema>,
  user: Person,
  existingId: string | null,
  input: { name: string; startsOn: string },
): Promise<Fieldwork> {
  if (!user.isAdmin) {
    throw new PermissionError('Only the compliance lead can set the fieldwork date.');
  }
  const name = input.name.trim();
  if (name.length < limits.fieldworkName.min || name.length > limits.fieldworkName.max) {
    throw new RuleError(`Fieldwork name must be ${limits.fieldworkName.min}–${limits.fieldworkName.max} characters.`);
  }
  if (!input.startsOn) throw new RuleError('Fieldwork start date is required.');
  if (existingId) {
    return store.repo('Fieldwork').update(existingId, { name, startsOn: input.startsOn });
  }
  return store.repo('Fieldwork').create({ name, startsOn: input.startsOn, createdBy: user.sub });
}
