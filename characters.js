'use strict';
// The stable zero-based ID is the row index. Never reorder IDs in an existing save.
const STUDIOS=['DreamWorks Animation','Cartoon Network','Nickelodeon','Illumination / Universal','Universal Monsters / Classic Horror','Sony Pictures Animation'];
const ROLES=['Tank','DPS','Specialist','Support'];
const TIERS=['Grey','Green','Blue','Blue +1','Purple','Purple +1'];
const COLORS=['#cfdbec','#50e295','#36bcff','#80dcff','#bc77ff','#f596ff'];
const STARS=[20,30,50,80,120];
const STARTERS=[0,2,22,18,36];
// Stable atlas IDs, row major. Each colour owns two rows of six props.
const BADGES=[
  'Prizefighter Glove','Heartwood Stump','Knight Helm','Sprint Sneaker','Sleuth Lens','Starlight Hat',
  'Honey Pot','Riot Guitar','Jungle Viper','Premiere Popcorn','Brass Bugle','Backlot Camera',
  'Golden Clover','Bamboo Staff','Tiger Claw','Pirate Compass','Jade Elixir','Ruby Rose',
  'Dragon Scale','Tidal Crest','Turtle Shell','Crimson Shuriken','Sky Feather','Encore Mic',
  'Mech Gauntlet','Rocket Boots','Cyber Core','Neon Visor','Thunder Hammer','Arcane Tome',
  'Magic Lamp','Frost Sigil','Winged Skate','Abyss Kraken','Signal Dish','Dawn Crossbow',
  'Royal Crown','Star Trophy','Solar Phoenix','Rift Crystal','Dusk Wings','Timeglass',
  'Hex Cauldron','Moonspire','Galaxy Gate','Spirit Tree','Maw of Chaos','Sun Scarab'
];
const BADGE_TIERS=['Grey','Green','Blue','Purple'];
const BADGE_RANK=[0,1,2,2,3,3];
const badgeTier=id=>Math.floor(id/12);
const badgeName=id=>BADGE_TIERS[badgeTier(id)]+' '+BADGES[id];

// One line per permanent fighter ID. Columns follow TIERS. Each six-symbol
// code reads clockwise from the top of the wheel. A and B mean 10 and 11
// within that colour. These are authored selections, never rerolled on load.
const BADGE_WHEELS=[

  '012685 856741 024735 0641A8 A9B637 A94801',  // ID 0
  '061327 268731 0647A2 069B35 297AB1 293850',  // ID 1
  '098347 296AB1 09B8A1 0B7532 A24801 A2753B',  // ID 2
  '872305 246A39 B08132 594172 28A431 26B470',  // ID 3
  '08237A 296A01 0B7185 0673A2 A27431 A9B835',  // ID 4
  '782340 2A6739 B07138 A67432 A02451 397651',  // ID 5
  '7965BA 45830B 9678A5 B64831 29B031 26A841',  // ID 6
  '61A9B5 B48501 267895 B601A5 295630 A9B431',  // ID 7
  '89BA45 94053B 3945A2 B178A2 36B857 A20851',  // ID 8
  '0453BA 948A03 09813A 0B4152 26B851 297401',  // ID 9
  '012645 658731 064725 A94835 A978B0 697435',  // ID 10
  '0926B1 8467B1 0647B2 091852 A9B735 06B831',  // ID 11
  '0723B8 956A21 B47801 B97632 26A451 27B850',  // ID 12
  '08734A 926A0B 0BA132 097852 A2B841 79B860',  // ID 13
  '710385 956A02 B97138 0471A2 21A430 26753B',  // ID 14
  '807345 246A59 B69815 0643A5 2874A1 86B450',  // ID 15
  '761A95 45870B 567832 B691A2 296830 A97431',  // ID 16
  '869A45 04573B 4678A5 B97035 367950 26B45A',  // ID 17
  '891B45 94873B 4973A2 B618A2 39B856 A37451',  // ID 18
  '862B45 24693B B92A35 194875 A6B458 A92431',  // ID 19
  '01269A 876A01 0947A2 064835 A97B30 294836',  // ID 20
  '0128B6 928761 064872 09B835 A970B1 A67824',  // ID 21
  '81A375 9A6721 0178AB 164895 2948A1 26B850',  // ID 22
  '897305 9467A2 B87102 3971A4 247851 A9B840',  // ID 23
  '862307 9A8762 B84130 B97A32 2174A0 B97630',  // ID 24
  '092387 926A3B 06B138 0B47A2 A67421 A93450',  // ID 25
  '695B4A 15870B 697845 09613A 290631 A9B837',  // ID 26
  '961A45 543A0B 3678A5 B64195 291350 A67850',  // ID 27
  '81B345 940A3B 3941A2 B578A2 76B850 A32851',  // ID 28
  '842AB5 24913B A64932 BA7830 46B859 76B130',  // ID 29
  '0126BA 256781 074852 064A39 A9B761 A92854',  // ID 30
  '092641 648731 097432 B67138 A97B50 267410',  // ID 31
  '012387 936A02 B84105 794162 2A7451 26B091',  // ID 32
  '0943B7 240A39 0318AB 0647A5 24B831 A7B051',  // ID 33
  '0873BA 95A732 B01835 A64832 24A851 B67859',  // ID 34
  '816307 286A91 0941B5 7948A2 A96421 A9B530',  // ID 35
  '962A45 458A0B B67895 264135 29B630 197840',  // ID 36
  '79256A 35140B 2678A5 B938A1 290831 0674B1',  // ID 37
  '81AB45 94573B 296A35 094875 56B830 269841',  // ID 38
  '0954BA 24630B 0948A3 0741B2 26A851 207B31',  // ID 39
  '0123B6 846701 064792 854132 267AB9 567831',  // ID 40
  '81206A 286A71 B97042 B96835 A9743B A68451',  // ID 41
  '892375 245A09 0971B5 6938A5 A17450 297436',  // ID 42
  '8B7345 986A32 B67105 2698A5 26B451 A9B857',  // ID 43
  '792348 926A31 B6A138 B74032 2A7854 297B31',  // ID 44
  '710345 946A02 09183B A67832 A43851 26B859',  // ID 45
  '76B94A B45701 564872 B94102 267930 26B4A1',  // ID 46
  '86A9B5 45A70B 1678A5 B62035 297430 A87451',  // ID 47
  '812B45 24973B 0963A2 B97812 A6B835 26B401',  // ID 48
  '8124BA 94853B 794A35 B74802 1678B0 2A7350',  // ID 49
  '861902 A48761 097142 B973A5 A6789B 261830',  // ID 50
  '092716 856701 074832 0641A5 A97B51 407831',  // ID 51
  '7903B8 956A32 B108A2 564892 20B841 A6B859',  // ID 52
  '76830A 928A6B 06781B 1938A5 2A3451 26B490',  // ID 53
  '7943B8 952A3B 06A13B 09783A 240851 A9B351',  // ID 54
  '71038A 956A2B B14802 5978A2 2604A1 237851',  // ID 55
  '692AB5 24570B 6947A5 09681B 267830 29B8A4',  // ID 56
  '79A645 451A0B 967835 0641B5 237450 A97481',  // ID 57
  '81B645 94B731 2931A5 0B47A5 36B854 2A7850',  // ID 58
  '8B2345 249A3B 09BA32 067138 A6748B A52430',  // ID 59
].map(line=>line.split(' ').map((code,r)=>Array.from(code,n=>12*BADGE_RANK[r]+parseInt(n,12))));

