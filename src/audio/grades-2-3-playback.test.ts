/**
 * What playPassage schedules for the Grades 2-3 signs (task B4): dynamic
 * accents, the strong accent, staccatissimo, semi-staccato, the new tempo
 * changes, 8va and volta playing order. As in expression-playback.test.ts,
 * every expected number is worked out by hand in the comments, not copied from
 * the code under test. At 120 beats a minute a crotchet is 0.5 s; a plain
 * full-length crotchet sounds 0.47 s (the small release gap of 0.03 s).
 */
import { describe, expect, it, vi } from "vitest";
import type { Articulation, Passage } from "@/engine/types";
import { performPassage } from "./performance";
import { record } from "./test-schedule";
import {
  A4,
  B4,
  C4,
  C5,
  D4,
  E4,
  F4,
  G4,
  HZ,
  at,
  bar,
  dur,
  fourCrotchets,
  note,
  passageOf,
} from "./test-build";

vi.mock("tone", async () =>
  (await import("./test-tone-mock")).toneMockFactory(),
);

const art = (...a: Articulation[]) => ({ art: a as never });
const near = (actual: number[], expected: number[], digits = 5) => {
  expect(actual).toHaveLength(expected.length);
  expected.forEach((e, i) =>
    expect(actual[i], `item ${i}`).toBeCloseTo(e, digits),
  );
};

describe("dynamic accents: sf, sfz, fp", () => {
  // The loudest note decides the passage's mf velocity so that nothing exceeds 1:
  // mf velocity = 10^(-loudest dB / 20), a note's velocity = mf velocity * 10^(dB / 20).
  for (const kind of ["sf", "sfz"] as const) {
    it(`${kind}: that note is +8 dB, the level then carries on unchanged`, async () => {
      // Loudest +8 dB, so mf velocity = 10^(-8/20) = 0.398107; the forced note reaches 1.
      const passage = passageOf([fourCrotchets()], {
        dynamicAccents: [{ at: at(0, 1), kind }],
      });
      const r = await record(passage, { bpm: 120 });
      near(
        r.notes.map((n) => n.velocity),
        [0.398107, 1, 0.398107, 0.398107],
      );
      // Dynamic accents change loudness only: no articulation, so every note keeps the full 0.47 s.
      near(
        r.notes.map((n) => n.duration),
        [0.47, 0.47, 0.47, 0.47],
      );
    });
  }

  it("sf inside a quiet passage is +8 dB above p, not above mf", async () => {
    // p = -10 dB, sf on event 2 = -2 dB. Loudest is 0 dB (the unmarked notes before p do not exist: p is first),
    // so loudest = -2 is below mf and mf velocity stays 0.8. Velocities 0.8 * 10^(dB/20):
    // p 0.252982, sf (-2 dB) 0.635463.
    const passage = passageOf([fourCrotchets()], {
      dynamics: [{ at: at(0, 0), level: "p" }],
      dynamicAccents: [{ at: at(0, 2), kind: "sf" }],
    });
    const r = await record(passage, { bpm: 120 });
    near(
      r.notes.map((n) => n.velocity),
      [0.252982, 0.252982, 0.635463, 0.252982],
    );
  });

  it("fp: that note at f (+4 dB), then p (-10 dB) from the next note until the next dynamic", async () => {
    // Loudest +4 dB, so mf velocity = 10^(-4/20) = 0.630957. f note = 1; p notes = 0.630957 * 10^(-10/20) = 0.199526.
    // A later dynamic ends the p: mf on event 0 of bar 1 gives 0.630957.
    const passage = passageOf([fourCrotchets(), fourCrotchets()], {
      dynamicAccents: [{ at: at(0, 0), kind: "fp" }],
      dynamics: [{ at: at(1, 0), level: "mf" }],
    });
    const r = await record(passage, { bpm: 120 });
    near(
      r.notes.map((n) => n.velocity),
      [1, 0.199526, 0.199526, 0.199526, 0.630957, 0.630957, 0.630957, 0.630957],
    );
  });
});

describe("strong accent (marcato)", () => {
  it("is +8 dB on that note, louder than an ordinary accent (+5 dB), and changes no length", async () => {
    // Bar 0: accent on event 1. Bar 1: marcato on event 1. Loudest +8 dB, mf velocity 0.398107.
    // accent: 0.398107 * 10^(5/20) = 0.707946; marcato: 1. Any marking makes plain notes 85%: 0.425 s,
    // and neither accent nor marcato changes the length of its own note.
    const passage = passageOf([
      bar([
        note(C4, dur("crotchet")),
        note(D4, dur("crotchet"), art("accent")),
        note(E4),
        note(F4),
      ]),
      bar([
        note(C4),
        note(D4, dur("crotchet"), art("marcato")),
        note(E4),
        note(F4),
      ]),
    ]);
    const r = await record(passage, { bpm: 120 });
    near(
      r.notes.map((n) => n.velocity),
      [0.398107, 0.707946, 0.398107, 0.398107, 0.398107, 1, 0.398107, 0.398107],
    );
    near(
      r.notes.map((n) => n.duration),
      Array(8).fill(0.425),
    );
  });
});

