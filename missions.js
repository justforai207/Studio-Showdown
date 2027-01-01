'use strict';
const frontier=()=>{const n=G.normal.findIndex(x=>!x);return n<0?104:n};
function mapView(){
  const ch=V.ch,elite=V.elite,grid=elite?G.elite:G.normal;
  const nodes=Array.from({length:15},(_,k)=>({n:ch*15+k,x:7+k*11,y:[48,28,34,52,61,44,26,33,58,50,31,24,46,59,38][k]}));
  const points=nodes.map(p=>p.x+','+p.y).join(' ');
  return screenHeader('Ch. '+(ch+1)+' · '+CHAPTERS[ch],currency(31,G.stamina+'/'+staminaCap(G),'stamina'))+
    `<div class="mapFrame scene${SETS[ch]}"><div class="mapScroll"><div class="trail">
    <svg viewBox="0 0 168 100" preserveAspectRatio="none"><polyline points="${points}" fill="none" stroke="#27175599" stroke-width="2"/><polyline points="${points}" fill="none" stroke="#fff6c9" stroke-width="1"/></svg>
    ${nodes.map(({n,x,y})=>{const open=unlocked(G,n,elite),id=shardAt(n);
     return `<button aria-label="Stage ${nodeName(n)}, ${open?grid[n]+' stars':'locked'}" class="node ${open?'':'shut'} ${n===V.focus?'focus':''}" data-do="stage:${n}" id="node${n}" style="left:${x/168*100}%;top:${y}%">
       <small>${elite?3-G.attempts[n]+'/3 · ':''}${nodeName(n)}</small><span>${n%15===14&&!elite?sprite('foe',[10,11,12,13,14,11,14][ch]):avatar(id)}${open?'':icon('lock')}</span>
       <em>${stars(grid[n])}<i>${stars(3-grid[n])}</i></em></button>`;
    }).join('')}</div></div>
    ${btn(icon('prev'),'chapter:-1','mapArrow left',ch===0)}${btn(icon('next'),'chapter:1','mapArrow right',ch===6)}
    <div class="mapnav">${pill('Normal','difficulty:0',elite?'':'selected')}${pill('Elite','difficulty:1',elite?'selected':'')}${pill('★ '+grid.slice(ch*15,ch*15+15).reduce((a,b)=>a+b,0)+'/45','chapters','dark')}</div></div>`;
}
function centerStage(){
  const sc=app.querySelector('.mapScroll'),el=document.getElementById('node'+V.focus);
  if(sc&&el)sc.scrollLeft=el.offsetLeft-sc.clientWidth/2;
}
function stageSelect(n){
  const elite=V.elite,shard=CAST[shardAt(n)],b=badgeAt(n),s=G[elite?'elite':'normal'][n];
  V.focus=n;
  const grid=unlocked(G,n,elite);
  popup((elite?'Elite ':'Normal ')+nodeName(n),`<div class="row"><h3>${CHAPTERS[V.ch]}</h3><span class="gold">${stars(s)}${'☆'.repeat(3-s)}</span></div>
    <div class="arc"><b>${STUDIO_ARCS[V.ch]}</b> · ${STORIES[V.ch]}</div>
    <div class="row panel">${avatar(shard.id)}<span>${shard.name}<small>${elite?s?4:8:s?1:3} shards</small></span>${badgeIcon(Math.floor(b/6),b%6)} ${TIERS[Math.floor(b/6)]} ${BADGES[b%6]} ${b>=18?'pieces':''}</div>
    <p>${!grid?(elite?'Clear this stage on Normal first.':'Clear the previous Normal stage first.'):n===104?'Final boss rush · Three encounters':n%15===14?'Chapter boss · '+FOES[[10,11,12,13,14,11,14][V.ch]]:n%5===4?'Mini-boss in wave 3':'Three waves · Keep all five heroes alive for 3 stars.'}</p>
    <div class="row">${pill('Quick fight '+item(31)+(elite?12:6),'quick:'+n,'',s!==3)}${pill('Choose squad','choose:campaign:'+n,'green',!grid)}</div>`);
}
function squadView(){
  const m=V.m,def=m.type==='defense',team=arrange(V.squad.map(i=>stats(G.heroes[i]))).reverse();
  const bench=G.heroes.filter(h=>h.stars);
  return screenHeader(def?'Set defense':'Choose your heroes',`<span class="sub">${titleFor(m)}</span>`)+
  `<div class="lineup">${team.map(c=>btn(avatar(c.id,true)+`<small>${c.name}</small>`,'pick:'+c.id,'pick')).join('')}${Array.from({length:5-team.length},()=>'<span class="emptySlot">+</span>').join('')}</div>
  <div class="squadActions">${pill('Best five','best','small')}${pill('Clear','clear','small pinkBtn')}<strong>Team power <b class="gold">${num(teamPower(team))}</b></strong>
   ${pill(def?'Save defense':('Fight '+(costOf(m)?item(31)+costOf(m):'')),'fight','green fightBtn',team.length!==5)}</div>
   <div class="bench">${bench.map(h=>heroCard(h,'pick:'+h.id,V.squad.includes(h.id)?'picked':'')).join('')}</div>`;
}
function choose(type,n){
  const m={type,n:+n,elite:!!V.elite},why=canPlay(G,m);
  if(why)return toast(why);
  go('squad',{m,squad:[...(type==='defense'?G.defense:G.party)]});
}
function fight(){
  const {m,squad}=V;
  if(squad.length!==5||new Set(squad).size!==5)return;
  if(m.type==='defense'){G.defense=squad.slice();save();back();toast('Defense saved');return}
  const why=canPlay(G,m);if(why)return toast(why);
  G.party=squad.slice();spendAttempt(G,m);G.played++;save();startBattle(m);
}
function quick(n){
  const m={type:'campaign',n,elite:V.elite},why=canPlay(G,m);
  if(why)return toast(why);
  if(G[gridKey(m)][n]!==3)return;
  spendAttempt(G,m);const loot=reward(G,m,G.party,3);update();
  popup('Quick fight · '+nodeName(n),lootList(loot)+pill('Repeat','quick:'+n,'green'));
}
function sideMode(){
  const type=V.page,raid=type==='raid',tower=type==='tower',lock=G.level<(tower?20:raid?1:8);
  let content='';
  if(tower){
    content=`<div class="towerGrid">${Array.from({length:60},(_,n)=>btn((n+1)+(n%10===9?' ★':''),'choose:tower:'+n,n<G.floor?'past':n===G.floor?'current':'',n!==G.floor||lock)).join('')}</div>`;
  }else{
    content=`<div class="modesGrid">${DOCKS.map((name,i)=>{
      const id=10+(G.day+i)%5,left=3-(raid?G.raids:G.docks[i]);
      return `<div class="panel modeCard">${raid?sprite('foe',id):item([26,29,4][i])}<h3>${raid?FOES[id]:name}</h3><small>${raid?'Diamonds · XP · Tokens':['XP consumables','Coin reserves','Skill tokens'][i]}</small>
      ${pill('Fight · '+left+'/3','choose:'+type+':'+(raid?id:i),'green',lock||left<1)}</div>`;
    }).join('')}</div>`;
  }
  return screenHeader(tower?'Studio Tower':raid?'Daily Boss Raids':'Supply Docks')+`<div class="modeBody scroll"><div class="row">
  <h3>${lock?'Unlocks at profile level '+(tower?20:8):tower?G.floor===60?'All floors cleared':'Floor '+(G.floor+1)+' · Free entry':raid?'3 shared attempts per day':'3 daily trips per ship'}</h3>
  ${tower?'Bonus every 10 floors':clock()}</div>${content}</div>`;
}
Object.assign(A,{
 map:()=>go('map',{ch:chapterOf(frontier()),elite:false,focus:frontier()}),
 find:n=>go('map',{ch:chapterOf(+n),elite:false,focus:+n}),
 stage:n=>stageSelect(+n),quick:n=>quick(+n),choose,fight,
 difficulty:i=>{V.elite=!!+i;render()},
 chapter:d=>{V.ch+=+d;V.focus=V.ch*15;render()},
 chapters:()=>popup('Campaign',CHAPTERS.map((s,i)=>pill((i+1)+' · '+s,'find:'+(i*15),'wide')).join('')),
 pick:i=>{i=+i;const x=V.squad.indexOf(i),b=app.querySelector('.bench').scrollLeft;
    if(x>=0)V.squad.splice(x,1);else if(V.squad.length<5)V.squad.push(i);else return toast('Tap a selected hero to make room');
    render();app.querySelector('.bench').scrollLeft=b},
 best:()=>{V.squad=G.heroes.filter(h=>h.stars).sort((a,b)=>stats(b).power-stats(a).power).slice(0,5).map(h=>h.id);render()},
 clear:()=>{V.squad=[];render()},docks:()=>go('docks'),raid:()=>go('raid'),tower:()=>go('tower')
});
