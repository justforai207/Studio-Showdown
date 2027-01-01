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

function simulate(g,now=Date.now()){
  syncRivals(g,now);
  // Keep the existing defense cursor independent of the faster AI clock.
  const tick=Math.max(0,Math.floor((now-g.started)/900000));
  if(tick<=g.tick)return;
  const first=Math.max(Math.floor(g.tick/16)+1,Math.floor(tick/16)-11);
  const last=Math.floor(tick/16);
  if(first<=last){
    const defence=teamPower(g.defense.map(i=>stats(g.heroes[i])));
    for(let i=first;i<=last;i++){
      const rnd=rng(g.seed+Math.imul(i,7919)),id=Math.floor(rnd()*AI_COUNT);
      const opponent=squadOf(g,id,rivalPace(i*240,g.ai.activity));
      const win=defence*(.85+rnd()*.35)>=teamPower(opponent);
      const delta=win?9:-7;
      g.rating=Math.max(400,g.rating+delta);
      g.logs.unshift({id,win,delta,time:g.started+i*14400000});
    }
    g.logs=g.logs.slice(0,15);
  }
  g.tick=tick;
}
function ladder(g){
  const list=g.people.concat([[-1,1,g.level,g.rating]]).sort((a,b)=>b[3]-a[3]||a[0]-b[0]);
  const at=list.findIndex(p=>p[0]===-1);
  const slice=(start,end)=>list.slice(start,end).map(([id,t,level,points],i)=>({id,t,level,points,rank:start+i+1}));
  return {rank:at+1,top:slice(0,50),near:slice(Math.max(0,at-6),at+7)};
}
// Rank bands describe AI standings. The human keeps weekly promotions.
function rivalLeague(rank){
  return rank<=50?'Challenger':rank<=125?'Legend':rank<=225?'Diamond':
    rank<=350?'Platinum':rank<=500?'Gold':rank<=1800?'Silver':'Bronze';
}
const leagues=['Bronze','Silver','Gold','Platinum','Diamond','Legend'];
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

