# OVERDUE: design brief

You are the bailiff of the underworld. The damned are behind on their payments, all of them, and tonight they come to argue about it in person.

## Core decision

Every level-up offers forms (upgrade cards). You sign one. Any form can instead be put on the **shelf**, where it stays until you sign it and **collects interest** for every level it waits. Signing now makes you strong today. Shelving makes the same form stronger later, but occupies a slot, costs a stamp and leaves you weaker while the crowd grows.

Three rules create the depth:

1. **Tiers.** Each tool, and the bailiff, has its own tier. Signing a form of the current tier moves the owner to the next tier. Signing an older shelved form does not. Shelving therefore lets you collect several forms of one tier.
2. **Payday.** Forms of every fifth tier count double. Paydays are the moments to spend stamps.
3. **No ceiling.** Tiers, levels, interest and office upgrades never end.

## Stamps

| Stamp | Effect |
| --- | --- |
| Shelve | Keep a form. It gains 15% strength per level waited |
| Twice | Sign a form with double effect |
| Shred | Remove a line of forms for this run |
| Redraw | Draw new forms |

Stamps start limited. Elite debtors drop more, so long runs allow long plans.

## Evidence, decisions and checks

| Source | Evidence | Original decision | Check |
| --- | --- | --- | --- |
| Favorite: Halls of Torment. User statement, [player discussion](https://steamcommunity.com/app/2218750/discussions/0/3809530841662552589/), [potion overview](https://dotesports.com/general/news/all-potions-and-what-they-do-in-halls-of-torment) | Memorizing a trait lets players take several options of one tier. Many players never discover this | Shelf is always visible, with slots and interest that grow visibly | A shelved form survives the level, gains interest and does not raise the tier when it is older |
| Favorite: Conquest Dark. User statement, [store page](https://store.steampowered.com/app/3238670/Conquest_Dark/), [guide](https://gamerblurb.com/articles/conquest-dark-tips-and-tricks) | Playful tone, automation of picks and movement (user statement), several modifier sources, open-ended scaling | Auto sign and auto walk as separate switches. The bailiff can pawn the uniform: less health, more damage | A run can be finished by both switches alone |
| [Hellforged](https://store.epicgames.com/p/hellforged-a2476a) | Upgrades are combined into triggers such as fire plus lightning, players shape which upgrades can drop | Boss writs add triggers and conversions. Shredding shapes the pool | A chain explosion never triggers another one |
| [Vampire Survivors](https://primagames.com/tips/how-to-limit-break-in-vampire-survivors) | Small upgrades continue after gear is maxed | Tiers repeat without end, paydays stay special | Tier 25 still offers forms |
| [Yet Another Zombie Survivors](https://www.treyexgaming.com/yet-another-zombie-survivors-1-0-synergy-guide/) | Compatible choices strengthen each other | Tools share the bailiff's global forms | One global form changes every tool |
| [Grind Survivors](https://store.steampowered.com/app/3816930/Grind_Survivors/), [Arms of God](https://store.steampowered.com/app/3100310/Arms_of_God/), [Tower of Babel](https://store.steampowered.com/app/2665680/Tower_of_Babel_Survivors_of_Chaos/), [Asgard's Fall](https://store.steampowered.com/app/2780710/Asgards_Fall_Viking_Survivors/) | Loot, risky crafting and socketed modifiers between runs | Planned for the next milestone as equipment and seals | Open |
| [Megabonk](https://store.steampowered.com/app/3405340/Megabonk/?l=german), [Army of Ruin](https://store.steampowered.com/app/1918040/Army_of_Ruin/?l=german&curator_clanid=34646821), [Spell Disk](https://store.steampowered.com/app/2292060/Spell_Disk/) | Large crowds, short decisions, combinations of effects | Up to five tools at once, all automatic | Crowd target below |

Statements marked as user statement come from the project owner. The remaining evidence is from the linked pages, read on 2026-12-31. Reference games are inspiration for systems only. Names, texts, art, sounds and code are original.

## Crowd

Large crowds are a hard requirement. The number of living enemies rises from about 15 at the start to about 280 at minute 10 and about 800 at minute 20. Lawyers keep their distance and outlive the others, so only 4 of them plus one per minute may be alive.

## Round

20 minutes. Bosses at 5, 10 and 15 minutes each leave a writ. The Auditor arrives at 20:00. Defeating him wins the run, and the player may continue without an end. Fees collected in a run buy permanent office upgrades with rising prices and no maximum.

## Formula

`(base + flat) x (1 + sum of increases) x product of more`. Writs, clauses and two rituals use `more`. Critical chance above 100% turns into critical damage.

## Presentation

Pixel figures drawn for this game, paper forms and red rubber stamps on a dark violet ground. Sound effects without music, with volume and mute. Every sound has a visible counterpart. English interface.

## Equipment

Five slots, four rarities, five sets with bonuses at two and four pieces. A find is worn, merged into the worn piece (8% per rank, each merge a little less than the one before, no limit), mailed home or left. The wardrobe keeps pieces and their merges between shifts.

## Seals

Every tool has three sockets. Equal seals raise the level without a limit. Eight ordered triples form clauses: 30% more damage and a rule of their own. Found clauses stay known.

## Registry

The lobby shows each part of the game as a building: dungeons, arena, boss hunt, altar, pylons, rituals, staff room, wardrobe, library and smithy. What is chosen there returns in the field: altars trade health for a seal, pylons give the attuned bonus and grow permanently, circles call a crowd and give equipment.

A case level multiplies the health of rivals by 1.4 and their damage by 1.3. Upgrades start at 150 to 450 fees and cost 22% more per step. A settled debtor pays 0.02, an elite 5, a boss 60.

Dungeon case levels, boss tiers, arena waves, altar upgrades and pylon levels have no maximum.

## Career and sandbox

The normal game is a career. It starts with the Dungeons, the Library, one department, one hero, four tools, three tool slots, three forms per level and no stamps. Everything else is a row of `UNLOCKS` in `game/game/unlocks.blood` and is earned in one of two ways:

- A find: a lost person or thing under a golden beam in one department. The Smith opens the Smithy, a cellar key opens the Cold Cellar. Later persons are guarded by elites. One find exists at a time, and a lost one appears again.
- A deed: a counter, a record, or the rank. Most deeds belong to what they open. Eating sandwiches attracts the Guard Dog, charging pylons opens the Pylons.

Every shift earns service from debtors, time, level, places, bosses and wins. Service decides the rank, and a few unlocks wait for a rank. Something that opens during a shift is used at once. Systems that are still locked never appear in the field, and their prizes become coins.

The sandbox is an entry of its own in the start menu. `Progress.open` answers every question with yes there, so later content is open without extra work. Case levels and boss tiers up to 15 can be chosen. It has its own save. Saves from before the career are sandboxes.

To lock something new, add a row at the end of `UNLOCKS`. Content without a row is open everywhere.

## Balance

With auto mode a career opens 7 to 10 rows in the first shift, half of them after about 5 shifts and nearly all after 10 to 15. `tools/career.mjs` measures that.


Goals: a first shift lasts 6 to 12 minutes and pays for 1 to 3 upgrades, the first win comes after about 5 to 10 shifts, and case levels keep it hard. Health of rivals grows by `1 + 0.2 m + 0.045 m³` with the minutes, their damage by `1 + 0.2 m + 0.012 m²`. In overtime both also grow by 10% and 7% per minute. Tools, runes and clauses should stay within a factor of two of each other. A clause may beat a single seal by more.

`tools/probe.mjs` measures all of that with forced builds, whole shifts and careers of many shifts. Auto walk must stay weaker than its `veteran` variant, which stands for a practiced human.

## Next milestones

More bosses with their own attack patterns, runes that change how a tool works, saved builds, gamepad.
