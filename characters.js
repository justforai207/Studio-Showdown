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
// Name, role, rune, HP, ATK, DEF, SPD, four move names, active and ultimate effects
const CAST=[
  ["Mossknuckle", "Tank", "Green", 132, 15, 17, 80, "Bog Bash", "Mossy Bulwark", "Swamp Stomp", "Thick Hide", "taunt", "quake"],
  ["Bao Boulderbelly", "Tank", "Yellow", 126, 14, 16, 85, "Palm Strike", "Dumpling Break", "Dragon Pulse", "Inner Balance", "mend", "wall"],
  ["Saffron Claw", "DPS", "Red", 82, 23, 9, 108, "Claw Rush", "Tiger Pounce", "Crimson Cyclone", "Silent Step", "rend", "flurry"],
  ["Iri & Skyrush", "DPS", "Blue", 85, 24, 8, 110, "Tail Whip", "Plasma Spark", "Night Dive", "Wingmate", "burn", "nova"],
  ["Koru Frostpaw", "DPS", "Red", 80, 25, 8, 106, "Iron Knuckle", "Nerve Pinch", "Thousand Strikes", "Scroll Seeker", "stun", "burst"],
  ["Major Waddle", "DPS", "Yellow", 78, 21, 10, 102, "Flipper Chop", "Flank Order", "Deep Cover", "Ice Cold", "rally", "hunt"],
  ["Pippa Petalbeat", "Support", "Purple", 88, 14, 11, 100, "Beat Drop", "Harmony", "Festival Chorus", "Encore", "heal", "restore"],
  ["Elder Reedback", "Support", "Green", 92, 15, 12, 92, "Cane Tap", "Jade Shelter", "Jade Rebirth", "Ancient Wisdom", "cover", "revive"],
  ["Dr. Inkwatt", "Specialist", "Blue", 82, 20, 10, 100, "Pulse Shot", "Gravity Ray", "Brain Storm", "Contingency", "slow", "drain"],
  ["Captain Springfist", "Specialist", "Yellow", 90, 19, 11, 98, "Cape Snap", "Heroic Pose", "Elastic Impact", "Traction", "silence", "quake"],
  ["Rime & Pip", "Tank", "Blue", 124, 15, 15, 88, "Sword Stretch", "Shape Shift", "Adventure Rush", "Best Buds", "cover", "wall"],
  ["Brasswall Briggs", "Tank", "Yellow", 130, 16, 17, 82, "Servo Punch", "System Patch", "Sonic Cannon", "Power Core", "mend", "nova"],
  ["Ren Redleaf", "DPS", "Red", 80, 24, 9, 108, "Quick Draw", "Steel Arc", "Last Light", "Path of Honor", "rend", "burst"],
  ["Mantis Flux", "DPS", "Green", 86, 22, 10, 102, "Alien Jab", "Wild Charge", "Omni Surge", "Adaptation", "ramp", "flurry"],
  ["Fuchsia Flare", "DPS", "Red", 78, 23, 8, 112, "Laser Wink", "Frost Breath", "Petal Storm", "Leading Light", "slow", "nova"],
  ["Vesper Quill", "DPS", "Purple", 76, 24, 8, 104, "Soul Dart", "Shadow Bind", "Dark Eclipse", "Meditation", "silence", "leech"],
  ["Aster Glowguard", "Support", "Green", 94, 13, 13, 92, "Shield Toss", "Bubble Guard", "Healing Glow", "Gem Heart", "cover", "restore"],
  ["Morty Mercy", "Support", "Purple", 86, 16, 10, 98, "Bone Tap", "Death Toll", "Second Chance", "Final Favor", "weaken", "revive"],
  ["Professor Fizzcoil", "Specialist", "Blue", 80, 19, 11, 96, "Beaker Blast", "Shrink Ray", "Lab Overload", "Calculation", "weaken", "freeze"],
  ["Vorr the Hollow", "Specialist", "Purple", 90, 21, 10, 95, "Talon Lash", "Dread Mark", "Shape of Fear", "Eternal Shadow", "burn", "drain"],
  ["Terra Tumble", "Tank", "Yellow", 128, 15, 18, 80, "Stone Fist", "Earth Wall", "Fault Line", "Tremor Sense", "taunt", "wall"],
  ["Snapjaw Rex", "Tank", "Red", 122, 16, 15, 90, "Sai Jab", "Shell Spin", "Street Fury", "Last Stand", "ramp", "quake"],
  ["Kiri Gale", "DPS", "Blue", 80, 22, 9, 112, "Wind Flick", "Air Scooter", "Elemental Vortex", "Spirit Guide", "rally", "nova"],
  ["Wisp Wilder", "DPS", "Purple", 78, 23, 8, 110, "Ghost Bolt", "Phase Step", "Spectral Scream", "Sixth Sense", "evade", "freeze"],
  ["Sabre Tide", "DPS", "Blue", 84, 22, 10, 104, "Blade Cut", "Twin Strike", "Leading Edge", "Discipline", "rend", "hunt"],
  ["Ronin Razorclaw", "DPS", "Red", 88, 25, 10, 102, "Steel Slash", "Razor Trap", "Bladed Tempest", "Foot Command", "burn", "flurry"],
  ["Coral Fizz", "Support", "Yellow", 92, 13, 12, 96, "Spatula Slap", "Bubble Bath", "Best Day Ever", "Absorbent", "clean", "restore"],
  ["Prince Wishwick", "Support", "Purple", 84, 15, 10, 102, "Star Toss", "Lucky Wish", "Wish Reversal", "Lucky Hat", "heal", "revive"],
  ["Jett & Hoot", "Specialist", "Blue", 82, 19, 10, 100, "Zap Bolt", "Brain Blast", "Time Distortion", "Genius", "stun", "drain"],
  ["Buzznik", "Specialist", "Green", 84, 20, 9, 106, "Ionic Sting", "Signal Jam", "Invasion Fleet", "Conqueror", "silence", "nova"],
  ["Bongo Bronzefist", "Tank", "Yellow", 134, 16, 16, 82, "Barrel Smash", "Chest Drum", "Jungle Quake", "Heavyweight", "taunt", "quake"],
  ["Baron Brrr", "Tank", "Blue", 122, 14, 16, 86, "Freeze Shot", "Cold Front", "Moon Shield", "Mastermind", "slow", "wall"],
  ["Sir Flambolt", "DPS", "Red", 84, 22, 10, 104, "Spring Kick", "Fire Spin", "Meteor Leap", "Extra Life", "burn", "burst"],
  ["The Clanklets", "DPS", "Yellow", 76, 21, 8, 108, "Gadget Toss", "Banana Peel", "Crowd Chaos", "Buddy System", "stun", "flurry"],
  ["Trixie Rebound", "DPS", "Purple", 80, 23, 9, 102, "Bank Shot", "Ricochet", "Full Magnitude", "Trajectory", "evade", "hunt"],
  ["Bramblebeard", "DPS", "Green", 88, 20, 11, 95, "Root Whack", "Briar Grip", "Forest Wrath", "Seedkeeper", "weaken", "leech"],
  ["Lady Rosabelle", "Support", "Purple", 86, 15, 10, 104, "Parasol Tap", "Royal Care", "Rosepetal Waltz", "Grace", "heal", "restore"],
  ["Maestro Gumdrop", "Support", "Yellow", 84, 14, 10, 102, "Mic Check", "Sound Check", "Final Chorus", "Stage Presence", "rally", "revive"],
  ["Doc Sloshington", "Specialist", "Blue", 82, 18, 11, 94, "Flask Toss", "Gravity Serum", "Chemical Spill", "Catalyst", "slow", "plague"],
  ["El Rompelonas", "Specialist", "Red", 94, 21, 12, 92, "Flying Elbow", "Ring Shock", "Wild Slam", "Showman", "rend", "quake"],
  ["Stitchvolt", "Tank", "Green", 135, 16, 17, 78, "Bolt Fist", "Storm Coil", "Reanimation", "Resistor", "taunt", "wall"],
  ["Fangmoor", "Tank", "Red", 120, 16, 14, 92, "Claw Swipe", "Pack Howl", "Moon Frenzy", "Blood Moon", "ramp", "leech"],
  ["Count Vesperell", "DPS", "Purple", 82, 24, 9, 106, "Fang Strike", "Night Wings", "Crimson Feast", "Ancient Blood", "evade", "leech"],
  ["Pharaoh Khamsin", "DPS", "Yellow", 86, 21, 11, 96, "Sand Lash", "Cursed Wrap", "Dust Storm", "Entombed", "slow", "plague"],
  ["Silas Boltwick", "DPS", "Red", 80, 25, 9, 104, "Silver Bolt", "Hunter Mark", "Dawn Volley", "Tracker", "rend", "hunt"],
  ["Inspector Holloway", "DPS", "Blue", 75, 23, 7, 112, "Hidden Kick", "Vanish", "Blindside", "Unseen", "evade", "burst"],
  ["Dr. Otto Arcwell", "Support", "Blue", 84, 15, 10, 95, "Spark Throw", "Defibrillate", "Lightning Rod", "Spark of Life", "heal", "revive"],
  ["Lenora Briar", "Support", "Green", 86, 14, 11, 98, "Rose Dart", "Cleansing Light", "Gothic Veil", "Resilience", "clean", "restore"],
  ["Oddwick", "Specialist", "Purple", 82, 18, 10, 100, "Coil Whip", "Toxic Brew", "Strange Experiment", "Lab Rat", "burn", "plague"],
  ["Bram Bellows", "Specialist", "Yellow", 92, 19, 12, 90, "Bell Swing", "Chime", "Cathedral Peal", "Sanctuary", "stun", "freeze"],
  ["Jigglemint", "Tank", "Green", 134, 12, 18, 78, "Goo Jab", "Stretch Guard", "Slime Flood", "Rebound", "mend", "wall"],
  ["Bruno McPatch", "Tank", "Yellow", 130, 15, 16, 80, "Hammer Fist", "Spare Parts", "Dance Floor", "Built Tough", "cover", "quake"],
  ["Zeke Skatespark", "DPS", "Red", 78, 23, 8, 112, "Voltage Jab", "Power Charge", "Circuit Break", "Hidden Spark", "ramp", "nova"],
  ["Vivi Loop", "DPS", "Purple", 76, 23, 8, 112, "Drum Kick", "Grace Step", "Sky Pirouette", "Lightfoot", "evade", "flurry"],
  ["Iris Jumpcut", "DPS", "Yellow", 82, 21, 9, 102, "Lens Bash", "Flash Cut", "Action Sequence", "Director", "stun", "burst"],
  ["Riff Riot", "DPS", "Red", 80, 24, 8, 108, "Pick Strike", "Feedback", "Power Chord", "Rebel Beat", "rally", "nova"],
  ["Chef Spagadget", "Support", "Blue", 84, 15, 10, 100, "Fork Toss", "Snack Shower", "Cloud Buffet", "Second Helping", "heal", "restore"],
  ["Lulla Nocturne", "Support", "Purple", 86, 16, 10, 106, "Bat Bite", "Night Breeze", "Midnight Flight", "Moonchild", "clean", "revive"],
  ["The Riftwright", "Specialist", "Blue", 82, 21, 9, 108, "Portal Tap", "Spatial Fold", "Event Horizon", "Singularity", "slow", "drain"],
  ["Vanta Pounce", "Specialist", "Purple", 88, 21, 11, 104, "Gauntlet Hit", "Sonic Trap", "Midnight Ambush", "Silent Pace", "silence", "hunt"],
].map(([name,role,rune,hp,atk,def,spd,basic,active,ult,trait,a,u],id)=>({
  id,name,studio:Math.floor(id/10),role,rune,hp,atk,def,spd,
  moves:[basic,active,ult,trait],effects:['basic',a,u,'locked'], badgeIds:BADGE_WHEELS[id],
  recipes:BADGE_WHEELS[id].map((wheel,r)=>wheel.map((_,s)=>recipe(r,s,id)))
}));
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