// The first item is the badge shown on the wheel. Additional items are
// loose materials, never a hero's equipped gear. Each plan is a flat bill.
function recipe(rank,slot,heroId=0){
  const wheels=BADGE_WHEELS[heroId];
  const pick=(r,offset=0)=>wheels[r][(slot+offset)%6];
  const plan=[[pick(rank),[1,1,2,3,3,4][rank]]];
  if(rank===1)plan.push([pick(0),1]);
  if(rank===2)plan.push([pick(1),1]);
  if(rank===3)plan.push([pick(1,1),2],[pick(0,2),1]);
  if(rank===4)plan.push([pick(3),2],[pick(1,2),1]);
  if(rank===5)plan.push([pick(2,1),3],[pick(1,3),2]);
  return plan;
}

const CELLS=['Spark Battery','Volt Cell','Arc Capacitor','Studio Core','Aether Reactor'];
const CELL_XP=[60,220,850,3400,14000], CELL_COST=[10,35,110,320,950];
const heroXPToNext=L=>Math.round(80+(L-1)*40+(L-1)**1.82*5);
const profileXPToNext=L=>55+L*20;
const RUNES=['Red','Green','Blue','Yellow','Purple'];
const RUNE_COST=[10,20,35,55,80,115,160,220,300,420], RUNE_COINS=[2000,4000,7500,12000,18000,26000,36000,50000,70000,100000];
const RUNE_PRIMARY=[1.5,3,5,7.5,10.5,13.5,17,21,25.5,32];
function runePreview(color,i){
  const v=RUNE_PRIMARY[i], p=[0,0,2,3,5,6,8,10,12,15][i], a=[0,0,1,2,3,4,5,6,7,10][i];
  return {
    Red:'+'+v+'% ATK · '+a+'% Crit'+(i===4?' · 20 HP':i===9?' · 50 HP · 5 DEF':''),
    Green:'+'+v+'% HP · '+p+'% Heal'+(i===4?' · 3 DEF':i===9?' · 10 DEF · 3 ATK':''),
    Blue:'+'+[1,2,3,4,6,7,9,11,13,16][i]+' SPD · '+p+'% Hit'+(i===4?' · 2 ATK':i===9?' · 6 ATK · 3 DEF':''),
    Yellow:'+'+v+'% DEF · '+(i===9?16:p)+'% HP'+(i===4?' · 2 SPD':i===9?' · 6 SPD · 3 ATK':''),
    Purple:'+'+v+'% ATK · '+[0,1,2,3,4,5,6,7,8,12][i]+' SPD'+(i===4?' · 3% Crit/Hit':i===9?' · 8% Crit/Hit · 35 HP':'')
  }[color];
}
// Skills are authored per character, in atlas order. First three moves are
// playable. A signature has preview text only and no executable actions.
// Each kit sets an energy price and an active cooldown (simulation seconds).
const SKILL_BOOK=(()=>{
  const kit=(cost,cooldown,...moves)=>({cost,cooldown,moves});
  const m=(name,cue,target,...ops)=>({name,cue,target,ops:ops.flat()});
  const red=(name,preview)=>({name,cue:'locked',preview});
  const on=(to,...ops)=>ops.map(op=>({...op,to}));
  // D and M scale from ATK against armor and reality respectively. Buff
  // values, ratios and conditional bonuses are in whole percentage points.
  const D=(pct,extra)=>({type:'damage',pct,...extra});
  const M=(pct,extra)=>D(pct,{magic:true,...extra});
  const F=(id,value,sec,stacks=1)=>({type:'stat',id,value,sec,stacks});
  const C=(id,sec)=>({type:'state',id,sec});
  const burn=(pct,sec)=>({type:'burn',pct,sec});
  const poison=(pct,sec)=>({type:'poison',pct,sec});
  const regen=(pct,sec)=>({type:'regen',pct,sec});
  const heal=pct=>({type:'heal',pct});
  const shield=(pct,def=0)=>({type:'shield',pct,def});
  const revive=(hp,pct)=>({type:'revive',hp,pct});
  const energy=points=>({type:'energy',points});
  const steal=points=>({type:'steal',points});
  const push=(points,sec)=>({type:'push',points,sec});
  const clean=n=>({type:'clean',n}),strip=n=>({type:'strip',n});
  const sunder=pct=>({type:'sunder',pct});
  const trap=(pct,sec)=>({type:'trap',pct,sec});
  const heroes=[
    // 00 Mossknuckle · Rooted counterattacker
    kit(110,5.6,
      m('Boulder Hook','mend','front',D(48,{def:24}),on('self',F('def',8,4,3))),
      m('Bramble Bastion','taunt','self',C('taunt',3.2),F('reflect',38,3.2)),
      m('Valley Splitter','quake','all',D(62,{def:68}),on('front',C('stun',1.8))),
      red('Heartwood Pit','Reflected hits plant seeds. Three seeds root the attacker for 2s.')),
    // 01 Bao Boulderbelly · Team sustain
    kit(107,6.1,
      m('Soft Palm','stun','front',D(60,{def:15}),F('atk',-12,2.1)),
      m('Bamboo Brunch','mend','self',heal(164),regen(29,4),on('weak',clean(1))),
      m('Coiling Guardian','wall','team',shield(62,71),F('def',24,4.5)),
      red('Even Scales','Allies under a shield pass 20% of their healing to the weakest ally.')),
    // 02 Saffron Claw · Hunts stuns and broken armor
    kit(94,5.1,
      m('Saffron Rake','rend','front',D(34,{hits:2,vs:'break',bonus:32})),
      m('Striped Pounce','rend','front',D(106),F('def',-38,4.5)),
      m('Marigold Maelstrom','flurry','pair',D(82,{hits:3,vs:'stun',bonus:48})),
      red('Tracks in Smoke','A takedown on a stunned foe grants 1.5s of evasion and 20 energy.')),
    // 03 Iri & Skyrush · Scorch setup into a diving area finisher
    kit(132,5.8,
      m('Wing Shear','rend','pair',D(39),F('reality',-13,2.4)),
      m('Cobalt Ignition','burn','rear2',M(76),burn(20,4)),
      m('Sunfall Dive','nova','all',M(147,{vs:'burn',bonus:59})),
      red('Linked Thermals','Each burning foe gives the squad 4% haste during the dive.')),
    // 04 Koru Frostpaw · Frozen target execution
    kit(104,5.5,
      m('Granite Knuckle','ramp','front',D(72,{vs:'freeze',bonus:63})),
      m('Rime Fangs','stun','ace',M(94),C('freeze',1.7)),
      m('Snowline Barrage','flurry','ace',D(88,{hits:4,vs:'slow',bonus:36})),
      red('Winter Sutra','Every fourth hit against a slowed target adds 0.5s of freeze.')),
    // 05 Major Waddle · Directs fast flanks
    kit(90,6.4,
      m('Skim Wing','hunt','back',D(59,{vs:'marked',bonus:40})),
      m('Flank Whistle','rally','team',F('spd',17,3.5),on('back',C('mark',4))),
      m('Below the Ice','hunt','low',D(283,{vs:'wounded',bonus:42}),push(49,2)),
      red('Polar Recon','Mark the fastest enemy on entry. Hitting the mark grants 3 energy.')),
    // 06 Pippa Petalbeat · Single-target recovery and long regeneration
    kit(115,5.8,
      m('Petal Pulse','heal','weak',heal(57),F('spd',9,1.8)),
      m('Magnolia Duet','heal','weak2',clean(1),regen(47,4)),
      m('Festival Bloom','restore','team',heal(134),regen(26,4),clean(1)),
      red('Encore Mic','Finishing a regeneration song at full HP grants a shield worth 75% ATK.')),
    // 07 Elder Reedback · Anti-control revival
    kit(122,5.7,
      m('Reed Blessing','cover','tank',shield(42,18),F('reality',17,2.3)),
      m('Tortoise Refuge','cover','aid',clean(2),shield(145,54),C('ward',3.1)),
      m('Jade Germination','revive','fallen',revive(43,173)),
      red('Timeless Beads','A revived ally returns with debuff immunity and 35 energy.')),
    // 08 Dr. Inkwatt · Disables enemy ultimates
    kit(113,6.3,
      m('Siphon Nozzle','silence','charged',M(47),steal(4)),
      m('Heavy Orbit','slow','all',F('spd',-23,3.4),on('swift',push(46,2.3))),
      m('Mind Blackout','drain','all',M(95,{vs:'slow',bonus:39}),energy(-28)),
      red('Panic Switch','The first enemy to reach full energy triggers a 2s squad haste boost.')),
    // 09 Captain Springfist · Action denial
    kit(98,5.2,
      m('Coil Jab','stun','front',D(58),push(12,1.1)),
      m('Look Over Here','silence','ace',C('silence',2.8),F('atk',-26,3.4)),
      m('Double Rebound','quake','pair',D(135),C('stun',1.6),push(60,2.4)),
      red('Spring Soles','Knockback gives the fastest teammate an instant 25 gauge.')),
    // 10 Rime & Pip · Protect a single ally, then freeze slowed opponents
    kit(106,5.3,
      m('Icicle Point','slow','front',D(56,{def:14}),F('spd',-16,2.5)),
      m('Foxfire Nest','cover','weak',shield(94,92),C('ward',2.6)),
      m('Avalanche Patrol','freeze','all',M(56,{def:37,vs:'slow',bonus:47}),C('freeze',1.2)),
      red('Paired Tails','While the fox shield holds, each freeze heals its owner for 8% HP.')),
    // 11 Brasswall Briggs · Strips shields and silences casters
    kit(116,5.9,
      m('Piston Ram','rend','front',sunder(25),D(40,{def:40})),
      m('Pressure Repair','mend','self',clean(1),heal(126),F('def',44,4.3)),
      m('Foundry Horn','nova','all',M(64,{def:65}),on('rear2',C('silence',2.6))),
      red('Boiler Heart','Breaking an enemy shield powers a free Pressure Repair once per wave.')),
    // 12 Ren Redleaf · Execute armor breaks
    kit(104,5.4,
      m('Maple Draw','hunt','low',D(66,{vs:'break',bonus:43})),
      m('Scissor Cut','rend','pair',D(77),F('def',-30,4.8)),
      m('Sunset Verdict','burst','broken',D(324,{vs:'break',bonus:58})),
      red('Autumn Seal','An execution spreads the defeated foe’s armor break to its nearest ally.')),
    // 13 Mantis Flux · Poison pressure
    kit(105,5.3,
      m('Acid Sickle','burn','front',D(39),poison(12,3)),
      m('Wing Frenzy','ramp','self',F('spd',35,4.2),F('atk',16,4.2)),
      m('Venom Scissors','flurry','pair',D(74,{hits:3,vs:'poison',bonus:52})),
      red('Shed Skin','At three poison stacks on a foe, cleanse one debuff from each ally.')),
    // 14 Fuchsia Flare · Magical burst
    kit(126,5.6,
      m('Glitter Sight','silence','swift',M(68),F('reality',-16,2.4)),
      m('Petal Draft','slow','all',M(33),F('spd',-19,3.8)),
      m('Bloom Detonation','nova','all',M(141,{vs:'fracture',bonus:51})),
      red('Rose Constellation','A critical spell sends a petal to the weakest ally for 45% ATK healing.')),
    // 15 Vesper Quill · Curse and drain
    kit(97,5.8,
      m('Black Nib','leech','low',M(54),C('curse',2.2)),
      m('Plume Shackles','silence','charged',M(88),C('silence',3),C('curse',4)),
      m('Ink Eclipse','leech','cursed',M(264,{drain:57,vs:'curse',bonus:56})),
      red('Unwritten Oath','Allies receive 12% of the damage they deal to cursed foes as healing.')),
    // 16 Aster Glowguard · Shield specialist
    kit(119,5.7,
      m('Star Laminate','cover','weak',shield(55),F('def',14,1.9)),
      m('Prism Cushion','cover','tank',shield(106,88),F('reflect',31,3.8)),
      m('Emerald Heart','wall','team',shield(144,42),F('reality',32,4.4)),
      red('Winged Diadem','When a barrier breaks, its bearer gains 18 energy and 1s of immunity.')),
    // 17 Morty Mercy · Removes buffs, cuts recovery and revives
    kit(124,6.2,
      m('Sever Lifeline','rend','front',F('mend',-42,2.6),strip(1)),
      m('Funeral Knell','weaken','all',F('atk',-24,4.1),on('ace',C('curse',4.1))),
      m('Borrowed Sunrise','revive','fallen',revive(48,158),on('friends',energy(11))),
      red('Final Favor','When a cursed foe falls, the weakest ally gains 3s of regeneration.')),
    // 18 Professor Fizzcoil · Breaks armor and interrupts attacks
    kit(108,5.4,
      m('Solvent Splash','rend','front',M(52),F('def',-23,2.9)),
      m('Pocket Ray','weaken','ace',F('atk',-38,4.5),C('blind',2.2)),
      m('Flash Crystallize','freeze','all',M(76,{vs:'break',bonus:36}),C('freeze',1.35)),
      red('Calculated Risk','A frozen target loses a further 20% armor while thawing.')),
    // 19 Vorr the Hollow · Curse, charm and energy denial
    kit(113,6.7,
      m('Ash Talon','burn','back',M(44),burn(10,3)),
      m('Hollow Gaze','silence','ace',C('curse',5),C('charm',2.5)),
      m('Mask of Dread','drain','all',M(83,{vs:'curse',bonus:85}),steal(13)),
      red('Undying Wick','The first time an ally charms a foe, curse all its teammates for 3s.')),
    // 20 Terra Tumble · Armor wall
    kit(114,6.5,
      m('Quarry Knuckle','mend','front',D(30,{def:44}),on('self',shield(0,21))),
      m('Granite Line','rally','team',F('def',36,4.7),on('self',C('taunt',2.6))),
      m('Tectonic Divide','quake','pair',D(52,{def:108}),push(70,2.8),on('team',shield(0,84))),
      red('Deep Resonance','When an enemy is pushed back, allies gain 12% bonus armor for 4s.')),
    // 21 Snapjaw Rex · Drain and retaliation
    kit(95,5.6,
      m('Lockjaw','leech','front',D(69,{drain:47})),
      m('Carapace Spin','taunt','self',F('reflect',45,3.8),C('taunt',2.2),on('pair',D(48))),
      m('Alley Haymaker','burst','front',D(191,{def:80,vs:'wounded',bonus:45,drain:45})),
      red('Street Resolve','Below half HP, drain also restores the most injured teammate.')),
    // 22 Kiri Gale · Haste finisher
    kit(118,6.1,
      m('Crescent Current','flurry','pair',D(38,{vs:'haste',bonus:39})),
      m('Slipstream Staff','rally','team',F('spd',21,4.4),on('self',energy(12))),
      m('Cyclone Crown','nova','all',M(134,{vs:'haste',bonus:40}),on('front',push(45,2))),
      red('Windborne','Hasted allies start a new wave with 25 extra action gauge.')),
    // 23 Wisp Wilder · Rear ambush and magic break
    kit(103,6.4,
      m('Witchlight','silence','back',M(62,{vs:'curse',bonus:47})),
      m('Ghostwalk','evade','self',C('immune',1.45),on('rear2',F('reality',-36,4.2))),
      m('Banshee Choir','freeze','rear2',M(194,{vs:'fracture',bonus:48}),C('silence',2.8)),
      red('Second Sight','Ghostwalk reveals and strips two extra buffs from cursed foes.')),
    // 24 Sabre Tide · Exploits a marked straggler
    kit(98,4.9,
      m('Undertow Cut','rend','front',D(64),C('mark',2.1)),
      m('Twin Breakers','rend','marked',D(67,{hits:2}),F('def',-28,4.4)),
      m('Golden Fin','hunt','marked',D(307,{vs:'marked',bonus:43})),
      red('Trident Oath','An ally hitting the marked foe grants both attackers 5% haste for 3s.')),
    // 25 Ronin Razorclaw · Anti-caster ambush
    kit(115,5.9,
      m('Steel Talons','rend','front',D(22,{hits:3}),F('mend',-27,2.1)),
      m('Snap Blades','stun','charged',trap(117,5)),
      m('Shuriken Tempest','flurry','rear2',D(71,{hits:3,vs:'stun',bonus:61})),
      red('Crimson Command','Each triggered trap sends a blade at the foe with the most energy.')),
    // 26 Coral Fizz · Cleanser and regeneration
    kit(106,5.5,
      m('Tidepool Star','heal','aid',clean(1),heal(48)),
      m('Rinsing Surf','clean','team',clean(2),F('reality',21,3.6)),
      m('Daybreak Tide','restore','team',C('ward',3.6),regen(48,4)),
      red('Pearl Keeper','Each cleansed debuff restores 4 energy to the ally who lost it.')),
    // 27 Prince Wishwick · Armor and reality shred without healing
    kit(114,5.7,
      m('Amethyst Wand','rend','front',F('def',-29,2.8),F('reality',-19,2.8)),
      m('Fortune Streak','cover','carry',F('atk',32,4.4),energy(22)),
      m('Wish Inversion','weaken','all',strip(2),F('def',-39,5),F('reality',-39,5)),
      red('Winged Fortune','Breaking both defenses causes the next allied strike to crit.')),
    // 28 Jett & Hoot · Delayed crowd control
    kit(111,5.3,
      m('Owl Beam','silence','swift',M(57),F('spd',-15,2.1)),
      m('Rotor Mine','stun','ace',trap(94,4.2),energy(-14)),
      m('Clock Slip','slow','all',M(65),F('spd',-33,4),push(38,1.5)),
      red('Owl Algorithm','The first time a trap triggers each wave, reset Rotor Mine.')),
    // 29 Buzznik · Anti-support jammer
    kit(108,6,
      m('Caustic Sting','burn','back',M(35),poison(11,3)),
      m('Frequency Jam','silence','rear2',C('silence',2.7),F('mend',-53,4.3)),
      m('Orbital Swarm','nova','all',M(98,{vs:'poison',bonus:54}),F('reality',-22,4)),
      red('Hive Radar','Poisoning a silenced enemy reveals its position and marks it for 4s.')),
    // 30 Bongo Bronzefist · Frontline drummer
    kit(122,6,
      m('Keg Crusher','stun','front',D(51,{def:25}),push(17,1.4)),
      m('Primal Downbeat','taunt','self',C('taunt',3.6),on('team',F('atk',16,4))),
      m('Canopy Eruption','quake','all',D(84,{def:49}),on('pair',C('stun',1.65))),
      red('Title Belt','Knocking back a stunned foe grants each ally a shield worth 90% DEF.')),
    // 31 Baron Brrr · Freezing magic tank
    kit(116,5.4,
      m('Glacier Pistol','silence','front',M(55),F('spd',-19,2.1)),
      m('Whiteout Front','freeze','pair',M(51,{vs:'slow',bonus:65}),C('freeze',1.55)),
      m('Lunar Permafrost','wall','team',shield(64,99),C('ward',2.8),on('self',C('taunt',2.7))),
      red('Ice Gambit','A frozen foe takes 18% more damage from shielded allies.')),
    // 32 Sir Flambolt · Stacking burn
    kit(97,5.1,
      m('Cinder Heel','burn','front',D(42),burn(11,3)),
      m('Furnace Wheel','burn','pair',D(65),burn(24,4)),
      m('Meteor Vault','burst','front',D(274,{vs:'burn',bonus:61}),on('pair',burn(18,3))),
      red('Phoenix Pulse','When a burning foe drops, recover 12% HP and pass one burn to the next foe.')),
    // 33 The Clanklets · Trap and punish
    kit(108,5,
      m('Pocket Pit Crew','ramp','front',D(51),on('self',F('atk',6,6,3))),
      m('Peel Hazard','stun','swift',trap(108,4.5),F('def',-26,3.5)),
      m('Windup Riot','nova','all',D(41,{hits:3,vs:'stun',bonus:62})),
      red('Interlocked','A sprung trap adds a fourth bomb to the next Windup Riot.')),
    // 34 Trixie Rebound · Split ricochets
    kit(121,5.6,
      m('Star Return','hunt','back',D(46),on('front',D(24))),
      m('Violet Rebound','flurry','rear2',D(77,{vs:'blind',bonus:54}),on('self',C('immune',1))),
      m('Pinball Sky','nova','all',D(108),on('low',D(122,{vs:'wounded',bonus:54}))),
      red('Hot Streak','A critical ricochet bounces again for half damage.')),
    // 35 Bramblebeard · Poison leech
    kit(102,6,
      m('Burr Club','leech','front',D(62,{drain:29}),F('spd',-12,2.4)),
      m('Thorn Fetters','stun','pair',poison(21,5),F('spd',-26,3.6)),
      m('Hungry Hollow','leech','front',M(234,{vs:'poison',bonus:70,drain:68})),
      red('Seed Vault','Store excess drain as a shield for the ally with the least HP.')),
    // 36 Lady Rosabelle · Burst medic
    kit(107,5.5,
      m('Silk Canopy','heal','weak',heal(61),shield(14)),
      m('Golden Bud','heal','weak',clean(2),heal(231)),
      m('Rosepetal Waltz','restore','team',clean(1),heal(164),on('weak',shield(99))),
      red('Crown of Grace','Healing an ally below 30% HP also gives them 2s of immunity.')),
    // 37 Maestro Gumdrop · Tempo and energy, zero healing
    kit(126,6.2,
      m('Soundcheck','cover','reserve',energy(8),F('spd',12,1.9)),
      m('Chime In','rally','team',F('spd',26,4.5),on('friends',energy(10))),
      m('Grand Crescendo','rally','friends',energy(37),F('atk',26,5)),
      red('Top Billing','An ally spending 120 or more energy gives the rest of the team 10 energy.')),
    // 38 Doc Sloshington · Corrosive fields
    kit(118,5.7,
      m('Glass Splinters','rend','pair',M(31),F('reality',-17,2.2)),
      m('Viscous Vortex','slow','all',F('spd',-25,3.2),on('tank',F('def',20,4))),
      m('Biohazard Basin','plague','all',poison(24,5),F('mend',-48,5.2)),
      red('Twin Catalysts','Poison ticks twice on enemies whose reality is reduced.')),
    // 39 El Rompelonas · Displaces the frontline
    kit(99,4.8,
      m('Corner Elbow','rend','front',D(66),F('def',-18,2.4)),
      m('Rope Burn','stun','front',D(91),push(86,3),C('stun',1.1)),
      m('Mat Quake','quake','pair',D(132,{def:32}),C('stun',2),strip(1)),
      red('Crowd Favorite','Stunning two enemies at once grants the team 16 energy.')),
    // 40 Stitchvolt · Electric counterwall
    kit(113,5.8,
      m('Copper Knuckles','stun','front',D(54,{def:17}),steal(3)),
      m('Coil Cage','taunt','self',C('taunt',3.5),F('reflect',29,4),F('reality',35,4)),
      m('Restart Heart','mend','self',clean(3),heal(230),C('immune',1.3),on('all',M(68))),
      red('Ground Wire','Reflected magic feeds 8 energy to the ally with the highest ultimate cost.')),
    // 41 Fangmoor · Sustained lifesteal
    kit(92,5.1,
      m('Wolf Wound','leech','front',D(61,{drain:58}),F('mend',-30,2.6)),
      m('Moonpack Howl','rally','team',F('atk',17,3.8),on('self',F('spd',28,3.8))),
      m('Red Moon Frenzy','leech','low',D(89,{hits:3,drain:62,vs:'wounded',bonus:38})),
      red('Bloodwood','Every third drain heals all allies for 6% of their HP.')),
    // 42 Count Vesperell · Low HP predator
    kit(106,6.5,
      m('Velvet Fangs','leech','low',M(53,{drain:42,vs:'wounded',bonus:41})),
      m('Cloak of Dusk','evade','self',C('immune',1.55),on('low',C('curse',4.2),M(81))),
      m('Scarlet Chalice','leech','cursed',M(299,{drain:53,vs:'curse',bonus:41})),
      red('Blood Seal','A cursed foe who receives healing shares half of it with the Count.')),
    // 43 Pharaoh Khamsin · Slow curse spread
    kit(128,5.4,
      m('Dune Lash','slow','pair',M(34),F('spd',-11,2.4)),
      m('Gilded Shroud','silence','rear2',M(64),C('curse',4.9),F('mend',-39,4.9)),
      m('Burial Storm','plague','all',M(94,{vs:'curse',bonus:80}),poison(16,4)),
      red('Sun Scarab','A poisoned foe that loses its curse is blinded for 2s.')),
    // 44 Silas Boltwick · Marksman
    kit(102,5.1,
      m('Argent Bolt','hunt','marked',D(71,{vs:'marked',bonus:28})),
      m('Hunter’s Sight','rend','ace',strip(1),C('mark',5.1),F('def',-33,4.6)),
      m('Daybreak Volley','hunt','marked',D(110,{hits:3,vs:'marked',bonus:49})),
      red('Long Watch','A marked foe grants 15 energy to the ally who lands the finishing hit.')),
    // 45 Inspector Holloway · Blind assassin
    kit(94,5.9,
      m('Invisible Heel','hunt','back',D(65,{vs:'blind',bonus:52})),
      m('Vanishing Trick','evade','self',C('immune',1.25),on('rear2',C('blind',3.1))),
      m('Glass Alibi','burst','back',sunder(68),D(315,{vs:'blind',bonus:56})),
      red('Empty Coat','An enemy miss shortens Vanishing Trick’s cooldown by 0.5s.')),
    // 46 Dr. Otto Arcwell · Redirects charge
    kit(123,5.6,
      m('Jumper Lead','cover','reserve',energy(10),shield(26)),
      m('Shock Pads','heal','weak',heal(115),energy(24),clean(1)),
      m('Storm Conductor','rally','friends',energy(26),C('ward',2.5),on('charged',energy(-33))),
      red('Living Circuit','The first full ultimate meter each wave grants the entire team a shield.')),
    // 47 Lenora Briar · Debuff prevention and counters
    kit(117,5.5,
      m('Rose Prickle','cover','tank',F('reflect',21,2.7),shield(34)),
      m('Purity Lantern','clean','team',clean(2),C('ward',2.2)),
      m('Thorn Veil','wall','team',F('reflect',32,5),F('def',28,5),shield(86)),
      red('Briar Codex','A blocked debuff weakens the caster’s ATK by 15% for 3s.')),
    // 48 Oddwick · Poison control
    kit(110,5.8,
      m('Serum Lash','burn','ace',M(34),poison(10,3)),
      m('Violet Toxin','burn','rear2',poison(23,4),F('mend',-55,4.1)),
      m('Helix Switch','plague','all',M(74,{vs:'poison',bonus:58}),on('ace',C('charm',2.9))),
      red('Lab Assistant','When poison expires, the afflicted foe loses 10 energy.')),
    // 49 Bram Bellows · Resonance control
    kit(122,5.9,
      m('Bronze Swing','stun','front',D(55,{def:14}),energy(-4)),
      m('Offbeat Chimes','silence','charged',M(88),C('silence',2.4),steal(19)),
      m('Belfry Tremor','quake','all',M(84,{vs:'silence',bonus:46}),C('stun',1.5)),
      red('Sacred Echo','Silencing an enemy removes one harmful effect from the party.')),
    // 50 Jigglemint · Flexible drain tank
    kit(109,5.3,
      m('Puddle Pop','leech','front',M(47,{def:21,drain:32})),
      m('Elastic Screen','cover','weak',shield(60,122),on('self',C('taunt',2.8),regen(34,4))),
      m('Mint Monsoon','slow','all',M(55,{def:49,drain:25}),F('spd',-27,4.8)),
      red('Rubber Soul','Draining a slowed foe copies half the healing to the shielded ally.')),
    // 51 Bruno McPatch · Frontline repairs
    kit(119,5.6,
      m('Patchwork Punch','rend','front',D(46,{def:30}),F('atk',-9,2)),
      m('Spare Springs','cover','weak2',shield(72,68),F('spd',19,3.9)),
      m('Disco Fault','quake','all',D(82,{def:61,vs:'haste',bonus:42}),on('pair',push(52,2.3))),
      red('Double Stitch','Hasted allies gain 18% extra armor while shielded.')),
    // 52 Zeke Skatespark · Accelerating sweeper
    kit(142,5.8,
      m('Live Bearings','ramp','front',D(57),on('self',F('spd',8,5,3))),
      m('Kickstart','ramp','self',energy(25),F('atk',26,4),on('front',D(95))),
      m('Short Circuit','nova','all',M(159,{vs:'haste',bonus:38}),energy(-9)),
      red('Redline','Surplus energy becomes bonus magic damage on the next Short Circuit.')),
    // 53 Vivi Loop · Evasive multi-hit dancer
    kit(101,5.7,
      m('Downbeat Kick','flurry','low',D(32,{hits:2,vs:'slow',bonus:33})),
      m('Tiptoe Tempo','evade','self',C('immune',1.3),F('spd',29,4.1),on('low',D(83))),
      m('Ribbon Spiral','flurry','pair',D(57,{hits:4,vs:'haste',bonus:35})),
      red('Light Anklet','Evading a hit passes haste to the slowest ally.')),
    // 54 Iris Jumpcut · Anti-carry burst
    kit(103,5.2,
      m('Close Focus','rend','ace',D(57),C('mark',2.2)),
      m('Strobe Cut','stun','ace',M(84),C('blind',3.5),C('stun',1.2)),
      m('Smash Edit','burst','ace',strip(2),D(308,{vs:'debuff',bonus:40})),
      red('Director’s Call','A critical hit against a marked enemy refreshes the mark.')),
    // 55 Riff Riot · Fire amplifier
    kit(135,6,
      m('Flame Pick','burn','front',D(47),burn(9,3)),
      m('Amp Overload','weaken','all',M(38),F('reality',-27,4),on('self',F('atk',14,4))),
      m('Six String Inferno','nova','all',M(129,{vs:'burn',bonus:45}),burn(13,3)),
      red('Studded Rhythm','Starting a burn gives one nearby ally 10% ATK for 3s.')),
    // 56 Chef Spagadget · Recovery over time
    kit(109,5.3,
      m('Pasta Twirl','heal','weak',regen(23,3),energy(3)),
      m('Sandwich Shower','restore','team',heal(64),on('weak2',regen(21,4))),
      m('Cloudside Buffet','restore','team',regen(42,5),F('atk',23,5)),
      red('Double Spoon','Allies with regeneration receive an extra 12 energy after using an active.')),
    // 57 Lulla Nocturne · Pure disruption support
    kit(113,6.3,
      m('Velvet Flutter','silence','charged',steal(6),F('reality',-24,2.6)),
      m('Drowsy Refrain','silence','ace',C('charm',2.8),F('atk',-21,4)),
      m('Moonlit Migration','drain','all',energy(-24),C('curse',4.5),on('friends',energy(15))),
      red('Lunar Coronet','Every charmed enemy increases team energy gain by 15%.')),
    // 58 The Riftwright · Portal displacement
    kit(127,5.1,
      m('Slip Aperture','silence','front',M(51),F('reality',-21,2.3)),
      m('Fold Space','stun','front',M(75),push(90,3.1),on('back',trap(68,4))),
      m('Gravity Well','drain','all',M(86,{vs:'fracture',bonus:47}),steal(9),F('spd',-25,3.5)),
      red('Point of No Return','Displaced foes cannot gain energy until they regain the front.')),
    // 59 Vanta Pounce · Trap assassin
    kit(96,5.3,
      m('Dusk Gauntlet','hunt','back',D(57),F('mend',-34,2)),
      m('Ultrasonic Snare','silence','back',trap(109,4.9),C('silence',2.1)),
      m('Night Ambush','hunt','back',D(249,{vs:'debuff',bonus:57}),steal(18)),
      red('Soft Paws','Entering a wave adds a free trap to the enemy with the most energy.'))
  ];
  // Foe atlas order, three real attacks per enemy. Bosses use their own
  // rotations, never the generic abilities assigned to the hero roster.
  const enemies=[
    // 00 Beam Imp, 01 Camerabot, 02 Jelly Jaw
    kit(93,5.9,
      m('Flicker Beam','silence','front',M(51),F('reality',-16,2.3)),
      m('Static Prong','silence','charged',M(74),energy(-16)),
      m('Ultraviolet Flare','nova','all',M(87,{vs:'fracture',bonus:38}))),
    kit(107,6,
      m('Ruby Aperture','burn','back',M(48),burn(8,3)),
      m('Film Tracker','rend','ace',C('mark',5),F('def',-22,4)),
      m('Blown Highlight','burst','marked',D(231,{vs:'marked',bonus:62}))),
    kit(101,6.1,
      m('Ooze Bite','leech','front',D(61,{drain:37})),
      m('Sticky Pool','slow','pair',F('spd',-21,3.5),poison(10,3)),
      m('Acid Comet','plague','all',M(64),poison(13,4))),
    // 03 Scarlet Guard, 04 Nightwing, 05 Shade Weaver
    kit(109,5.1,
      m('Crooked Cut','rend','front',D(59),F('def',-18,2.6)),
      m('Spike Check','taunt','self',C('taunt',2.5),F('reflect',22,3)),
      m('Siege Axe','quake','pair',D(128,{vs:'break',bonus:45}),push(35,2))),
    kit(85,5.5,
      m('Night Nip','hunt','low',D(55,{drain:19,vs:'wounded',bonus:39})),
      m('Wing Feint','evade','self',C('immune',1.25),on('back',C('blind',2.2))),
      m('Roost Rush','hunt','low',D(216,{vs:'curse',bonus:53}))),
    kit(117,6.3,
      m('Veil Spark','silence','ace',M(41),C('curse',2.3)),
      m('Violet Padlock','silence','charged',C('silence',2.6),steal(14)),
      m('Face of Panic','weaken','all',F('atk',-19,4),on('ace',C('charm',2.5)))),
    // 06 Shogun, 07 Bone Archer, 08 Glacier Toad, 09 Gargoyle
    kit(114,6,
      m('Guard Split','rend','front',D(43,{def:30}),sunder(22)),
      m('Golden Standard','taunt','self',C('taunt',3.1),on('team',F('def',24,4))),
      m('Crag Cutter','quake','pair',D(125,{def:57}),C('stun',1.3))),
    kit(96,5.6,
      m('Bile Arrow','burn','marked',D(43),poison(9,3)),
      m('Widow Hood','silence','back',C('mark',4.8),F('mend',-42,4)),
      m('Needle Rain','flurry','rear2',D(59,{hits:3,vs:'poison',bonus:48}))),
    kit(120,6.4,
      m('Glacial Tongue','slow','front',M(46),F('spd',-14,2.3)),
      m('Ice Jaw Snare','stun','swift',trap(73,4.8)),
      m('Sleet Barrage','freeze','all',M(56,{vs:'slow',bonus:54}),C('freeze',1.2))),
    kit(126,6.6,
      m('Wing Splint','heal','weak',heal(70),F('def',13,2)),
      m('Watchtower Ward','cover','tank',shield(107,53),clean(1)),
      m('Stone Renewal','restore','team',heal(118),regen(19,3))),
    // 10 Cinder King, 11 Brass Titan, 12 Reef Terror
    kit(118,6.2,
      m('Magma Knuckle','burn','front',D(59),burn(11,3)),
      m('Crown of Embers','rally','team',F('atk',24,4),on('pair',burn(18,4))),
      m('Caldera Tide','nova','all',M(109,{vs:'burn',bonus:53}),F('mend',-35,4))),
    kit(119,6.8,
      m('Volt Cleaver','rend','pair',D(43,{def:19}),F('def',-23,2.3)),
      m('Pressure Plating','taunt','self',C('taunt',3),F('reflect',34,3),shield(73,65)),
      m('Gear Rupture','quake','all',D(78,{def:54,vs:'break',bonus:45}),on('front',C('stun',1.5)))),
    kit(107,5.9,
      m('Undertow Lash','stun','front',M(61),push(18,1.5)),
      m('Inky Surge','weaken','rear2',C('blind',2.6),F('reality',-33,4)),
      m('Trench Vortex','drain','all',M(92,{vs:'fracture',bonus:41}),steal(8),F('spd',-20,3))),
    // 13 Solar Fang, 14 Final Cut
    kit(102,5.4,
      m('Coronal Claw','hunt','low',D(73,{vs:'marked',bonus:42})),
      m('Eclipse Guard','cover','self',shield(99),F('spd',32,3.5),on('low',C('mark',4))),
      m('Noon Roar','hunt','marked',D(275,{vs:'wounded',bonus:43}),on('all',F('atk',-17,3)))),
    kit(128,6.5,
      m('Splice Lash','silence','charged',M(56),steal(4)),
      m('Director’s Hex','weaken','all',C('curse',4.2),on('ace',C('silence',2.5))),
      m('Devour the Reel','nova','all',strip(1),M(117,{drain:19,vs:'curse',bonus:57})))
  ];
  return {heroes,enemies};
})();


