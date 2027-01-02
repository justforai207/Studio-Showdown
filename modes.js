'use strict';
const CHAPTERS=['Enchanted Valley','Signal City','Tidal Isles','Neon Studios','Midnight Keep','Rivalry Rift','The Showdown'];
const SETS=[0,1,4,5,2,6,3];
const BOSS_IDS=[10,11,12,13,14,11,14];
const STUDIO_ARCS=[...STUDIOS.slice(0,5),'Sony Pictures Animation · Crossover','All studios · Finale'];
const STORIES=[
  'The valley projector is spitting sparks. Track the fire back to Cinder King.',
  'Brass Titan hijacked the city broadcast. Fight up to the transmission deck.',
  'Reef Terror is pulling the sets out to sea. Break the blockade at low tide.',
  'The backlot goes dark one street at a time. Follow the tracks of Solar Fang.',
  'Final Cut has stolen the last reel. Cross the castle before the moon sets.',
  'Rival studios have crossed into the rift. Expect mixed teams in every wave.',
  'Bring the reels to the premiere. The last screening ends with three bosses.'
];
const FOES=['Beam Imp','Camerabot','Jelly Jaw','Scarlet Guard','Nightwing','Shade Weaver','Shogun','Bone Archer','Glacier Toad','Gargoyle','Cinder King','Brass Titan','Reef Terror','Solar Fang','Final Cut'];
const DOCKS=['Cargo Barge','Bullion Ferry','Script Ship'];
const DOCK_LIMIT=3;
// Missions use zero-based ship and tier indices. Rank is the combat/portrait
// family. The Port has two extra grades without changing the hero rank IDs.
const DOCK_TIERS=[
  {roman:'I',  name:'Recruit',       level:10,grade:'Grey',      rank:0,stars:1,scale:1,   stats:[127,23,11]},
  {roman:'II', name:'Deckhand',      level:18,grade:'Green',     rank:1,stars:2,scale:1.6, stats:[215,42,17]},
  {roman:'III',name:'Quartermaster', level:26,grade:'Green +1',  rank:1,stars:2,scale:2.5, stats:[283,59,22]},
  {roman:'IV', name:'First Mate',    level:35,grade:'Blue',      rank:2,stars:3,scale:3.8, stats:[408,88,33]},
  {roman:'V',  name:'Captain',       level:45,grade:'Blue +1/+2',rank:3,stars:4,scale:5.5, stats:[484,110,43]},
  {roman:'VI', name:'Commodore',     level:53,grade:'Purple',    rank:4,stars:4,scale:8,   stats:[590,149,61]},
  {roman:'VII',name:'Admiral',       level:60,grade:'Purple +1', rank:5,stars:5,scale:11.5,stats:[770,198,83]}
];
// Each entry pairs a fixed five with the interaction to watch on the scout.
// Grey squads rely on basics and ultimates only. Bosses retain control resistance.
const DOCK_CREWS=[
  [
    [[2,8,0,4,1], 'Glacier Toad slows the front line before the freeze.'],
    [[2,7,8,3,0], 'Jelly Jaw spreads poison for Bone Archer’s volley.'],
    [[3,5,4,0,8], 'Shade Weaver curses your carry for Nightwing.'],
    [[6,2,8,9,7], 'Cleanse the slow before Glacier Toad unleashes Sleet Barrage.'],
    [[12,2,8,0,4], 'Reef Terror weakens reality for Beam Imp’s flare.'],
    [[10,1,2,7,0], 'Cleanse stacked burns before Cinder King casts Caldera Tide.'],
    [[12,6,5,0,8], 'Disrupt Reef Terror before the magic burst and freeze.']
  ],[
    [[3,2,4,7,6], 'Two armor breakers open the front line for Jelly Jaw.'],
    [[6,9,3,1,4], 'Shogun and Gargoyle protect the backline attackers.'],
    [[2,3,9,7,1], 'Bone Archer marks your back line for Camerabot.'],
    [[6,3,5,4,7], 'Break the double taunt to reach Shade Weaver.'],
    [[11,3,7,9,1], 'Brass Titan exploits broken armor behind a healing ward.'],
    [[13,6,4,1,7], 'Two marks set up Solar Fang’s execution.'],
    [[11,6,9,13,7], 'Break the armored wall before Solar Fang hunts marked allies.']
  ],[
    [[3,5,4,1,0], 'Camerabot wounds the back line for Nightwing to finish.'],
    [[6,0,5,2,8], 'Beam Imp and Shade Weaver drain your most charged hero.'],
    [[6,8,1,4,7], 'A trap stalls your fastest hero while two snipers take aim.'],
    [[3,5,9,0,1], 'Protect your strongest hero from both curse and mark.'],
    [[13,6,5,1,9], 'Silence stalls your response to Solar Fang’s marked strike.'],
    [[14,3,5,4,8], 'Cleanse Final Cut’s curses before Nightwing dives.'],
    [[14,10,5,9,0], 'Stop the curse and burn combo before the two bosses cast.']
  ]
];
// Fine tune the late boss pairings. Two burn sources need less raw damage
// than the more defensive crews to threaten a similarly trained squad.
const DOCK_TUNING=[
  [1,1,1,1,1.07,.92,1.14],
  [1,1,1,1,1,1.12,1],
  [1,1,1,1.17,.98,1,.92]
];
function validDock(m){
  return m?.type==='docks'&&Number.isInteger(m.n)&&m.n>=0&&m.n<DOCKS.length&&
    Number.isInteger(m.tier)&&m.tier>=0&&m.tier<DOCK_TIERS.length;
}
// Highest cleared count per ship. Never mix permanent unlocks with g.docks,
// which the original save loop resets at UTC midnight.
function dockProgress(g){
  const old=g.dockClears,ok=n=>Number.isInteger(n)&&n>=0&&n<=DOCK_TIERS.length;
  if(!Array.isArray(old)||old.length!==DOCKS.length||!DOCKS.every((_,i)=>ok(old[i])))
    g.dockClears=DOCKS.map((_,i)=>Array.isArray(old)&&ok(old[i])?old[i]:0);
  return g.dockClears;
}
function dockAccess(g,m,raid=false){
  if(!validDock(m))return 'Select a ship and tier';
  if(g.level<8)return 'Supply Docks unlocks at profile level 8';
  if(g.day<utcDay())tick(g);
  const cleared=dockProgress(g)[m.n];
  if(m.tier>cleared)return 'Clear Tier '+DOCK_TIERS[m.tier-1].roman+' first';
  if(raid&&m.tier>=cleared)return 'Win a battle on this tier first';
  return g.docks[m.n]>=DOCK_LIMIT?'No daily tries left · Resets at 00:00 UTC':'';
}
function dockWave(m){
  if(!validDock(m))throw new RangeError('Unknown Supply Docks tier');
  const t=DOCK_TIERS[m.tier], [hp,atk,def]=t.stats;
  return arrange(DOCK_CREWS[m.n][m.tier][0].map((id,i)=>{
    const u=enemy(id,t.level,id>=10);
    const tank=u.role==='Tank',ranged=u.role==='DPS';
    const grade=m.tier===4?(i<2?'Blue +2':'Blue +1'):t.grade;
    const boost=(u.boss?1.18:1)*(grade==='Blue +2'?1.09:1)*DOCK_TUNING[m.n][m.tier];
    // Keep kit-level values identical to the existing enemy skill guide.
    u.hp=Math.round(hp*boost*(tank?1.48:ranged?.91:1));
    u.atk=Math.round(atk*boost*(tank?.83:ranged?1.21:1));
    u.def=Math.round(def*boost*(tank?1.42:1));
    u.spd=Math.round(u.spd+2*m.tier);
    u.opening=Math.min(u.opening,4+6*m.tier);
    const power=Math.round(u.hp+5*u.atk+3*u.def+.6*u.spd+(t.rank?6:4));
    return {...u,grade,level:t.level,rank:t.rank,stars:t.stars,power};
  }));
}
const chapterOf=n=>Math.floor(n/15);
const nodeName=n=>(chapterOf(n)+1)+'–'+(n%15+1);
// Keep the original stage-to-hero permutation. No rotation or random focus.
const NORMAL_COST=3, ELITE_COST=12, ELITE_LIMIT=3, BOSS_SHARDS=3;
const ELITE_FOCUS=Array.from({length:105},(_,n)=>(n*17+1)%60);
const shardAt=n=>ELITE_FOCUS[n];
const ELITE_SOURCES=CAST.map(c=>ELITE_FOCUS.flatMap((id,n)=>id===c.id?[n]:[]));
const shardStages=id=>ELITE_SOURCES[id];
const shardStage=id=>shardStages(id)[0];
const chapterBoss=n=>n%15===14;

