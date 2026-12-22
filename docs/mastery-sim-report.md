# Mastery simulation: parameter report

Written by `node scripts/mastery-sim-report.mjs`. Do not edit by hand: change `src/mastery/sim/findings.ts`
for the words and re-run. The same code and content give the same file.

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
| Warm-ups and the mastery check (`review.ts`, a rule, not a number) | one question | **Fix this first:** two questions when a success could master the skill, as due reviews already do | Headline 2 |
| `MASTERED.minHalfLifeDays` | 16 | **Keep.** Say "about two to three weeks" rather than "about a week". | 8 gives a median of 14 days, but recall a month later falls from about 53% to about 33% |
| `FREE_REST_DAYS_PER_WEEK` | 1 | **Consider 2**, so weekends off do not break a streak | Headline 7. This follows from the rule; it was not trialled |
| `PRACTICE_DAY_MIN_RUNS` | 10 | **Lower to 8** (or count any finished mix) | Uncounted finished mixes fall to about 1 to 3 in 100. 8 still does not count a quick warm-up |
| `DUE_FRACTION_OF_HALF_LIFE` | 0.5 | Keep for now; try 0.33 again after the warm-up fix | 0.33 is a few days quicker but remembered slightly less a month later; its effect on the number mastered differed between the two curves |
| `MIX_BUDGET_SECONDS` | 300 | Keep | 7 minutes cuts the backlog but did not reliably master more |
| `FIRST_HALF_LIFE_DAYS`, `minSessionQuality` | 2 / 1 / 0.5, 0.9 | Keep | Trials made no clear difference |
| Backlog ordering on the home page | on whenever anything due did not fit | Consider showing "after your mix" only for a larger pile-up | Headline 5. Waiting for the backlog cut it from 42% to 23% of mixes for a keen learner, but meant slightly fewer lessons and skills mastered |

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
| Diligent daily | 61 | 0 | 1 | 2 | 2 | 23 | 39 | 64% | 20, 40 | 9, 18 | 58% |
| Keen | 61 | 0 | 0 | 1 | 4 | 16 | 42 | 83% | 21, 38 | 8, 15 | 56% |
| Regular | 38 | 0 | 0 | 1 | 2 | 7 | 14 | 49% | 21, 38 | 6, 11 | 57% |
| Weekend only | 35 | 0 | 0 | 0 | 2 | 5 | 12 | 53% | 28, 50 | 7, 12 | 53% |
| On-off | 54 | 0 | 0 | 0 | 3 | 7 | 23 | 62% | 33, 55 | 9, 15 | 54% |
| Lapsing | 23 | 0 | 0 | 1 | 2 | 8 | 9 | 41% | 27, 56 | 9, 15 | 61% |
| Month away | 51 | 0 | 0 | 1 | 4 | 4 | 22 | 68% | 20, 61 | 8, 17 | 56% |
| Slow forgetter (quick learner) | 61 | 0 | 0 | 2 | 3 | 20 | 50 | 86% | 19, 39 | 7, 12 | 73% |
| Fast forgetter (slow learner) | 54 | 0 | 0 | 0 | 1 | 4 | 8 | 22% | 30, 60 | 11, 22 | 26% |
| Guesser | 53 | 0 | 0 | 0 | 1 | 2 | 6 | 16% | 41, 59 | 12, 18 | 4% |

Mastered counts are skills per learner. "Share mastered" looks only at skills first met at least 28 days before
the end. A session is one sitting on a skill, the lesson included. "True recall 30 days later" is the hidden
memory 30 days after mastering with no practice at all in between.

### Daily load and backlog

| Learner | Questions per mix (median, 9 in 10) | Planned minutes (median, max) | Due answered right first time | Backlog flag: weeks 1-4 | weeks 5-8 | week 9 on | Caught-up days |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 13, 14 | 4.8, 5.0 | 81% | 0% | 19% | 20% | 6% |
| Keen | 12, 14 | 4.8, 5.0 | 80% | 0% | 17% | 58% | 1% |
| Regular | 12, 13 | 4.8, 5.0 | 68% | 0% | 14% | 98% | 0% |
| Weekend only | 12, 13 | 4.2, 5.0 | 68% | 0% | 0% | 78% | 0% |
| On-off | 12, 14 | 4.8, 5.0 | 72% | 0% | 16% | 90% | 1% |
| Lapsing | 10, 13 | 3.8, 5.0 | 76% | 0% | 41% | 55% | 1% |
| Month away | 12, 14 | 4.8, 5.0 | 76% | 0% | - | 52% | 1% |
| Slow forgetter (quick learner) | 13, 14 | 4.8, 5.0 | 89% | 0% | 27% | 29% | 8% |
| Fast forgetter (slow learner) | 13, 14 | 4.8, 5.0 | 56% | 0% | 53% | 100% | 0% |
| Guesser | 13, 14 | 4.8, 5.0 | 57% | 0% | 68% | 100% | 0% |

