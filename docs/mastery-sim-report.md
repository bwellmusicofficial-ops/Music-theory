# Mastery simulation: parameter report

Written by `node scripts/mastery-sim-report.mjs`. Do not edit by hand: change `src/mastery/sim/findings.ts`
for the words and re-run. The same code and content give the same file.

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
| Warm-ups and the mastery check (`review.ts`, a rule, not a number) | two questions when a success could master the skill | **Done** | Headline 2 |
| `MASTERED.minHalfLifeDays` | 16 | **Keep.** Say "about two to three weeks" rather than "about a week". | 8 gives a median of 11 days, but recall a month later falls from 48% to about 29 to 35% |
| `FREE_REST_DAYS_PER_WEEK` | 1 | **Consider 2**, so weekends off do not break a streak | Headline 7. This follows from the rule; it was not trialled |
| `PRACTICE_DAY_MIN_RUNS` | 10 | **Lower to 8** (or count any finished mix) | Uncounted finished mixes fall to about 1 to 5 in 100 (7 at most). 8 still does not count a quick warm-up |
| `DUE_FRACTION_OF_HALF_LIFE` | 0.5 | Keep | 0.33 is 2 to 3 days quicker, but a month later it was remembered less on one curve (39% against 48%) and the same on the other |
| `MIX_BUDGET_SECONDS` | 300 | Keep | 7 minutes cuts the backlog but did not reliably master more |
| `FIRST_HALF_LIFE_DAYS`, `minSessionQuality` | 2 / 1 / 0.5, 0.9 | Keep | Trials showed no clear benefit |
| Backlog ordering on the home page | on whenever anything due did not fit | Consider showing "after your mix" only for a larger pile-up | Headline 5. Waiting for the backlog cut it from 33% to 15% of mixes for a keen learner, at the cost of about one lesson |

## What this does not show

- The learners, their memories, guessing and habits are invented. Nothing here has been checked against a real
  person. Trust the direction of a difference more than its size, and ignore differences of a few skills: the
  trials use only six learners per row.
- Not simulated: mock tests, the placement test, games, "Another round", quick warm-ups, two devices, or a
  learner who replays lessons by choice.
- The bigger-course comparison says little: in 14 weeks few learners got far past the lessons that are live now.

## How the simulation works

Imaginary learners use the site for 98 days (14 weeks) with the 37 reviewed lessons that are live.
Each day they open it, the app's own code settles old answers, builds the model and the Daily Mix, and runs the
mix player's rules; then they may take the next lesson. Only the learner is invented: each has a hidden memory
for every skill, separate from the app's model, which forgets along one of two curves (A: exponential, the shape
the app assumes; B: a long tail, forgetting fast at first and slowly later) and can also guess or slip.
Three learners of each type per curve. **These people do not exist.** Comparisons between rows mean something;
the exact percentages do not.

| Learner | Turns up |
| --- | --- |
| Diligent daily | 7 days a week |
| Keen | 5 days a week |
| Regular | 3 days a week |
| Weekend only | Saturday and Sunday |
| On-off | 2 weeks at 5 days, 1 week off |
| Lapsing | 5 days a week for 3 weeks, then tails off to about 1 |
| Month away | 5 days a week, away days 28 to 57, then back |
| Slow forgetter (quick learner) | 5 days a week |
| Fast forgetter (slow learner) | 5 days a week |
| Guesser | 5 days a week, learns little, guesses a lot |

## Curve A (exponential)

### How long to "mastered"

