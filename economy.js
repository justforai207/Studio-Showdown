'use strict';
const CHESTS=['Daily Crate','Silver Vault','Gold Premiere','Studio Spotlight'];
const CHEST_COST=[0,1800,100,250];
const randomInt=n=>Math.floor(Math.random()*n);
const featured=g=>g.day%60;

// V1's save validator requires a 24-entry parts array. Keep the original
// six stacks of each colour in place, and add six more of each colour.
// No copying or re-crediting old stacks on reload or JSON import.
function migrateBadges(g){
  if(g.badgeVersion===2&&Array.isArray(g.extraParts)&&g.extraParts.length===24&&
     g.extraParts.every(n=>Number.isSafeInteger(n)&&n>=0))return false;
  const old=Array.isArray(g.extraParts)?g.extraParts:[];
  g.extraParts=Array.from({length:24},(_,i)=>Number.isSafeInteger(old[i])&&old[i]>=0?old[i]:0);
  g.badgeVersion=2;
  return true;
}
const badgeIndex=id=>badgeTier(id)*6+id%6;
function badgeStack(g,id){
  if(!Number.isInteger(id)||id<0||id>=BADGES.length)throw RangeError('Unknown badge');
  if(id%12<6)return g.parts;
  if(!g.extraParts||g.badgeVersion!==2)migrateBadges(g);
  return g.extraParts;
}
function badgeCount(g,id){return badgeStack(g,id)[badgeIndex(id)]}
function addBadges(g,id,n){
  const bag=badgeStack(g,id),index=badgeIndex(id);
  if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(bag[index]+n))throw RangeError('Invalid quantity');
  bag[index]+=n;
  return n+' '+badgeName(id);
}

// Draw with replacement. Combine repeated hits before writing stacks so the
// reward screen, totals and inventory all agree on partial and full rolls.
function grantCampaignBadges(g,pool){
  const amount=2+randomInt(3),counts=new Map();
  for(let i=0;i<amount;i++){
    const id=pool[randomInt(pool.length)];
    counts.set(id,(counts.get(id)||0)+1);
  }
  return Array.from(counts,([id,n])=>addBadges(g,id,n));
}
function campaignSquadReady(g,ids){
  return Array.isArray(ids)&&ids.length===5&&new Set(ids).size===5&&
    ids.every(id=>Number.isInteger(id)&&g.heroes[id]?.stars>0);
}
function canRaidCampaign(g,m,ids){
  return m.type==='campaign'&&g[gridKey(m)][m.n]===3&&
    campaignSquadReady(g,ids)&&!canPlay(g,m);
}
function raidCampaign(g,m,ids){
  if(!canRaidCampaign(g,m,ids)||!spendAttempt(g,m))return null;
  g.party=ids.slice();
  return reward(g,m,g.party,3);
}

function canCraftBadge(g,h,s){
  const plan=CAST[h.id]?.recipes[h.rank]?.[s];
  return !!(plan&&h.stars&&!(h.bits&(1<<s))&&plan.every(([id,q])=>badgeCount(g,id)>=q));
}
function equipBadge(g,h,s){
  if(!Number.isInteger(s)||s<0||s>=6||!canCraftBadge(g,h,s))return false;
  // Validate all ingredients before spending any, even during Equip all.
  for(const [id,q] of CAST[h.id].recipes[h.rank][s])badgeStack(g,id)[badgeIndex(id)]-=q;
  h.bits|=1<<s;track(g,'items');return true;
}

// Keep activity rewards independent from the more restrictive chest pools.
const ACTIVITY_BADGE_ODDS=[
  [68,23,7,2], [25,48,22,5], [7,18,51,24], [2,8,25,65]
];
function weightedIndex(weights){
  let roll=randomInt(100);
  return weights.findIndex(weight=>(roll-=weight)<0);
}
const rollActivityBadge=band=>weightedIndex(ACTIVITY_BADGE_ODDS[band])*12+randomInt(12);
// Each chest rolls one badge stack, one XP stack and exactly one result
// from its prize row. The shop renders these same tables for the player.
const CHEST_LOOT=[
  {badges:[85,15,0,0],cells:[100,0,0,0,0],
    prizes:[{type:'coins',weight:100,min:150,max:300}]},
  {badges:[35,65,0,0],cells:[0,100,0,0,0],
    prizes:[{type:'coins',weight:100,min:400,max:700}]},
  {badges:[0,0,70,30],cells:[0,0,70,30,0],
    prizes:[{type:'none',weight:90},{type:'coins',weight:5,min:5000,max:5000},
      {type:'hero',weight:5,min:20,max:20}]},
  {badges:[0,0,25,75],cells:[0,0,0,50,50],
    prizes:[{type:'hero',weight:50,min:30,max:50},{type:'coins',weight:30,min:50000,max:50000},
      {type:'gems',weight:20,min:75,max:75}]}
];
const BADGE_ODDS=CHEST_LOOT.map(row=>row.badges);
const rollBadge=k=>weightedIndex(BADGE_ODDS[k])*12+randomInt(12);
const CHEST_PARTS=3,CHEST_CELLS=2;
function heroPrize(g,spotlight){
  const locked=spotlight?g.heroes.filter(h=>!h.stars):[];
  const candidates=locked.length?locked:g.heroes;
  return candidates[randomInt(candidates.length)];
}
function missionBadge(g,i,weekly){
  const cycle=weekly?g.week:g.day;
  return {id:(cycle*5+i+(weekly?29:0))%48,qty:weekly?5:2};
}
function stockToday(g){
  // Three rotating colours plus Purple, then two bonus offers.
  return [0,1,2,3,0,1].map((t,i)=>t*12+(g.day+5*i)%12);
}


