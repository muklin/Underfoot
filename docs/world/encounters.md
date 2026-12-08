# Encounters

*Draft. Not for Players.* Templates assume rival Colonies *(open, decision 1)*.

## World parameters

A generator reads a snapshot of the world.

| Parameter     | Holds                                                  |
| ------------- | ------------------------------------------------------ |
| `room`      | kind, tags, Terrain (`rooms.md`)                     |
| `route`     | ends, type, open or closed, why                        |
| `village`   | Room, materials, style, plenty, lacks                  |
| `colony`    | Nook, Spirit, Standing, histories, Operations, Members |
| `warmSpot`  | Room, holder, state, last change                       |
| `weather`   | kind and Intensity                                     |
| `clock`     | today's habits, days to Big Event                      |
| `creature`  | name, Room, response (table below)                     |
| `commodity` | surplus and shortfall by Village                       |
| `brief`     | hopes, fears, threat and boon pairs                    |

## Draw

1. Seed string: `campaignSeed/month/day/slot`.
2. Keep templates whose `needs` are true.
3. Weight each 1, multiplied by every true `boost`. Add 1 per `brief` entry it touches, so Players steer the odds.
4. Drop templates already drawn this Month.
5. Sort by `id`, then draw by seed. Fill each slot the same way: sort candidates, draw.
6. Check: a way out; an Encounter Master who is on no side. Fail means draw again with the next slot number.

## Creatures

Sizes use the proposed scale.

| Creature                                            | Size            | Response                      |
| --------------------------------------------------- | --------------- | ----------------------------- |
| ant, mosquito                                       | Tiny, in swarms | fight or block                |
| spider (house), beetle, silverfish, woodlouse, wasp | Small           | fight                         |
| wolf spider, centipede, cockroach                   | Medium to Large | fight, hard                   |
| slug, snail                                         | Large to Huge   | avoid, herd, harvest          |
| mouse, wren                                         | Huge            | trap, flee; rare deadly fight |
| rat                                                 | Gargantuan      | flee, trap; rare deadly fight |
| cat, dog                                            | Gargantuan      | flee, lure, trap              |

## Templates

`unrun` is what happens if no Encounter Master runs it by Month end: succeed, roll, or carry over.