| Learner | Skills met | by day 7 | by day 14 | by day 21 | by day 28 | by day 56 | at the end | Share mastered | Days (median, 9 in 10) | Sessions (median, 9 in 10) | True recall 30 days later |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 61 | 0 | 4 | 7 | 9 | 32 | 60 | 98% | 18, 37 | 9, 13 | 53% |
| Keen | 61 | 0 | 1 | 6 | 8 | 22 | 47 | 87% | 15, 29 | 7, 11 | 51% |
| Regular | 42 | 0 | 0 | 1 | 3 | 8 | 18 | 57% | 21, 44 | 6, 10 | 51% |
| Weekend only | 33 | 0 | 0 | 0 | 2 | 6 | 12 | 54% | 22, 36 | 6, 9 | 42% |
| On-off | 53 | 0 | 1 | 1 | 5 | 10 | 26 | 71% | 21, 43 | 7, 11 | 54% |
| Lapsing | 30 | 0 | 1 | 5 | 6 | 8 | 9 | 38% | 12, 40 | 8, 11 | 49% |
| Month away | 46 | 0 | 1 | 6 | 8 | 8 | 24 | 86% | 14, 55 | 7, 11 | 48% |
| Slow forgetter (quick learner) | 61 | 0 | 3 | 6 | 8 | 32 | 61 | 99% | 16, 28 | 7, 9 | 70% |
| Fast forgetter (slow learner) | 60 | 0 | 0 | 2 | 3 | 5 | 9 | 20% | 23, 43 | 9, 15 | 25% |
| Guesser | 55 | 0 | 0 | 0 | 1 | 3 | 7 | 18% | 26, 49 | 9, 13 | 1% |

Mastered counts are skills per learner. "Share mastered" looks only at skills first met at least 28 days before
the end. A session is one sitting on a skill, the lesson included. "True recall 30 days later" is the hidden
memory 30 days after mastering with no practice at all in between.

### Daily load and backlog

| Learner | Questions per mix (median, 9 in 10) | Planned minutes (median, max) | Due answered right first time | Backlog flag: weeks 1-4 | weeks 5-8 | week 9 on | Caught-up days |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 13, 14 | 4.8, 5.0 | 81% | 1% | 38% | 22% | 9% |
| Keen | 12, 14 | 4.8, 5.0 | 81% | 0% | 5% | 51% | 0% |
| Regular | 12, 14 | 4.8, 5.0 | 70% | 0% | 33% | 96% | 0% |
| Weekend only | 12, 13 | 4.2, 5.0 | 68% | 0% | 0% | 75% | 0% |
| On-off | 12, 14 | 4.8, 5.0 | 76% | 0% | 11% | 82% | 0% |
| Lapsing | 11, 13 | 4.1, 5.0 | 59% | 0% | 63% | 100% | 1% |
| Month away | 12, 13 | 4.3, 5.0 | 80% | 0% | - | 36% | 1% |
| Slow forgetter (quick learner) | 13, 14 | 4.8, 5.0 | 86% | 0% | 48% | 29% | 11% |
| Fast forgetter (slow learner) | 13, 14 | 4.8, 5.0 | 57% | 0% | 63% | 100% | 0% |
| Guesser | 13, 14 | 4.8, 5.0 | 59% | 0% | 68% | 100% | 0% |

### Streak, weekly goal, XP

| Learner | Days visited per week | Practice days per week | Weeks the 3-day goal was met | Finished the mix but the day did not count | the same if a practice day were 8 questions | or 5 | Best streak (median) | XP at day 98 (median) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 7.0 | 5.9 | 93% | 6% | 3% | 1% | 67 | 19005 |
| Keen | 5.0 | 4.6 | 100% | 5% | 1% | 1% | 5 | 15993 |
| Regular | 3.0 | 2.9 | 90% | 2% | 1% | 1% | 2 | 9340 |
| Weekend only | 2.0 | 2.0 | 0% | 0% | 0% | 0% | 2 | 5822 |
| On-off | 3.6 | 3.4 | 71% | 7% | 4% | 1% | 5 | 11530 |
| Lapsing | 2.1 | 1.8 | 26% | 6% | 4% | 2% | 5 | 5188 |
| Month away | 3.4 | 3.2 | 69% | 5% | 1% | 1% | 5 | 10496 |
| Slow forgetter (quick learner) | 5.0 | 4.2 | 88% | 4% | 2% | 0% | 5 | 15414 |
| Fast forgetter (slow learner) | 5.0 | 4.8 | 100% | 4% | 3% | 0% | 5 | 13427 |
| Guesser | 5.0 | 4.6 | 98% | 5% | 3% | 0% | 5 | 12488 |