### Streak, weekly goal, XP

| Learner | Days visited per week | Practice days per week | Weeks the 3-day goal was met | Finished the mix but the day did not count | the same if a practice day were 8 questions | or 5 | Best streak (median) | XP at day 98 (median) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 7.0 | 5.8 | 95% | 10% | 2% | 1% | 52 | 17980 |
| Keen | 5.0 | 4.5 | 98% | 8% | 2% | 1% | 5 | 15688 |
| Regular | 3.0 | 2.8 | 79% | 5% | 2% | 1% | 2 | 8519 |
| Weekend only | 2.0 | 2.0 | 0% | 0% | 0% | 0% | 2 | 6053 |
| On-off | 3.6 | 3.3 | 69% | 6% | 2% | 1% | 5 | 11075 |
| Lapsing | 2.0 | 1.8 | 33% | 12% | 2% | 2% | 5 | 5450 |
| Month away | 3.4 | 3.1 | 69% | 11% | 3% | 1% | 5 | 10384 |
| Slow forgetter (quick learner) | 5.0 | 4.2 | 86% | 7% | 1% | 0% | 5 | 14799 |
| Fast forgetter (slow learner) | 5.0 | 4.7 | 100% | 6% | 2% | 0% | 5 | 12812 |
| Guesser | 5.0 | 4.7 | 100% | 2% | 1% | 0% | 5 | 12488 |

## Curve B (long tail)

### How long to "mastered"

| Learner | Skills met | by day 7 | by day 14 | by day 21 | by day 28 | by day 56 | at the end | Share mastered | Days (median, 9 in 10) | Sessions (median, 9 in 10) | True recall 30 days later |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 61 | 0 | 0 | 1 | 3 | 23 | 40 | 66% | 20, 39 | 9, 16 | 60% |
| Keen | 60 | 0 | 0 | 1 | 4 | 13 | 42 | 77% | 21, 46 | 8, 15 | 58% |
| Regular | 43 | 0 | 0 | 0 | 2 | 6 | 17 | 56% | 26, 47 | 7, 12 | 57% |
| Weekend only | 31 | 0 | 0 | 0 | 2 | 5 | 13 | 59% | 21, 49 | 7, 10 | 54% |
| On-off | 50 | 0 | 0 | 0 | 3 | 10 | 24 | 72% | 23, 45 | 8, 12 | 57% |
| Lapsing | 23 | 0 | 0 | 1 | 2 | 6 | 8 | 41% | 30, 63 | 9, 14 | 66% |
| Month away | 42 | 0 | 0 | 1 | 4 | 4 | 22 | 81% | 19, 61 | 9, 15 | 58% |
| Slow forgetter (quick learner) | 61 | 0 | 0 | 2 | 2 | 20 | 53 | 89% | 19, 43 | 7, 14 | 74% |
| Fast forgetter (slow learner) | 57 | 0 | 0 | 0 | 1 | 6 | 10 | 25% | 27, 56 | 9, 19 | 33% |
| Guesser | 58 | 0 | 0 | 0 | 0 | 2 | 10 | 25% | 36, 77 | 11, 20 | 2% |

Mastered counts are skills per learner. "Share mastered" looks only at skills first met at least 28 days before
the end. A session is one sitting on a skill, the lesson included. "True recall 30 days later" is the hidden
memory 30 days after mastering with no practice at all in between.

### Daily load and backlog

| Learner | Questions per mix (median, 9 in 10) | Planned minutes (median, max) | Due answered right first time | Backlog flag: weeks 1-4 | weeks 5-8 | week 9 on | Caught-up days |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 13, 14 | 4.8, 5.0 | 82% | 0% | 39% | 11% | 11% |
| Keen | 13, 14 | 4.8, 5.0 | 77% | 0% | 33% | 87% | 1% |
| Regular | 12, 13 | 4.8, 5.0 | 70% | 0% | 19% | 91% | 0% |
| Weekend only | 12, 14 | 4.2, 5.0 | 76% | 0% | 0% | 67% | 0% |
| On-off | 12, 14 | 4.7, 5.0 | 75% | 0% | 7% | 80% | 0% |
| Lapsing | 11, 14 | 3.8, 5.0 | 69% | 5% | 36% | 47% | 1% |
| Month away | 11, 14 | 4.1, 5.0 | 80% | 0% | - | 19% | 1% |
| Slow forgetter (quick learner) | 13, 14 | 4.8, 5.0 | 87% | 0% | 35% | 41% | 5% |
| Fast forgetter (slow learner) | 13, 14 | 4.8, 5.0 | 60% | 0% | 50% | 100% | 0% |
| Guesser | 13, 14 | 4.8, 5.0 | 61% | 0% | 48% | 100% | 0% |