// Identity and progression stay indexed by the original atlas and save IDs.
// effects contains HUD animation cues. The combat rules live in kit.moves.
const CAST=[
  ["Mossknuckle", "Tank", "Green", 132, 15, 17, 80],
  ["Bao Boulderbelly", "Tank", "Yellow", 126, 14, 16, 85],
  ["Saffron Claw", "DPS", "Red", 82, 23, 9, 108],
  ["Iri & Skyrush", "DPS", "Blue", 85, 24, 8, 110],
  ["Koru Frostpaw", "DPS", "Red", 80, 25, 8, 106],
  ["Major Waddle", "DPS", "Yellow", 78, 21, 10, 102],
  ["Pippa Petalbeat", "Support", "Purple", 88, 14, 11, 100],
  ["Elder Reedback", "Support", "Green", 92, 15, 12, 92],
  ["Dr. Inkwatt", "Specialist", "Blue", 82, 20, 10, 100],
  ["Captain Springfist", "Specialist", "Yellow", 90, 19, 11, 98],
  ["Rime & Pip", "Tank", "Blue", 124, 15, 15, 88],
  ["Brasswall Briggs", "Tank", "Yellow", 130, 16, 17, 82],
  ["Ren Redleaf", "DPS", "Red", 80, 24, 9, 108],
  ["Mantis Flux", "DPS", "Green", 86, 22, 10, 102],
  ["Fuchsia Flare", "DPS", "Red", 78, 23, 8, 112],
  ["Vesper Quill", "DPS", "Purple", 76, 24, 8, 104],
  ["Aster Glowguard", "Support", "Green", 94, 13, 13, 92],
  ["Morty Mercy", "Support", "Purple", 86, 16, 10, 98],
  ["Professor Fizzcoil", "Specialist", "Blue", 80, 19, 11, 96],
  ["Vorr the Hollow", "Specialist", "Purple", 90, 21, 10, 95],
  ["Terra Tumble", "Tank", "Yellow", 128, 15, 18, 80],
  ["Snapjaw Rex", "Tank", "Red", 122, 16, 15, 90],
  ["Kiri Gale", "DPS", "Blue", 80, 22, 9, 112],
  ["Wisp Wilder", "DPS", "Purple", 78, 23, 8, 110],
  ["Sabre Tide", "DPS", "Blue", 84, 22, 10, 104],
  ["Ronin Razorclaw", "DPS", "Red", 88, 25, 10, 102],
  ["Coral Fizz", "Support", "Yellow", 92, 13, 12, 96],
  ["Prince Wishwick", "Support", "Purple", 84, 15, 10, 102],
  ["Jett & Hoot", "Specialist", "Blue", 82, 19, 10, 100],
  ["Buzznik", "Specialist", "Green", 84, 20, 9, 106],
  ["Bongo Bronzefist", "Tank", "Yellow", 134, 16, 16, 82],
  ["Baron Brrr", "Tank", "Blue", 122, 14, 16, 86],
  ["Sir Flambolt", "DPS", "Red", 84, 22, 10, 104],
  ["The Clanklets", "DPS", "Yellow", 76, 21, 8, 108],
  ["Trixie Rebound", "DPS", "Purple", 80, 23, 9, 102],
  ["Bramblebeard", "DPS", "Green", 88, 20, 11, 95],
  ["Lady Rosabelle", "Support", "Purple", 86, 15, 10, 104],
  ["Maestro Gumdrop", "Support", "Yellow", 84, 14, 10, 102],
  ["Doc Sloshington", "Specialist", "Blue", 82, 18, 11, 94],
  ["El Rompelonas", "Specialist", "Red", 94, 21, 12, 92],
  ["Stitchvolt", "Tank", "Green", 135, 16, 17, 78],
  ["Fangmoor", "Tank", "Red", 120, 16, 14, 92],
  ["Count Vesperell", "DPS", "Purple", 82, 24, 9, 106],
  ["Pharaoh Khamsin", "DPS", "Yellow", 86, 21, 11, 96],
  ["Silas Boltwick", "DPS", "Red", 80, 25, 9, 104],
  ["Inspector Holloway", "DPS", "Blue", 75, 23, 7, 112],
  ["Dr. Otto Arcwell", "Support", "Blue", 84, 15, 10, 95],
  ["Lenora Briar", "Support", "Green", 86, 14, 11, 98],
  ["Oddwick", "Specialist", "Purple", 82, 18, 10, 100],
  ["Bram Bellows", "Specialist", "Yellow", 92, 19, 12, 90],
  ["Jigglemint", "Tank", "Green", 134, 12, 18, 78],
  ["Bruno McPatch", "Tank", "Yellow", 130, 15, 16, 80],
  ["Zeke Skatespark", "DPS", "Red", 78, 23, 8, 112],
  ["Vivi Loop", "DPS", "Purple", 76, 23, 8, 112],
  ["Iris Jumpcut", "DPS", "Yellow", 82, 21, 9, 102],
  ["Riff Riot", "DPS", "Red", 80, 24, 8, 108],
  ["Chef Spagadget", "Support", "Blue", 84, 15, 10, 100],
  ["Lulla Nocturne", "Support", "Purple", 86, 16, 10, 106],
  ["The Riftwright", "Specialist", "Blue", 82, 21, 9, 108],
  ["Vanta Pounce", "Specialist", "Purple", 88, 21, 11, 104],
].map(([name,role,rune,hp,atk,def,spd],id)=>{
  const kit=SKILL_BOOK.heroes[id];
  return {id,name,studio:Math.floor(id/10),role,rune,hp,atk,def,spd,kit,
    moves:kit.moves.map(m=>m.name),effects:kit.moves.map(m=>m.cue),
    badgeIds:BADGE_WHEELS[id],
    recipes:BADGE_WHEELS[id].map((wheel,r)=>wheel.map((_,s)=>recipe(r,s,id)))};
});
function blankHero(id){
  return {id,stars:+STARTERS.includes(id),level:1,xp:0,rank:0,bits:0,shards:0,skills:[1,1,1,0]};
}
function badgeGains(role,r,s){
  const f=r+1;
  const focus={Tank:[5*f,0,f,0],DPS:[0,2*f,0,0],Support:[4*f,f,0,0],Specialist:[0,f,0,1]}[role];
  return [[0,2*f,0,0],[10*f,0,0,0],[0,0,2*f,0],[0,0,0,2],focus,[3*f,f,f,1]][s];
}
function stats(h){
  const c=CAST[h.id],mult=1+.065*(h.level-1)+.19*(Math.max(1,h.stars)-1);
  const t=[c.hp*mult,c.atk*mult,c.def*(1+.03*(h.level-1)+.12*(Math.max(1,h.stars)-1)),c.spd];
  for(let r=0;r<=h.rank;r++)for(let s=0;s<6;s++)if(r<h.rank||h.bits&(1<<s)){
    badgeGains(c.role,r,s).forEach((n,i)=>t[i]+=n);
  }
  const [hp,atk,def,spd]=t.map(Math.round);
  return {...c,hp,atk,def,spd,rank:h.rank,skills:h.skills.map(v=>Math.min(h.level,v)),level:h.level,stars:h.stars,
    power:Math.round(hp+atk*5+def*3+spd*.6+2*(h.skills[0]+(h.rank?h.skills[1]:0)+h.skills[2]))};
}
function addHeroXP(h,xp){
  h.xp+=xp;
  while(h.level<100 && h.xp>=heroXPToNext(h.level)){
    h.xp-=heroXPToNext(h.level++);
  }
  if(h.level===100)h.xp=0;
}
const positionOrder=h=>h.role==='Tank'?0:h.role==='Support'?2:1;
const arrange=list=>list.slice().sort((a,b)=>positionOrder(a)-positionOrder(b));
const teamPower=list=>list.reduce((t,h)=>t+h.power,0);