## Curve B (long tail)

### How long to "mastered"

| Learner | Skills met | by day 7 | by day 14 | by day 21 | by day 28 | by day 56 | at the end | Share mastered | Days (median, 9 in 10) | Sessions (median, 9 in 10) | True recall 30 days later |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 61 | 0 | 4 | 6 | 8 | 34 | 61 | 100% | 17, 32 | 8, 14 | 57% |
| Keen | 61 | 0 | 1 | 5 | 7 | 21 | 43 | 85% | 17, 31 | 8, 12 | 55% |
| Regular | 42 | 0 | 0 | 3 | 4 | 9 | 16 | 55% | 19, 38 | 7, 11 | 52% |
| Weekend only | 31 | 0 | 0 | 0 | 2 | 6 | 13 | 66% | 22, 48 | 7, 12 | 46% |
| On-off | 57 | 0 | 1 | 1 | 5 | 10 | 23 | 61% | 24, 50 | 8, 12 | 57% |
| Lapsing | 28 | 0 | 1 | 5 | 6 | 9 | 11 | 43% | 14, 54 | 8, 11 | 57% |
| Month away | 46 | 0 | 1 | 5 | 7 | 7 | 24 | 81% | 18, 54 | 8, 12 | 56% |
| Slow forgetter (quick learner) | 61 | 0 | 2 | 6 | 8 | 29 | 59 | 97% | 16, 29 | 7, 10 | 70% |
| Fast forgetter (slow learner) | 54 | 0 | 0 | 1 | 3 | 5 | 10 | 27% | 20, 41 | 8, 17 | 23% |
| Guesser | 55 | 0 | 0 | 0 | 1 | 3 | 9 | 24% | 37, 63 | 11, 23 | 2% |

Mastered counts are skills per learner. "Share mastered" looks only at skills first met at least 28 days before
the end. A session is one sitting on a skill, the lesson included. "True recall 30 days later" is the hidden
memory 30 days after mastering with no practice at all in between.

### Daily load and backlog

| Learner | Questions per mix (median, 9 in 10) | Planned minutes (median, max) | Due answered right first time | Backlog flag: weeks 1-4 | weeks 5-8 | week 9 on | Caught-up days |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 13, 14 | 4.8, 5.0 | 82% | 4% | 27% | 12% | 10% |
| Keen | 12, 14 | 4.8, 5.0 | 77% | 0% | 40% | 64% | 0% |
| Regular | 12, 13 | 4.8, 5.0 | 70% | 0% | 8% | 93% | 0% |
| Weekend only | 11, 13 | 4.0, 5.0 | 76% | 0% | 0% | 64% | 0% |
| On-off | 12, 14 | 4.8, 5.0 | 71% | 0% | 24% | 95% | 0% |
| Lapsing | 12, 13 | 4.2, 5.0 | 70% | 0% | 44% | 88% | 1% |
| Month away | 12, 13 | 4.7, 5.0 | 76% | 0% | - | 40% | 0% |
| Slow forgetter (quick learner) | 13, 14 | 4.8, 5.0 | 86% | 0% | 31% | 44% | 4% |
| Fast forgetter (slow learner) | 13, 14 | 4.8, 5.0 | 59% | 0% | 42% | 100% | 0% |
| Guesser | 13, 14 | 4.8, 5.0 | 61% | 0% | 63% | 100% | 0% |

### Streak, weekly goal, XP

