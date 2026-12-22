/** Turns the job results into the markdown of docs/mastery-sim-report.md. Pure; the findings text is in findings.ts. */

import { FINDINGS } from './findings';
import { CURVES, DAYS, VARIANTS, VARIANT_PROFILES, type JobResult } from './jobs';
import { addMetrics, BUCKETS, FOLLOW_UP_DAYS, mean, MILESTONE_DAYS, quantile, type Metrics } from './metrics';
import { PROFILES } from './profiles';
import type { Curve } from './forgetting';

const CURVE_NAME: Record<Curve, string> = { exponential: 'Curve A (exponential)', power: 'Curve B (long tail)' };

const f = (x: number, digits = 0) => (Number.isFinite(x) ? x.toFixed(digits) : '-');
const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((100 * part) / whole)}%` : '-');

function table(head: readonly string[], rows: readonly (readonly string[])[]): string {
  const line = (cells: readonly string[]) => `| ${cells.join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
}

export function renderReport(results: readonly JobResult[]): string {
  const pick = (test: (r: JobResult) => boolean): Metrics => addMetrics(results.filter(test).map((r) => r.metrics));
  const main = (curve: Curve, id?: string) => pick((r) => r.group === 'main' && r.curve === curve && (!id || r.profile === id));
  const out: string[] = [
    '# Mastery simulation: parameter report',
    '',
    'Written by `node scripts/mastery-sim-report.mjs`. Do not edit by hand: change `src/mastery/sim/findings.ts`',
    'for the words and re-run. The same code and content give the same file.',
    '',
    FINDINGS.trim(),
    '',
    '## How the simulation works',
    '',
    `Imaginary learners use the site for ${DAYS} days (${DAYS / 7} weeks) with the ${f(main('exponential').lessonsAvailable / main('exponential').runs)} reviewed lessons that are live.`,
    'Each day they open it, the app\'s own code settles old answers, builds the model and the Daily Mix, and runs the',
    'mix player\'s rules; then they may take the next lesson. Only the learner is invented: each has a hidden memory',
    'for every skill, separate from the app\'s model, which forgets along one of two curves (A: exponential, the shape',
    'the app assumes; B: a long tail, forgetting fast at first and slowly later) and can also guess or slip.',
    'Three learners of each type per curve. **These people do not exist.** Comparisons between rows mean something;',
    'the exact percentages do not.',
    '',
    table(['Learner', 'Turns up'], PROFILES.map((p) => [p.name, p.describe])),
    '',
  ];

  for (const curve of CURVES) {
    const rows = PROFILES.map((p) => ({ p, m: main(curve, p.id) }));
    out.push(
      `## ${CURVE_NAME[curve]}`,
      '',
      '### How long to "mastered"',
      '',
      table(
        ['Learner', 'Skills met', ...MILESTONE_DAYS.map((d) => `by day ${d}`), 'at the end', 'Share mastered', 'Days (median, 9 in 10)', 'Sessions (median, 9 in 10)', 'True recall 30 days later'],
        rows.map(({ p, m }) => [
          p.name,
          f(m.skillsMet / m.runs),
          ...m.masteredBy.map((n) => f(n / m.runs)),
          pct(m.followedMastered, m.followed),
          `${f(quantile(m.daysToMaster, 0.5))}, ${f(quantile(m.daysToMaster, 0.9))}`,
          `${f(quantile(m.sessionsToMaster, 0.5))}, ${f(quantile(m.sessionsToMaster, 0.9))}`,
          pct(mean(m.recall30), 1),
        ]),
      ),
      '',
      `Mastered counts are skills per learner. "Share mastered" looks only at skills first met at least ${FOLLOW_UP_DAYS} days before`,
      'the end. A session is one sitting on a skill, the lesson included. "True recall 30 days later" is the hidden',
      'memory 30 days after mastering with no practice at all in between.',
      '',
      '### Daily load and backlog',
      '',
      table(
        ['Learner', 'Questions per mix (median, 9 in 10)', 'Planned minutes (median, max)', 'Due answered right first time', 'Backlog flag: weeks 1-4', 'weeks 5-8', 'week 9 on', 'Caught-up days'],
        rows.map(({ p, m }) => [
          p.name,
          `${f(quantile(m.mixQuestions, 0.5))}, ${f(quantile(m.mixQuestions, 0.9))}`,
          `${f(quantile(m.mixSeconds, 0.5) / 60, 1)}, ${f(Math.max(...m.mixSeconds) / 60, 1)}`,
          pct(m.dueRight, m.dueAsked),
          ...[0, 1, 2].map((i) => pct(m.backlogByPhase[i]!, m.readyByPhase[i]!)),
          pct(m.caughtUpDays, m.activeDays),
        ]),
      ),
      '',
      '### Streak, weekly goal, XP',
      '',
      table(
        ['Learner', 'Days visited per week', 'Practice days per week', 'Weeks the 3-day goal was met', 'Finished the mix but the day did not count', 'the same if a practice day were 8 questions', 'or 5', 'Best streak (median)', `XP at day ${DAYS} (median)`],
        rows.map(({ p, m }) => [
          p.name,
          f(m.activeDays / m.weeks, 1),
          f(m.practiceDays / m.weeks, 1),
          pct(m.goalWeeks, m.weeks),
          pct(m.finishedMixNotCounted, m.finishedMixDays),
          pct(m.notCountedAt8, m.finishedMixDays),
          pct(m.notCountedAt5, m.finishedMixDays),
          f(quantile(m.bestStreak, 0.5)),
          f(quantile(m.xp, 0.5)),
        ]),
      ),
      '',
    );
  }

  out.push('## How accurate "strength" is', '', 'Every morning, every started skill: what the model says against the hidden memory, all learners together.', '');
  for (const curve of CURVES) {
    const m = main(curve);
    const label = (i: number) => `${(100 * i) / BUCKETS} to ${(100 * (i + 1)) / BUCKETS}`;
    out.push(
      `### ${CURVE_NAME[curve]}`,
      '',
      `Average gap between strength and true recall: ${f((100 * m.strengthAbsError) / m.strengthN)} points out of 100. Average bias: ${f((100 * m.strengthBias) / m.strengthN)} points (positive means the app is optimistic).`,
      `Mastered skills: average true recall ${pct(m.masteredTruth, m.masteredSamples)}; on ${pct(m.masteredForgotten, m.masteredSamples)} of learner-days a "Mastered" skill was more likely forgotten than remembered.`,
      '',
      table(
        ['App says (0 to 100)', 'Strength: share of samples', 'true recall', 'Predicted recall at a due review: share', 'right first time'],
        Array.from({ length: BUCKETS }, (_, i) => [
          label(i),
          pct(m.strength[i]!.n, m.strengthN),
          pct(m.strength[i]!.truth, m.strength[i]!.n),
          pct(m.calibration[i]!.n, m.calibration.reduce((n, b) => n + b.n, 0)),
          pct(m.calibration[i]!.truth, m.calibration[i]!.n),
        ]),
      ),
      '',
    );
  }

  out.push(
    '## Trials of other numbers and rules',
    '',
    `Each row changes one number or rule in memory only (the files on disk are untouched). Learners: ${VARIANT_PROFILES.join(', ')}, two of each.`,
    '',
  );
  for (const curve of CURVES) {
    out.push(
      `### ${CURVE_NAME[curve]}`,
      '',
      table(
        ['Trial', 'Mastered by day 28', 'at the end', 'Days to master (median)', 'True recall 30 days later', 'Due right first time', 'Backlog from week 5', 'Questions per mix', 'Practice days per week', 'Goal weeks met'],
        VARIANTS.map((v) => {
          const m = pick((r) => r.group === 'trial' && r.curve === curve && r.variant === v.id);
          return [
            v.label,
            f(m.masteredBy[3]! / m.runs),
            f(m.masteredBy[m.masteredBy.length - 1]! / m.runs),
            f(quantile(m.daysToMaster, 0.5)),
            pct(mean(m.recall30), 1),
            pct(m.dueRight, m.dueAsked),
            pct(m.backlogByPhase[1]! + m.backlogByPhase[2]!, m.readyByPhase[1]! + m.readyByPhase[2]!),
            f(mean(m.mixQuestions), 1),
            f(m.practiceDays / m.weeks, 1),
            pct(m.goalWeeks, m.weeks),
          ];
        }),
      ),
      '',
    );
  }

  out.push(
    '## The fastest the rules allow',
    '',
    'A learner who never forgets and is never wrong or slow, curve A. Any delay here comes from the rules and the',
    'five-minute mix, not from the learner.',
    '',
    table(
      ['Turns up like', 'Rules', 'Days to master (median, 9 in 10)', 'Sessions (median)', 'by day 14', 'by day 28', 'at the end'],
      ['daily', 'keen', 'regular'].flatMap((id) =>
        ['warmup1', 'current'].map((v) => {
          const m = pick((r) => r.group === 'perfect' && r.profile === id && r.variant === v);
          return [
            PROFILES.find((p) => p.id === id)!.name,
            v === 'current' ? 'As now' : 'Before the fix (one warm-up question)',
            `${f(quantile(m.daysToMaster, 0.5))}, ${f(quantile(m.daysToMaster, 0.9))}`,
            f(quantile(m.sessionsToMaster, 0.5)),
            f(m.masteredBy[1]! / m.runs),
            f(m.masteredBy[3]! / m.runs),
            f(m.masteredBy[m.masteredBy.length - 1]! / m.runs),
          ];
        }),
      ),
    ),
    '',
  );

  const compare = (label: string, m: Metrics) => [
    label,
    f(m.lessonsCompleted / m.runs),
    f(m.masteredBy[m.masteredBy.length - 1]! / m.runs),
    f(mean(m.mixQuestions), 1),
    pct(m.dueRight, m.dueAsked),
    pct(m.backlogByPhase[1]! + m.backlogByPhase[2]!, m.readyByPhase[1]! + m.readyByPhase[2]!),
    pct(mean(m.recall30), 1),
  ];
  const head = ['Case', 'Lessons done', 'Skills mastered', 'Questions per mix', 'Due right first time', 'Backlog from week 5', 'True recall 30 days later'];
  const group = (g: 'main' | 'course' | 'wait', id: string) => pick((r) => r.group === g && r.curve === 'exponential' && r.profile === id);
  out.push(
    '## A bigger course, and waiting when reviews pile up',
    '',
    'Curve A. "All lessons" pretends the draft Grade 2 and 3 lessons are reviewed. "Waits" is a learner who takes no',
    'new lesson on a day the mix reports a backlog.',
    '',
    table(head, [
      ...['keen', 'regular'].flatMap((id) => [compare(`${id}, live lessons`, group('main', id)), compare(`${id}, all lessons`, group('course', id))]),
      ...['daily', 'keen'].flatMap((id) => [compare(`${id}, takes lessons anyway`, group('main', id)), compare(`${id}, waits`, group('wait', id))]),
    ]),
    '',
  );
  return `${out.join('\n').trimEnd()}\n`;
}
