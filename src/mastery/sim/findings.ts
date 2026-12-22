/**
 * The plain-English part of docs/mastery-sim-report.md, written by hand from the tables of one run. After any
 * change to params.ts, review.ts or lesson content, re-run the report and re-read this against the new tables.
 */
export const FINDINGS = `
## Headlines

*Written from the tables below, with the numbers and rules as they were on 22 December 2026. The script does not
rewrite this section: if a number or rule changes, check it against the new tables.*

1. **"Mastered" takes about three weeks, not one.** A typical learner visiting five to seven days a week gets a
   median of 20 or 21 days from first meeting a skill; one in ten of the skills that get there takes over five weeks.
   Hardly any skill is mastered by day 14, and only a few by day 28. The ruling was "about a week of spaced
   reviews". A week is the theoretical minimum, not what happens.
2. **Part of that is a fault in the rules, not the numbers.** A warm-up question is asked singly, so it can push
   a skill past the 16-day half-life without the two-question check that "Mastered" needs. The skill is then not
   due for another 8 days or more, and further single warm-ups can push that back again. Even a learner who never
   makes a mistake masters only 12 to 40 of the skills (depending on how often they come) in 14 weeks. With one
   rule changed (warm-ups ask two questions when that could master the skill) the same learner masters 55 to 61,
   in a median of 12 to 13 days.
3. **The rest is mistakes and guessing.** One wrong one-question review halves the half-life. For realistic
   learners the warm-up change helps less (median about 18 to 19 days instead of 21 to 24, and about the same
   number mastered by day 98).
4. **The mix stays within five minutes.** Usually 12 or 13 questions, about 4.8 planned minutes, never over 5.0.
   These are the app's estimates per question type, not measured times.
5. **Reviews pile up for most people after two months.** From week 9, most learners who visit five days a week
   or fewer have the backlog flag on for more than half their mixes (over 9 in 10 at three days a week, and every
   mix for a learner who forgets quickly), so "after your mix" would be on the home page much of the time. Daily
   visitors and quick learners mostly keep up.
6. **"Strength" is a fair guide.** It is on average 15 or 16 points (out of 100) from the hidden memory, and
   errs on the cautious side by about 7. Skills shown as Mastered really are remembered about 85% of the time
   while reviews continue. Left alone for 30 days, typical recall falls to about 55 to 60%.
7. **A weekday learner can never get a streak longer than 5.** Saturday and Sunday fall in the same week, and
   only one rest day a week is free. So a schoolchild who practises Monday to Friday, every week, never earns the
   7 or 30 day badges. Three days a week (Monday, Wednesday, Friday) gives a streak of 2.
8. **Some finished mixes do not count as a practice day.** 5 to 10 in every 100 for regular visitors (more for
   lapsing ones) had fewer than 10 questions. The 2-minute "Quick warm-up" holds at most 6, so on its own it can
   never count.
9. **Weekend-only learners never meet the default goal** of 3 days. They need to choose 2 in Settings.

## Recommendations (nothing has been changed; these are for the owner to decide)

| What | Now | Recommendation | Why |
| --- | --- | --- | --- |
| Warm-ups and the mastery check (\`review.ts\`, a rule, not a number) | one question | **Fix this first:** two questions when a success could master the skill, as due reviews already do | Headline 2 |
| \`MASTERED.minHalfLifeDays\` | 16 | **Keep.** Say "about two to three weeks" rather than "about a week". | 8 gives a median of 14 days, but recall a month later falls from about 53% to about 33% |
| \`FREE_REST_DAYS_PER_WEEK\` | 1 | **Consider 2**, so weekends off do not break a streak | Headline 7. This follows from the rule; it was not trialled |
| \`PRACTICE_DAY_MIN_RUNS\` | 10 | **Lower to 8** (or count any finished mix) | Uncounted finished mixes fall to about 1 to 3 in 100. 8 still does not count a quick warm-up |
| \`DUE_FRACTION_OF_HALF_LIFE\` | 0.5 | Keep for now; try 0.33 again after the warm-up fix | 0.33 is a few days quicker but remembered slightly less a month later; its effect on the number mastered differed between the two curves |
| \`MIX_BUDGET_SECONDS\` | 300 | Keep | 7 minutes cuts the backlog but did not reliably master more |
| \`FIRST_HALF_LIFE_DAYS\`, \`minSessionQuality\` | 2 / 1 / 0.5, 0.9 | Keep | Trials made no clear difference |
| Backlog ordering on the home page | on whenever anything due did not fit | Consider showing "after your mix" only for a larger pile-up | Headline 5. Waiting for the backlog cut it from 42% to 23% of mixes for a keen learner, but meant slightly fewer lessons and skills mastered |

## What this does not show

- The learners, their memories, guessing and habits are invented. Nothing here has been checked against a real
  person. Trust the direction of a difference more than its size, and ignore differences of a few skills: the
  trials use only six learners per row.
- Not simulated: mock tests, the placement test, games, "Another round", quick warm-ups, two devices, or a
  learner who replays lessons by choice.
- The bigger-course comparison says little: in 14 weeks few learners got far past the lessons that are live now.
`;