describe("staccatissimo and semi-staccato", () => {
  it("staccatissimo is 25% of the written length: 0.125 s of a crotchet (staccato is 0.2 s, plain 0.425 s)", async () => {
    const passage = passageOf([
      bar([
        note(C4, dur("crotchet"), art("staccatissimo")),
        note(D4, dur("crotchet"), art("staccato")),
        note(E4),
        note(F4),
      ]),
    ]);
    const r = await record(passage, { bpm: 120 });
    near(
      r.notes.map((n) => n.duration),
      [0.125, 0.2, 0.425, 0.425],
    );
    near(
      r.notes.map((n) => n.time),
      [0, 0.5, 1, 1.5],
    );
  });

  it("staccatissimo keeps the 60 ms floor: a quaver at 240 is 0.125 s, a quarter is 0.03125 s, so 0.06 s", async () => {
    const passage = passageOf([
      bar([
        ...[C4, D4, E4, F4].map((p) =>
          note(p, dur("quaver"), art("staccatissimo")),
        ),
        ...[G4, A4, B4, C5].map((p) => note(p, dur("quaver"))),
      ]),
    ]);
    const r = await record(passage, { bpm: 240 });
    near(
      r.notes.slice(0, 4).map((n) => n.duration),
      [0.06, 0.06, 0.06, 0.06],
    );
    near(
      r.notes.slice(4).map((n) => n.duration),
      [0.10625, 0.10625, 0.10625, 0.10625],
    );
  });

  it("semi-staccato (staccato with tenuto) is 65% of the written length: 0.325 s of a crotchet", async () => {
    const passage = passageOf([
      bar([
        note(C4, dur("crotchet"), art("staccato", "tenuto")),
        note(D4),
        note(E4),
        note(F4),
      ]),
    ]);
    const r = await record(passage, { bpm: 120 });
    near(
      r.notes.map((n) => n.duration),
      [0.325, 0.425, 0.425, 0.425],
    );
  });

  it("semi-staccato (staccato notes under one slur): each note 0.325 s, no overlap; the note after is plain", async () => {
    const passage = passageOf(
      [
        bar([
          note(C4, dur("crotchet"), art("staccato")),
          note(D4, dur("crotchet"), art("staccato")),
          note(E4, dur("crotchet"), art("staccato")),
          note(F4),
        ]),
      ],
      { slurs: [{ from: at(0, 0), to: at(0, 2) }] },
    );
    const r = await record(passage, { bpm: 120 });
    near(
      r.notes.map((n) => n.duration),
      [0.325, 0.325, 0.325, 0.425],
    );
  });

  it("a slur that only ends on a staccato note stays legato (a phrase ending), not semi-staccato", async () => {
    const passage = passageOf(
      [
        bar([
          note(C4),
          note(D4),
          note(E4, dur("crotchet"), art("staccato")),
          note(F4),
        ]),
      ],
      { slurs: [{ from: at(0, 0), to: at(0, 2) }] },
    );
    const r = await record(passage, { bpm: 120 });
    // slurred notes 0.5 + 0.02 overlap; the last of the slur is staccato 0.2 s; F is plain 0.425 s.
    near(
      r.notes.map((n) => n.duration),
      [0.52, 0.52, 0.2, 0.425],
    );
  });
});

