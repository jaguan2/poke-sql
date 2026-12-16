import { test, expect } from '@playwright/test';
import { readSave, replaceSave } from '../../src/shared/storage/save-recovery';

test('save loading distinguishes missing, supported migration, invalid and unsupported without writing', () => {
  const store = new Map<string, string>();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  } });
  const restore = (v: unknown) => typeof v === 'object' && v !== null && 'version' in v && v.version === 1 ? { version: 2, migrated: true } : null;
  try {
    expect(readSave('game', restore, 2)).toEqual({ status: 'missing' });
    store.set('pokesql:game', '{broken');
    expect(readSave('game', restore, 2)).toEqual({ status: 'invalid', raw: '{broken' });
    const future = '{"version":99,"unknown":"keep"}';
    store.set('pokesql:game', future);
    expect(readSave('game', restore, 2)).toEqual({ status: 'unsupported', raw: future });
    expect(store.size).toBe(1);
    expect(replaceSave('game', { status: 'unsupported', raw: future }, { version: 2 })).toBe(true);
    expect([...store.values()]).toEqual(['{"version":2}', future]);
    store.set('pokesql:game', '{"version":1}');
    expect(readSave('game', restore, 2)).toEqual({ status: 'loaded', value: { version: 2, migrated: true } });
    expect(store.get('pokesql:game')).toBe('{"version":1}');
    expect(replaceSave('game', { status: 'unsupported', raw: future }, { version: 2 })).toBe(false);
    expect(store.get('pokesql:game')).toBe('{"version":1}');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
