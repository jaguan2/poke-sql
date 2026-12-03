import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fieldMessage, parseFieldSigns } from '../../src/features/safari/field-interactions';
import { parseTerrain } from '../../src/features/safari/world/terrain';
import { zoneById } from '../../src/features/safari/zones';

test('native signs exclude hidden items, malformed positions and unsupported facing conditions', () => {
  const sign = { type: 'sign', x: 4, y: 7, elevation: 3, player_facing_dir: 'BG_EVENT_PLAYER_FACING_UP', script: 'TrainerTips' };
  const signs = parseFieldSigns([sign, { ...sign, type: 'hidden_item' }, { ...sign, x: 99 },
    { ...sign, x: 1.5 }, { ...sign, player_facing_dir: 'BG_EVENT_PLAYER_FACING_DOWN_LEFT' }], 24, 20);
  expect(signs).toHaveLength(1);
  const zone = zoneById('pallet-town');
  expect(fieldMessage(zone, { x: 4, y: 8 }, 'up', signs, true, 3)?.title).toBe('Trainer Tips');
  expect(fieldMessage(zone, { x: 4, y: 8 }, 'down', signs, true, 3)).toBeUndefined();
  expect(fieldMessage(zone, { x: 4, y: 8 }, 'up', signs, true, 7)).toBeUndefined();
  expect(fieldMessage(zone, { x: 4, y: 9 }, 'up', signs, true, 3)).toBeUndefined();
});

test('exported sign coordinates and rendered trainer positions provide facing-only interactions', () => {
  const data = JSON.parse(readFileSync('public/safari/worlds/kanto/pallet-town.world.json', 'utf8'));
  const terrain = parseTerrain(data, 'pallet-town', data.width, data.height);
  expect(fieldMessage(zoneById('pallet-town'), { x: 4, y: 8 }, 'up', terrain.signs!, false)?.title).toBe('Pallet Town sign');
  expect(fieldMessage(zoneById('viridian-city'), { x: 33, y: 27 }, 'up', [], false)?.title).toBe('Youngster');
  expect(fieldMessage(zoneById('viridian-city'), { x: 33, y: 27 }, 'right', [], false)).toBeUndefined();
});