// Old paid refills were possible only after three plays. Their daily markers
// expire with the normal UTC reset. Never charge for a fourth Elite attempt.
const attemptsLeft=(g,n)=>g.daily?.['eliteRefill'+n]?0:Math.max(0,ELITE_LIMIT-g.attempts[n]);
const refillElite=()=>false;

const CAMPAIGN_TITLES=[
  'The First Spark','Lantern Bridge','The Hollow Oak','Bramble Lane','Ashfall Mill',
  'Glowcap Grove','The Lost Reel','Foxfire Ford','Glasswing Glade','The Old Watchtower',
  'Coal Cart Run','Cinder Steps','The Ember Gate','Firelight Pass','The Cinder Throne',
  'Static at Dawn','Cable Crossing','Radio Row','The Night Express','Platform Zero',
  'Tin Roof Chase','The Relay Station','Antenna Alley','Skyline Switch','The Clockworks',
  'The Newsroom','Uplink Plaza','Live on Air','Tower Ascent','The Broadcast Deck',
  'Saltwind Pier','The Breakwater','Pelican Point','Glasswater Bay','The Sunken Set',
  'Anchor Alley','Moonlit Marina','Gullwing Cliffs','The Tide Pools','The Coral Maze',
  'A Rising Tide','The Ship Graveyard','Lighthouse Bluff','Into the Undertow','The Last Reef',
  'Through the Turnstiles','Marquee Mile','The Prop House','Wardrobe Run','The Soundstage',
  'Lighting Rig','Dolly Track Dash','The Empty Lot','The Stunt Ramp','Blackout Boulevard',
  'Behind the Flats','Spotlight Chase','The Control Room','Flare Corridor','The Solar Chamber',
  'The Castle Road','Gargoyle Gate','Whispering Court','The Hall of Masks','Ghostlight Gallery',
  'Velvet Staircase','The Chiming Hall','Cellar Shadows','The Secret Passage','The Silver Vault',
  'An Empty Ballroom','The Lost Library','A Bell at Midnight','The Cutting Room','The Last Splice',
  'Split Screen','Backlot Breach','Two Skies','The Mirror Lot','Crossed Signals',
  'The Broken Frame','The Long Take','Lights in Reverse','Double Exposure','Collision Course',
  'The Rift Bridge','Parallel Tracks','Falling Scenery','Unstable Ground','The Breach Engine',
  'Opening Night','The Red Carpet','Flashbulb Alley','The Press Line','The Grand Lobby',
  'Balcony Seats','Behind the Curtain','Encore Avenue','The House Lights','The Final Trailer',
  'The Director’s Chair','Reel Change','The Last Cue','Curtain Call','The World Premiere'
];

