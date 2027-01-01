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
function population(seed){
  const rnd=rng(seed);
  return Array.from({length:3000},(_,i)=>[i,Math.floor(rnd()*3),1,1000-Math.floor(rnd()*21)]);
}
function squadOf(g,id){
  const pick=rng((id+1)*54179+g.seed),level=g.people[id][2];
  const squad=[];
  for(const slots of [[0,1],[2,3,4,5],[2,3,4,5],[8,9],[6,7]]){
    let k;
    do{k=Math.floor(pick()*6)*10+slots[Math.floor(pick()*slots.length)]}while(squad.some(h=>h.id===k));
    const r=Math.min(5,Math.floor(level/12));
    squad.push(stats({...blankHero(k),level,rank:r,stars:Math.min(5,1+Math.floor(level/16)),skills:[level,level,level,0]}));
  }
  return squad;
}
function simulate(g,now){
  // Recompute at most once per 15 minutes, including elapsed time with the app closed.
  const tick=Math.max(0,Math.floor((now-g.started)/900000));
  if(tick<=g.tick)return;
  const rnd=rng(tick+g.seed),age=tick/96;
  for(const p of g.people){
    const [id,profile]=p;
    const activity=[2.3,1.3,.62][profile]*(.68+(id*787%900)/1400);
    p[2]=Math.min(100,1+Math.floor(4*activity*Math.sqrt(age+.5)*Math.min(1,age*2)));
    p[3]=Math.round(985+p[2]*8+Math.min(450,age*27)*activity+(rnd()-.5)*62);
  }
  const defence=teamPower(g.defense.map(i=>stats(g.heroes[i])));
  for(let i=Math.max(Math.floor(g.tick/16)+1,Math.floor(tick/16)-11);i<=Math.floor(tick/16);i++){
    const id=Math.floor(rnd()*3000),opp=teamPower(squadOf(g,id));
    const win=defence*(.85+rnd()*.35)>=opp;
    const delta=win?9:-7;
    g.rating=Math.max(400,g.rating+delta);
    g.logs.unshift({id,win,delta,time:g.started+i*14400000});
  }
  g.logs=g.logs.slice(0,15);g.tick=tick;
}
function ladder(g){
  const list=g.people.concat([[-1,1,g.level,g.rating]]).sort((a,b)=>b[3]-a[3]||a[0]-b[0]);
  const at=list.findIndex(p=>p[0]===-1);
  const slice=(start,end)=>list.slice(start,end).map(([id,t,level,points],i)=>({id,t,level,points,rank:start+i+1}));
  return {rank:at+1,top:slice(0,50),near:slice(Math.max(0,at-6),at+7)};
}
const leagues=['Bronze','Silver','Gold','Platinum','Diamond','Legend'];
function clans(g){
  const scores=Array(150).fill(0);
  for(const p of g.people)scores[p[0]%150]+=p[3];
  if(g.clan>=0)scores[g.clan]+=g.rating;
  return scores.map((score,id)=>({score,id})).sort((a,b)=>b.score-a.score);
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
