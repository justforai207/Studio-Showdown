'use strict';
const CHESTS=['Daily Crate','Silver Vault','Gold Premiere','Studio Spotlight'];
const CHEST_COST=[0,1800,100,250];
const randomInt=n=>Math.floor(Math.random()*n);
const featured=g=>g.day%60;
function openCrate(g,k){
  const wallet=k===1?'coins':'gems';
  if((!k&&!g.free)||g[wallet]<CHEST_COST[k])return false;
  if(!k)g.free=false;
  g[wallet]-=CHEST_COST[k];track(g,'pulls');
  const id=k===3?featured(g):randomInt(60),q=[4,6,20,40][k],c=[0,1,2,3][k];
  const b=randomInt(6)+(k===3?12:k===2?6:0);
  g.heroes[id].shards+=q;g.cells[c]+=2;g.parts[b]+=3;
  return {id,q,c,b};
}
const QUESTS=[
  ['stages','Clear campaign stages',3,25],['wins','Win battles in any mode',5,40],
  ['train','Use energy consumables',2,12],['items','Equip badges',2,10],['pulls','Open crates',1,5]
];
function claim(g,i,weekly){
  const bag=weekly?g.weekly:g.daily,k=QUESTS[i][0];
  if(bag['got'+k]||(bag[k]||0)<QUESTS[i][weekly?3:2])return false;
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
    ...BADGES.map((name,i)=>['Grey '+name,'coins',210,()=>g.parts[i]++,i]),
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