// Battle direction, indexed like the body sheets. The anchor is the hand or
// weapon tip in the ORIGINAL artwork (%). Mirroring happens in the renderer.
// Stance / basic, active, ultimate / anchor X,Y / glint / emblem / celebration.
// This table never enters saves or the combat power calculation.
const STAGE_DIRECTIONS = [
  // DreamWorks
  'root   ram guard slam    75 61 9afe65 leaf     roar',    // Mossknuckle
  'root   palm guard chant  82 50 ffc653 yin      bow',
  'quick  claw vault blitz  74 47 ff9137 fang     flip',
  'wing   soar jet dive    85 41 63bfff star     spiral',
  'quick  ram pounce blitz  76 53 a6dfff frost    kick',
  'quick  blink chant blink 79 53 ffc343 wind     salute',
  'float  bloom chant bloom 85 40 ff80c8 flower   bloom',
  'sage   ward ward bloom   80 27 82fc8b leaf     bow',
  'float  beam hex vortex   89 39 51eaff orbit    spiral',
  'quick  palm feint vault  80 47 ffd253 bolt     kick',
  // Cartoon Network
  'root   claw ward storm   78 52 79eeff frost    salute',
  'root   ram guard slam    77 49 ffad40 cog      roar',
  'quick  blink claw blink  81 36 ff523b leaf     bow',
  'wing   dive surge blitz  76 48 aeef32 fang     spiral',
  'float  hex gust storm    81 41 ff6cae flower   bloom',
  'wing   soar hex dive     79 47 c09aff moon     bow',
  'sage   ward chant ward   78 52 66ffac star     salute',
  'float  reap hex bloom    74 24 c680ff moon     spiral',
  'sage   lob beam storm    79 51 6cd9ff orbit    kick',
  'float  blink hex vortex  81 52 dd69ff mask     roar',
  // Nickelodeon
  'root   ram guard slam    72 55 ffbb54 crystal  roar',
  'root   pounce guard ram  72 39 ff5f37 fang     kick',
  'quick  vault chant gust  80 34 92f8ff wind     spiral',
  'float  hex feint storm   76 49 74ffcf moon     bloom',
  'quick  claw vault blink  84 46 52cfff wave     flip',
  'quick  claw blink volley 79 68 ff6354 fang     bow',
  'sage   bloom gust bloom  84 32 ffe963 star     bloom',
  'float  hex ward vortex   83 32 ffaa4a star     salute',
  'wing   beam lob gust     79 30 64caff cog      spiral',
  'wing   dive gust storm   81 53 bfff45 orbit    flip',
  // Illumination
  'root   ram guard slam    82 59 ffbe50 leaf     roar',
  'root   beam jet guard    85 44 88eeff frost    salute',
  'quick  vault soar dive   72 49 ff782f flame    flip',
  'root   ram lob blitz     78 53 ffdb47 cog      kick',
  'quick  blink vault dive  80 48 e687ff star     flip',
  'root   palm reap ram     78 43 98e64c leaf     roar',
  'sage   bloom ward chant  78 24 ff6bab flower   bow',
  'sage   chant chant gust  77 60 ffd94d music    kick',
  'sage   lob vortex storm  80 45 79f981 orbit    salute',
  'root   palm pounce slam  83 39 ff7e34 bolt     roar',
  // Monsters
  'root   ram guard surge   77 58 93ff48 bolt     roar',
  'quick  claw chant pounce 78 47 ff615d moon     kick',
  'float  blink feint reap  79 49 f36595 fang     bow',
  'sage   gust hex storm    80 50 ffd373 mask     salute',
  'shot   dart beam volley  84 53 ff9568 crystal  salute',
  'quick  blink feint blitz 77 45 a3e2ff mask     flip',
  'sage   beam bloom chant  78 50 42dfff bolt     kick',
  'sage   ward bloom ward   71 32 9bf781 flower   bow',
  'sage   jet lob vortex    74 53 de82ff orbit    roar',
  'root   palm gust slam    81 48 ffd841 music    salute',
  // Sony
  'spring pounce ward gust  82 60 70ffce wave     kick',
  'root   ram ward slam     78 56 ffab37 cog      roar',
  'quick  blink surge blitz 71 77 ff563c bolt     flip',
  'quick  vault feint blitz 78 52 f489ff music    spiral',
  'shot   dart beam blink   83 42 ffff9a crystal  salute',
  'sage   jet gust storm    64 55 ff663f music    kick',
  'shot   lob bloom chant   80 32 ffa85b cog      bow',
  'wing   hex gust vortex   78 45 c987ff moon     spiral',
  'float  hex lob vortex    77 24 74abff orbit    bloom',
  'quick  blink gust blitz  75 67 df87ff fang     flip'
].map(readDirection);