### Streak, weekly goal, XP

| Learner | Days visited per week | Practice days per week | Weeks the 3-day goal was met | Finished the mix but the day did not count | the same if a practice day were 8 questions | or 5 | Best streak (median) | XP at day 98 (median) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | 7.0 | 5.6 | 90% | 9% | 2% | 1% | 55 | 17574 |
| Keen | 5.0 | 4.5 | 98% | 8% | 1% | 1% | 5 | 15214 |
| Regular | 3.0 | 2.9 | 90% | 5% | 1% | 1% | 2 | 9378 |
| Weekend only | 2.0 | 2.0 | 0% | 0% | 0% | 0% | 2 | 6130 |
| On-off | 3.6 | 3.3 | 69% | 6% | 2% | 1% | 5 | 11332 |
| Lapsing | 2.0 | 1.7 | 31% | 11% | 2% | 2% | 5 | 4834 |
| Month away | 3.4 | 3.0 | 69% | 13% | 3% | 1% | 5 | 10194 |
| Slow forgetter (quick learner) | 5.0 | 4.4 | 93% | 8% | 2% | 0% | 5 | 15258 |
| Fast forgetter (slow learner) | 5.0 | 4.7 | 100% | 6% | 2% | 0% | 5 | 13641 |
| Guesser | 5.0 | 4.5 | 98% | 5% | 1% | 0% | 5 | 12891 |

## How accurate "strength" is

Every morning, every started skill: what the model says against the hidden memory, all learners together.

### Curve A (exponential)

Average gap between strength and true recall: 16 points out of 100. Average bias: -7 points (positive means the app is optimistic).
Mastered skills: average true recall 87%; on 4% of learner-days a "Mastered" skill was more likely forgotten than remembered.

| App says (0 to 100) | Strength: share of samples | true recall | Predicted recall at a due review: share | right first time |
| --- | --- | --- | --- | --- |
| 0 to 20 | 14% | 14% | 30% | 57% |
| 20 to 40 | 9% | 42% | 16% | 69% |
| 40 to 60 | 11% | 59% | 25% | 74% |
| 60 to 80 | 30% | 79% | 28% | 81% |
| 80 to 100 | 36% | 92% | 0% | - |

### Curve B (long tail)

Average gap between strength and true recall: 15 points out of 100. Average bias: -7 points (positive means the app is optimistic).
Mastered skills: average true recall 85%; on 7% of learner-days a "Mastered" skill was more likely forgotten than remembered.

| App says (0 to 100) | Strength: share of samples | true recall | Predicted recall at a due review: share | right first time |
| --- | --- | --- | --- | --- |
| 0 to 20 | 12% | 24% | 25% | 62% |
| 20 to 40 | 9% | 45% | 17% | 69% |
| 40 to 60 | 11% | 58% | 28% | 74% |
| 60 to 80 | 30% | 78% | 30% | 81% |
| 80 to 100 | 37% | 92% | 0% | - |

## Trials of other numbers and rules

Each row changes one number or rule in memory only (the files on disk are untouched). Learners: keen, regular, slow, two of each.

### Curve A (exponential)