| Learner | Days visited per week | Practice days per week | Weeks the 3-day goal was met | Finished the mix but the day did not count | the same if a practice day were 8 questions | or 5 | Best streak (median) | XP at day 98 (median) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 7.0 | 5.8 | 93% | 8% | 4% | 1% | 64 | 18258 |
| Keen | 5.0 | 4.7 | 100% | 4% | 1% | 1% | 5 | 15994 |
| Regular | 3.0 | 2.9 | 93% | 3% | 1% | 1% | 2 | 9431 |
| Weekend only | 2.0 | 2.0 | 0% | 0% | 0% | 0% | 2 | 6138 |
| On-off | 3.6 | 3.5 | 71% | 3% | 2% | 1% | 5 | 11558 |
| Lapsing | 2.1 | 1.9 | 26% | 11% | 7% | 2% | 5 | 5594 |
| Month away | 3.4 | 3.3 | 71% | 3% | 2% | 1% | 5 | 10646 |
| Slow forgetter (quick learner) | 5.0 | 4.1 | 88% | 10% | 5% | 0% | 5 | 15384 |
| Fast forgetter (slow learner) | 5.0 | 4.6 | 100% | 7% | 2% | 0% | 5 | 13262 |
| Guesser | 5.0 | 4.5 | 98% | 3% | 2% | 0% | 5 | 12505 |

## How accurate "strength" is

Every morning, every started skill: what the model says against the hidden memory, all learners together.

### Curve A (exponential)

Average gap between strength and true recall: 16 points out of 100. Average bias: -6 points (positive means the app is optimistic).
Mastered skills: average true recall 87%; on 5% of learner-days a "Mastered" skill was more likely forgotten than remembered.

| App says (0 to 100) | Strength: share of samples | true recall | Predicted recall at a due review: share | right first time |
| --- | --- | --- | --- | --- |
| 0 to 20 | 14% | 14% | 29% | 57% |
| 20 to 40 | 8% | 42% | 17% | 70% |
| 40 to 60 | 11% | 58% | 27% | 76% |
| 60 to 80 | 29% | 79% | 27% | 81% |
| 80 to 100 | 38% | 92% | 0% | - |

### Curve B (long tail)

Average gap between strength and true recall: 16 points out of 100. Average bias: -8 points (positive means the app is optimistic).
Mastered skills: average true recall 86%; on 5% of learner-days a "Mastered" skill was more likely forgotten than remembered.

| App says (0 to 100) | Strength: share of samples | true recall | Predicted recall at a due review: share | right first time |
| --- | --- | --- | --- | --- |
| 0 to 20 | 12% | 25% | 26% | 60% |
| 20 to 40 | 9% | 47% | 18% | 69% |
| 40 to 60 | 12% | 60% | 28% | 74% |
| 60 to 80 | 31% | 78% | 28% | 81% |
| 80 to 100 | 36% | 92% | 0% | - |

## Trials of other numbers and rules

Each row changes one number or rule in memory only (the files on disk are untouched). Learners: keen, regular, slow, two of each.

### Curve A (exponential)

| Trial | Mastered by day 28 | at the end | Days to master (median) | True recall 30 days later | Due right first time | Backlog from week 5 | Questions per mix | Practice days per week | Goal weeks met |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Current numbers | 5 | 26 | 18 | 48% | 67% | 58% | 11.5 | 4.1 | 96% |
| Warm-ups ask one question only (the rule before the fix in review.ts) | 2 | 22 | 21 | 53% | 67% | 65% | 11.4 | 4.0 | 92% |
| Due at a third of the half-life (now a half) | 5 | 25 | 15 | 39% | 67% | 76% | 11.6 | 4.0 | 89% |
| Due at three quarters of the half-life | 3 | 22 | 24 | 59% | 65% | 70% | 11.7 | 4.1 | 98% |
| First half-life 1 day (now 2) | 4 | 23 | 21 | 54% | 66% | 78% | 11.7 | 4.1 | 95% |
| First half-life 3 days | 4 | 21 | 18 | 46% | 63% | 70% | 11.7 | 4.1 | 94% |
| Mastered at half-life 8 (now 16) | 7 | 29 | 11 | 29% | 68% | 75% | 11.8 | 4.1 | 93% |
| Mastered at half-life 32 | 1 | 18 | 33 | 69% | 67% | 68% | 11.6 | 4.0 | 96% |
| Mix of 7 minutes (now 5) | 5 | 27 | 15 | 48% | 63% | 45% | 15.2 | 4.2 | 98% |
| Confirming sitting needs 0.85 (now 0.9) | 5 | 24 | 18 | 48% | 67% | 57% | 11.4 | 4.0 | 95% |

