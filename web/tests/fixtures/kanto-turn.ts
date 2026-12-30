import { battleActions, maxHp, opponentPlan, type TrainerBattle } from '../../src/features/battle/model';

// Use the same damage, accuracy and warning information visible on the battle screen.
export function chooseTurn(b: TrainerBattle) {
  const p = b.party[b.active], foe = b.opponents[b.opponent], actions = battleActions(b);
  const attacks = (state: TrainerBattle) => battleActions(state).filter(a => a.kind === 'move')
    .sort((a,c) => c.expectedDamage! * c.accuracy! - a.expectedDamage! * a.accuracy!);
  if (!p.hp) {
    const score = (id: string) => {
      const active = b.party.findIndex(m => m.id === id);
      const state = {...b, active};
      return attacks(state)[0].expectedDamage! / Math.max(1, opponentPlan(state).hit);
    };
    return actions.filter(a => a.kind === 'switch').sort((a,c) => score(c.partyId!) - score(a.partyId!))[0];
  }
  const plan = opponentPlan(b), guard = actions.find(a => a.kind === 'guard');
  if (guard && plan.heavy) return guard;
  const potion = actions.find(a => a.kind === 'potion');
  if (potion && p.hp <= plan.hit && p.hp + 20 > plan.hit && maxHp(p) > plan.hit) return potion;
  const best = attacks(b)[0];
  return attacks(b).find(m => m.expectedDamage! >= foe.hp && m.accuracy === 100) ?? best;
}
