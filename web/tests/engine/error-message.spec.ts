import { test, expect } from '@playwright/test';
import { errorMessage } from '../../src/shared/error-message';

test('unknown failures produce visible text while preserving useful diagnostics', () => {
  expect(errorMessage(new Error('no such table: pokemon'), 'Query failed.')).toBe('no such table: pokemon');
  expect(errorMessage('Storage unavailable', 'Save failed.')).toBe('Storage unavailable');
  for (const cause of [undefined, null, 0, {}, '', '  ', new Error('')]) {
    expect(errorMessage(cause, 'Query failed.')).toBe('Query failed.');
  }
});
