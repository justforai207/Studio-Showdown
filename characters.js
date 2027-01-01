'use strict';
// The stable zero-based ID is the row index. Never reorder IDs in an existing save.
const STUDIOS=['DreamWorks Animation','Cartoon Network','Nickelodeon','Illumination / Universal','Universal Monsters / Classic Horror','Sony Pictures Animation'];
const ROLES=['Tank','DPS','Specialist','Support'];
const TIERS=['Grey','Green','Blue','Blue +1','Purple','Purple +1'];
const COLORS=['#cfdbec','#50e295','#36bcff','#80dcff','#bc77ff','#f596ff'];
const STARS=[20,30,50,80,120];
const STARTERS=[0,2,22,18,36];
const BADGES=['Power','Vitality','Guard','Haste','Focus','Studio Crest'];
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
  moves:[basic,active,ult,trait],effects:['basic',a,u,'locked'], recipes:TIERS.map((_,r)=>BADGES.map((_,s)=>recipe(r,s)))
}));
function blankHero(id){
  return {id,stars:+STARTERS.includes(id),level:1,xp:0,rank:0,bits:0,shards:0,skills:[1,1,1,0]};
}
// Common inventory stores individual badge components. Blue +1 components are fragments.
function recipe(rank,slot){
  const n=(slot+1)%6;
  return [ [[slot,1]], [[6+slot,1]], [[12+slot,1]], [[18+slot,2]],
    [[18+slot,2],[12+n,1],[6+slot,1]], [[18+slot,3],[18+n,2],[12+slot,2]] ][rank];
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
