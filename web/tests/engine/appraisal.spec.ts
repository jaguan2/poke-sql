import { test, expect } from '@playwright/test';
import { appraisal, validIVs } from '../../src/shared/pokemon/ivs';
import { individualValues, backfillIVs } from '../../src/features/pc/individual-values';
import { createCollection, deposit } from '../../src/features/pc/model';
import { addTrainingXp, evolveCapture } from '../../src/features/pc/progression';
import { isCollection } from '../../src/features/pc/validation';
import { collectionRows } from '../../src/features/pc/collection-sql';
import type { CaptureReceipt } from '../../src/features/pc/types';

const at = '2026-01-01T00:00:00.000Z';
const receipt: CaptureReceipt = {
  id:'a', pokemon:{ id:1, name:'Bulbasaur', generationId:1, type1:'grass', type2:'poison', heightM:0.7, weightKg:6.9 },
  source:'random', sources:['random'], firstRecordedAt:at, caughtAt:at, attempts:1, ball:'poke-ball', location:null, sql:null, level:15,
};

test('six bounded stats with distinct rolls and exact appraisal thresholds', () => {
  expect(validIVs([0,1,2,3,4,31])).toBe(true);
  for (const n of [32, -1, 1.2, '1', null]) expect(validIVs([n,0,0,0,0,0])).toBe(false);
  expect(validIVs(Array(6))).toBe(false);
  expect(appraisal([31,31,31,31,31,31])).toEqual({total:186, stars:3, perfect:true, percentage:100});
  expect(appraisal([31,31,30,0,0,0]).stars).toBe(0);
  expect(appraisal([31,31,31,0,0,0]).stars).toBe(1);
  expect(appraisal([31,31,31,28,0,0]).stars).toBe(2);
  expect(appraisal([31,31,31,31,25,0]).stars).toBe(3);
  const gift = { ...receipt, source: 'gift' as const };
  expect(individualValues(gift, 'same')).toEqual(individualValues({ ...gift, firstRecordedAt: '2026-02-01T00:00:00.000Z' }, 'same'));
  expect(individualValues(gift, 'same')).not.toEqual(individualValues(gift, 'another'));
  expect(individualValues(receipt)).not.toEqual(individualValues({...receipt,id:'b'}));
  expect(individualValues(receipt)).toEqual(individualValues({...receipt,shiny:true}));
});

test('reward guarantees and mixed old/new records survive leveling and evolution', () => {
  for (let i=0;i<100;i++) {
    const c = {...receipt,id:String(i)};
    expect(Math.min(...individualValues({...c,activity:{kind:'oak',version:1,partyIds:[]}}))).toBeGreaterThanOrEqual(20);
    expect(Math.min(...individualValues({...c,source:'safari',location:'Verdant Forest'}))).toBeGreaterThanOrEqual(5);
    expect(individualValues({...c,source:'daily'}).filter(n => n===31).length).toBeGreaterThanOrEqual(2);
    expect(individualValues({...c,pokemon:{...c.pokemon,id:150}}).filter(n => n===31).length).toBeGreaterThanOrEqual(3);
  }
  const pc = deposit(createCollection(), [receipt,{...receipt,id:'b',ivs:[0,1,2,3,4,5]}]);
  const old = structuredClone(pc);
  delete old.captures[0].ivs;
  const upgraded = backfillIVs(old);
  expect(upgraded).toEqual(pc);
  expect(backfillIVs(upgraded)).toBe(upgraded);
  const evolved = evolveCapture(addTrainingXp(upgraded.captures[0],100),at);
  expect(evolved.ivs).toEqual(pc.captures[0].ivs);
  expect(collectionRows({...pc,captures:[evolved]})[0].slice(1,5)).toEqual([2,'Ivysaur',null,16]);
  expect(isCollection({...pc,captures:[{...evolved,ivs:[1]}]})).toBe(false);
});
