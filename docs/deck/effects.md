# Card effects

*Draft, for review.* What each card does in the D&D 5.5e rules. A Boon is an item: **Price** is in Shells (the rules' gold). A Threat names the creatures that take part. Saving throw DC 13, trap damage 2d10 ("Dangerous") or 4d10 ("Deadly").

A **Keep** Boon is played out of a Player's hand to create its item and give it to a character. A **When** card goes off at the moment it names. Source: `tools/card-effects.mjs`; this file is written from it (`node tools/card-effects-doc.mjs`). The Boons are Foundry items (`node tools/foundry-boons.mjs`).

## Boons (items)

| Card | Mark | Item | Price | Effect |
|---|---|---|---|---|
| Spirit's Button | Keep | consumable, common | 50 | Reaction, when you or a creature you can see within 30 feet fails a d20 Test: roll again and use the new roll. |
| Torn Calendar Page | Keep | consumable, common | 50 | Action: read it. The DM tells you what the Household will do next, and when. You and up to 5 allies within 30 feet have Advantage on Initiative for the next Encounter and cannot be Surprised by the Household. |
| Second Shadow | When | consumable, uncommon | 200 | Reaction, when a creature within 30 feet would drop to 0 Hit Points: it drops to 1 Hit Point instead (as Death Ward). |
| Thimble Helm | Keep | equipment, uncommon | 300 | While worn: +1 bonus to Armor Class. Once per Long Rest, when a Critical Hit would hit you, it is a normal hit instead (no action). |
| Moth-wing Cloak | Keep | equipment, uncommon | 300 | While worn: Advantage on Dexterity (Stealth) checks, and in Dim Light or Darkness you can Hide as a Bonus Action. It does nothing in Bright Light. |
| Last Live Match | Keep | consumable, uncommon | 200 | Action: strike it. It burns for 1 minute, shedding Bright Light 30 feet. Creatures of Medium size or smaller that see it within 15 feet make a DC 13 Wisdom save or are Frightened of you for 1 minute (repeat the save at the end of each of their turns). |
| Honey Drop | Keep | consumable, common | 50 | Action: eat it. Regain 2d4 + 2 Hit Points (as Potion of Healing). |
| Soap Charm | Keep | equipment, uncommon | 250 | While carried: you can walk across the surface of any liquid as if it were solid ground (as Water Walk). |
| Static Wool | Keep | consumable, uncommon | 200 | Action: touch a creature within 5 feet. It makes a DC 13 Constitution save or is Stunned until the end of your next turn. |
| Pilot Ember | Keep | equipment, common | 100 | A blue flame no wind or water puts out. Sheds Bright Light 20 feet and Dim Light 20 feet more. You, and creatures within 5 feet, are not affected by extreme cold. |
| Goose Down | When | consumable, common | 50 | Reaction, when a creature within 60 feet falls: up to 5 falling creatures descend 60 feet per round and take no falling damage (as Feather Fall). |
| Clatter Veil | When | consumable, uncommon | 150 | Bonus Action, while the Household is making noise: for 1 hour you and up to 5 allies within 10 feet have Advantage on Dexterity (Stealth) checks and cannot be heard over the din. |
| Pin Bell | When | equipment, uncommon | 300 | While carried: you and allies within 30 feet cannot be Surprised and have Advantage on Initiative against an ambush. |
| Rusted Key | Keep | equipment, uncommon | 400 | Action, once per Long Rest: cast Knock. It also reveals one hidden door or passage within 30 feet. |
| Dandelion Seed | Keep | consumable, uncommon | 150 | Action, outdoors: for 1 minute you have a Fly Speed of 30 feet and fall at 60 feet per round. You end each turn in moving air, and land safely when it ends. |
| Thorn Spear | Keep | weapon, uncommon | 300 | Spear +1, thrown 20/60 feet. Against Beasts it deals 1d6 extra piercing damage, and a Beast it hits makes a DC 13 Wisdom save or is Frightened of you until the end of its next turn. |
| Foil Mirror | When | consumable, uncommon | 200 | Reaction, when a creature makes a ranged attack roll against you or an ally within 5 feet: the roll has Disadvantage, and if it misses the attacker takes 2d6 radiant damage. |
| Bay Leaf Ward | Keep | equipment, uncommon | 300 | While carried: insects and arachnids (flies, ants, wasps, moths, weevils, spiders, centipedes) make a DC 13 Wisdom save to come within 10 feet of you or attack you. On a success they ignore the ward for 24 hours. |
| Lost Earring | Keep | loot, uncommon | 250 | A Gem worth 250 Shells once appraised (DC 15 Intelligence (Investigation) to appraise it truly). Offered to a Village's leaders, it gives Advantage on Charisma (Persuasion) checks with them. |
| Music Box Pin | Keep | consumable, uncommon | 200 | Action: pluck it. Creatures of your choice within 20 feet, up to 5d8 Hit Points in all (lowest first), fall Unconscious for 1 minute (as Sleep). A sleeper that is already asleep stays asleep for 8 hours. |
| Clockwork Knight | Keep | equipment, rare | 2000 | Action, once per Long Rest: wind it. A Clockwork Knight (Animated Armor statistics) fights beside you for 1 minute on your Initiative, then runs down. |
| Bubble Pearl | When | consumable, common | 100 | Reaction, when a creature within 30 feet goes under water: it breathes water for 1 hour and can speak, inside a bubble of air (as Water Breathing). |
| Stamp of Passage | Keep | equipment, uncommon | 250 | While carried: Advantage on Charisma checks to pass guards, toll keepers and gatekeepers. Once per Long Rest, when a guard bars the way, it makes a DC 13 Wisdom save or lets you and your party pass. |
| Mother Thread | Keep | equipment, uncommon | 400 | A silk thread 60 feet long (as Rope of Climbing). Bonus Action: command it to knot, unknot, coil, or move 10 feet toward a point you can see. |
| Odd Sock | Keep | equipment, uncommon | 300 | A pouch for up to 10 Tiny objects. While you carry it, what is inside cannot be found by sight, touch or magic (as Nondetection). |
| Glass Bauble | Keep | equipment, rare | 3000 | Action, once per Long Rest: cast Clairvoyance (sight only) into any Room of the House you know. |
| Coal Eye | Keep | equipment, uncommon | 300 | While held: you have Darkvision 120 feet, or 60 feet farther than you already have. |
| Magnet Glove | Keep | equipment, uncommon | 300 | While worn: Climb Speed equal to your Speed on metal surfaces, Advantage on Strength (Athletics) checks to climb or grapple metal, and you cannot be disarmed of a metal object you hold. |
| Quick Bean | Keep | consumable, common | 100 | Action: plant it. A living stalk grows 30 feet straight up in 1 round and can be climbed without a check. It withers after 1 hour. |
| Acorn Horn | Keep | equipment, uncommon | 400 | Action, once per Long Rest: blow it. An Argentine Ant Column arrives within 1 minute and fights as your ally for 1 hour, on your Initiative. |
| Appraiser's Loupe | Keep | equipment, common | 150 | While you look through it you learn the true worth of a Gem and whether it is genuine, with no check. Advantage on Intelligence (Investigation) checks on small objects. |
| Split Seed Packet | Keep | loot, common | 3 | No magic. A twist of paper holding 300 Poppies (3 Shells), heavy for its size. |
| Pocket Watch Map | Keep | loot, uncommon | 0 | A map to a dead watch. Opening the watch takes DC 13 Dexterity (Sleight of Hand) with tinker's tools and yields 2d6 gears of 24 Cogs each. A miss by 5 or more spoils 1d4 gears. |
| Night Speck | Keep | loot, uncommon | 100 | A Gem worth 100 Shells appraised. It sheds Dim Light 10 feet with no flame. |
| Ladybird Hoard | Keep | loot, rare | 50 | A dead winter cluster of ladybirds: 50 Shells of intact shell discs, as heavy as 5 pounds. |
| Needle Blade | Keep | weapon, uncommon | 400 | Rapier +1 (1d8 piercing, Finesse, Vex mastery). |
| Button Shield | Keep | equipment, uncommon | 400 | Shield +1 (+3 Armor Class while held). |
| Wishbone | Keep | consumable, uncommon | 150 | Action: snap it with a willing creature; each rolls a d20 and the higher roll holds the longer half. That creature casts any 1st-level spell once, without components, using its own spellcasting ability (or DC 13). |
| Birthday Candle | Keep | consumable, common | 100 | Action: light it and wish. For 1 hour up to 3 creatures within 30 feet gain Bless (add 1d4 to attack rolls and saving throws), with no Concentration. |
| Sling Band | Keep | equipment, uncommon | 300 | Bonus Action, once per Short Rest: fling yourself, or a willing Medium or smaller creature within 5 feet, up to 60 feet in a straight line. It lands on its feet and takes no damage. |
| Paperclip Hook | Keep | tool, common | 100 | A grappling hook that always finds a ledge within 50 feet. Used with a rope, you have Advantage on Strength (Athletics) checks to climb. |
| Truth Marble | When | equipment, uncommon | 400 | While held: when a creature within 30 feet tells a deliberate lie it believes, the marble clouds. You know it lied, not what is true. Advantage on Wisdom (Insight) checks against lies. |
| Compass Needle | Keep | equipment, uncommon | 250 | Action, once per Long Rest: learn the direction and distance to the nearest safe way out. Advantage on Wisdom (Survival) checks to find your way. |
| Matchbox Refuge | Keep | equipment, rare | 2500 | Action, once per Long Rest: unfold it into a shelter for up to 9 creatures for 8 hours (as Leomund's Tiny Hut). Creatures larger than Small do not notice it. |
| Foil Wings | When | consumable, common | 100 | Reaction, when you jump or fall: for 1 minute you glide, moving 30 feet sideways for each 10 feet you fall. You take no falling damage. |
| Cap Drum | Keep | equipment, uncommon | 300 | Action, once per Long Rest: beat it. You and up to 5 allies within 30 feet who hear it gain 5 Temporary Hit Points and are immune to Frightened for 1 minute. |
| Lemon Pip | When | consumable, common | 50 | Reaction, when you are Poisoned: chew it. The Poisoned condition ends, and you have Advantage on saving throws against poison for 1 hour. |
| Tooth Charm | Keep | equipment, uncommon | 300 | While carried: Advantage on Dexterity (Stealth) checks to avoid being noticed by the Household (humans, not pets). |
| Chalk Stub | Keep | consumable, rare | 1500 | Action: draw a door on a wall, floor or ceiling up to 10 feet thick. A passage 5 feet wide and 8 feet tall opens for 1 hour (as Passwall). |
| Fridge Magnet | Keep | equipment, uncommon | 400 | Action, once per Short Rest: a creature within 30 feet holding a metal weapon makes a DC 13 Strength save or the weapon flies from its grip to land at your feet. |
| Sticking Plaster | Keep | consumable, uncommon | 200 | Action: wrap a wound. The creature regains 4d4 + 4 Hit Points (as Potion of Greater Healing). |
| Snow Globe | Keep | consumable, rare | 1200 | Action: shake it. A 20-foot-radius blizzard fills the area for 1 minute: heavily obscured, difficult terrain, and each creature making a DC 13 Dexterity save or falling Prone (as Sleet Storm). |
| Hairspring | Keep | consumable, rare | 1500 | Bonus Action: wind it tight. You are Hasted for 1 minute, with no Concentration and no lethargy afterwards. |
| Lavender Sachet | Keep | equipment, uncommon | 250 | While carried: Tiny Beasts (moths, mites, fleas, bed bugs) cannot willingly come within 10 feet. Advantage on saving throws against disease. |
| Cracker Whistle | Keep | equipment, common | 100 | Action, once per Short Rest: blow it. Allies within 300 feet hear it, and each can use its Reaction to move up to its Speed toward you. |
| Salt Line | Keep | consumable, common | 50 | Action: pour a line 30 feet long. Slugs, snails and Oozes cannot cross it until it is washed away or 8 hours pass. |
| Glow Splinter | Keep | consumable, common | 25 | Bonus Action: snap it. It sheds cold green Bright Light 30 feet and Dim Light 30 feet more for 8 hours, with no heat. |
| Dewdrop Lens | Keep | equipment, common | 100 | While you look through it you see clearly up to 1 mile, and have Advantage on Wisdom (Perception) checks that rely on sight. |
| Robin Feather | When | consumable, uncommon | 150 | Reaction, when a bird attacks you: it makes a DC 13 Wisdom save or ends its attack and flies off, and does not attack you for 24 hours (as Animal Friendship). |
| Old Photograph | Keep | equipment, uncommon | 250 | Action, once per Long Rest: show it to an elder. The elder tells you one true old secret about the picture (the DM chooses it), and you have Advantage on Charisma checks against that elder for 1 hour. |
| Warm Pebble | When | equipment, common | 75 | While held: you and creatures within 5 feet are not affected by extreme cold. Reaction, once per Long Rest: a freezing creature within 5 feet gains Resistance to cold damage for 1 hour. |
| Ringing Phone | When | consumable, uncommon | 200 | Reaction, when a Household member is about to notice you: it makes a DC 13 Wisdom save or turns away for 1 minute and does not notice you. |
| Power Cut | Keep | consumable, rare | 1200 | Action: every electric lamp and screen in the House goes dark for 1 hour. Humans have Disadvantage on Wisdom (Perception) checks; Folk with their own light or Darkvision are not affected. |
| Ant Debt | When | consumable, uncommon | 150 | Reaction, when ants arrive: each ant creature makes a DC 13 Wisdom save or turns aside, and does not attack you or your allies for 1 hour (as Animal Friendship). |
| Cork Float | When | consumable, common | 75 | Reaction, when water rises: the cork swells into a raft for 6 Medium creatures with a Swim Speed of 20 feet, for 8 hours. Those aboard cannot be swept away. |
| Honest Scales | When | equipment, common | 100 | When you are paid you know at once whether any coin or Gem is false. Advantage on Investigation checks to spot forgeries. |
| Sea Glass | Keep | loot, uncommon | 50 | A Gem worth 50 Shells. Appraisers argue: a DC 15 Charisma (Persuasion) check when selling gets 100 Shells, and a failed check by 5 or more gets 25. |
| Master Gear | Keep | loot, rare | 24 | A whole gear of 240 teeth: 240 Cogs (24 Shells). It cannot be broken or damaged. Every Village wants to borrow it. |

## Threats

| Card | Mark | Kind | Creatures | Effect |
|---|---|---|---|---|
| Needle Jenny | Keep | npc | Bandit Captain | Play it naming a creature. Jenny hunts them and has Advantage on Wisdom (Survival) checks to track them. A DC 15 Charisma (Persuasion) check buys her off. |
| The Whisperer | When | npc | Spy | A Spy hears the plan unless someone makes a DC 13 Wisdom (Perception) check. A rival learns it, and acts with Advantage on Initiative against it. |
| The Hollow | When | creature | Doppelganger | A lone creature makes a DC 13 Wisdom save or is Charmed and walks toward the Hollow. Others can see it go. |
| Snip | When | npc | Bandit | A climber on a rope makes a DC 13 Dexterity save or Snip cuts the rope and they fall (1d6 bludgeoning per 10 feet). |
| The Lampless | When | creature | Scout | Four Scouts with Darkvision 60 feet attack with Advantage against anyone not carrying a light. |
| Brother Wick | When | npc | Cult Fanatic | Brother Wick demands your flame. If refused he casts Burning Hands (DC 13 Dexterity, 3d6 fire, half on a save) and sets what he can alight. |
| The Weevil Baron | When | creature | Noble, Grain Weevil Swarm | The Baron's collectors (two Grain Weevil Swarms and a Noble) take half the food. A DC 14 Charisma (Persuasion) check halves that again. |
| Plughole Current | When | hazard |  | Creatures within 20 feet make a DC 13 Strength save or are pulled 15 feet toward the drain. At the drain a creature is Restrained and takes 2d10 bludgeoning damage a round. A DC 13 Strength (Athletics) check frees it. |
| Lint Fire | When | hazard |  | Fire spreads over the lint, 10 feet more each round. Creatures starting their turn in it take 2d6 fire damage (DC 13 Dexterity, half on a save). The way back is blocked while it burns. |
| Scalding Pipe | When | hazard |  | A creature starting its turn on the pipe takes 2d6 fire damage. A DC 13 Constitution save lets it leave without damage. |
| Moth Grubs | When | creature | Carpet Beetle Grub | Four Carpet Beetle Grubs eat cloth and rope while the party sleeps. A DC 13 Wisdom (Perception) check by the watch spots them; otherwise 1d4 cloth or rope items are ruined. |
| Sergeant Thistle | When | creature | Veteran, Guard | Sergeant Thistle (Veteran) and three Guards close in on whoever is not Hidden (DC 13 Dexterity (Stealth)). |
| The Night Weaver | When | creature | Garden Orb Weaver | A sleeper is wrapped: DC 12 Strength save or Restrained (DC 12 Strength to break free). A watcher spots the spider with a DC 14 Perception check. |
| Gnaw | When | creature | Young Rat | Gnaw demands tribute or a hostage. A DC 15 Charisma (Persuasion) check turns him away; otherwise the fight is deadly. |
| Scattering Gust | When | hazard |  | Creatures in the open make a DC 13 Strength save or are pushed 30 feet in a random direction and fall Prone. Ranged attacks have Disadvantage. |
| Mother Mildew | When | npc | Druid | Mother Mildew (Druid) casts Poison Spray (DC 13 Constitution, 1d12 poison) and Entangle, and remembers who cut her stem. |
| The Grease King | When | creature | Gisborne Cockroach, Noble | A Noble with a court of four Gisborne Cockroaches. The grease fire bursts: DC 13 Dexterity save or 3d6 fire damage (half on a save). |
| Moth Cloud | When | creature | Pantry Moth Cloud | A Pantry Moth Cloud bursts out. Creatures in it make a DC 12 Constitution save or are Blinded until the end of their next turn. |
| Cat on the Hearthrug | When | creature | Cat* | A Cat blocks the way home. A DC 15 Dexterity (Stealth) check slips past; a fight is deadly. Needs a stat block (Panther, Large). |
| Sleeper's Traps | When | hazard |  | The sleeper has laid 1d4 traps. Each is found with a DC 13 Wisdom (Perception) check, otherwise a DC 13 Dexterity save or 2d10 piercing damage. |
| The Rewound | When | creature | Animated Armor, Peg Doll | Two Animated Armors and four Peg Dolls come hunting for your toys. |
| Silt | When | creature | Silverfish | A Silverfish strikes unseen: Advantage on its first attack and 2d6 extra damage against a creature that has not acted. |
| Captain Draught | When | creature | Bandit Captain, Bandit | A Bandit Captain and two Bandits hold the step and ask a toll of 10 Shells a head. A DC 14 Charisma (Persuasion) check halves it. |
| Towel Slide | When | hazard |  | Creatures under the pile make a DC 13 Dexterity save or are Restrained and take 2d6 bludgeoning damage. A DC 13 Strength check frees one. |
| Spin Cycle | When | hazard |  | For 3 rounds, creatures make a DC 13 Strength save at the start of each turn or are moved 10 feet toward the drain and fall Prone. |
| The Sealed Village | When | creature | Guard, Acolyte | Four Guards and an Acolyte wake, take you for thieves and attack. A DC 15 Charisma (Persuasion) check, naming the right century, calms them. |
| The Salt Hermit | When | npc | Scout | The Salt Hermit (Scout) fires poisoned darts: DC 13 Constitution save or Poisoned for 1 hour. He is Hidden until he fires. |
| Homecoming Wheels | When | hazard |  | The wheels roll through a path 20 feet wide: DC 15 Dexterity save or 4d10 bludgeoning damage. The exhaust cloud: DC 13 Constitution save or Poisoned for 1 minute. |
| Sheltering Wren | When | creature | Rifleman | A hungry Rifleman comes in out of the rain. It is deadly: avoid, lure or flee. |
| Bramble | When | npc | Bandit Captain, Garden Slug | Bramble (Bandit Captain) rides a Garden Slug and takes prisoners: DC 13 Dexterity save or Grappled (escape DC 13). |
| Magpie Moll | When | npc | Spy, Thug | Magpie Moll (Spy) and two Thugs demand the Gem. A DC 14 Charisma (Intimidation or Persuasion) check keeps it. |
| The Seed Mouse | When | creature | House Mouse | A House Mouse smells your purse and chases the carrier. A DC 12 Dexterity (Acrobatics) check keeps the Poppies; a fight is dangerous. |
| The Wheel Gang | When | npc | Bandit Captain, Bandit | The Wheel Gang (a Bandit Captain and four Bandits) claims every gear: hand over half, or fight. |
| Glow Sickness | When | hazard |  | After a Long Rest beside the glow, a sleeper makes a DC 12 Constitution save or gains 1 level of Exhaustion and has Disadvantage on Wisdom saves until its next Long Rest. |
| Old Huhu | When | creature | Huhu Beetle | Old Huhu: a Huhu Beetle with double Hit Points comes out to see. |
| Old Seven-Eyes | When | creature | Wolf Spider | Old Seven-Eyes: a Wolf Spider that attacks with Advantage anyone carrying a light. |
| Twitch | Keep | npc | Young Mouse | Play it naming a store. Twitch steals one item from it (Dexterity (Sleight of Hand) +7). |
| Matron Tallow | Keep | npc | Noble | Play it naming an NPC who owes Matron Tallow. They must do one reasonable favour, or win a DC 15 Charisma contest. |
| The Collector | When | npc | Spy, Guard | The Collector (Spy) and two Guards offer double value, then steal. A creature who refuses makes a DC 13 Wisdom save or is Charmed into selling. |
| Lady Lacewing | When | npc | Priest | Lady Lacewing (Priest) casts Cure Wounds (2d8 + 3) and names the price later: a Geas, DC 15 Wisdom save to refuse. |
| Corporal Pinch | When | creature | Earwig | Six Earwigs try to press-gang: DC 12 Strength save or Grappled and carried off. |
| The Tallyman | When | npc | Noble, Guard | The Tallyman (Noble) and two Guards demand payment equal to what was taken, or set watch on the store. |
| The Rust Sisters | When | npc | Scout | The three Rust Sisters (Scouts) strip travellers: DC 13 Strength save or lose one metal item. |
| The Ferryman | When | creature | Specter | The Ferryman: a crossing is safe if the fare is paid, a memory. Otherwise a DC 13 Wisdom save or the creature loses one memory (as Modify Memory). |
| The Slow Duchess | When | creature | Garden Slug, Garden Snail | The Slow Duchess (Garden Slug, double Hit Points) and four Garden Snails claim the path. Slime is difficult terrain: DC 12 Dexterity save or Restrained. |
| Captain Sting | When | creature | Common Wasp | Captain Sting leads four Common Wasps and has Advantage on Wisdom (Survival) to track a face she has seen. |
| The Child | When | event |  | A Child of the Household tries to catch a Folk: DC 13 Dexterity save. A DC 14 Dexterity (Stealth) check hides. A caught creature is Restrained in a jar (DC 15 Strength to escape). |
| The Paper Prophet | Keep | event | Cult Fanatic | Play it on a Village. A false omen spreads: its people have Disadvantage on Wisdom saves against fear, until a DC 15 Wisdom (Insight) check reveals the lie. |
| The Impostor | Keep | npc | Doppelganger | Play it naming a Nook. A Doppelganger wearing a familiar face walks in. A DC 15 Wisdom (Insight) check sees through it. |
| Bath Overflow | When | hazard |  | A flood sweeps low things away: DC 13 Strength save or be moved 30 feet and take 2d6 bludgeoning damage. |
| Lit Hob | When | hazard |  | A ring of blue fire: DC 13 Dexterity save or 3d6 fire damage. A creature ending its turn inside takes 2d6 fire damage. |
| Snap Trap | When | hazard |  | DC 13 Wisdom (Perception) spots the trap. Otherwise a DC 13 Dexterity save or 2d10 bludgeoning damage and Restrained. |
| Glue Board | When | hazard |  | A creature that steps on it is Restrained. A DC 13 Strength check each turn frees it. |
| Sudden Tidy | When | hazard |  | Unattended items within 20 feet are swept away. Creatures make a DC 13 Dexterity save or take 2d6 bludgeoning damage and are moved 30 feet. |
| Tied Bag | When | hazard |  | DC 13 Dexterity save or Restrained inside a knotted bag, then carried out of the House in 1 minute. A DC 15 Strength check, or a cut, frees it. |
| Live Wire | When | hazard |  | DC 13 Constitution save or 2d10 lightning damage (half on a save). |
| Slamming Door | When | hazard |  | DC 13 Dexterity save or 2d6 bludgeoning damage and the party is split by the door. |
| Blue Pellets | When | hazard |  | DC 14 Wisdom (Survival) recognises the poison. Eating it: DC 13 Constitution save or 3d6 poison damage and Poisoned for 1 hour. |
| Robot Sweeper | When | creature | Robot Sweeper* | A round machine patrols the room. Needs a stat block (a Large construct, CR 2, that pushes and crushes). |
| Mite Fever | When | hazard |  | After a Long Rest, a sleeper makes a DC 12 Constitution save or is Poisoned and gains 1 level of Exhaustion until cured. |
| Shelf Collapse | When | hazard |  | The shelf collapses: DC 13 Dexterity save or 4d10 bludgeoning damage and Restrained under the pile (Deadly). |
| Blown Bulb | When | hazard |  | DC 12 Dexterity save or 1d6 piercing damage from glass. The room is in Darkness for 1 hour. |
| Old Grudge | Keep | event |  | Play it on a Village or NPC. Its leaders make a DC 13 Wisdom save or turn hostile to a target you name. Persuasion against them has Disadvantage. |
| Fouled Water | Keep | hazard |  | Play it on a well. Creatures drinking make a DC 12 Constitution save or are Poisoned for 1 hour. The water stays fouled for a day. |
| Strange Cat | When | creature | Cat* | A strange Cat is hungrier: it acts first in the Encounter. Needs a stat block (see Cat on the Hearthrug). |
| Footfall | When | hazard |  | A human is coming. Creatures in the open make a DC 15 Dexterity (Stealth) check or are noticed. The floor booms: DC 12 Strength save within 30 feet or fall Prone. |
| Wrong Turn | When | event |  | The way has changed. A DC 15 Wisdom (Survival) check, or the party is lost: 1 hour passes and the DM picks where it ends. |
| On Your Scent | When | event |  | Something follows. A DC 13 Wisdom (Survival) check loses it; otherwise an Encounter with a creature of the Room begins in 1d4 rounds. |
| Frayed Line | When | hazard |  | DC 13 Dexterity save or fall (1d6 bludgeoning per 10 feet). |
| Painted Shells | When | event |  | A DC 14 Intelligence (Investigation) check spots the fakes. Otherwise 1d4 of every 10 Shells paid are painted card. |
| Sprouting Purse | When | event |  | The Poppies sprout: the purse loses 10 percent of its Poppies each hour until dried (DC 12 Intelligence (Nature), 1 hour). |
| Master Cullet | Keep | npc | Noble | Play it naming a Gem. Master Cullet values it by a d6: 1 worth a quarter, 2 to 5 its worth, 6 double. |
| Seed Glut | When | event |  | Poppies buy half as much for 1 week; sellers want Cogs. |
| Missing Watch | When | event |  | The Household hunts for the watch. Each hour in the Room, a DC 13 Dexterity (Stealth) check or a human finds the Cogs. |
| Tree Wētā | When | creature | Tree Wētā | The branch's owner is home. A Tree Wētā attacks anyone entering. |
| Cave Wētā | When | creature | Cave Wētā | 2d4 Cave Wētā drop from the ceiling: DC 12 Dexterity save or Prone. |
| Ground Wētā | When | creature | Ground Wētā | A Ground Wētā ambushes from the soil unless a DC 13 Wisdom (Perception) check spots it. |
| Chewing Below | When | creature | Huhu Grub | Two Huhu Grubs chew through the floor: DC 13 Dexterity save or fall 10 feet (1d6). |
| Borer Dust | When | hazard | House Borer Grub | DC 13 Wisdom (Perception) notices the dust. In 1d4 rounds the beam gives way: DC 13 Dexterity save or 2d10 bludgeoning damage. |
| Huhu at the Lamp | When | creature | Huhu Beetle | A Huhu Beetle blunders in at the lamp, and attacks whoever carries it. |
| Pūriri Moth | When | creature | Pūriri Moth | A Pūriri Moth beats out the light. Its wingbeats: DC 12 Strength save or pushed 10 feet, and any open flame is doused. |
| Glowworm Threads | When | creature | Glowworm | Glowworm threads hang below the lights: DC 12 Dexterity save or Restrained. |
| Velvet Hunter | When | creature | Velvet Worm | A Velvet Worm spits glue: DC 12 Dexterity save or Restrained. |
| Eyes in the Leaves | When | creature | Wellington Green Gecko | A Wellington Green Gecko ambushes unless a DC 15 Wisdom (Perception) check spots it. |
| Skink Ambush | When | creature | Skink* | A skink bursts out, quick as a whip. Needs a stat block (Copper Skink, CR 2). |
| Lamp Guest | When | creature | Young Gecko | A Young Gecko comes for the insects at the lamp, and is not fussy. |
| Cicada Din | When | hazard | Chorus Cicada | The din: DC 13 Constitution save or Deafened for 1 hour, with Disadvantage on Wisdom (Perception) checks. |
| Swarm Day | When | creature | Honey Bee Swarm | A Honey Bee Swarm settles on the Village and will not leave. |
| Mining Bees | When | creature | Ground Bee | Six Ground Bees defend the nursery. |
| White-tail | When | creature | White-tail Spider | A White-tail Spider is out hunting. A sleeper in cloth: DC 13 Wisdom (Perception) by the watch to see it. |
| Sweet Siege | When | creature | Argentine Ant Column, Darwin's Ant Queen | An Argentine Ant Column with a Darwin's Ant Queen moves in to stay. |
| Morepork | When | creature | Morepork* | An owl drops without a sound: the target is Surprised unless a DC 15 Wisdom (Perception) check hears it. Needs a stat block (Morepork, CR 2). |
| Borrowed Voice | When | creature | Tūī* | A tūī has learned a friend's voice. DC 13 Wisdom (Insight) sees through it. Needs a stat block (Tūī, CR 1/2). |
| Possum on the Roof | When | creature | Possum* | Something heavy tears at the iron. Needs a stat block (Possum, CR 2). |
| Hundred Feet | When | creature | House Centipede | A House Centipede strikes from under the boards. |
| Raised Tail | When | creature | Devil's Coach Horse | A Devil's Coach Horse cocks its tail: it attacks first. |
| Silk in the Gap | When | creature | Banded Tunnelweb | A Banded Tunnelweb feels every tug: DC 12 Dexterity save or Restrained in silk. |
| The Whine Stops | When | creature | Mosquito | 2d4 Mosquitoes. The bitten creature makes a DC 12 Constitution save or is Poisoned. |
| Flea Rain | When | creature | Cat Flea | 2d6 Cat Fleas land and bite: DC 12 Constitution save or Poisoned until the next Short Rest. |
| The Shaker | When | hazard |  | For 1d4 rounds creatures make a DC 13 Dexterity save each round or fall Prone. Shelves empty (2d6 bludgeoning, DC 13 Dexterity half) and walls crack. |
| Southerly | When | creature | The Southerly | The Southerly (CR 5) howls through every gap, drives in rain and drains warmth from the House. |
| Hot Gale | When | hazard |  | A hot gale: DC 13 Strength save or pushed 20 feet and Prone, and 1d6 fire damage. |
| Fly Spray | When | hazard |  | A 20-foot cloud of fly spray lasts 1 round: DC 13 Constitution save or 2d6 poison damage and Poisoned. Insects have Disadvantage on the save. |
| The Mower | When | hazard |  | The mower crosses a path 10 feet wide: DC 15 Dexterity save or 4d10 slashing damage (Deadly). |
| Warm Tumble | When | hazard |  | The door shuts and the drum turns: Restrained, and 1d6 bludgeoning damage a round. A DC 15 Strength check forces the door. |
| Cold Door | When | hazard |  | The door swings shut. Creatures inside take 1d6 cold damage every 10 minutes (extreme cold). |
| Torch Beam | When | event |  | A human with a torch sweeps the room: DC 13 Dexterity (Stealth) or noticed by the Household. |
| Called Debt | Keep | npc | Noble, Thug | Play it to bring a creditor (Noble and two Thugs) who demands 1d6 x 10 Shells. |
| Wanted Faces | Keep | event |  | Your faces are nailed up. For 1 week Villages have Disadvantage against you on Charisma (Persuasion) checks, and a bounty hunter comes. |
| The Willing Guide | Keep | npc | Spy | A Spy sells you out to whatever waits at the end of the Route. A DC 15 Wisdom (Insight) check sees it. |
| Shell Claim | When | npc | Scout | Three Scouts say the Shells were taken on their ground: pay a third, or fight. A DC 14 Charisma (Persuasion) check halves it. |

## Stat blocks still to write

- Cat
- Robot Sweeper
- Skink
- Morepork
- Tūī
- Possum

The other creatures are in `docs/creatures/` or are published 2024 stat blocks (Bandit, Bandit Captain, Scout, Spy, Guard, Noble, Veteran, Acolyte, Cult Fanatic, Druid, Doppelganger, Animated Armor, Specter, Thug, Priest, Peg Doll).