### Curve B (long tail)

| Trial | Mastered by day 28 | at the end | Days to master (median) | True recall 30 days later | Due right first time | Backlog from week 5 | Questions per mix | Practice days per week | Goal weeks met |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Current numbers | 5 | 23 | 18 | 48% | 67% | 67% | 11.7 | 4.1 | 98% |
| Warm-ups ask one question only (the rule before the fix in review.ts) | 2 | 23 | 24 | 54% | 68% | 71% | 11.4 | 4.0 | 96% |
| Due at a third of the half-life (now a half) | 7 | 30 | 16 | 48% | 71% | 73% | 11.6 | 4.1 | 96% |
| Due at three quarters of the half-life | 4 | 22 | 24 | 58% | 67% | 72% | 11.8 | 4.2 | 100% |
| First half-life 1 day (now 2) | 4 | 23 | 20 | 51% | 68% | 78% | 11.8 | 4.1 | 93% |
| First half-life 3 days | 5 | 22 | 19 | 49% | 67% | 71% | 11.7 | 4.0 | 92% |
| Mastered at half-life 8 (now 16) | 6 | 35 | 11 | 35% | 70% | 67% | 11.7 | 4.0 | 93% |
| Mastered at half-life 32 | 2 | 18 | 29 | 66% | 70% | 57% | 11.4 | 3.9 | 94% |
| Mix of 7 minutes (now 5) | 5 | 30 | 15 | 49% | 67% | 38% | 15.5 | 4.2 | 98% |
| Confirming sitting needs 0.85 (now 0.9) | 5 | 24 | 17 | 49% | 66% | 72% | 11.7 | 4.1 | 98% |

## The fastest the rules allow

A learner who never forgets and is never wrong or slow, curve A. Any delay here comes from the rules and the
five-minute mix, not from the learner.

| Turns up like | Rules | Days to master (median, 9 in 10) | Sessions (median) | by day 14 | by day 28 | at the end |
| --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | Before the fix (one warm-up question) | 14, 40 | 5 | 1 | 10 | 40 |
| Diligent daily | As now | 12, 15 | 5 | 7 | 13 | 61 |
| Keen | Before the fix (one warm-up question) | 17, 39 | 6 | 0 | 1 | 36 |
| Keen | As now | 12, 15 | 5 | 1 | 12 | 61 |
| Regular | Before the fix (one warm-up question) | 17, 38 | 7 | 0 | 2 | 12 |
| Regular | As now | 12, 14 | 5 | 1 | 6 | 53 |

## A bigger course, and waiting when reviews pile up

Curve A. "All lessons" pretends the draft Grade 2 and 3 lessons are reviewed. "Waits" is a learner who takes no
new lesson on a day the mix reports a backlog.

| Case | Lessons done | Skills mastered | Questions per mix | Due right first time | Backlog from week 5 | True recall 30 days later |
| --- | --- | --- | --- | --- | --- | --- |
| keen, live lessons | 37 | 47 | 11.4 | 81% | 33% | 51% |
| keen, all lessons | 40 | 45 | 11.4 | 80% | 35% | 50% |
| regular, live lessons | 26 | 18 | 11.3 | 70% | 71% | 51% |
| regular, all lessons | 26 | 18 | 11.3 | 70% | 71% | 51% |
| daily, takes lessons anyway | 37 | 60 | 11.9 | 81% | 29% | 53% |
| daily, waits | 37 | 60 | 11.5 | 80% | 19% | 52% |
| keen, takes lessons anyway | 37 | 47 | 11.4 | 81% | 33% | 51% |
| keen, waits | 36 | 47 | 11.3 | 83% | 15% | 50% |
