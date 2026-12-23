import {readableMath} from '../readableMath';

test('translates common inline and display math while preserving code', () => {
  expect(readableMath('Solve \\(x^2 \\leq \\pi\\)')).toBe('Solve x² ≤ π');
  expect(readableMath('$$\\frac{a}{b} + \\sqrt{c}$$')).toBe('\n(a)/(b) + √(c)\n');
  expect(readableMath('`$x^2$`')).toBe('`$x^2$`');
  expect(readableMath('$2^20$')).toBe('2^20');
});
