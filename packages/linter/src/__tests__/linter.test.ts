import { LINTER_VERSION } from '../index';

describe('@feedguard/linter', () => {
  it('exports a version', () => {
    expect(LINTER_VERSION).toBe('0.1.0');
  });
});
