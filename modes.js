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
const chapterOf=n=>Math.floor(n/15);
const nodeName=n=>(chapterOf(n)+1)+'–'+(n%15+1);
// Keep the original stage-to-hero permutation. No rotation or random focus.
const ELITE_LIMIT=3, ELITE_COST=12, REFILL_COST=10, BOSS_SHARDS=3;
const ELITE_FOCUS=Array.from({length:105},(_,n)=>(n*17+1)%60);
const shardAt=n=>ELITE_FOCUS[n];
const ELITE_SOURCES=CAST.map(c=>ELITE_FOCUS.flatMap((id,n)=>id===c.id?[n]:[]));
const shardStages=id=>ELITE_SOURCES[id];
const shardStage=id=>shardStages(id)[0];
const chapterBoss=n=>n%15===14;
const attemptsLeft=(g,n)=>Math.max(0,ELITE_LIMIT-g.attempts[n]);
const refillUsed=(g,n)=>!!g.daily['eliteRefill'+n];
function refillElite(g,n){
  // The normal daily reset clears both attempts and the daily quest bag.
  if(!Number.isInteger(n)||!unlocked(g,n,true)||attemptsLeft(g,n)!==0||
     refillUsed(g,n)||g.gems<REFILL_COST)return false;
  g.gems-=REFILL_COST;
  g.daily['eliteRefill'+n]=1;
  g.attempts[n]=0;
  return true;
}
function campaignLoot(g,n,elite){
  const first=!g[elite?'elite':'normal'][n];
  return {first,badge:badgeAt(n),parts:stageQuantity(n,first,elite),
    coins:200+15*n+(first?250:0),cell:Math.min(4,Math.floor(n/22)),
    xp:30+Math.floor(n*.85)+(first?30:0),hxp:44+10*n,
    bossShards:!elite&&first&&chapterBoss(n)?BOSS_SHARDS:0};
}
// First appearance by chapter: Grey, Green, Blue, mixed, Purple, mixed, mixed.
// Every prop has at least two permanent farm locations on both difficulties.
const campaignBadges=[
   0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10,11, 0, 4, 8,
  12,13,14,15,16,17,18,19,20,21,22,23,12,16,20,
  24,25,26,27,28,29,30,31,32,33,34,35,24,28,32,
   1,13,25, 2,14,26, 3,15,27, 5,17,29, 6,18,30,
  36,37,38,39,40,41,42,43,44,45,46,47,36,40,44,
   7,19,31,37, 9,21,33,38,10,22,34,39,11,23,35,
  41, 0,12,24,42,43, 4,16,28,45,46, 8,20,32,47
];
const badgeAt=n=>campaignBadges[n];
const badgeStages=Array.from({length:48},(_,id)=>campaignBadges.flatMap((v,n)=>v===id?[n]:[]));
const stageQuantity=(n,first,elite)=>(badgeTier(badgeAt(n))>=2?3:2)+(first?2:0)+(elite?2:0);
function dockBand(level){return level<20?0:level<35?1:level<50?2:3}
function activityBadge(g,m){
  const band=dockBand(g.level);
  switch(m.type){
    case 'docks':return [rollActivityBadge(band),3+band];
    case 'arena':return [rollActivityBadge(Math.min(3,g.tier)),2];
    case 'raid':return [rollActivityBadge(Math.min(3,band+1)),4];
    case 'war':return [rollActivityBadge(Math.min(3,band+1)),2];
    // Each of the first 48 floors features one prop. The summit repeats Purple.
    case 'tower':return [m.n<48?m.n:36+m.n%12,m.n%10===9?6:3];
    default:return null;
  }
}
const gridKey=m=>m.elite?'elite':'normal';
const costOf=m=>m.type==='campaign'?(m.elite?ELITE_COST:6):0;
function unlocked(g,n,elite){
  return Number.isInteger(n)&&n>=0&&n<105&&(elite?g.normal[n]>0:!n||g.normal[n-1]>0);
}
function titleFor(m){
  const n=m.n;
  return {campaign:(m.elite?'Elite ':'Stage ')+nodeName(n)+' · '+CHAPTERS[chapterOf(n)],tower:'Studio Tower · Floor '+(n+1),
    raid:'Boss Raid · '+FOES[n],docks:DOCKS[n],arena:'Arena · '+rivalName(n),war:'Clan War · '+rivalName(n),defense:'Arena Defense'}[m.type];
}
function enemy(id,d,boss=false){
  const elite=id>=5, k=1+d*.034+d*d*.000075;
  const role=['Specialist','DPS','Tank','DPS','DPS','Specialist','Tank','DPS','Specialist','Tank'][id]||'Tank';
  const move=['slow','burn','mend','rend','evade','silence','taunt','burn','slow','cover','burn','taunt','slow','ramp','weaken'][id];
  return {id:100+id,foe:id,name:FOES[id],role,boss,rank:elite||d>=19?1:0,
    hp:Math.round((boss?133:elite?47:34)*k*(1+d*.032)),atk:Math.round((boss?11:elite?6.8:5.2)*k*(1+d*.010)),
    def:Math.round((boss?9:4)+d*.19),spd:78+(id*7%22)+Math.min(12,d*.11),
    effects:['basic',move,['quake','nova','drain','freeze','plague'][id%5]],moves:['Strike',move,'Overdrive']};
}
function stageWaves(n,elite=false){
  const ch=chapterOf(n),d=(n+1)*(elite?1.19:1)+(elite?6:0);
  const boss=BOSS_IDS[ch];
  return Array.from({length:3},(_,wave)=>{
    const pack=Array.from({length:5},(_,i)=>enemy((ch*2+i+n+wave)%5,d));
    // Each chapter fields a different mix of recurring minions and studio fighters.
    if(n>0)pack[3]=enemy((ch+wave)%5,d);
    function guest(index,id){
      const c=CAST[id];
      pack[index]={...enemy(5+(id%5),d),id,name:c.name,effects:c.effects,moves:c.moves,role:c.role,foe:null};
    }
    if(wave===2||elite||ch>1)pack[0]=enemy(5+(n+wave)%5,d);
    if(wave===2&&n%5===4)pack[1]=enemy(n%15===14?boss:5+ch%5,d,true);
    if(ch<5&&n>0&&(elite||wave===2))guest(4,ch*10+(n+wave)%10);
    if(ch>=5){
      guest(4,50+(n+wave)%10);
      guest(2,(n+wave*21)%50);
    }
    if(n===104)pack[1]=enemy([10,13,14][wave],d,true);
    return pack;
  });
}
function wavesFor(g,m){
  const n=m.n;
  if(m.type==='arena'||m.type==='war')return [squadOf(g,n)];
  if(m.type==='tower')return stageWaves(Math.min(104,Math.floor(n*1.76)),n>=50);
  if(m.type==='raid'){
    const boss=enemy(n,g.level*1.24,true);boss.hp*=3;
    return [[boss,...Array.from({length:4},(_,i)=>enemy((n+i)%5,g.level))]];
  }
  if(m.type==='docks')return [stageWaves(Math.min(g.level,80))[n]];
  return stageWaves(n,m.elite);
}
function canPlay(g,m){
  if(g.stamina<costOf(m))return 'Need more stamina';
  switch(m.type){
    case 'campaign':
      if(!unlocked(g,m.n,m.elite))return m.elite?'Clear this stage on Normal first':'Clear the previous Normal stage first';
      if(m.elite&&!attemptsLeft(g,m.n))return 'No attempts left · Check the Elite stage';
      break;
    case 'tower':if(g.level<20||m.n!==g.floor||m.n>=60)return 'Tower unavailable';break;
    case 'raid':if(g.raids>=3)return 'Daily limit reached';break;
    case 'arena':if(g.fights>=5)return 'Out of Arena fights';break;
    case 'war':if(g.clan<0||g.wars>=3)return 'War attacks unavailable';break;
    case 'docks':if(g.level<8||g.docks[m.n]>=3)return 'Docks unavailable';break;
  }
  return '';
}
function spendAttempt(g,m){
  if(canPlay(g,m))return false;
  g.stamina-=costOf(m);
  if(m.type==='campaign'&&m.elite)g.attempts[m.n]++;
  if(m.type==='docks')g.docks[m.n]++;
  if(m.type==='raid')g.raids++;
  if(m.type==='arena')g.fights++;
  if(m.type==='war')g.wars++;
  return true;
}
function giveProfile(g,xp){
  g.xp+=xp;
  while(g.level<100&&g.xp>=profileXPToNext(g.level)){
    g.xp-=profileXPToNext(g.level++);
    g.stamina+=14;g.gems+=5;
  }
  if(g.level===100)g.xp=0;
}
function track(g,k,n=1){
  for(const bag of [g.daily,g.weekly])bag[k]=(bag[k]||0)+n;
}
function reward(g,m,party,stars){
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
      out.push(addBadges(g,drop.badge,drop.parts));
      const amount=m.elite?1+randomInt(2):drop.bossShards;
      if(amount){
        const id=shardAt(n);
        g.heroes[id].shards+=amount;
        out.push(amount+' '+CAST[id].name+' shards');
      }
      break;
    }
    case 'tower':g.floor++;cell=Math.min(4,Math.floor(n/12));xp+=n;coins+=n*60;
      if(g.floor%10===0){g.gems+=100;tokens=20;qty=6;out.push('100 diamonds')}break;
    case 'docks':cell=Math.min(4,Math.floor(g.level/12));if(!n)qty=8;if(n===1)coins=3000+g.level*200;if(n===2)tokens=24;break;
    case 'raid':tokens=8;coins=1700;g.gems+=20;out.push('20 diamonds');cell=Math.min(4,1+Math.floor(g.level/15));break;
    case 'arena':cell=1;break;
  }
  const bonus=activityBadge(g,m);
  if(bonus)out.push(addBadges(g,...bonus));
  giveProfile(g,xp);g.coins+=coins;g.tokens+=tokens;g.cells[cell]+=qty;
  party.forEach(i=>addHeroXP(g.heroes[i],hxp));
  // Battle XP still advances the director and party independently of drops.
  if(m.type==='campaign'&&!m.elite)return [...out,coins+' coins',qty+' × '+CELLS[cell]];
  return [...out,coins+' coins',xp+' profile XP',hxp+' XP each',qty+' × '+CELLS[cell],tokens+' skill tokens'];
}

