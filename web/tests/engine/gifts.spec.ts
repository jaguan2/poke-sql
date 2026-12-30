import { expect, test } from '@playwright/test';
import { applyCollectionCommand, createCollection } from "../../src/features/pc/model";
import { isCollection } from "../../src/features/pc/validation";
import { parseCatalog } from "../../src/shared/gift-catalog";
import { gifts, available } from '../../src/features/profiles/gifts';

test('gift IDs stay unique and timed gifts close at the UTC boundary', () => {
  expect(new Set(gifts.map(g => g.id)).size).toBe(gifts.length);
  for (const gift of gifts) {
    expect(gift.id).toMatch(/^[a-z0-9-]+$/);
    for (const day of [gift.starts, gift.ends]) {
      if (day !== undefined) expect(new Date(day).toISOString().slice(0, 10)).toBe(day);
    }
    if (gift.starts && gift.ends) expect(gift.starts < gift.ends).toBe(true);
  }
  const gift = { id: 'event', title: 'Explorer', message: 'Welcome', starts: '2028-02-29', ends: '2028-03-02' };
  expect(available(gift, '2028-02-28')).toBe(false);
  expect(available(gift, '2028-02-29')).toBe(true);
  expect(available(gift, '2028-03-01')).toBe(true);
  expect(available(gift, '2028-03-02')).toBe(false);
});

const delivery = { id: "festival", title: "Festival", message: "Enjoy!", starts: "", ends: "",
  items: { rare: 1, small: 0 }, pokemon: { profile: { id: 25, name: "Pikachu", type1: "electric", type2: null,
    generationId: 1, heightM: 0.4, weightKg: 6 }, level: 99, shiny: true } };

test("bundle and item-only claims are atomic and idempotent", () => {
  const claim = { type: "claim-gift" as const, gift: delivery };
  const saved = applyCollectionCommand(createCollection(), claim);
  expect(isCollection(saved)).toBe(true);
  expect(saved.captures).toHaveLength(1);
  expect(saved.captures[0]).toMatchObject({ source: "gift", sources: [], attempts: 0, shiny: true, sql: null });
  expect(applyCollectionCommand(saved, claim)).toBe(saved);
  const candy = { type: "use-candy" as const, item: "rare" as const, id: saved.captures[0].id };
  const spent = applyCollectionCommand(saved, candy);
  expect(spent.giftItems?.rare).toBe(0);
  expect(applyCollectionCommand(spent, claim)).toBe(spent);
  const extra = { ...claim, gift: { ...delivery, id: "extra", pokemon: null } };
  const more = applyCollectionCommand(spent, extra);
  expect(more.captures).toHaveLength(1);
  expect(applyCollectionCommand(more, extra)).toBe(more);
  expect(() => applyCollectionCommand(more, candy)).toThrow();
  expect(more.giftItems?.rare).toBe(1);
});

test("invalid catalogs, unavailable shinies and expired claims fail closed", () => {
  const parse = (gifts: unknown[]) => parseCatalog(JSON.stringify({ revision: 2, gifts }));
  expect(() => parse([delivery, delivery])).toThrow();
  expect(() => parse([{ ...delivery, starts: "2027-02-29" }])).toThrow();
  expect(() => parse([{ ...delivery, items: { rare: -1, small: 0 } }])).toThrow();
  expect(() => parse([{ ...delivery, pokemon: { ...delivery.pokemon, profile: { ...delivery.pokemon.profile, id: 1 } } }])).toThrow();
  expect(() => applyCollectionCommand(createCollection(), { type: "claim-gift", gift: { ...delivery, ends: "2000-01-01" } })).toThrow();
});