const ENEMY_DIRECTIONS = [
  'float  beam hex storm    23 66 fc57e9 star    spiral',
  'shot   beam dart volley  23 45 ff4b55 cog     salute',
  'spring pounce lob dive   38 61 b8ff34 wave    kick',
  'root   claw guard slam   16 37 ff523a fang    roar',
  'wing   dive feint soar   38 62 c27bff moon    flip',
  'float  hex beam vortex   19 46 e572ff mask    bloom',
  'root   claw guard slam   20 75 ffc742 crystal bow',
  'shot   dart hex volley   12 48 a7f165 fang    salute',
  'spring jet pounce storm  30 57 75eaff frost   kick',
  'wing   bloom ward chant  26 62 a6deff wind    spiral',
  'root   ram chant slam    21 57 ff742e flame   roar',
  'root   claw guard slam   20 29 65eaff bolt    salute',
  'float  reap gust vortex  23 58 db78ff wave    spiral',
  'quick  pounce guard dive 24 41 ffbc33 star    roar',
  'root   jet hex vortex    45 58 8fff53 cog     bow'
].map(readDirection);
function readDirection(row,index){
  const [stance,basic,active,ultimate,x,y,hue,sigil,win]=row.split(/\s+/);
  return {stance,actions:[basic,active,ultimate],x:+x,y:+y,hue:'#'+hue,sigil,win,
    rhythm:(index*43+17)%101};
}
function stageDirection(u){
  return (u.foe!=null?ENEMY_DIRECTIONS[u.foe]:STAGE_DIRECTIONS[u.id])||
    STAGE_DIRECTIONS[{Tank:0,Support:6,Specialist:8,DPS:2}[u.role]??2];
}


