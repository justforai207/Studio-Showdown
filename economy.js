'use strict';
// Stable inventory indices, in the same order as cells and item tiles 24–28.
const ENERGY_CONSUMABLE_XP = Object.freeze([
  500,      // Spark Drink
  2500,     // Neon Energy Cell
  12500,    // Turbo Plasma Pack
  60000,    // Studio Core
  300000    // Aether Reactor
]);
const MAX_HERO_LEVEL = 100;
// worldLimits() reads these hooks, including during save validation.
// Profile and hero releases currently advance together.
const HERO_LEVEL_CAP = MAX_HERO_LEVEL;
const PROFILE_LEVEL_CAP = MAX_HERO_LEVEL;

// Keep shared shop, loot and legacy item displays on the same IDs.
CELLS.splice(0,3,'Spark Drink','Neon Energy Cell','Turbo Plasma Pack');
CELL_XP.splice(0,CELL_XP.length,...ENERGY_CONSUMABLE_XP);

function heroLevelCost(level){
  const n=level-1;
  return 80+45*n+2*n*n;
}
// Total XP at the start of each level. Build once. A bulk use needs only
// one binary search regardless of item count, even at level 500 and beyond.
const HERO_XP_TOTALS=(()=>{
  const totals=[0,0];
  for(let l=1;l<MAX_HERO_LEVEL;l++)totals.push(totals[l]+heroLevelCost(l));
  return totals;
})();
const heroLimit=g=>Math.min(MAX_HERO_LEVEL,g.level);
function xpDestination(h,bonus,cap){
  const total=HERO_XP_TOTALS[h.level]+h.xp+(h.storedXP||0)+bonus;
  let lo=h.level,hi=cap;
  while(lo<hi){
    const mid=Math.ceil((lo+hi)/2);
    if(HERO_XP_TOTALS[mid]<=total)lo=mid;
    else hi=mid-1;
  }
  const rest=total-HERO_XP_TOTALS[lo];
  return {level:lo,xp:lo===cap?0:rest,overflow:lo===cap?rest:0};
}

// Replace the legacy award function after the character definitions load.
// Standalone cap probes have no player. Real awards pass their own profile.
addHeroXP=function(h,xp,cap=MAX_HERO_LEVEL,storeExcess=false){
  cap=Math.min(cap,MAX_HERO_LEVEL);
  if(h.level>=cap||!Number.isSafeInteger(xp)||xp<0)return;
  const next=xpDestination(h,xp,cap);
  h.level=next.level;
  h.xp=next.xp;
  if(storeExcess&&next.overflow)h.storedXP=next.overflow;
  else delete h.storedXP;
};
function syncHeroProgress(g){
  if(!g.heroes)return false;
  let changed=false;
  const cap=heroLimit(g);
  for(const h of g.heroes){
    if(h.storedXP!==undefined&&(!Number.isSafeInteger(h.storedXP)||h.storedXP<=0)){
      delete h.storedXP;
      changed=true;
    }
    if(!h.stars||h.level>=cap)continue;
    if(h.storedXP||h.xp>=heroLevelCost(h.level)){
      addHeroXP(h,0,cap,true);
      changed=true;
    }
  }
  return changed;
}
// One quote is shared by the buttons and the transaction. Never spend a
// second cell after the cap. Keep the last cell's change on the same hero.
function trainingQuote(g,h,i,amount=1){
  const cap=heroLimit(g);
  if(!h?.stars||h.level>=cap||!Number.isInteger(i)||i<0||i>=ENERGY_CONSUMABLE_XP.length||
     !(amount==='max'||Number.isSafeInteger(amount)&&amount>0))return null;
  const value=ENERGY_CONSUMABLE_XP[i],cost=CELL_COST[i];
  const room=HERO_XP_TOTALS[cap]-HERO_XP_TOTALS[h.level]-h.xp-(h.storedXP||0);
  const count=Math.min(g.cells[i],Math.floor(g.coins/cost),Math.ceil(room/value),
    amount==='max'?Infinity:amount);
  if(!Number.isSafeInteger(count)||count<1)return null;
  const xp=count*value;
  return {count,coins:count*cost,...xpDestination(h,xp,cap),grant:xp};
}
function useEnergy(g,h,i,amount=1){
  const q=trainingQuote(g,h,i,amount);
  if(!q)return null;
  g.cells[i]-=q.count;
  g.coins-=q.coins;
  h.level=q.level;h.xp=q.xp;
  if(q.overflow)h.storedXP=q.overflow;
  else delete h.storedXP;
  track(g,'train',q.count);
  return q;
}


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

