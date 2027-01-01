'use strict';
const WAR_DEFEND_DAYS = 2;
const WAR_ATTACK_DAYS = 2;
const WAR_REST_DAYS = 3;
// Deterministic, compact population. Each saved tuple is [id, temperament, level, points].
function rng(seed) {
  let n=seed>>>0;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
}
const tempo=['Hardcore','Steady','Casual'];
const guildA='Violet Neon Lunar Solar Chrome Marble Pixel Night Iron Red Velvet Royal Crystal Wild Golden'.split(' ');
const guildB='Knights Crew Guild Legends Guard Society Runners Stars Order Academy'.split(' ');
const aliasA='Max Nova Pixel Sparky Hero Blue Night Kai Jaz Fern Turbo Rose Finn Rogue Ruby Cat Blaze Rip Tide Jet Fox Ari Fly Echo Mint Wolf Ace Sun Nyx Pilot Zen Kit'.split(' ');
const aliasB='Scope King Bee Flash Lux Hawk Bean Drift Star Shark One Arc Blade Run Leaf Tide Ghost Jet Moon Dash Forge Volt Rock Spark'.split(' ');
function clanName(i){return guildA[i%15]+' '+guildB[Math.floor(i/15)]}
function clanTag(i){return '['+guildA[i%15].slice(0,2).toUpperCase()+String(i+1).padStart(3,'0')+']'}
function rivalName(i){return aliasA[i%32]+aliasB[Math.floor(i/32)%24]+(Math.floor(i/768)+1)}
// Version the population separately from V1 saves and the offline cache.
const AI_PACING=2;
const AI_COUNT=3000, CLAN_COUNT=150;
let xpLimits;
function releaseLimits(){
  // V1 stores the two level limits inside the XP functions. Measure them
  // once per launch on disposable objects, never on the player's save.
  if(!xpLimits){
    const profile={level:1,xp:0,stamina:0,gems:0},hero={level:1,xp:0};
    giveProfile(profile,Number.MAX_SAFE_INTEGER);
    addHeroXP(hero,Number.MAX_SAFE_INTEGER);
    xpLimits={profile:profile.level,hero:hero.level};
  }
  return xpLimits;
}
function worldLimits(){
  // Prefer shared content limits whenever a later release supplies them.
  const level=typeof LEVEL_CAP==='number'?LEVEL_CAP:typeof MAX_LEVEL==='number'?MAX_LEVEL:null;
  const profile=typeof PROFILE_LEVEL_CAP==='number'?PROFILE_LEVEL_CAP:level??releaseLimits().profile;
  const hero=typeof HERO_LEVEL_CAP==='number'?HERO_LEVEL_CAP:level??releaseLimits().hero;
  const rank=typeof RANK_CAP==='number'?RANK_CAP:typeof MAX_RANK==='number'?MAX_RANK:TIERS.length-1;
  const chapters=typeof CHAPTERS==='undefined'?7:CHAPTERS.length;
  const stages=typeof campaignPools==='undefined'?chapters*15:Math.max(chapters*15,campaignPools.length);
  return {profile,hero,rank:Math.min(rank,TIERS.length-1),chapters,stages};
}
function shuffleRivals(values,random){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}
function assignArchetypes(people,seed){
  // Shuffle clans and seats, keeping IDs, names and existing memberships.
  // The 15 ambitious clans have 12 grinders each. All other clans have 1–4.
  const random=rng(seed^0x5ac47e61);
  const ids=shuffleRivals(Array.from({length:CLAN_COUNT},(_,i)=>i),random);
  ids.forEach((clan,k)=>{
    const hard=k<15?12:k<60?4:1,steady=k<15?7:k<60?12:k<135?8:7;
    const seats=shuffleRivals(Array.from({length:20},(_,j)=>clan+j*CLAN_COUNT),random);
    seats.forEach((id,j)=>people[id][1]=j<hard?0:j<hard+steady?1:2);
  });
}
function population(seed){
  const rnd=rng(seed);
  const people=Array.from({length:AI_COUNT},(_,i)=>[i,0,1,1000-Math.floor(rnd()*21)]);
  assignArchetypes(people,seed);
  return people;
}