function openCrate(g,k){
  if(!Number.isInteger(k)||k<0||k>=4)return false;
  const wallet=k===1?'coins':'gems';
  if((!k&&!g.free)||g[wallet]<CHEST_COST[k])return false;
  const table=CHEST_LOOT[k],b=rollBadge(k),c=weightedIndex(table.cells);
  const pick=table.prizes[weightedIndex(table.prizes.map(p=>p.weight))];
  const value=pick.type==='none'?0:pick.min===pick.max?pick.min:pick.min+randomInt(pick.max-pick.min+1);
  const pull={k,b,c,type:pick.type,value,id:null,q:0,unlocked:false};
  if(!k)g.free=false;
  g[wallet]-=CHEST_COST[k];track(g,'pulls');
  g.cells[c]+=CHEST_CELLS;addBadges(g,b,CHEST_PARTS);
  if(pick.type==='hero'){
    const h=heroPrize(g,k===3);
    pull.id=h.id;
    // The prize pays the full 20-shard cost. Existing shards are preserved.
    // Never auto-promote a duplicate, even if it could afford another star.
    h.shards+=value;
    pull.unlocked=!h.stars&&starUp(h);
    pull.q=value-(pull.unlocked?STARS[0]:0);
  }else if(pick.type!=='none')g[pick.type]+=value;
  return pull;
}
const QUESTS=[
  ['stages','Clear campaign stages',3,25],['wins','Win battles in any mode',5,40],
  ['train','Use energy consumables',2,12],['items','Equip badges',2,10],['pulls','Open crates',1,5]
];
function claim(g,i,weekly){
  const bag=weekly?g.weekly:g.daily,k=QUESTS[i][0];
  if(bag['got'+k]||(bag[k]||0)<QUESTS[i][weekly?3:2])return false;
  const bonus=missionBadge(g,i,weekly);
  addBadges(g,bonus.id,bonus.qty);
  bag['got'+k]=1;g.gems+=weekly?65:15;g.coins+=weekly?3000:600;giveProfile(g,weekly?180:30);return true;
}
function offers(g){
  const hero=(featured(g)+13)%60;
  return [
    ['Stamina ×60','gems',30,()=>g.stamina+=60,31],
    ['Skill tokens ×12','coins',900,()=>g.tokens+=12,4],
    ['Coin pack ×5,000','gems',50,()=>g.coins+=5000,29],
    ...CELLS.map((name,i)=>[name+' ×3',i<3?'coins':'gems',[180,550,1400,40,120][i],()=>g.cells[i]+=3,24+i]),
    [CAST[hero].name+' ×10','medals',100,()=>g.heroes[hero].shards+=10,-1-hero],
    ['Skill tokens ×20','medals',60,()=>g.tokens+=20,4],
    ...stockToday(g).map(id=>[badgeName(id),'coins',[210,410,690,980][badgeTier(id)],()=>addBadges(g,id,1),{badge:id}]),
  ];
}
function buy(g,i){
  const [,wallet,cost,grant]=offers(g)[i];
  if(g[wallet]<cost)return false;
  g[wallet]-=cost;grant();return true;
}
function joinClan(g,id){
  if(g.clanSwitch===g.day||g.wars)return false;
  g.clan=id;g.messages=[];g.clanSwitch=g.day;return true;
}
function donate(g){
  if(g.donated||g.coins<500||g.clan<0)return false;
  g.donated=true;g.coins-=500;g.tokens+=8;g.messages.unshift('You donated 500 coins · +8 tokens');return true;
}