// Each pair is [consumable ID, quantity]. The XP update preserves all
// existing ship manifests and uses the same values as the training screen.
const DOCK_CARGO=[
  [[0,6],[1,12]],
  [[1,14],[2,2]],
  [[1,7],[2,7]],
  [[2,9],[3,1]],
  [[2,3],[3,4]],
  [[3,3],[4,1]],
  [[3,2],[4,2]]
];
function dockLoot(g,m){
  if(!validDock(m))throw new RangeError('Unknown Supply Docks tier');
  const {n,tier}=m,{scale}=DOCK_TIERS[tier];
  // Preserve the extra badge, training and battle XP drops. Rotate all 12
  // badges of each colour through the port, with a stable preview each day.
  const band=[0,1,1,2,2,3,3][tier];
  const bonusCell=[0,1,1,2,2,3,4][tier];
  return {
    coins:n===1?Math.round(5000*scale):350,
    tokens:n===2?Math.round(24*scale):2,
    cells:n===0?DOCK_CARGO[tier]:[[bonusCell,1]],
    badge:12*band+(g.day+4*n+tier)%12,count:3+band,
    xp:45,hxp:65
  };
}
// Match the results to the paid run. The battle can finish after the UTC
// reset, so lock in the displayed loot when deploying, not at victory.
const dockRuns=new WeakMap();
function beginDockRun(g,m){
  dockRuns.set(g,{mission:m,n:m.n,tier:m.tier,loot:dockLoot(g,m)});
  g.docks[m.n]++;
}
function finishDockRun(g,m,party,stars){
  const run=dockRuns.get(g);
  if(!run||run.mission!==m||run.n!==m.n||run.tier!==m.tier)return [];
  dockRuns.delete(g);
  if(!Number.isInteger(stars)||stars<1||stars>3)return [];
  const cleared=dockProgress(g);
  cleared[m.n]=Math.max(cleared[m.n],m.tier+1);
  const {coins,tokens,cells,badge,count,xp,hxp}=run.loot;
  const supplies=cells.map(([id,qty])=>{
    g.cells[id]+=qty;
    return qty+' × '+CELLS[id];
  });
  const money=coins+' coins',points=tokens+' skill points';
  const out=m.n===0?[...supplies,money,points]:m.n===1?[money,...supplies,points]:[points,money,...supplies];
  g.coins+=coins;g.tokens+=tokens;
  track(g,'wins');giveProfile(g,xp);
  party.forEach(id=>addHeroXP(g.heroes[id],hxp,heroLimit(g)));
  return [...out,addBadges(g,badge,count),xp+' profile XP',hxp+' XP each'];
}
function raidDock(g,m){
  if(dockAccess(g,m,true)||!campaignSquadReady(g,g.party)||!spendAttempt(g,m))return null;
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
function donate(g){
  if(g.donated||g.coins<500||g.clan<0)return false;
  g.donated=true;g.coins-=500;g.tokens+=8;myClub(g).xp+=15;clanNotice(myClub(g),Date.now(),'donated 500 coins · +15 Clan XP.',PLAYER_SEAT);return true;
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
  if(m.type==='war')return warAccess(g,m);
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
  if(m.type==='war')return beginWarAttack(g,m);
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
  if(m.type==='war')return claimWarBattle(g,m,party,stars);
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

// The rules modal, settlement and animated receipt all read this table.
// Columns: Diamonds, Clan Coins, Coins, focused hero shards, shared Clan XP.
const WAR_REWARDS=[
  [[150,1200,25000,10,300],[75,600,12000,4,120]],
  [[220,1800,40000,15,450],[110,900,20000,6,180]],
  [[310,2600,60000,22,650],[155,1300,30000,9,260]],
  [[420,3600,85000,30,900],[210,1800,42500,12,360]],
  [[550,5000,120000,40,1200],[275,2500,60000,16,480]]
];
function warPayout(rank,won){
  const [diamonds,clanCoins,coins,shards,xp]=WAR_REWARDS[rank][won?0:1];
  return {diamonds,clanCoins,coins,shards,xp};
}
const warHero=(g,w)=>(g.seed+w.cycle-1)%CAST.length;
function warStreak(c,result){
  if(!result){c.streak=0;return}
  if(result>0)c.wins++;else c.losses++;
  c.streak=(Math.sign(c.streak)===result?c.streak:0)+result;
  if(Math.abs(c.streak)===3){
    c.rank=clamp(c.rank+result,0,WAR_RANKS.length-1);c.streak=0;
  }
}
function settleClanWar(g,w){
  if(w.paid||w.waiting)return;
  const s=g.social,focus=warHero(g,w),at=w.start+WAR_END;
  w.result=warVerdict(w);
  const {winner,reason}=w.result;
  w.clans.forEach((clanId,side)=>{
    const c=s.clubs[clanId],rank=w.ranks[side],outcome=winner<0?'Draw':side===winner?'Victory':'Defeat';
    const pay=warPayout(rank,winner===side);
    c.xp+=pay.xp;
    warStreak(c,winner<0?0:side===winner?1:-1);
    clanNotice(c,at,outcome+' · '+reason+' · +'+pay.xp+' Clan XP');
    // The locked defense roster is the participation list. Clan XP is
    // shared and posted once, while every defender gets a personal payout.
    for(const slot of w.grid[side]){
      if(!slot)continue;
      if(slot.id===PLAYER_SEAT){
        g.gems+=pay.diamonds;g.clanCoins+=pay.clanCoins;g.coins+=pay.coins;
        g.heroes[focus].shards+=pay.shards;
        s.receipts.push({start:w.start,cycle:w.cycle,clanId,opponent:w.clans[1-side],rank,next:c.rank,
          outcome,reason,focus,pay});
      }else{
        const bank=s.earnings[slot.id]??=[0,0,0,{}];
        bank[0]+=pay.diamonds;bank[1]+=pay.clanCoins;bank[2]+=pay.coins;
        bank[3][focus]=(bank[3][focus]||0)+pay.shards;
      }
    }
  });
  w.paid=true;
}
function warAccess(g,m,now=Date.now()){
  advanceClans(g,now);
  const w=g.social.war;
  if(!w||w.waiting||warTime(w,now)!=='Attacking'||!w.locked||w.result||w.paid)
    return 'War attacks are closed';
  const day=warDay(w,now);
  if(m.start!==w.start||m.day!==day||m.enemy!==w.clans[1])return 'Choose a current target';
  if(w.used[day]||w.match)return 'Today’s war attack is spent';
  const slot=w.grid[1][m.seat];
  if(!Number.isInteger(m.seat)||!slot?.hp||slot.id!==m.n)return 'Slot unavailable';
  if(frontRow(w.grid[1])!==Math.floor(m.seat/5))return 'Clear the front row first';
  return '';
}
function beginWarAttack(g,m,now=Date.now()){
  if(warAccess(g,m,now))return false;
  const s=g.social,w=s.war;
  w.used[m.day]=true;
  m.ticket=++s.sequence;
  w.match={ticket:m.ticket,index:m.seat,id:m.n,time:now};
  activeWarMatch.set(g,w.match);
  s.revision++;return true;
}
function finishWarAttack(g,stars,battle,now){
  const w=g.social.war,match=w.match;
  if(!match)return null;
  activeWarMatch.delete(g);w.match=null;
  const target=w.grid[1][match.index];
  const dealt=battle?battle.party.reduce((sum,u)=>sum+u.dealt,0):stars?target.hp:0;
  const left=battle?battle.foes.reduce((sum,u)=>sum+u.hp,0):target.hp;
  // A fight begun just before the daily boundary belongs to that day's
  // ticket. Delayed AI actions also stay on their original attack day.
  const endOfDay=w.start+WAR_LOCK+(warDay(w,match.time)+1)*WAR_DAY;
  const resolved=Math.min(now,endOfDay-1);
  const hit=recordWarHit(g,w,0,PLAYER_SEAT,match.index,stars,dealt,left,resolved);
  // Background challengers wait for the reserved defender, then re-target
  // the current front. Keep times monotonic if a live battle was paused.
  for(let i=w.cursor;i<w.plan.length&&w.plan[i].due<resolved;i++)w.plan[i].due=resolved;
  return hit;
}
function claimWarBattle(g,m,party,stars,now=Date.now()){
  const w=g.social.war;
  if(!w?.match||w.match.ticket!==m.ticket||w.match.id!==m.n||w.start!==m.start)return [];
  if(now>=w.start+WAR_END){advanceClans(g,now);return []}
  const battle=typeof live!=='undefined'&&live?.m===m?live.b:null;
  m.result=finishWarAttack(g,stars,battle,now);
  const pts=g.warPts;
  const loot=originalReward(g,m,party,stars).filter(label=>!label.endsWith(' war points'));
  g.warPts=pts;
  advanceClans(g,now);
  return loot;
}
// Keep the existing battle renderer. A wounded slot shares its remaining
// HP across the five locked builds so every deployment is still a 5v5.
const standardWaves=wavesFor;
wavesFor=function(g,m){
  if(m.type!=='war')return standardWaves(g,m);
  const w=g.social.war,slot=w?.grid?.[1]?.[m.seat];
  if(!slot||!slot.hp||w.match?.ticket!==m.ticket||!w.match||slot.id!==m.n)return [];
  let hp=slot.hp,total=slot.max;
  return [slot.builds.map((build,i)=>{
    const unit=stats(build);
    const share=clamp(Math.round(unit.hp/total*hp),1,hp-(4-i));
    hp-=share;total-=unit.hp;unit.hp=share;
    return unit;
  })];
};