```yaml
- id: store-raid
  needs: [room has food, clock leaves room empty]
  boost: {commodity shortfall of food: 3, bin night: 2}
  sides: [colonyA, colonyB with an Operation here | creature]
  hook: "The {room} stands empty until {clock.return}. {colonyA} is not the only one who knows."
  twist: [early return, bait among the food, shelf gives way]
  wayOut: split the haul; drop it and run
  unrun: roll

- id: nook-raid
  needs: [two colonies, route between them open, low Standing or unpaid history]
  boost: {recorded grievance: 3}
  sides: [colonyA, colonyB]
  hook: "{colonyA} remembers {history}. Tonight the {route} to {colonyB.nook} is unwatched."
  twist: [the watch was bait, a creature follows the raiders in, a Spirit omen to the defender]
  wayOut: ransom, truce, return the item
  unrun: carry over

- id: warm-claim
  needs: [warmSpot changed this week, two claimants]
  boost: {heating starts or fails: 3, cold weather: 2}
  sides: [colony nearest, coldest colony or village]
  hook: "The {warmSpot} is warm again. {sideA} saw it first; {sideB} sleeps cold."
  twist: [a tenant creature, laundry lands on it, it cools in a few rounds]
  wayOut: shifts; trade heat for {commodity}
  unrun: roll

- id: route-toll
  needs: [route used by a colony, village at one end]
  boost: {village shortfall: 2, other routes closed: 3}
  sides: [colony, village]
  hook: "{village} has strung a gate across the {route}. They want {commodity}. They have {village.lacks} troubles of their own."
  twist: [a second colony paid more, the gate holds back something worse]
  wayOut: pay, solve their shortage, find another Route
  unrun: roll

- id: caravan
  needs: [surplus and shortfall in different rooms, open route chain]
  boost: {Operation to trade: 3}
  sides: [carrying colony, ambusher colony or creature]
  hook: "{village} will pay double for {commodity} before {clock.deadline}. The load is slow and smells strong."
  twist: [cargo is not what was said, route closes behind, guide changes sides]
  wayOut: abandon part of the load
  unrun: roll

- id: flood
  needs: [room wet or below, weather rain or leak]
  boost: {Extreme Intensity: 3}
  sides: [colonies with goods or people there, rival or stranded creature]
  hook: "Water is coming under the {route}. The stores of {village} are below the line."
  twist: [a drowning enemy, a raft already claimed, a slug migration]
  wayOut: high ground; cooperate on a dam
  unrun: roll

- id: before-the-clean
  needs: [Big Event or clean within 3 days, valuables in its path]
  boost: {colony watches the clock: 2}
  sides: [colonyA, colonyB]
  hook: "In {clock.days} days the {event} takes the {room}. Everything left there is lost. Two Colonies want the same cart."
  twist: [it comes early, a Village will not leave, the safe Nook holds one Colony]
  wayOut: share transport
  unrun: succeed

- id: swarm
  needs: [food spill, ants in room or garden-linked]
  boost: {warm weather: 2, kitchen: 2}
  sides: [colony or village, swarm]
  hook: "A spill near {village} has drawn a scout. By night there will be a column."
  twist: [a rival laid the sugar trail, a queen travels with them]
  wayOut: wash the trail; redirect it
  unrun: roll

- id: web
  needs: [spider in room, someone or something missing]
  boost: {dark room: 2}
  sides: [rescuers, spider, rival wanting the silk]
  hook: "{npc} did not come back along the {route}. The silk there is new."
  twist: [the captive owes the rival, egg sac about to open]
  wayOut: cut and run; trade prey
  unrun: roll

- id: hunter
  needs: [creature Huge or Gargantuan on a route in use]
  boost: {fear in brief names it: 3}
  sides: [colony, creature]
  hook: "Something has taken to waiting by the {route}. The {warmSpot} lies beyond it."
  twist: [a second Colony lures it your way, the Household arrives]
  wayOut: required; escape, lure, trap
  unrun: roll

- id: new-object
  needs: [clock brings something new, two colonies can reach it]
  boost: {object is a wanted material: 3}
  sides: [colonyA, colonyB]
  hook: "A {object} has appeared in the {room}. Nobody knows what it does. Both Colonies have a use for the {material}."
  twist: [it moves, it makes noise, Household looks for it]
  wayOut: strip it together
  unrun: roll

- id: parley
  needs: [village with a shortfall, two colonies courting it]
  boost: {Standing close: 2}
  sides: [colonyA, colonyB]
  hook: "{village} will take one ally before {clock.deadline}. Its elder asks both to the same supper."
  twist: [poisoned gift, the elder wants neither, a secret from the histories comes out]
  wayOut: joint pledge
  unrun: carry over

- id: night-bite
  needs: [bedroom or wet room, warm weather]
  boost: {sleeper restless: 2}
  sides: [colony, mosquitoes or centipede]
  hook: "Whine in the dark over {village}. A lamp draws them, and also wakes the sleeper."
  twist: [sickness follows, a rival holds the only salve]
  wayOut: smoke, nets, darkness
  unrun: succeed

- id: shell-hunt
  needs: [beetle in room]
  sides: [party, rival hunters, beetle]
  hook: "A beetle has come out of the wood near {village}. Its Shells would feed them all winter, and others have seen it."
  twist: [the beetle is already claimed, a second one wakes, the Shells are painted]
  wayOut: share the cases; drive it off whole
  unrun: roll

- id: watch-strip
  needs: [clock brings a lost watch, two claimants]
  sides: [party, salvage crew]
  hook: "A watch lies open in the {room}. Another crew has its tools out, and the Household has started looking."
  twist: [the ruby is gone, a hand reaches in, the crew work for {village}]
  wayOut: count and split the wheels; return it
  unrun: roll

- id: appraisal
  needs: [gem held, village with an appraiser]
  sides: [party, appraiser and hired guards]
  hook: "The appraiser of {village} wants a second look at your Gem, alone and after dark."
  twist: [the Gem glows, the appraiser swaps it, a buyer arrives early]
  wayOut: sell; walk away; expose the swap
  unrun: carry over
```

## Hooks by Room

| Room            | Hooks                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------------------------------- |
| Kitchen         | The bait smells better than any food in years. · The fridge hum has stopped, and the warm folk are packing.    |
| Pantry          | A flour sack is moving from inside. · Someone is marking the good jars with a rival's sign.                    |
| Living Room     | A watch has slid under the sofa, into the dark nobody maps. · The cat sleeps across the only curtain climb.    |
| Bedroom         | The sleeper left a light on and talks to someone small. · Moths have eaten the treaty cloth.                   |
| Games Room      | A toy walks at night. · The tower Village stands where the weekend game goes.                                  |
| Bathroom        | Something large breathes in the overflow pipe. · The soap hauliers have not crossed the bath in three days.    |
| Hall and Stairs | A parcel waits by the door, ticking. · The stair crossing now has a toll and a flag.                           |
| Airing Cupboard | The Pilot Light's keepers say it flickered. · Fungus beds are blackening shelf by shelf.                       |
| Utility Room    | A single sock holds a whole refugee family. · The dryer vent leads Outside, and something came in.             |
| Attic           | A box of decorations holds an old Village, sealed and silent. · Papery nests are growing over the eaves Route. |
| Basement        | Drain water rose and left a stranger. · Rats gnaw toward the boiler Warm spot.                                 |
| Garage          | The car leaves tonight with a Village in its boot. · Blue pellets are being sold as salt.                      |
| Shed            | Seeds sprout inside the store. · The wren has learned the door crack.                                          |
| Garden          | The grass is long: mowing is overdue and certain. · An aphid herd stands unguarded across the path.            |
