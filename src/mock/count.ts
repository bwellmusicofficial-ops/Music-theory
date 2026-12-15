// Question counts of a mock config. Kept apart from schema.ts so the mock test page can count questions without
// downloading zod and the lesson schema (docs/architecture.md, Performance budget). schema.ts re-exports these.
import type { MockConfig, MockItem } from './schema';

/** Number of questions an item adds to a paper. */
export function itemQuestionCount(item: MockItem): number {
  return item.kind === 'generated' ? item.count : (item.draw ?? item.bank.length);
}

/** Number of questions in a paper built from this config. */
export function configQuestionCount(config: MockConfig): number {
  return config.sections.reduce((n, s) => n + s.items.reduce((m, i) => m + itemQuestionCount(i), 0), 0);
}
