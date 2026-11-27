/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Clara Vance', email: 'clara@example.com', isAdmin: true, role: 'Compliance lead' },
  { sub: 'demo-owner', name: 'Marcus Chen', email: 'marcus@example.com', isAdmin: false, role: 'Control owner' },
];

export const config: AppConfig<Schema> = {
  appId: 'rose-window',
  title: 'Rose Window',
  tagline: 'Audit Readiness',
  accent: 'crimson',
  logoPaths: [
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
    'M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07',
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Window', end: true },
    { to: '/bench', label: "Glazier's bench" },
    { to: '/came', label: 'Lead came' },
    { to: '/sunlight', label: 'Sunlight' },
    { to: '/light-table', label: 'Light table' },
    { to: '/cartoon', label: 'Cartoon' },
    { to: '/about', label: 'About' },
  ],
};
