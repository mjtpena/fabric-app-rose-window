import { AppMarker } from './AppMarker.js';
import { Control } from './Control.js';
import { Evidence } from './Evidence.js';
import { Fieldwork } from './Fieldwork.js';
import { Person } from './Person.js';
import { Remediation } from './Remediation.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Control: Control;
  Evidence: Evidence;
  Remediation: Remediation;
  Fieldwork: Fieldwork;
};

export const schema = [Person, AppMarker, Control, Evidence, Remediation, Fieldwork];