// Campaign grades subdivide the existing Green and Blue art sets. All grants
// retain the same 48 permanent IDs, inventory colours and recipe ingredients.
const CAMPAIGN_GRADES=['Grey','Green','Green +1','Blue','Blue +1','Blue +2','Purple'];
const dropGrade=id=>id<12?0:id<18?1:id<24?2:id<28?3:id<32?4:id<36?5:6;

// One stable pool per node, shared by Normal and Elite. Every row is five
// consecutive stages. Only the victory transaction draws random quantities.
const campaignPools=[
  // Chapter 1
  [2,8,11], [0,1,5,12], [3,9,15], [4,6,7,13], [5,10,16],
  [1,9,11], [2,3,6,14], [0,10,17], [4,7,8,16], [5,11,15],
  [0,2,9], [1,7,10,14], [3,8,12], [0,6,9,17], [4,11,14],
  // Chapter 2
  [8,13,15], [7,12,17,21], [14,16,23], [10,13,15,20], [12,17,18,22],
  [1,13,16], [3,14,15,19], [12,13,23], [6,16,17,21], [14,15,18,20],
  [2,12,13], [11,16,17,22], [14,17,19], [9,12,15,21], [13,16,20,22],
  // Chapter 3
  [14,17,23], [12,18,19,25], [20,21,27], [15,22,23,26], [18,19,24,25],
  [13,14,21], [16,19,20,26], [18,23,27], [14,21,22,24], [20,23,25,26],
  [13,17,19], [16,18,21,24], [20,22,27], [12,19,23,26], [21,22,25,27],
  // Chapter 4
  [18,24,26], [19,24,27,29], [25,26,31], [23,24,28,30], [27,29,30],
  [22,25,26], [23,24,27,31], [25,27,28], [18,26,28,29], [24,30,31],
  [20,24,25], [19,26,27,28], [26,27,30], [21,25,29,31], [24,28,29],
  // Chapter 5
  [26,30,31], [25,29,30,32], [28,31,35], [27,31,33,34], [28,30,32,36],
  [26,29,31], [25,28,30,33], [28,31,34], [24,29,32,35], [29,30,33,43],
  [27,28,31], [25,28,29,34], [30,31,35], [24,31,32,33], [29,30,34,40],
  // Chapter 6
  [28,33,35], [31,32,34,47], [30,35,46], [33,34,39,45], [32,41,44],
  [29,33,35], [30,34,35,42], [28,32,38], [32,33,37,39], [35,45,47],
  [29,34,35], [28,32,34,43], [31,33,46], [32,35,40,41], [34,36,44],
  // Chapter 7
  [33,38,42], [35,37,40,46], [43,44,45], [33,36,41,47], [37,38,40,42],
  [32,39,46], [34,36,41,43], [37,44,47], [35,38,39,47], [36,40,42,45],
  [33,44,46], [34,37,38,39], [41,42,43], [32,44,45,46], [36,39,40,47],
];
const badgePool=n=>campaignPools[n];
// Map thumbnail only. Both the Badge Book and the forge index every slot.
const badgeAt=n=>badgePool(n)[n%badgePool(n).length];
const badgeStages=BADGES.map((_,id)=>campaignPools.flatMap((pool,n)=>pool.includes(id)?[n]:[]));
function campaignLoot(g,n,elite){
  const first=!g[elite?'elite':'normal'][n];
  return {first,pool:badgePool(n),
    coins:200+15*n+(first?250:0),cell:Math.min(4,Math.floor(n/22)),
    xp:30+Math.floor(n*.85)+(first?30:0),hxp:75+12*n,
    bossShards:!elite&&first&&chapterBoss(n)?BOSS_SHARDS:0};
}

