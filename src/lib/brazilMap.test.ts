import { describe, expect, it } from 'vitest';
import states from '../data/brazilStates.json';

describe('static Brazil state map', () => {
  it('includes all 27 federative units as closed SVG polygons', () => {
    expect(states).toHaveLength(27);
    expect(new Set(states.map((state) => state.uf)).size).toBe(27);
    states.forEach((state) => {
      expect(state.path).toMatch(/^M.+Z$/);
    });
  });
});