// All payouts use integer hundredths so a half-unit always rounds up.
// Rows: last eligible seat, diamonds, Arena Tokens, coins, focused shards.
const ARENA_BASE=[
  [1,120,600,15000,8], [5,90,450,11000,6], [15,65,320,8000,4],
  [25,45,220,5500,2], [35,30,150,3800,1], [50,20,100,2500,0]
];
const ARENA_MULTIPLIERS=[100,125,150,175,200,230,260,290,320,350,380,410,440,470,500];
const ARENA_REFRESH_PRICE=10;
function arenaPayout(division,rank){
  if(!Number.isInteger(division)||!ARENA_MULTIPLIERS[division]||!Number.isInteger(rank)||rank<1||rank>50)
    throw RangeError('Invalid Arena placement');
  const scaled=n=>Math.floor((n*ARENA_MULTIPLIERS[division]+50)/100);
  const [,diamonds,tokens,coins,shards]=ARENA_BASE.find(row=>rank<=row[0]);
  return {diamonds:scaled(diamonds),tokens:scaled(tokens),coins:scaled(coins),shards:scaled(shards)};
}
function payArenaPool(g,a){
  if(a.paid>=a.season)return;
  const {season,division,focus}=a;
  a.order.forEach((id,i)=>{
    const rank=i+1,pay=arenaPayout(division,rank);
    if(id===PLAYER_SEAT){
      // Use the existing Arena wallet so old balances remain spendable.
      g.gems+=pay.diamonds;g.medals+=pay.tokens;g.coins+=pay.coins;
      g.heroes[focus].shards+=pay.shards;
      a.receipts.push({season,rank,division,focus,pay,next:divisionAfter(division,rank)});
    }else{
      // Compact AI wallets for the 49 other finishers, kept outside V1 tuples.
      const purse=a.earnings[id]??=[0,0,0,{}];
      purse[0]+=pay.diamonds;purse[1]+=pay.tokens;purse[2]+=pay.coins;
      if(pay.shards)purse[3][focus]=(purse[3][focus]||0)+pay.shards;
    }
  });
  a.paid=season;
}
function arenaRefresh(g,day){
  if(g.day!==day||g.daily.arenaRefill||g.fights!==ARENA_ATTACKS||
    g.gems<ARENA_REFRESH_PRICE||g.arena.match)return false;
  g.gems-=ARENA_REFRESH_PRICE;
  g.fights=0;g.daily.arenaRefill=1;
  return true;
}
function setArenaDefense(g,ids,now=Date.now()){
  if(!campaignSquadReady(g,ids))return 'Choose five unlocked heroes';
  const a=advanceArena(g,now);
  if(a.lockUntil>now)return 'Defense is locked';
  if(ids.every((id,i)=>g.defense[i]===id))return 'Defense unchanged';
  g.defense=ids.slice();
  a.lockUntil=now+DEFENSE_MS;
  return '';
}

// Keep the existing battle entry and payout APIs. All other modes pass
// through unchanged. Only a deployed Arena match may alter pool placement.
const originalPlayable=canPlay,originalSpend=spendAttempt,originalReward=reward;
canPlay=function(g,m){
  if(m.type!=='arena'&&m.type!=='defense')return originalPlayable(g,m);
  const now=Date.now();
  if(g.day<Math.floor(now/86400000))tick(g,now);
  const a=advanceArena(g,now);
  if(m.type==='defense')return a.lockUntil>now?'Defense is locked':'';
  if(a.match)return 'An Arena battle is underway';
  if(m.season!=null&&m.season!==a.season)return 'Season ended · Choose a new rival';
  if(m.n===PLAYER_SEAT||!a.order.includes(m.n))return 'Rival outside your pool';
  return originalPlayable(g,m);
};
spendAttempt=function(g,m){
  if(m.type!=='arena')return originalSpend(g,m);
  if(canPlay(g,m))return false;
  const a=g.arena;
  m.season=a.season;
  m.ticket=(a.sequence||0)+1;
  a.sequence=m.ticket;
  a.match={id:m.n,time:Date.now(),ticket:m.ticket};
  inProgress.set(g,a.match);
  g.fights++;
  return true;
};
reward=function(g,m,party,stars){
  if(m.type!=='arena')return originalReward(g,m,party,stars);
  const a=g.arena;
  if(!a?.match||a.match.id!==m.n||a.match.ticket!==m.ticket||m.season!==a.season)return [];
  // Retain all per-fight token, XP, badge and quest rewards. Discard the
  // legacy rating entry and keep the saved Clan score independent of seats.
  const rating=g.rating;
  const out=originalReward(g,m,party,stars);
  g.rating=rating;
  m.result=resolveAttack(g,stars>0,Date.now());
  return out.filter(label=>!label.endsWith(' rating'));
};