// Stable per-player variation. No rerolls on reload, tab switches or time ticks.
function rivalRoll(seed,id,salt){
  let x=Math.imul(id+1,0x9e3779b1)^seed^salt;
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
// Minutes since world creation, then levels for Hardcore, Steady and Casual.
// Interpolate for the opening hours. Continue beyond the table without
// baking a level ceiling into the curve or replaying individual time steps.
const AI_CURVE=[
  [0,1,1,1],[5,6,5.5,5],[12,12,11,10],[20,18,15.5,12],
  [30,20.5,17.8,12.6],[60,24,20,13],[180,29,24,13.7],
  [1440,39,29,15]
];
function paceAt(minutes,t){
  for(let i=1;i<AI_CURVE.length;i++){
    const a=AI_CURVE[i-1],b=AI_CURVE[i];
    if(minutes<=b[0])return a[t+1]+(b[t+1]-a[t+1])*(minutes-a[0])/(b[0]-a[0]);
  }
  const days=minutes/1440;
  if(t===0)return 39+13*(Math.sqrt(days)-1);
  // Daily and weekend players taper after their first week. Their levels
  // keep growing without all three groups hitting the ceiling together.
  const firstWeek=Math.sqrt(Math.min(days,7))-1;
  const later=Math.log(Math.max(1,days/7));
  return t===1?29+6.3*firstWeek+9*later:15+2.2*firstWeek+4.9*later;
}
function squadMilestone(g,field){
  const mean=ids=>ids.reduce((s,id)=>s+g.heroes[id][field],0)/ids.length;
  return Math.max(mean(g.party),mean(g.defense));
}
function playerMilestones(g){
  // Normal and Elite first clears include instant wins. Repeats contribute
  // diminishing credit, so stamina farming cannot inflate every opponent.
  const normal=g.normal.filter(Boolean).length,elite=g.elite.filter(Boolean).length;
  const chapters=g.normal.reduce((sum,v,n)=>sum+Number(n%15===14&&!!v),0);
  const fights=Math.sqrt(g.played)*1.9;
  const human=Math.max(g.level-1,squadMilestone(g,'level')-1);
  const clears=normal*.48+chapters*1.5+elite*.18;
  return Math.max(human+Math.min(2.5,(clears+fights)*.045),clears,fights);
}
function rivalPace(minutes,activity){
  return {
    curves:tempo.map((_,t)=>paceAt(minutes,t)-1),
    spread:.08+.18*Math.min(1,minutes/1440),
    bonus:Math.min(1.6,activity*.09),activity
  };
}
function projectedLevel(g,id,t,pace){
  const speed=rivalRoll(g.seed,id,113);
  const {curves,spread,activity,bonus}=pace;
  const timed=curves[t]*(1+spread*(speed-.5))+bonus*[1,.65,.18][t];
  const active=t===0?activity*(1+.09*speed):t===1?activity*(.73+.15*speed):
    Math.min(activity,11)+Math.max(0,activity-11)*(.16+.10*speed);
  return 1+Math.round(Math.max(timed,active));
}
function syncRivals(g,now=Date.now()){
  const cap=worldLimits(),prev=g.ai;
  const migrate=prev?.version!==AI_PACING;
  // Keep the old 15-minute clock as a lower bound on a migrated save.
  const step=Math.max(0,Math.floor((now-g.started)/30000),g.tick*30,
    !migrate&&Number.isSafeInteger(prev.step)?prev.step:0);
  const activity=Math.max(playerMilestones(g),!migrate&&Number.isFinite(prev.activity)?prev.activity:0);
  // A well-equipped low-level team should still find a challenge. Use
  // whole-team milestones so one exceptional pull cannot spike the ladder.
  const best=(field,max)=>Math.min(max,Math.max(Math.floor(squadMilestone(g,field)),
    !migrate&&Number.isInteger(prev[field])?prev[field]:0));
  const rank=best('rank',cap.rank),stars=best('stars',STARS.length);
  const key=[cap.profile,cap.hero,cap.rank,cap.stages,cap.chapters,rank,stars].join('/');
  if(!migrate&&prev.step===step&&prev.activity===activity&&prev.key===key)return false;
  if(migrate)assignArchetypes(g.people,g.seed);
  const minutes=step/2,days=minutes/1440;
  const pace=rivalPace(minutes,activity);
  const expanded=!migrate&&prev.profile<cap.profile;
  const separation=Math.min(1,Math.max(minutes/30,activity/20));
  const career=Math.min(1,Math.sqrt(days/30));
  for(const p of g.people){
    const [id,t]=p;
    const skill=rivalRoll(g.seed,id,937);
    // A returning endgame grinder starts working on newly released levels
    // immediately, even when the previous build had capped their progress.
    const target=projectedLevel(g,id,t,pace);
    const headStart=expanded&&t===0&&p[2]===prev.profile?1:0;
    p[2]=Math.min(cap.profile,Math.max(migrate?1:p[2]+headStart,target));
    const base=980+Math.floor(skill*21);
    const form=t===0?68+skill*58:t===1?-42+skill*94:-101+skill*76;
    const growth=t===0?1:t===1 ? .61 : .14;
    const points=base+separation*form+growth*((p[2]-1)*2.25+career*(650+skill*510));
    p[3]=Math.round(points);
  }
  g.ai={version:AI_PACING,step,activity,key,profile:cap.profile,rank,stars};
  return true;
}

// Build role pools once. Prefer durable tanks, fast damage, crowd control
// and sustain. A seeded shortlist gives grinders several viable lineups.
let rivalPools;
function rivalLineup(g,id,t){
  const pick=rng(Math.floor(rivalRoll(g.seed,id,319)*4294967296));
  if(!rivalPools){
    const score=c=>{
      const [_,active,ult]=c.effects;
      if(c.role==='Tank')return c.hp+c.def*4+(ult==='wall'?20:0)+(active==='taunt'?10:0);
      if(c.role==='Support')return c.spd+c.atk*2+(active==='heal'?14:0)+(ult==='restore'?14:0);
      if(c.role==='Specialist')return c.spd+c.atk*2+(['stun','silence','weaken'].includes(active)?16:0)+(ult==='freeze'?14:0);
      return c.spd*c.atk/20+(ult==='nova'?18:0)+(active==='rally'?14:0);
    };
    rivalPools={};
    for(const c of CAST)(rivalPools[c.role]??=[]).push(c);
    for(const pool of Object.values(rivalPools))pool.sort((a,b)=>score(b)-score(a)||a.id-b.id);
  }
  const team=[];
  for(const role of ['Tank','DPS','DPS','Specialist','Support']){
    const choices=rivalPools[role].filter(c=>!team.includes(c.id));
    const width=t===0?Math.min(4,choices.length):choices.length;
    const slot=Math.floor((t===1?pick()**1.3:pick())*width);
    team.push(choices[slot].id);
  }
  return team;
}

const PROMOTE_AT={'Grey':1,'Green':5,'Green +1':11,'Blue':18,'Blue +1':30,'Blue +2':39,'Purple':48,'Purple +1':66};
function rivalTraining(level,t,offset,cap,record){
  const training=level+(level>1?offset:0);
  const progress=training<12?training:12+(training-12)*(t===0?1.12:t===1 ? .93 : .68);
  let rank=0,threshold=1;
  for(let r=1;r<=cap.rank;r++){
    const next=PROMOTE_AT[TIERS[r]]??(threshold+10);
    // Leave space for future tiers even when the level cap stays fixed.
    threshold=Math.min(next,Math.max(1,cap.hero-(cap.rank-r)));
    if(progress<threshold)break;
    rank=r;
  }
  if(t===0)rank=Math.max(rank,Math.min(cap.rank,record?.rank||0));
  // Current TIERS goes straight from Green to Blue. Four real equipped
  // Green badges supply the intermediate stats without shifting save IDs.
  const plus=TIERS[rank]==='Green'&&TIERS[rank+1]==='Blue'&&rank<cap.rank&&progress>=11;
  const earned=1+Number(progress>=12)+Number(progress>=26)+Number(progress>=47)+Number(progress>=72);
  const stars=Math.min(STARS.length,Math.max(earned,t===0?record?.stars||1:1));
  return {rank,bits:plus?15:0,grade:plus?'Green +1':TIERS[rank],stars};
}
function squadOf(g,id,atPace=null){
  const [,t,current]=g.people[id],cap=worldLimits();
  // For offline defenses use the rival's strength when the attack was due.
  // Separate hero/profile ceilings can also diverge in later releases.
  const pace=atPace||(cap.hero>cap.profile&&g.ai?.step!=null?rivalPace(g.ai.step/2,g.ai.activity):null);
  const level=pace?projectedLevel(g,id,t,pace):current;
  return rivalLineup(g,id,t).map((k,slot)=>{
    const offset=Math.floor(rivalRoll(g.seed,id,10000+slot)*5)-2;
    const heroLevel=Math.min(cap.hero,Math.max(1,level-(level>12&&t===2?Math.min(slot,Math.floor((level-12)/4)):0)));
    const gear=rivalTraining(heroLevel,t,offset,cap,g.ai);
    const skill=Math.max(1,Math.round(heroLevel*(t===0?1:t===1 ? .85 : .64)));
    const hero=stats({...blankHero(k),level:heroLevel,...gear,skills:[skill,skill,skill,0]});
    return {...hero,bits:gear.bits,grade:gear.grade};
  });
}

const ARENA_SEASON_DAYS = 2;
const ARENA_MS=ARENA_SEASON_DAYS*86400000, DEFENSE_MS=12*3600000;
const ARENA_DIVISIONS=[
  'Bronze III','Bronze II','Bronze I','Silver III','Silver II','Silver I',
  'Gold III','Gold II','Gold I','Challenger III','Challenger II','Challenger I',
  'Apex III','Apex II','Apex I'
];
const POOL_SIZE=50, ARENA_ATTACKS=5, PLAYER_SEAT=-1;
// 3,000 assignments, with narrower divisions at the top. The 450 highest
// seeds cover Challenger and Apex. Everyone in the active pool has one ID.
const DIVISION_SIZES=[420,400,380,330,300,270,180,150,120,80,78,76,74,72,70];
const poolRank=a=>a.order.indexOf(PLAYER_SEAT)+1;
const divisionAfter=(d,rank)=>Math.max(0,Math.min(14,d+(rank<=15?1:rank>=36?-1:0)));
const arenaOutcome=(d,rank)=>divisionAfter(d,rank)>d?'Promoted':divisionAfter(d,rank)<d?'Demoted':'Stayed';
const arenaBand=rank=>rank<=15?'up':rank>=36?'down':'hold';
const poolCadence=d=>(45-2*d)*60000;
const inProgress=new WeakMap();

// Estimate combat readiness from level, promotions, stars and activity.
// A short look ahead separates the three play styles even on a fresh world.
// Materialize full five-hero squads only for the active pool and battles.
function seedDivisions(g,a,at){
  const cap=worldLimits(),age=Math.max(0,(at-g.started)/60000);
  const pace=rivalPace(Math.max(age,180),g.ai.activity);
  const previous=new Map();
  a.order.forEach((id,i)=>{
    if(id!==PLAYER_SEAT)previous.set(id,divisionAfter(a.division,i+1));
  });
  const slots=DIVISION_SIZES.slice(),divisions=Array(AI_COUNT);
  const seeds=[];
  for(const [id,t] of g.people){
    // Pool members earn their next division by placement.
    if(previous.has(id)){
      const d=previous.get(id);
      divisions[id]=d;slots[d]--;continue;
    }
    const level=Math.min(cap.hero,projectedLevel(g,id,t,pace));
    const gear=rivalTraining(level,t,0,cap,g.ai);
    const speed=rivalRoll(g.seed,id,113),form=rivalRoll(g.seed,id,937);
    const score=level+gear.rank*4+gear.stars*2+(2-t)*8+speed*7+form*3;
    seeds.push({id,score});
  }
  seeds.sort((x,y)=>x.score-y.score||x.id-y.id);
  let pos=0;
  slots.forEach((count,d)=>{for(let j=0;j<count;j++)divisions[seeds[pos++].id]=d});
  return divisions;
}
function newPool(g,a,division,at){
  const divisions=seedDivisions(g,a,at);
  const recent=new Set(a.order),fresh=[],returning=[];
  divisions.forEach((d,id)=>{if(d===division)(recent.has(id)?returning:fresh).push(id)});
  const season=a.season+1,random=rng(g.seed^Math.imul(season,0x57d13b41));
  const order=shuffleRivals(fresh,random).concat(shuffleRivals(returning,random)).slice(0,POOL_SIZE-1);
  shuffleRivals(order,random);
  order.splice(24,0,PLAYER_SEAT);
  Object.assign(a,{season,division,divisions,order,start:at,end:at+ARENA_MS,step:0,
    focus:(g.seed+season-1)%CAST.length,match:null});
  // V1's validator and activity badge bands still expect a compact tier.
  g.tier=Math.floor(division/3);
}
function validPool(a){
  const division=d=>Number.isInteger(d)&&d>=0&&d<15;
  return a?.version===2&&division(a.division)&&Number.isSafeInteger(a.start)&&a.start>=0&&
    a.end===a.start+ARENA_MS&&Number.isSafeInteger(a.step)&&a.step>=0&&
    Number.isSafeInteger(a.season)&&a.season>0&&Number.isSafeInteger(a.lockUntil)&&
    Array.isArray(a.divisions)&&a.divisions.length===AI_COUNT&&a.divisions.every(division)&&
    Array.isArray(a.order)&&a.order.length===POOL_SIZE&&new Set(a.order).size===POOL_SIZE&&
    a.order.includes(PLAYER_SEAT)&&a.order.every(id=>id===PLAYER_SEAT||Number.isInteger(id)&&a.divisions[id]===a.division)&&
    Number.isInteger(a.focus)&&!!CAST[a.focus]&&Array.isArray(a.history)&&Array.isArray(a.receipts)&&!!a.earnings;
}
const checkedPools=new WeakSet();
function arenaState(g,now=Date.now()){
  let a=g.arena;
  if(a&&checkedPools.has(a))return a;
  if(!validPool(a)){
    const division=[0,3,6,9,12,14][g.tier]??0;
    a=g.arena={version:2,order:[],season:0,history:[],receipts:[],lockUntil:0,earnings:{}};
    newPool(g,a,division,now);
  }
  checkedPools.add(a);
  return a;
}
// Insert the attacker at the defeated seat. One splice pair shifts the
// intervening players exactly one place, preserving their relative order.
function takeSeat(order,attacker,defender){
  const from=order.indexOf(attacker),to=order.indexOf(defender);
  if(to<0||from<=to)return false;
  order.splice(from,1);order.splice(to,0,attacker);
  return true;
}
function logDuel(a,id,kind,win,before,time){
  const event={id,kind,win,before,after:poolRank(a),time,season:a.season,division:a.division};
  a.history.unshift(event);
  a.history.length=Math.min(50,a.history.length);
  return event;
}
function resolveAttack(g,win,time){
  const a=g.arena,m=a.match;
  if(!m)return null;
  const before=poolRank(a);
  if(win)takeSeat(a.order,PLAYER_SEAT,m.id);
  a.match=null;inProgress.delete(g);
  return logDuel(a,m.id,'Attack',win,before,time);
}
function poolEvent(g,a,index,time){
  const random=rng((g.seed^Math.imul(index,0x6e2b1)^Math.imul(a.season,0x43cab))>>>0);
  const line=a.order,me=line.indexOf(PLAYER_SEAT);
  // Each eighth event includes a challenge to the saved defense. Higher
  // divisions play more often. Solo #50 cannot be challenged from below.
  if(index%8===0&&me<49){
    const id=line[me+1+Math.floor(random()*Math.min(9,49-me))];
    const pace=rivalPace(Math.max(0,(time-g.started)/60000),g.ai.activity);
    const strength=teamPower(squadOf(g,id,pace));
    const defense=teamPower(g.defense.map(k=>stats(g.heroes[k])));
    const held=defense*(.85+random()*.35)>=strength;
    if(!held)takeSeat(line,id,PLAYER_SEAT);
    logDuel(a,id,'Defense',held,me+1,time);
  }
  // AI fights stay on one side of the human seat. Only a direct challenge
  // can cost the human a position. Seed by event for offline/online parity.
  const seat=line.indexOf(PLAYER_SEAT);
  const first=seat<2?seat+1:seat>47?0:random()<seat/49?0:seat+1;
  const last=first===0?seat-1:49;
  poolRivalFight(g,line,first,last,random);
}
function poolRivalFight(g,line,first,last,random){
  const from=first+1+Math.floor(random()*(last-first));
  const to=from-1-Math.floor(random()*Math.min(from-first,7));
  const strength=id=>{
    const t=g.people[id][1];
    return (2-t)*.10+rivalRoll(g.seed,id,113)*.2+rivalRoll(g.seed,id,937)*.1;
  };
  if(random()<.48+strength(line[from])-strength(line[to]))takeSeat(line,line[from],line[to]);
}
// Only the human's live pool is stored. Reconstruct another division's
// 50-seat competition on demand, without changing the live ladder or
// awarding season loot. The last group borrows same-division sparring
// rivals where its division is not a multiple of the pool size.
function profileArena(g,id,now=Date.now()){
  const a=g.arena,liveIndex=a.order.indexOf(id);
  if(liveIndex>=0)return {division:a.division,rank:liveIndex+1,simulated:false};
  const division=a.divisions[id],members=[],guests=[],live=new Set(a.order);
  a.divisions.forEach((d,i)=>{
    if(d===division)(live.has(i)?guests:members).push(i);
  });
  const seed=g.seed^Math.imul(a.season,0x43cab)^Math.imul(division+1,0x57d13b41);
  shuffleRivals(members,rng(seed));
  const offset=Math.floor(members.indexOf(id)/POOL_SIZE)*POOL_SIZE;
  const line=members.slice(offset,offset+POOL_SIZE);
  if(line.length<POOL_SIZE){
    const others=members.slice(0,offset).concat(guests);
    line.push(...shuffleRivals(others,rng(seed^23)).slice(0,POOL_SIZE-line.length));
  }
  const random=rng(seed^Math.imul(offset+1,0x9e3779b1));
  shuffleRivals(line,random);
  const steps=Math.floor((Math.min(now,a.end-1)-a.start)/poolCadence(division));
  for(let i=0;i<steps;i++)poolRivalFight(g,line,0,line.length-1,random);
  return {division,rank:line.indexOf(id)+1,simulated:true};
}
function advanceArena(g,now=Date.now()){
  const a=arenaState(g,now);
  // Freeze the two challenged seats through combat, even across expiry.
  // An interrupted app restart counts as a loss, never a free retry.
  if(a.match){
    if(inProgress.get(g)===a.match)return a;
    resolveAttack(g,false,a.match.time);
  }
  for(;;){
    const interval=poolCadence(a.division);
    const due=Math.floor((Math.min(now,a.end-1)-a.start)/interval);
    while(a.step<due){
      a.step++;
      poolEvent(g,a,a.step,a.start+a.step*interval);
    }
    if(now<a.end)return a;
    const next=divisionAfter(a.division,poolRank(a));
    payArenaPool(g,a);
    newPool(g,a,next,a.end);
  }
}
function simulate(g,now=Date.now()){
  syncRivals(g,now);
  g.tick=Math.max(g.tick,Math.floor((now-g.started)/900000));
  // game.js calls simulate before its V1 weekly Arena branch. Consume the
  // weekly quest reset here so only 48-hour seasons pay/promote in Arena.
  const week=weekOf(Math.floor(now/86400000));
  if(g.week<week){g.week=week;g.weekly={}}
  advanceArena(g,now);
  advanceClans(g,now);
}
function ladder(g){
  const a=g.arena,rank=poolRank(a);
  const top=a.order.map((id,i)=>{
    const [,t,level,points]=id===PLAYER_SEAT?[id,1,g.level,g.rating]:g.people[id];
    return {id,t,level,points,rank:i+1};
  });
  return {rank,top,near:top.slice(Math.max(0,rank-7),rank+6)};
}
// Legacy display compatibility. The full division is stored in g.arena.
const leagues=['Bronze','Silver','Gold','Challenger','Apex'];

// Clan seats encode capacity, so swapping occupants cannot overflow a role.
// A null seat is open. -1 is the human, the other IDs refer to g.people.
const ROLE_NAMES=['Leader','Elder','Admin','Member'];
const WAR_RANKS=['Bronze','Silver','Gold','Challenger','Apex'];
const WAR_DAY=86400000, WAR_LOCK=WAR_DEFEND_DAYS*WAR_DAY;
const WAR_END=WAR_LOCK+WAR_ATTACK_DAYS*WAR_DAY, WAR_WEEK=WAR_END+WAR_REST_DAYS*WAR_DAY;
const clanRole=seat=>seat<0?-1:seat===0?0:seat<=3?1:seat<=9?2:3;
const clubCount=c=>c.seats.filter(x=>x!==null).length;
const clanLevel=c=>1+Math.floor(c.xp/1000);
const myClub=g=>g.social.clubs[g.social.home];
const clanPlayer=(g,id)=>id===PLAYER_SEAT?g.name:rivalName(id);
const clanLine=(g,id)=>id===PLAYER_SEAT?g.party.map(i=>stats(g.heroes[i])):squadOf(g,id);
const warTime=(w,at)=>at<w.start+WAR_LOCK?'Defending':at<w.start+WAR_END?'Attacking':'Rest';
const warDay=(w,at)=>Math.floor((at-w.start-WAR_LOCK)/WAR_DAY);
const warDeadline=(w,at)=>w.start+({Defending:WAR_LOCK,Attacking:WAR_END,Rest:WAR_WEEK}[warTime(w,at)]);
const guildByPlayer=(g,id)=>id===PLAYER_SEAT?g.social.home:g.social.affiliation[id];
function clanNotice(c,at,text,id=null){
  c.feed.unshift({at,text,id});
  if(c.feed.length>38)c.feed.length=38;
}
function clubRecord(id,name,crest,min=1){
  return {id,name,crest,min,seats:Array(20).fill(null),xp:0,rank:0,streak:0,wins:0,losses:0,feed:[]};
}
function setMembership(g,id){
  // Keep the old save validator's 0..149 field in range. The new index
  // also supports player-founded clans beyond the 150 original clans.
  g.social.home=id;
  g.clan=Math.min(id,CLAN_COUNT-1);
}
function socialState(g,now){
  if(g.social?.version===2)return g.social;
  const s=g.social={version:2,home:-1,clubs:[],affiliation:Array(AI_COUNT).fill(-1),
    joined:Array(AI_COUNT).fill(g.started),since:now,war:null,anchor:null,sequence:0,receipts:[],
    reserve:[],defense:g.defense.slice(),earnings:{},activity:now,revision:0};
  g.clanCoins=Number.isSafeInteger(g.clanCoins)?g.clanCoins:0;
  const seed=rng(g.seed^0x29a033c1),old=g.clan;
  for(let i=0;i<CLAN_COUNT;i++){
    const ids=Array.from({length:20},(_,j)=>i+j*CLAN_COUNT)
      .sort((x,y)=>g.people[x][1]-g.people[y][1]||g.people[y][3]-g.people[x][3]||x-y);
    const hard=ids.filter(id=>!g.people[id][1]).length;
    const rank=hard>=12?4:hard>=4?2+i%2:i%2;
    const min=[1,10,20,35,35][rank];
    const c=clubRecord(i,clanName(i),i,min);
    c.rank=rank;c.xp=rank*1850+Math.floor(seed()*1200);
    // Keep free agents for recruitment. Each original member belongs to
    // at most one clan, including the human in an upgraded V1 save.
    const occupied=i===old?19:18+i%3;
    // Leave a mix of play styles on the recruitment market, while
    // retaining the strongest incumbent as leader.
    while(ids.length>occupied)s.reserve.push(ids.splice(1+Math.floor(seed()*(ids.length-1)),1)[0]);
    ids.forEach((id,j)=>{
      c.seats[j]=id;s.affiliation[id]=i;
      s.joined[id]=Math.max(0,g.started-Math.floor(seed()*60)*WAR_DAY);
    });
    s.clubs.push(c);
  }
  shuffleRivals(s.reserve,seed);
  if(old>=0){
    setMembership(g,old);myClub(g).seats[19]=PLAYER_SEAT;
    s.since=g.started;
    for(const line of g.messages.slice(0,10).reverse())clanNotice(myClub(g),now,line);
    startClubRun(g,now);
  }
  return s;
}
// The five strongest individual heroes can differ from the last battle
// lineup. Share one pass over the unlocked collection for both boards.
const socialPowerCache=new WeakMap(), benchValues=new Map();
function powerSummary(powers){
  powers.sort((a,b)=>b-a);
  let best=0,total=0;
  for(let i=0;i<powers.length;i++){
    total+=powers[i];
    if(i<5)best+=powers[i];
  }
  return {best,total};
}
function playerPower(g,id){
  if(id===PLAYER_SEAT)return powerSummary(g.heroes.filter(h=>h.stars).map(h=>stats(h).power));
  // A world tick can change only a few rivals. Reuse the others across
  // ticks, but invalidate immediately on training, caps or a new save.
  const p=g.people[id],[,t,level]=p,cap=worldLimits();
  const step=cap.hero>cap.profile?g.ai.step:0;
  const prev=socialPowerCache.get(p);
  if(prev&&prev.level===level&&prev.t===t&&prev.key===g.ai.key&&
      prev.seed===g.seed&&prev.step===step)return prev.result;
  const team=squadOf(g,id);
  const count=Math.min(CAST.length,5+Math.floor((level-1)*[.78,.54,.33][t]));
  const powers=team.map(u=>u.power);
  let owned=powers.length;
  for(let j=0;owned<count;j++){
    const hero=(id*7+j*13)%CAST.length;
    if(team.some(u=>u.id===hero))continue;
    const training=Math.max(1,Math.floor(team[0].level*(.72-.47*owned/count)));
    const key=t+'-'+training+'-'+hero;
    if(!benchValues.has(key)){
      const gear=rivalTraining(training,t,0,cap);
      benchValues.set(key,stats({...blankHero(hero),...gear,level:training}).power);
    }
    powers.push(benchValues.get(key));
    owned++;
  }
  const result=powerSummary(powers);
  socialPowerCache.set(p,{level,t,key:g.ai.key,seed:g.seed,step,result});
  return result;
}
const rosterPower=(g,id)=>playerPower(g,id).total;
const bestTeamPower=(g,id)=>playerPower(g,id).best;
function clanPower(g,c){
  return c.seats.reduce((p,id)=>p+(id===null?0:rosterPower(g,id)),0);
}
function clans(g){
  return g.social.clubs.map(c=>({id:c.id,score:clanPower(g,c),grinders:c.seats.filter(id=>id!=null&&id>=0&&!g.people[id][1]).length}))
    .sort((a,b)=>b.score-a.score||a.id-b.id);
}
// Break ties by stable ID. Slice only after ranking the whole world.
function globalStandings(g,tab){
  const guilds=tab===2,limit=guilds?50:100;
  const mine=guilds?g.social.home:PLAYER_SEAT;
  let order;
  if(guilds)order=clans(g);
  else{
    const getScore=tab===1?rosterPower:bestTeamPower;
    order=g.people.map(([id])=>({id,score:getScore(g,id)}));
    order.push({id:PLAYER_SEAT,score:getScore(g,PLAYER_SEAT)});
    order.sort((a,b)=>b.score-a.score||a.id-b.id);
  }
  const index=order.findIndex(row=>row.id===mine);
  const top=order.slice(0,limit).map(({id,score},i)=>({id,score,rank:i+1,own:id===mine}));
  const pinned=index>=limit?{...order[index],rank:index+1,own:true}:null;
  return {top,pinned,count:order.length,limit};
}
function recruitClan(g,c,now,amount=20){
  const s=g.social;
  let count=0;
  while(c.seats.includes(null)&&count<amount){
    // Prioritize eligible free agents. If necessary, an AI in a full
    // non-participating clan can take a new offer between wars.
    let i=s.reserve.findIndex(id=>g.people[id][2]>=c.min);
    if(i<0){
      const eligible=id=>id!==null&&id>=0&&g.people[id][2]>=c.min;
      const donor=s.clubs.filter(k=>k!==c&&k!==myClub(g)&&!s.war?.clans.includes(k.id)&&
        k.id!==s.war?.next&&clubCount(k)>12&&k.seats.slice(1).some(eligible))
        .sort((a,b)=>clubCount(b)-clubCount(a))[0];
      if(!donor)break;
      const pos=19-donor.seats.slice().reverse().findIndex(eligible);
      i=s.reserve.push(donor.seats.splice(pos,1)[0])-1;donor.seats.push(null);
    }
    const id=s.reserve.splice(i,1)[0];
    c.seats[c.seats.indexOf(null)]=id;s.joined[id]=now;s.affiliation[id]=c.id;
    count++;s.revision++;
  }
  if(count)clanNotice(c,now,count===1?'One recruit joined the clan.':count+' recruits joined the clan.');
  return count;
}
function clanAccess(g,c){
  if(!c)return 'Clan unavailable';
  if(g.social.home===c.id)return 'Your clan';
  if(g.social.home>=0)return 'Leave your clan first';
  if(g.level<c.min)return 'Requires profile level '+c.min;
  if(!c.seats.includes(null))return 'Clan full';
  return '';
}
function joinClan(g,id,now=Date.now()){
  advanceClans(g,now);
  const s=g.social,c=s.clubs[id];
  if(id===-1){
    const old=myClub(g);
    if(!old||s.war&&warTime(s.war,now)==='Attacking')return false;
    const seat=old.seats.indexOf(PLAYER_SEAT);
    // Promote the next senior member into each vacancy on departure.
    old.seats.splice(seat,1);old.seats.push(null);
    if(old.seats[0]===null){
      const first=old.seats.findIndex(v=>v!==null);
      if(first>0){old.seats[0]=old.seats[first];old.seats[first]=null}
    }
    clanNotice(old,now,g.name+' left the clan.');
    setMembership(g,-1);s.war=null;
  }else{
    if(clanAccess(g,c))return false;
    c.seats[c.seats[0]===null?0:c.seats.lastIndexOf(null)]=PLAYER_SEAT;
    setMembership(g,id);s.since=now;
    clanNotice(c,now,'joined the clan.',PLAYER_SEAT);
    startClubRun(g,now);
  }
  s.revision++;g.messages=[];g.clanSwitch=g.day;
  return true;
}
function createClan(g,name,min,crest,now=Date.now()){
  advanceClans(g,now);
  const s=g.social;
  name=String(name).trim().replace(/\s+/g,' ');
  if(myClub(g))return 'Leave your current clan first';
  if(name.length<2||name.length>20)return 'Choose a name of 2 to 20 characters';
  if(s.clubs.some(c=>c.name.toLowerCase()===name.toLowerCase()))return 'That name is taken';
  if(!Number.isInteger(min)||min<1||min>g.level)return 'Choose a requirement up to your level';
  if(!Number.isInteger(crest)||crest<0||crest>=12)return 'Choose a crest';
  const c=clubRecord(s.clubs.length,name,crest,min);
  s.clubs.push(c);c.seats[0]=PLAYER_SEAT;
  setMembership(g,c.id);s.since=now;s.revision++;
  clanNotice(c,now,'founded '+name+'.',PLAYER_SEAT);
  startClubRun(g,now);
  return '';
}
function canManage(g,c,now=Date.now()){
  return !!c&&c===myClub(g)&&[0,1].includes(clanRole(c.seats.indexOf(PLAYER_SEAT)))&&
    (!g.social.war||warTime(g.social.war,now)!=='Attacking');
}
function manageClan(g,id,op,swap=-1,now=Date.now()){
  advanceClans(g,now);
  const s=g.social,c=myClub(g);
  if(!canManage(g,c,now))return 'Management unavailable during attacks or for this role';
  const me=clanRole(c.seats.indexOf(PLAYER_SEAT));
  if(op==='minimum'){
    if(me!==0||!Number.isInteger(id)||id<1||id>g.level)return 'Choose a level within your profile level';
    if(s.reserve.filter(k=>g.people[k][2]>=id).length<20-clubCount(c))return 'Recruit before raising the requirement';
    c.min=id;clanNotice(c,now,'set the minimum profile level to '+id+'.',PLAYER_SEAT);
  }else if(op==='recruit'){
    if(!recruitClan(g,c,now))return 'No eligible recruits or open seats';
  }else{
    const i=c.seats.indexOf(id),role=clanRole(i);
    if(id==null||id<0||role<=me)return 'Choose a lower-ranked AI member';
    if(op==='kick'){
      c.seats[i]=null;s.affiliation[id]=-1;s.reserve.push(id);
      clanNotice(c,now,rivalName(id)+' was removed by '+g.name+'.');
    }else{
      const target=role+(op==='promote'?-1:op==='demote'?1:10);
      // Exchanges are explicit when the target role has no empty seat.
      if(target<me||target>3||!Number.isInteger(swap)||swap<0||swap>=20||
        clanRole(swap)!==target||target===me&&c.seats[swap]!==null&&c.seats[swap]!==PLAYER_SEAT)return 'Choose a valid role exchange';
      [c.seats[i],c.seats[swap]]=[c.seats[swap],c.seats[i]];
      clanNotice(c,now,'is now '+ROLE_NAMES[target]+'.',id);
    }
  }
  s.revision++;
  if(warTime(s.war,now)==='Defending')arrangeWar(g,s.war,now);
  return '';
}
function clanActivity(g,now){
  const s=g.social;
  const days=Math.max(0,Math.floor((now-s.activity)/WAR_DAY));
  if(!days)return;
  for(const c of s.clubs){
    const daily=c.seats.reduce((sum,id)=>sum+(id===null?0:id===PLAYER_SEAT?0:3-g.people[id][1]),0);
    c.xp+=days*daily;
  }
  s.activity+=days*WAR_DAY;
}
function clanFeed(g,c,now=Date.now()){
  const bucket=12*60000,index=Math.floor(now/bucket);
  const events=c.feed.slice();
  const ai=c.seats.filter(id=>id!==null&&id>=0);
  if(ai.length)for(let j=index;j>index-24;j--){
    const random=rng(g.seed^Math.imul(j,1979)^c.id);
    const at=j*bucket,id=ai[Math.floor(random()*ai.length)];
    if(at<g.social.joined[id])continue;
    const team=squadOf(g,id),hero=team[Math.floor(random()*5)];
    const text=['unlocked '+CAST[(j+id)%CAST.length].name+'.','equipped a badge on '+hero.name+'.',
      'promoted '+hero.name+' to '+(hero.grade||TIERS[hero.rank])+'.',
      'trained '+hero.name+' to level '+hero.level+'.','raised '+hero.name+' to '+hero.stars+'★.'][j%5];
    events.push({at,id,text});
  }
  return events.sort((a,b)=>b.at-a.at).slice(0,42);
}

// A war starts on first membership. Its calendar survives a change of
// clan, a timezone change, an app restart, and missed weeks.
const activeWarMatch=new WeakMap();
function matchClub(g,start,avoid=-1){
  const c=myClub(g);
  const random=rng(g.seed^Math.floor(start/60000)^Math.imul(c.id,7919));
  const score=k=>Math.abs(k.rank-c.rank)*10+Math.abs(k.xp-c.xp)/5000+random();
  const full=g.social.clubs.filter(k=>k!==c&&k.id!==avoid&&clubCount(k)===20);
  const pool=full.length?full:g.social.clubs.filter(k=>k!==c);
  return pool.map(k=>[k.id,score(k)]).sort((a,b)=>a[1]-b[1])[0][0];
}
function startClubRun(g,now){
  const s=g.social;
  if(s.anchor===null)s.anchor=now;
  const start=s.anchor+Math.floor(Math.max(0,now-s.anchor)/WAR_WEEK)*WAR_WEEK;
  const c=myClub(g);
  recruitClan(g,c,now);
  if(now>=start+WAR_LOCK){
    // A new member cannot inherit someone else's attack or collect a
    // concluded war. They can scout the next opponent during this wait.
    s.war={start,clans:[c.id],next:matchClub(g,start+WAR_WEEK),waiting:true,log:[],paid:true};
  }else createWar(g,start,matchClub(g,start),now);
}
function createWar(g,start,opponent,at=start){
  const s=g.social,c=myClub(g),other=s.clubs[opponent];
  const w=s.war={start,clans:[c.id,opponent],ranks:[c.rank,other.rank],locked:false,paid:false,
    cycle:1+Math.round((start-s.anchor)/WAR_WEEK),grid:[[],[]],seat:null,used:[],log:[],
    damage:[0,0],clearedAt:[null,null],plan:[],cursor:0,match:null,next:null};
  recruitClan(g,c,at);recruitClan(g,other,at);
  arrangeWar(g,w,at);
  for(const k of [c,other]){
    clanNotice(k,at,'Defense opens against '+(k===c?other:c).name+'.');
    const id=k.seats.find(v=>v!==null&&v>=0);
    if(id!=null)clanNotice(k,at,'set a five-hero defense.',id);
  }
  s.revision++;return w;
}
function defenseSlot(g,id,pace){
  const team=id===PLAYER_SEAT?g.social.defense.map(i=>({...stats(g.heroes[i]),bits:g.heroes[i].bits})):squadOf(g,id,pace);
  // Save the exact five builds at the start of attacks. No re-rolls when
  // the rival advances or the player upgrades a hero during the war.
  const builds=team.map(({id,level,stars,rank,bits,skills,grade})=>({id,level,stars,rank,bits,skills:skills.slice(),grade:grade||TIERS[rank]}));
  const max=team.reduce((sum,h)=>sum+h.hp,0);
  return {id,builds,max,hp:max,power:teamPower(team),stars:0};
}
function arrangeWar(g,w,at){
  if(w.locked||w.waiting)return;
  const pace=rivalPace(Math.max(0,(at-g.started)/60000),g.ai.activity);
  w.grid=w.clans.map((id,side)=>{
    const cards=g.social.clubs[id].seats.filter(v=>v!==null&&v!==PLAYER_SEAT)
      .map(v=>defenseSlot(g,v,pace)).sort((a,b)=>b.power-a.power||a.id-b.id);
    if(!side){
      const mine=defenseSlot(g,PLAYER_SEAT,pace);
      const position=w.seat??cards.filter(card=>card.power>mine.power).length;
      while(cards.length<19)cards.push(null);
      cards.splice(position,0,mine);
    }
    while(cards.length<20)cards.push(null);
    return cards;
  });
  w.arranged=at;
}
function setWarDefense(g,index,ids,now=Date.now()){
  advanceClans(g,now);
  const w=g.social.war;
  if(!w||w.waiting||w.locked||warTime(w,now)!=='Defending')return 'Defense has closed';
  if(!Number.isInteger(index)||index<0||index>=20||!campaignSquadReady(g,ids))return 'Select five unlocked heroes and a slot';
  g.social.defense=ids.slice();w.seat=index;
  arrangeWar(g,w,now);g.social.revision++;
  clanNotice(myClub(g),now,'placed a defense in row '+(1+Math.floor(index/5))+', slot '+(1+index%5)+'.',PLAYER_SEAT);
  return '';
}
function lockWar(g,w){
  const at=w.start+WAR_LOCK;
  for(const id of w.clans)recruitClan(g,g.social.clubs[id],at);
  arrangeWar(g,w,at);
  w.locked=true;g.social.revision++;
  const random=rng(g.seed^Math.floor(w.start/1000)^Math.imul(w.clans[1]+1,2917));
  for(let day=0;day<WAR_ATTACK_DAYS;day++){
    w.grid.forEach((slots,side)=>{
      const ids=slots.filter(x=>x&&x.id>=0).map(x=>x.id);
      shuffleRivals(ids,random).forEach((id,j)=>{
        // Stratify across the day so neither team fires all its attacks
        // at midnight. Each scheduled slot belongs to one unique member.
        const due=at+day*WAR_DAY+Math.floor((j+.08+.84*random())/ids.length*WAR_DAY);
        w.plan.push({due,side,id,seed:Math.floor(random()*4294967296)});
      });
    });
  }
  w.plan.sort((a,b)=>a.due-b.due||a.id-b.id);
}
const survivingSlots=slots=>slots.filter(x=>x&&x.hp>0).length;
function frontRow(slots){
  const i=slots.findIndex(x=>x&&x.hp>0);
  return i<0?-1:Math.floor(i/5);
}
function warVerdict(w){
  const [a,b]=w.clearedAt;
  if(a!==b&&(a!==null||b!==null))
    return {winner:b===null||a!==null&&a<b?0:1,reason:'First full clear'};
  const [left,right]=w.grid.map(survivingSlots);
  if(left!==right)return {winner:left>right?0:1,reason:'Surviving teams'};
  if(w.damage[0]!==w.damage[1])return {winner:w.damage[0]>w.damage[1]?0:1,reason:'Total damage'};
  return {winner:-1,reason:'Exact tie'};
}
function recordWarHit(g,w,side,id,index,stars,damage,remaining,at){
  const enemy=w.grid[1-side],slot=enemy[index];
  if(w.result||!slot?.hp||Math.floor(index/5)!==frontRow(enemy))return null;
  // A failed hit leaves a shared health pool for the next attacker.
  slot.hp=stars?0:Math.max(5,Math.min(slot.hp,Math.round(remaining)));
  slot.stars=stars;
  const hit={side,id,target:slot.id,index,stars,damage:Math.max(0,Math.round(damage)),
    hp:slot.hp,max:slot.max,at};
  w.log.push(hit);w.damage[side]+=hit.damage;
  if(!slot.hp&&enemy.length===20&&enemy.every(x=>x&&x.hp===0)){
    w.clearedAt[side]=at;w.result=warVerdict(w);
  }
  g.social.revision++;
  return hit;
}
function aiWarHit(g,w,event){
  const {side,id,due,seed}=event,slots=w.grid[1-side],row=frontRow(slots);
  if(row<0)return;
  const random=rng(seed),attacker=w.grid[side].find(x=>x?.id===id);
  const options=[];
  for(let j=row*5;j<row*5+5;j++){
    const slot=slots[j];
    if(slot?.hp>0)options.push({j,weight:slot.hp/slot.max+.38*random()});
  }
  const index=options.sort((a,b)=>a.weight-b.weight)[0].j,slot=slots[index];
  const ratio=attacker.power/slot.power,hp=slot.hp/slot.max;
  const edge=[.045,0,-.045][g.people[id][1]];
  const chance=clamp(.28+.68*Math.log(ratio)+.84*(1-hp)+edge,.055,.975);
  const won=random()<chance,quality=random()+(ratio-1)*.4+(1-hp)*.42;
  const left=won?0:Math.max(5,slot.hp-Math.round(slot.max*clamp((.10+.28*random())*ratio,.05,.66)));
  const stars=won?(quality>.86?3:quality>.41?2:1):0;
  recordWarHit(g,w,side,id,index,stars,slot.hp-left,left,due);
}
function runWarEvents(g,w,until){
  while(!w.result&&w.cursor<w.plan.length&&w.plan[w.cursor].due<=until)aiWarHit(g,w,w.plan[w.cursor++]);
}
function advanceClans(g,now=Date.now()){
  const s=socialState(g,now);
  // The old daily payout in game.js reads this field after simulate().
  // V2 stores attempts in the war itself, never in this legacy counter.
  g.wars=0;
  if(!s.war){clanActivity(g,now);return}
  for(;;){
    const w=s.war;
    if(w.match){
      if(activeWarMatch.get(g)===w.match&&now<w.start+WAR_END)return;
      // Reload or a paused battle timed out. The day ticket was already spent.
      finishWarAttack(g,0,null,w.match.time);
    }
    if(now<w.start+WAR_LOCK){
      // Defense previews refresh with the normal world tick. Only real
      // roster and battle changes should count as war events on disk.
      const at=w.start+Math.floor((now-w.start)/300000)*300000;
      if(!w.waiting&&at>w.arranged)arrangeWar(g,w,at);
      break;
    }
    if(!w.waiting&&!w.paid){
      if(!w.locked)lockWar(g,w);
      runWarEvents(g,w,Math.min(now,w.start+WAR_END-1));
      if(now>=w.start+WAR_END){
        clanActivity(g,w.start+WAR_END);
        settleClanWar(g,w);
        w.next=matchClub(g,w.start+WAR_WEEK,w.clans[1]);s.revision++;
      }
    }
    if(now<w.start+WAR_WEEK)break;
    clanActivity(g,w.start+WAR_WEEK);
    createWar(g,w.start+WAR_WEEK,w.next);
  }
  clanActivity(g,now);
}
// Old clients may ask for a tally. Only actual cleared teams count.
function warScore(g){
  const w=g.social?.war;
  return !w?.grid?{enemy:w?.next??-1,ours:0,theirs:0}:
    {enemy:w.clans[1],ours:20-survivingSlots(w.grid[1]),theirs:20-survivingSlots(w.grid[0])};
}