describe("tempo changes: riten., allargando, più mosso, meno mosso", () => {
  const starts = (r: { notes: { time: number }[] }) =>
    r.notes.map((n) => n.time);

  it("riten.: x0.8 at once at its note (120 to 96), and it holds: a crotchet is then 0.625 s", async () => {
    const passage = passageOf(
      [fourCrotchets(), fourCrotchets({}, [G4, A4, B4, C5])],
      {
        tempoChanges: [{ at: at(0, 2), kind: "riten" }],
      },
    );
    const r = await record(passage, { bpm: 120 });
    // Notes 0 and 1 at 0 and 0.5; from event 2 every crotchet is 0.625 s (sounding 0.595 s).
    near(starts(r), [0, 0.5, 1, 1.625, 2.25, 2.875, 3.5, 4.125]);
    near(
      r.notes.map((n) => n.duration),
      [0.47, 0.47, ...Array(6).fill(0.595)],
    );
  });

  it("meno mosso (x0.8) and più mosso (x1.2): crotchets 0.625 s and 0.416667 s; a tempo goes back to 0.5 s", async () => {
    const meno = passageOf(
      [fourCrotchets(), fourCrotchets({}, [G4, A4, B4, C5])],
      {
        tempoChanges: [
          { at: at(0, 2), kind: "meno-mosso" },
          { at: at(1, 0), kind: "a-tempo" },
        ],
      },
    );
    const rm = await record(meno, { bpm: 120 });
    // Events 2 and 3 are 0.625 s each: 1.0, 1.625, then a tempo at 2.25 and 0.5 s steps.
    near(starts(rm), [0, 0.5, 1, 1.625, 2.25, 2.75, 3.25, 3.75]);

    const piu = passageOf(
      [fourCrotchets(), fourCrotchets({}, [G4, A4, B4, C5])],
      {
        tempoChanges: [
          { at: at(0, 2), kind: "piu-mosso" },
          { at: at(1, 0), kind: "a-tempo" },
        ],
      },
    );
    const rp = await record(piu, { bpm: 120 });
    // 120 x 1.2 = 144: crotchet 60/144 = 0.416667 s. 1.0, 1.416667, then a tempo at 1.833333.
    near(
      starts(rp),
      [0, 0.5, 1, 1.416667, 1.833333, 2.333333, 2.833333, 3.333333],
    );
  });

  it("changes stack: meno mosso then riten. is 120 x 0.8 x 0.8 = 76.8, a crotchet of 0.78125 s", async () => {
    const passage = passageOf(
      [fourCrotchets(), fourCrotchets({}, [G4, A4, B4, C5])],
      {
        tempoChanges: [
          { at: at(0, 1), kind: "meno-mosso" },
          { at: at(0, 2), kind: "riten" },
        ],
      },
    );
    const r = await record(passage, { bpm: 120 });
    // 0 | 0.5 (meno: 0.625 s) | 1.125 (riten: 0.78125 s) | 1.90625 | 2.6875 | 3.46875 ...
    near(starts(r).slice(0, 6), [0, 0.5, 1.125, 1.90625, 2.6875, 3.46875]);
  });

  it("allargando: gradually to x0.7 (84) over its notes; each note is longer than the one before; louder by up to 2 dB", async () => {
    // Linear in beats from 120 to 84 over 4 beats: time to beat b = -(60*4/36) ln((120 - 9b)/120):
    // 0, 0.519744, 1.083460, 1.699282, 2.377833. Bar 1 is a tempo (120) and starts there.
    const passage = passageOf(
      [fourCrotchets(), fourCrotchets({}, [G4, A4, B4, C5])],
      {
        tempoChanges: [
          { kind: "allargando", from: at(0, 0), to: at(0, 3) },
          { kind: "a-tempo", at: at(1, 0) },
        ],
      },
    );
    const r = await record(passage, { bpm: 120 });
    const t = [0, 0.519744, 1.08346, 1.699282, 2.377833];
    near(starts(r).slice(0, 5), t);
    for (let i = 0; i < 4; i++)
      expect(r.notes[i]!.duration).toBeCloseTo(t[i + 1]! - t[i]! - 0.03, 5);
    near(starts(r).slice(5), [2.877833, 3.377833, 3.877833]);
    // Louder as it broadens: velocities rise through the span (broadening adds 0, 0.5, 1, 1.5 dB at the note onsets).
    const v = r.notes.slice(0, 4).map((n) => n.velocity);
    expect(v[0]).toBeLessThan(v[1]!);
    expect(v[1]).toBeLessThan(v[2]!);
    expect(v[2]).toBeLessThan(v[3]!);
    expect(r.notes[4]!.velocity).toBeLessThan(v[3]!);
  });
});

