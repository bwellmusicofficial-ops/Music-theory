import { describe, expect, it } from 'vitest';
import { createRng } from '@/engine/rng';
import { runBattery } from '../shared/test-kit';
import { termMeaning, paramsSchema } from './index';

runBattery({
  generator: termMeaning as never,
  minDistinct: 8,
  sets: [
    { name: 'defaults', params: {} },
    { name: 'italian tempo words', params: { language: 'it', deck: 'tempo' } },
    { name: 'term for a meaning, two options', params: { direction: 'term', options: 2, grades: ['1', '2', '3'] } },
    { name: 'mixed, all grades', params: { direction: 'mixed', grades: ['start', '1', '2', '3'] } },
  ],
});
describe('smoke', () => {
  it('draws', () => {
    for (let s = 0; s < 3; s++) console.log(JSON.stringify(termMeaning.generate(paramsSchema.parse({language:'it'}), createRng(s), 'uk')));
  });
});