| Trial | Mastered by day 28 | at the end | Days to master (median) | True recall 30 days later | Due right first time | Backlog from week 5 | Questions per mix | Practice days per week | Goal weeks met |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Current numbers | 2 | 22 | 21 | 53% | 67% | 65% | 11.4 | 4.0 | 92% |
| Warm-ups ask two questions when that could master the skill (rule change in review.ts) | 4 | 23 | 18 | 49% | 65% | 63% | 11.7 | 4.1 | 98% |
| Due at a third of the half-life (now a half) | 3 | 24 | 18 | 48% | 67% | 69% | 11.4 | 4.0 | 88% |
| Due at three quarters of the half-life | 1 | 20 | 28 | 62% | 66% | 70% | 11.6 | 4.1 | 98% |
| First half-life 1 day (now 2) | 2 | 21 | 24 | 55% | 65% | 83% | 11.6 | 4.1 | 94% |
| First half-life 3 days | 2 | 21 | 23 | 53% | 64% | 70% | 11.6 | 4.1 | 98% |
| Mastered at half-life 8 (now 16) | 5 | 28 | 14 | 32% | 66% | 81% | 11.7 | 4.0 | 92% |
| Mastered at half-life 32 | 0 | 14 | 37 | 70% | 64% | 72% | 11.5 | 4.0 | 98% |
| Mix of 7 minutes (now 5) | 2 | 15 | 21 | 48% | 65% | 36% | 15.2 | 4.1 | 95% |
| Confirming sitting needs 0.85 (now 0.9) | 2 | 22 | 21 | 52% | 67% | 65% | 11.4 | 4.0 | 92% |

### Curve B (long tail)

| Trial | Mastered by day 28 | at the end | Days to master (median) | True recall 30 days later | Due right first time | Backlog from week 5 | Questions per mix | Practice days per week | Goal weeks met |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Current numbers | 2 | 23 | 24 | 54% | 68% | 71% | 11.4 | 4.0 | 96% |
| Warm-ups ask two questions when that could master the skill (rule change in review.ts) | 5 | 22 | 19 | 48% | 66% | 72% | 11.9 | 4.1 | 96% |
| Due at a third of the half-life (now a half) | 4 | 30 | 18 | 49% | 71% | 65% | 11.5 | 4.1 | 98% |
| Due at three quarters of the half-life | 1 | 24 | 28 | 60% | 69% | 49% | 11.4 | 4.0 | 92% |
| First half-life 1 day (now 2) | 2 | 20 | 24 | 58% | 66% | 81% | 11.7 | 4.1 | 95% |
| First half-life 3 days | 3 | 24 | 25 | 56% | 65% | 70% | 11.6 | 4.0 | 95% |
| Mastered at half-life 8 (now 16) | 6 | 29 | 13 | 34% | 67% | 78% | 11.8 | 4.1 | 94% |
| Mastered at half-life 32 | 0 | 16 | 40 | 71% | 67% | 62% | 11.4 | 4.1 | 98% |
| Mix of 7 minutes (now 5) | 2 | 25 | 23 | 56% | 68% | 46% | 15.0 | 4.1 | 95% |
| Confirming sitting needs 0.85 (now 0.9) | 2 | 23 | 25 | 53% | 67% | 73% | 11.5 | 4.0 | 96% |

## The fastest the rules allow

A learner who never forgets and is never wrong or slow, curve A. Any delay here comes from the rules and the
five-minute mix, not from the learner.

| Turns up like | Rules | Days to master (median, 9 in 10) | Sessions (median) | by day 14 | by day 28 | at the end |
| --- | --- | --- | --- | --- | --- | --- |
| Diligent daily | As now | 14, 40 | 5 | 1 | 10 | 40 |
| Diligent daily | Warm-ups ask two | 13, 15 | 5 | 7 | 13 | 61 |
| Keen | As now | 17, 39 | 6 | 0 | 1 | 36 |
| Keen | Warm-ups ask two | 12, 19 | 5 | 1 | 12 | 61 |
| Regular | As now | 17, 38 | 7 | 0 | 2 | 12 |
| Regular | Warm-ups ask two | 12, 16 | 5 | 1 | 6 | 55 |

## A bigger course, and waiting when reviews pile up

Curve A. "All lessons" pretends the draft Grade 2 and 3 lessons are reviewed. "Waits" is a learner who takes no
new lesson on a day the mix reports a backlog.

| Case | Lessons done | Skills mastered | Questions per mix | Due right first time | Backlog from week 5 | True recall 30 days later |
| --- | --- | --- | --- | --- | --- | --- |
| keen, live lessons | 37 | 42 | 11.4 | 80% | 42% | 56% |
| keen, all lessons | 40 | 43 | 11.3 | 80% | 43% | 56% |
| regular, live lessons | 25 | 14 | 10.6 | 68% | 64% | 57% |
| regular, all lessons | 25 | 14 | 10.6 | 68% | 64% | 57% |
| daily, takes lessons anyway | 37 | 39 | 11.7 | 81% | 19% | 58% |
| daily, waits | 37 | 38 | 11.7 | 85% | 6% | 59% |
| keen, takes lessons anyway | 37 | 42 | 11.4 | 80% | 42% | 56% |
| keen, waits | 35 | 38 | 11.0 | 80% | 23% | 55% |
