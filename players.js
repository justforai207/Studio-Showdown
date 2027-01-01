'use strict';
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
  const from=first+1+Math.floor(random()*(last-first));
  const to=from-1-Math.floor(random()*Math.min(from-first,7));
  const strength=id=>{
    const t=g.people[id][1];
    return (2-t)*.10+rivalRoll(g.seed,id,113)*.2+rivalRoll(g.seed,id,937)*.1;
  };
  if(random()<.48+strength(line[from])-strength(line[to]))takeSeat(line,line[from],line[to]);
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

function clans(g){
  const scores=Array(CLAN_COUNT).fill(0),grinders=Array(CLAN_COUNT).fill(0);
  for(const p of g.people){
    const id=p[0]%CLAN_COUNT;
    scores[id]+=p[3];
    if(p[1]===0)grinders[id]++;
  }
  if(g.clan>=0)scores[g.clan]+=g.rating;
  return scores.map((score,id)=>({score,id,grinders:grinders[id]})).sort((a,b)=>b.score-a.score);
}
function warScore(g,day=g.day){
  const enemy=(g.clan+1+(day%149))%150;
  const hours=Math.min(24,Math.max(0,Math.floor((Date.now()/86400000-day)*24)));
  const tally=id=>Math.floor(hours*(2.8+rng(day*109+id*12777)()*1.3));
  return {enemy,ours:tally(g.clan)+g.warPts,theirs:tally(enemy)};
}
function clanFeed(g){
  const rnd=rng(g.day+g.tick+g.clan);
  const events=['secured a Tower floor','opened a new crate','set a new defense','donated badge parts','cleared an Elite stage','entered the Arena','attacked in the war'];
  return Array.from({length:7},(_,i)=>rivalName(g.clan+150*Math.floor(rnd()*20))+' '+events[Math.floor(rnd()*events.length)]+' · '+(i*13+2)+'m');
}

