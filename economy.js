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

// Weight rows sum to 100 and keep every badge obtainable in every chest.
const BADGE_ODDS=[
  [68,23,7,2], [25,48,22,5], [7,18,51,24], [2,8,25,65]
];
function rollBadge(band){
  let roll=randomInt(100);
  const tier=BADGE_ODDS[band].findIndex(weight=>(roll-=weight)<0);
  return tier*12+randomInt(12);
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
  if(!k)g.free=false;
  g[wallet]-=CHEST_COST[k];track(g,'pulls');
  const id=k===3?featured(g):randomInt(60),q=[4,6,20,40][k],c=[0,1,2,3][k];
  const b=rollBadge(k);
  g.heroes[id].shards+=q;g.cells[c]+=2;addBadges(g,b,3);
  return {id,q,c,b};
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
