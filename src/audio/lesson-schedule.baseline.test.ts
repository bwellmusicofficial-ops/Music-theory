/**
 * Grades 2-3 task B4 safety net: every passage in every content file (lessons,
 * glossary, mocks) is performed exactly as before the new expression features
 * reached playback. `lesson-schedule.baseline.json` holds one fingerprint per
 * file, made from the code as it was before B4: the full performance (times,
 * lengths, sounding seconds, velocities, pitches, clicks) at two tempi, with
 * and without a count-in, plus the forced expression timing. To refresh it
 * deliberately after an intended change to existing sound:
 * `UPDATE_AUDIO_BASELINE=1 npx vitest run src/audio/lesson-schedule.baseline.test.ts`.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import type { Passage } from "@/engine/types";
import { performPassage } from "./performance";

const BASELINE = join(process.cwd(), "src/audio/lesson-schedule.baseline.json");
const CONTENT = join(process.cwd(), "content");

function jsonFiles(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return jsonFiles(path);
      return name.endsWith(".json") ? [path] : [];
    });
}

function passagesIn(value: unknown, out: Passage[] = []): Passage[] {
  if (Array.isArray(value)) {
    value.forEach((v) => passagesIn(v, out));
  } else if (value && typeof value === "object") {
    const rec = value as Record<string, unknown>;
    if (Array.isArray(rec.bars) && "clef" in rec && "time" in rec)
      out.push(rec as unknown as Passage);
    else Object.values(rec).forEach((v) => passagesIn(v, out));
  }
  return out;
}

const round = (v: unknown): unknown =>
  typeof v === "number"
    ? Math.round(v * 1e9) / 1e9
    : Array.isArray(v)
      ? v.map(round)
      : v;

function fingerprint(passages: Passage[]): string {
  const hash = createHash("sha1");
  for (const p of passages) {
    for (const [bpm, countIn] of [
      [96, 0],
      [60, 4],
    ] as const) {
      for (const expressionTiming of [undefined, true]) {
        hash.update(
          JSON.stringify(
            round(performPassage(p, bpm, countIn, { expressionTiming })),
          ),
        );
      }
    }
  }
  return hash.digest("hex");
}

const files = jsonFiles(CONTENT).map((path) => ({
  name: relative(process.cwd(), path).split(sep).join("/"),
  json: JSON.parse(readFileSync(path, "utf8")) as unknown,
}));
const current: Record<string, string> = {};
for (const f of files) {
  const passages = passagesIn(f.json);
  if (passages.length > 0) current[f.name] = fingerprint(passages);
}

if (process.env.UPDATE_AUDIO_BASELINE)
  writeFileSync(BASELINE, `${JSON.stringify(current, null, 2)}\n`);

describe("every content passage is performed exactly as before the Grades 2-3 audio work", () => {
  const baseline = JSON.parse(readFileSync(BASELINE, "utf8")) as Record<
    string,
    string
  >;

  // New content files are allowed (they have nothing to stay identical to); a file
  // in the baseline must still exist. Refresh with the env flag when content is retired.
  it("every content file in the baseline still exists and has a passage", () => {
    expect(Object.keys(baseline).filter((n) => !(n in current))).toEqual([]);
  });

  it.each(Object.keys(current).filter((n) => n in baseline).map((n) => [n] as const))("%s", (name) => {
    expect(current[name]).toBe(baseline[name]);
  });
});
