/**
 * The plain-English part of docs/mastery-sim-report.md, written by hand from the tables of one run. After any
 * change to params.ts, review.ts or lesson content, re-run the report and re-read this against the new tables.
 */
export const FINDINGS = `
## Headlines

*Written from the tables below, with the numbers and rules as they were on 22 December 2026. The script does not
rewrite this section: if a number or rule changes, check it against the new tables.*

1. **"Mastered" takes two to three weeks, not one.** A typical learner visiting five to seven days a week gets a
   median of 15 to 18 days from first meeting a skill; one in ten of the skills that get there takes over four weeks.
   Only a few skills are mastered by day 14 (1 to 4) and by day 28 (7 to 9). The ruling was "about a week of spaced
   reviews". A week is the theoretical minimum, not what happens.
2. **The warm-up fault is fixed.** A warm-up question used to be asked singly, so it could push a skill past the
   16-day half-life without the two-question check that "Mastered" needs. Warm-ups now ask two questions when a
   success could master the skill, or leave the skill out. A learner who never makes a mistake now masters 53 to 61
   skills in 14 weeks, in a median of 12 days (before: 12 to 40 skills, 14 to 17 days). A daily visitor now masters
   about 60 of 61 (before: about 40). The cost: skills are called Mastered sooner, so 30 days with no practice
   leaves a little less in memory (in the trials, 48% against 53 to 54%).
3. **The rest is mistakes and guessing.** One wrong one-question review halves the half-life. For realistic
   learners the fix gains less than for the perfect one: in the trials the median fell from 21 to 24 days to 18, and
   about the same number or a few more were mastered by day 98.
4. **The mix stays within five minutes.** Usually 12 or 13 questions, about 4.8 planned minutes, never over 5.0.
   These are the app's estimates per question type, not measured times.
5. **Reviews pile up for most people after two months.** From week 9, most learners who visit five days a week
   or fewer have the backlog flag on for more than half their mixes (over 9 in 10 at three days a week, and every
   mix for a learner who forgets quickly), so "after your mix" would be on the home page much of the time. Daily
   visitors and quick learners mostly keep up. A learner who tails off now has it on almost every time (88 to 100%
   from week 9; about half before the fix).
6. **"Strength" is a fair guide.** It is on average 15 or 16 points (out of 100) from the hidden memory, and
   errs on the cautious side by about 7. Skills shown as Mastered really are remembered about 85% of the time
   while reviews continue. Left alone for 30 days, typical recall falls to about 40 to 55%.
7. **A weekday learner can never get a streak longer than 5.** Saturday and Sunday fall in the same week, and
   only one rest day a week is free. So a schoolchild who practises Monday to Friday, every week, never earns the
   7 or 30 day badges. Three days a week (Monday, Wednesday, Friday) gives a streak of 2.
8. **Some finished mixes do not count as a practice day.** Up to about 10 in every 100 had fewer than 10
   questions. The 2-minute "Quick warm-up" holds at most 6, so on its own it can
   never count.
9. **Weekend-only learners never meet the default goal** of 3 days. They need to choose 2 in Settings.

## Recommendations (no number has been changed; these are for the owner to decide)

| What | Now | Recommendation | Why |
| --- | --- | --- | --- |
| Warm-ups and the mastery check (\`review.ts\`, a rule, not a number) | two questions when a success could master the skill | **Done** | Headline 2 |
| \`MASTERED.minHalfLifeDays\` | 16 | **Keep.** Say "about two to three weeks" rather than "about a week". | 8 gives a median of 11 days, but recall a month later falls from 48% to about 29 to 35% |
| \`FREE_REST_DAYS_PER_WEEK\` | 1 | **Consider 2**, so weekends off do not break a streak | Headline 7. This follows from the rule; it was not trialled |
| \`PRACTICE_DAY_MIN_RUNS\` | 10 | **Lower to 8** (or count any finished mix) | Uncounted finished mixes fall to about 1 to 5 in 100 (7 at most). 8 still does not count a quick warm-up |
| \`DUE_FRACTION_OF_HALF_LIFE\` | 0.5 | Keep | 0.33 is 2 to 3 days quicker, but a month later it was remembered less on one curve (39% against 48%) and the same on the other |
| \`MIX_BUDGET_SECONDS\` | 300 | Keep | 7 minutes cuts the backlog but did not reliably master more |
| \`FIRST_HALF_LIFE_DAYS\`, \`minSessionQuality\` | 2 / 1 / 0.5, 0.9 | Keep | Trials showed no clear benefit |
| Backlog ordering on the home page | on whenever anything due did not fit | Consider showing "after your mix" only for a larger pile-up | Headline 5. Waiting for the backlog cut it from 33% to 15% of mixes for a keen learner, at the cost of about one lesson |

## What this does not show

- The learners, their memories, guessing and habits are invented. Nothing here has been checked against a real
  person. Trust the direction of a difference more than its size, and ignore differences of a few skills: the
  trials use only six learners per row.
- Not simulated: mock tests, the placement test, games, "Another round", quick warm-ups, two devices, or a
  learner who replays lessons by choice.
- The bigger-course comparison says little: in 14 weeks few learners got far past the lessons that are live now.
`;