describe("8va: notes sound an octave above where they are written", () => {
  it("bar 1 under 8va sounds an octave higher; bar 0 is unchanged", async () => {
    const passage = passageOf([fourCrotchets(), fourCrotchets()], {
      ottava: [{ kind: "8va", from: at(1, 0), to: at(1, 3) }],
    });
    const r = await record(passage, { bpm: 120 });
    near(
      r.notes.map((n) => n.hz),
      [
        HZ.C4,
        HZ.D4,
        HZ.E4,
        HZ.F4,
        ...[HZ.C4, HZ.D4, HZ.E4, HZ.F4].map((h) => h * 2),
      ],
      2,
    );
    // Only the pitch moves: times and lengths are those of an ordinary passage.
    near(
      r.notes.map((n) => n.time),
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
    );
  });

  it("only the notes between from and to move, accidentals keep their spelling, and chords move together", async () => {
    const cs4 = { letter: "C", accidental: 1, octave: 4 } as const;
    const passage = passageOf(
      [bar([note(C4), note([cs4, E4]), note(G4), note(A4)])],
      { ottava: [{ kind: "8va", from: at(0, 1), to: at(0, 2) }] },
    );
    const perf = performPassage(passage, 120);
    const pitches = perf.events.map((e) =>
      e.attacks.map(
        (a) => `${a.pitch.letter}${a.pitch.accidental}${a.pitch.octave}`,
      ),
    );
    expect(pitches).toEqual([["C04"], ["C15", "E05"], ["G05"], ["A04"]]);
    // The midi number and frequency agree with the sounding pitch.
    expect(perf.events[1]!.attacks[0]!.midi).toBe(73);
    expect(perf.events[2]!.attacks[0]!.frequency).toBeCloseTo(HZ.G4 * 2, 3);
  });

  it("a tie inside the 8va span is still one note of the full length", async () => {
    const passage = passageOf(
      [bar([note(C4, dur("minim"), { tie: true }), note(C4, dur("minim"))])],
      { ottava: [{ kind: "8va", from: at(0, 0), to: at(0, 1) }] },
    );
    const r = await record(passage, { bpm: 120 });
    expect(r.notes).toHaveLength(1);
    expect(r.notes[0]!.hz).toBeCloseTo(HZ.C4 * 2, 3);
    expect(r.notes[0]!.duration).toBeCloseTo(2 - 0.03, 5);
  });
});

describe("volta brackets: first- and second-time bars", () => {
  // |: A | B (1.) :| C (2.) |  plays A B A C. Each bar is a semibreve (2 s at 120).
  const voltaPassage = (): Passage => ({
    ...passageOf(
      [
        bar([note(C4, dur("semibreve"))], { repeatStart: true }),
        bar([note(D4, dur("semibreve"))], { end: "repeat-end" }),
        bar([note(E4, dur("semibreve"))]),
      ],
      {
        voltas: [
          { fromBar: 1, toBar: 1, endings: [1] },
          { fromBar: 2, toBar: 2, endings: [2], open: true },
        ],
      },
    ),
  });

  it("plays A B A C, and the cursor reports the written bars, jumping back and then forward", async () => {
    const r = await record(voltaPassage(), { bpm: 120 });
    near(
      r.notes.map((n) => n.hz),
      [HZ.C4, HZ.D4, HZ.C4, HZ.E4],
      2,
    );
    near(
      r.notes.map((n) => n.time),
      [0, 2, 4, 6],
    );
    near(
      r.notes.map((n) => n.duration),
      [1.97, 1.97, 1.97, 1.97],
    );
    expect(r.cursor.map((c) => `${c.bar}.${c.event}@${c.time}`)).toEqual([
      "0.0@0",
      "1.0@2",
      "0.0@4",
      "2.0@6",
    ]);
    expect(r.doneResolved).toBe(true);
  });

  it("three endings play A B A C A D", async () => {
    const passage: Passage = passageOf(
      [
        bar([note(C4, dur("semibreve"))], { repeatStart: true }),
        bar([note(D4, dur("semibreve"))], { end: "repeat-end" }),
        bar([note(E4, dur("semibreve"))], { end: "repeat-end" }),
        bar([note(F4, dur("semibreve"))]),
      ],
      {
        voltas: [
          { fromBar: 1, toBar: 1, endings: [1] },
          { fromBar: 2, toBar: 2, endings: [2] },
          { fromBar: 3, toBar: 3, endings: [3], open: true },
        ],
      },
    );
    const r = await record(passage, { bpm: 120 });
    near(
      r.notes.map((n) => n.hz),
      [HZ.C4, HZ.D4, HZ.C4, HZ.E4, HZ.C4, HZ.F4],
      2,
    );
    expect(r.cursor.map((c) => `${c.bar}`)).toEqual([
      "0",
      "1",
      "0",
      "2",
      "0",
      "3",
    ]);
  });
});

describe("a passage with only new fields is performed with expression timing", () => {
  it("multi-bar rests change nothing about timing: silent bars are heard as silent bars", async () => {
    const rest = bar([{ kind: "rest", duration: dur("semibreve") }]);
    const passage = passageOf([rest, rest, bar([note(C4, dur("semibreve"))])], {
      multiBarRests: [{ bar: 0, count: 2 }],
    });
    const r = await record(passage, { bpm: 120 });
    near(
      r.notes.map((n) => n.time),
      [4],
    );
  });
});
