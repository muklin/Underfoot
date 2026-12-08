# Rating a creature

The 2024 rules have no official calculator: the 2024 Dungeon Master's Guide gives no table for building a creature from scratch. This check is built from the 2024 free rules' own monsters (System Reference Document 5.2).

## Run it

```
node tools/creatures.mjs rate <hp> <ac> <attack> <damage>
node tools/creatures.mjs                      rewrite bestiary.md after editing creature-data.mjs
node --test tools/creatures.test.mjs
```

## Typical numbers

Medians across the free rules' monsters. Proficiency is +2 at every row.

| Rating | AC | HP | Attack | Damage per round | Save | Experience |
|---|---|---|---|---|---|---|
| ⅛ | 12 | 9 | +4 | 4 | 11 | 25 |
| ¼ | 12 | 13 | +4 | 6 | 11 | 50 |
| ½ | 12 | 21 | +4 | 7 | 11 | 100 |
| 1 | 13 | 26 | +5 | 10 | 11 | 200 |
| 2 | 13 | 45 | +5 | 14 | 12 | 450 |
| 3 | 15 | 65 | +5 | 21 | 13 | 700 |
| 4 | 15 | 76 | +5 | 27 | 13 | 1100 |

## Method

1. **Defence:** find where HP falls in the table. Move 0.2 of a row for each point of AC above or below that row.
2. **Offence:** same with damage per round, moved 0.2 of a row per point of attack bonus.
3. **Rating:** average the two and take the nearest row.

**Damage per round:** every attack in a Multiattack, plus extra damage riding on a hit, plus damage from touching the creature. Leave out damage that needs a condition (Bloodied, Advantage) or ticks later. A recharge area effect hits 2 targets once in 3 rounds; a single-target one counts once in 3.

## How far to trust it

- On 142 published monsters rated ⅛ to 2: 68% exact, all within one row. The 0.2 was chosen on that same set and damage was read by script, so expect a little worse on new creatures.
- It ignores traits, conditions, flight and resistances. A web that Restrains is stronger than it looks here.
- All 50 new blocks check exactly.
- Ratings 3 and 4 are above the checked set. Only Gargantuan creatures take them: the largest lean high.
- Translated blocks keep the source rating. These check one row off:

| Creature | Stated | Checks |
|---|---|---|
| Earwig | ⅛ | ¼ |
| House Hopper | ¼ | ½ |
| Common Wasp | ½ | 1 |
| Grey House Spider | 1 | 2 |
| Spiderling Hatch | ½ | ¼ |
| Banded Tunnelweb | ½ | ¼ |

Treat Grey House Spider as the sharp one: poison and a web at rating 1.
