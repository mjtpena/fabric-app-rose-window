import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Rose Window — Audit Readiness',
  scenes: [
    {
      path: '/',
      say: 'Winter light through a cathedral rose window shows every crack in the glass — and Rose Window does the same for your audit programme.',
    },
    {
      path: '/',
      say: 'Each of the six petals is a control domain, and every pane is a control sized by weight.',
    },
    {
      path: '/',
      say: 'Fresh, clean controls glow amber-gold; stale evidence turns dusty, and an un-retested exception cracks the pane.',
    },
    {
      path: '/',
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Freshness/ }).click();
      },
      say: 'Switching to the Freshness lens isolates controls whose evidence has aged past 1.25 times their testing cadence.',
    },
    {
      path: '/',
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Readiness/ }).click();
        await page.getByRole('button', { name: /ACC-02 capped at 60%/ }).click();
      },
      say: 'In Today, ACC-02 is capped at 60 percent because its latest test had an exception and has not been retested clean.',
    },
    {
      path: '/',
      act: async (page) => {
        await page.getByTestId('fieldwork-slider').fill('24');
      },
      say: 'Scrubbing the slider forward 24 days to fieldwork dims the glass and shrinks the light pool on the stone floor.',
    },
    {
      path: '/',
      act: async (page) => {
        await page.getByRole('button', { name: /Control owner/ }).click();
      },
      say: 'Switching View As to Control owner highlights only the controls assigned to that owner.',
    },
    {
      path: '/bench',
      say: 'On the Glazier’s bench, owners log append-only evidence or import test results from CSV.',
    },
    {
      path: '/bench',
      act: async (page) => {
        const acc02 = await page.locator('#ev-control option', { hasText: 'ACC-02' }).getAttribute('value');
        if (acc02) await page.locator('#ev-control').selectOption(acc02);
        await page.getByLabel('Sample size').fill('25');
        await page.getByLabel('Exceptions', { exact: true }).fill('0');
        await page.getByRole('button', { name: 'Log evidence' }).click();
      },
      say: 'Logging a clean retest of 25 items for ACC-02 immediately lifts the 60 percent retest cap.',
    },
    {
      path: '/sunlight',
      say: 'Sunlight lists every control that needs fresh evidence before fieldwork to stay above 80 percent.',
    },
    {
      path: '/light-table',
      say: 'The Light table lets you test a hypothetical clean sample before scheduling fieldwork prep.',
    },
    {
      path: '/cartoon',
      say: 'And Cartoon prints a one-page readiness summary for the audit committee.',
    },
    {
      path: '/about',
      say: 'Every formula is transparent: Jeffreys 80th percentile, hypergeometric pass probability, and strict control-only scoring.',
    },
    {
      path: '/',
      say: 'Rose Window turns audit readiness from a hopeful checklist into an honest picture of light.',
    },
  ],
};