function dockBand(level){return level<20?0:level<35?1:level<50?2:3}
function activityBadge(g,m){
  const band=dockBand(g.level);
  switch(m.type){
    case 'arena':return [rollActivityBadge(Math.min(3,g.tier)),2];
    case 'raid':return [rollActivityBadge(Math.min(3,band+1)),4];
    case 'war':return [rollActivityBadge(Math.min(3,band+1)),2];
    // Each of the first 48 floors features one prop. The summit repeats Purple.
    case 'tower':return [m.n<48?m.n:36+m.n%12,m.n%10===9?6:3];
    default:return null;
  }
}
const gridKey=m=>m.elite?'elite':'normal';
const costOf=m=>m.type==='campaign'?(m.elite?ELITE_COST:NORMAL_COST):0;
function unlocked(g,n,elite){
  return Number.isInteger(n)&&n>=0&&n<105&&(elite?g.normal[n]>0:!n||g.normal[n-1]>0);
}
function titleFor(m){
  const n=m.n;
  if(validDock(m))return DOCKS[n]+' · Tier '+DOCK_TIERS[m.tier].roman;
  return {campaign:(m.elite?'Elite ':'Stage ')+nodeName(n)+' · '+CHAPTERS[chapterOf(n)],tower:'Studio Tower · Floor '+(n+1),
    raid:'Boss Raid · '+FOES[n],docks:DOCKS[n],arena:'Arena · '+rivalName(n),war:'Clan War · '+rivalName(n),defense:'Arena Defense'}[m.type];
}
const FOE_ROLES=['Specialist','DPS','Tank','Tank','DPS','Specialist','Tank','DPS','Specialist','Support','Tank','Tank','Specialist','DPS','Specialist'];
const FOE_JOBS=['Hex mage','Sniper','Brute','Enforcer','Assassin','Hex mage','Enforcer','Sniper','Trapper','Medic','Fire boss','Siege boss','Tide boss','Hunt boss','Curse boss'];
function enemy(id,d,boss=false){
  const elite=id>=5,k=1+d*.034+d*d*.000075,kit=SKILL_BOOK.enemies[id];
  // Allow setup time after the tutorial. Ramp up as the player unlocks
  // Green and Blue, then taper the bonus as the original curve steepens.
  const tempo=Math.min(1,d/22,75/d);
  return {id:100+id,foe:id,name:FOES[id],role:FOE_ROLES[id],job:FOE_JOBS[id],boss,rank:boss||elite||d>=19?1:0,
    hp:Math.round((boss?145:elite?47:34)*k*(1+d*.032)*(1+tempo*.52)),
    atk:Math.round((boss?11:elite?6.8:5.2)*k*(1+d*.010)*(1+tempo*.25)),
    def:Math.round((boss?9:4)+d*.19),spd:78+(id*7%22)+Math.min(12,d*.11),
    kit,effects:kit.moves.map(s=>s.cue),moves:kit.moves.map(s=>s.name),
    opening:boss?48:Math.round(tempo*(elite?26:12)),
    firstCast:boss?1.15:[1.55,1.85,1.65,1.3,2,1.75,1.35,1.45,1.7,2.1][id]||2.2};
}
// The preview and battle share the exact same lineup. Difficulty determines
// the displayed level and stars. Rank zero still gates the second skill.
// Use the hero power weights with level-one enemy skills (no skill upgrades).
function scoutEnemy(unit,d,ch,elite){
  const level=Math.max(1,Math.min(100,Math.round(d)));
  const rank=unit.rank?Math.min(5,1+Math.floor((ch+(elite?1:0)+(unit.boss?1:0))/1.6)):0;
  const stars=Math.min(5,1+Math.floor((ch+(elite?1:0))/2)+(unit.boss?1:0));
  const power=Math.round(unit.hp+unit.atk*5+unit.def*3+unit.spd*.6+(rank?6:4));
  return {...unit,level,rank,stars,power};
}
function campaignIntel(g,m){
  const waves=wavesFor(g,m),foes=arrange(waves[waves.length-1]);
  return {foes,power:teamPower(foes),loot:campaignLoot(g,m.n,m.elite)};
}
// Each five has a setup, a payoff and a point of attack. Reserve the last
// seats for guest stars. Variants keep the team's main pairing together.
const FORMATIONS=[
  [3,1,4,0,2], // Guard breaks armor for the camera, bat cleans up
  [2,7,1,8,4], // Venom pair plus ranged marks
  [5,4,3,7,0], // Curse and pounce
  [6,9,1,3,7], // Protected medic and artillery
  [8,2,0,7,1], // Slow, trap, then freeze
  [0,5,6,1,9], // Reality shred and energy denial
  [7,1,3,4,9], // Rear marks and double sniper
  [3,6,2,0,4]  // Armored wall
];
const CHAPTER_TACTICS=[
  [0,0,1,2,0,7],[5,0,3,6,4,2],[1,4,6,1,5,3],[6,3,7,2,0,5],
  [2,5,4,2,3,1],[4,6,3,5,1,7],[3,2,6,7,4,5]
];
// Boss teams explicitly reinforce burn, armor break, magic vulnerability,
// marked prey or curses. Raids use all four allies, including a medic.
const ESCORTS=[[1,3,0,9],[3,7,1,9],[0,8,2,9],[7,4,6,9],[5,4,3,9]];
function bossPack(id,d){
  return [enemy(id,d,true),...ESCORTS[id-10].map(i=>enemy(i,d))];
}
function guestFighter(id,d){
  const c=CAST[id];
  // Keep PvE scaling, but replace the entire enemy loadout and atlas ID.
  return {...enemy(5+id%5,d),id,name:c.name,role:c.role,job:'Guest',kit:c.kit,
    moves:c.moves,effects:c.effects,foe:null};
}
function stageWaves(n,elite=false,scout=true){
  const ch=chapterOf(n),difficulty=(n+1)*(elite?1.19:1)+(elite?6:0);
  return Array.from({length:3},(_,wave)=>{
    const d=difficulty*[.9,.96,1][wave];
    const plan=CHAPTER_TACTICS[ch][(n+wave+(elite?2:0))%6];
    const boss=n===104?[10,13,14][wave]:wave===2&&chapterBoss(n)?BOSS_IDS[ch]:null;
    const pack=boss!=null?bossPack(boss,d):FORMATIONS[plan].map(id=>enemy(id,d));
    if(boss==null&&wave===2&&n%5===4){
      const captain=5+ch%5,seat=pack.findIndex(u=>u.foe===captain);
      pack[seat<0||seat>2?2:seat]=enemy(captain,d,true);
      // Do not field a duplicate of the mini-boss in a guest slot.
      if(seat>2)pack[seat]=enemy([0,1,2,3,4].find(id=>!pack.some(u=>u.foe===id)),d);
    }
    if(ch<5&&n>0&&(elite||wave===2))pack[4]=guestFighter(ch*10+(n+wave)%10,d);
    if(ch>=5){
      pack[4]=guestFighter(50+(n+wave)%10,d);
      pack[3]=guestFighter((n+wave*21)%50,d);
    }
    if(elite)for(const unit of pack)unit.rank=Math.max(1,unit.rank);
    return scout?pack.map(u=>scoutEnemy(u,d,ch,elite)):pack;
  });
}
function wavesFor(g,m){
  const n=m.n;
  if(m.type==='arena'||m.type==='war')return [squadOf(g,n)];
  if(m.type==='tower'){
    const stage=n===59?104:Math.min(104,Math.floor(n*1.76));
    const waves=stageWaves(stage,n>=50,false);
    if(n%10===9&&n!==59)waves[2]=bossPack(10+Math.floor(n/10)%5,stage+1);
    return waves;
  }
  if(m.type==='raid'){
    const pack=bossPack(n,g.level*1.24);pack[0].hp*=3;
    return [pack];
  }
  if(m.type==='docks')return [dockWave(m)];
  return stageWaves(n,m.elite);
}
function canPlay(g,m){
  if(g.stamina<costOf(m))return 'Need more stamina';
  switch(m.type){
    case 'campaign':
      if(!unlocked(g,m.n,m.elite))return m.elite?'Clear this stage on Normal first':'Clear the previous Normal stage first';
      if(m.elite&&!attemptsLeft(g,m.n))return 'No attempts left · Resets at 00:00 UTC';
      break;
    case 'tower':if(g.level<20||m.n!==g.floor||m.n>=60)return 'Tower unavailable';break;
    case 'raid':if(g.raids>=3)return 'Daily limit reached';break;
    case 'arena':if(g.fights>=5)return 'Out of Arena fights';break;
    case 'war':if(g.clan<0||g.wars>=3)return 'War attacks unavailable';break;
    case 'docks':return dockAccess(g,m);
  }
  return '';
}
function spendAttempt(g,m){
  if(canPlay(g,m))return false;
  g.stamina-=costOf(m);
  if(m.type==='campaign'&&m.elite)g.attempts[m.n]++;
  if(m.type==='docks')beginDockRun(g,m);
  if(m.type==='raid')g.raids++;
  if(m.type==='arena')g.fights++;
  if(m.type==='war')g.wars++;
  return true;
}
function giveProfile(g,xp){
  const before=g.level;
  g.xp+=xp;
  while(g.level<PROFILE_LEVEL_CAP&&g.xp>=profileXPToNext(g.level)){
    g.xp-=profileXPToNext(g.level++);
    g.stamina+=14;g.gems+=5;
  }
  if(g.level===PROFILE_LEVEL_CAP)g.xp=0;
  if(g.level>before)syncHeroProgress(g);
}
function track(g,k,n=1){
  for(const bag of [g.daily,g.weekly])bag[k]=(bag[k]||0)+n;
}
function reward(g,m,party,stars){
  if(m.type==='docks')return finishDockRun(g,m,party,stars);
  const win=stars>0, n=m.n, out=[];
  if(m.type==='arena'){
    const delta=win?Math.max(18,Math.min(65,Math.round(35+(g.people[n][3]-g.rating)*.09))):-8;
    g.rating=Math.max(400,g.rating+delta);g.medals+=win?50:10;
    out.push((win?'+':'')+delta+' rating',(win?50:10)+' medals');
  }
  if(m.type==='war'){g.warPts+=stars;out.push(stars+' war points')}
  if(!win)return out;
  let coins=350,xp=45,hxp=65,cell=0,qty=1,tokens=2;
  track(g,'wins');
  switch(m.type){
    case 'campaign':{
      const grid=g[gridKey(m)],drop=campaignLoot(g,n,m.elite);
      grid[n]=Math.max(stars,grid[n]);
      track(g,'stages');
      ({coins,xp,hxp,cell}=drop);
      if(!m.elite)tokens=0;
      if(m.elite&&drop.first){g.gems+=10;out.push('10 diamonds')}
      out.push(...grantCampaignBadges(g,drop.pool));
      const amount=m.elite?1+randomInt(2):drop.bossShards;
      if(amount){
        const id=shardAt(n);
        g.heroes[id].shards+=amount;
        out.push(amount+' '+CAST[id].name+' shards');
      }
      break;
    }
    case 'tower':g.floor++;hxp=140+26*n;cell=Math.min(4,Math.floor(n/12));xp+=n;coins+=n*60;
      if(g.floor%10===0){g.gems+=100;tokens=20;qty=6;out.push('100 diamonds')}break;
    case 'raid':tokens=8;coins=1700;g.gems+=20;out.push('20 diamonds');cell=Math.min(4,1+Math.floor(g.level/15));break;
    case 'arena':cell=1;break;
  }
  const bonus=activityBadge(g,m);
  if(bonus)out.push(addBadges(g,...bonus));
  giveProfile(g,xp);g.coins+=coins;g.tokens+=tokens;g.cells[cell]+=qty;
  party.forEach(i=>addHeroXP(g.heroes[i],hxp,heroLimit(g)));
  // Battle XP still advances the director and party independently of drops.
  if(m.type==='campaign'&&!m.elite)return [...out,coins+' coins',qty+' × '+CELLS[cell]];
  return [...out,coins+' coins',xp+' profile XP',hxp+' XP each',qty+' × '+CELLS[cell],tokens+' skill tokens'];
}

