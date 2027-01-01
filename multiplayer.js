'use strict';
// Show the same training state that squadOf passes to Arena and War.
function rivalFace(c){
  const grade=c.grade||TIERS[c.rank];
  const label=safe(c.name+' · Lv '+c.level+' · '+grade+' · '+c.stars+'★');
  const card=face(c).replace('<span ',`<span role="img" aria-label="${label}" title="${label}" `);
  const tag='<small style="top:0;left:auto;bottom:auto;right:0;padding:.02rem .14rem;font-size:.65rem;border-radius:0 0 0 .35rem">G+</small>';
  return grade==='Green +1'?card.replace('</b>','</b>'+tag):card;
}
function refreshStandings(){
  if(document.hidden||modal.firstChild)return;
  if((V.page==='arena'||V.page==='clan')&&app.classList.contains(V.page))render(true);
}
function rivalry({id,rank,points,level,t},war=false){
  const own=id===-1,clan=own?G.clan:id%150;
  const team=own?G.defense.map(i=>stats(G.heroes[i])):squadOf(G,id);
  const league=war?'':`<small class="${rank<=50?'gold':'mint'}">${own?leagues[G.tier]:rivalLeague(rank)}</small>`;
  return `<div class="rival panel ${own?'mine':''}"><div class="rank">#${rank}${league}<small>${points} pts</small></div>
    <div class="flex"><div class="rivalName">${own?safe(G.name):rivalName(id)} <span class="mint">${clan<0?'':clanTag(clan)}</span><small>Lv ${level} ${own?' · You':' · '+tempo[t]}</small></div>
    <div class="row5">${team.map(rivalFace).join('')}</div></div>
    <div class="center">${pill(own?'Defense':'Fight',own?'choose:defense:0':'choose:'+(war?'war':'arena')+':'+id,own?'green':'')}<small>Power ${num(teamPower(team))}</small></div></div>`;
}
function arena(){
  syncRivals(G);
  const l=ladder(G);
  const logs=G.logs.map(o=>`<div class="panel row"><strong>${rivalName(o.id)}</strong><span>${new Date(o.time).toLocaleDateString()}</span><b class="${o.win?'mint':'gold'}">${o.win?'Held +':'Lost '}${o.delta}</b></div>`).join('');
  return screenHeader('Arena')+`<div class="split"><aside class="league scroll"><h3>${leagues[G.tier]}</h3>${item(23)}<h2>#${l.rank}</h2>
  <b>${G.rating} pts</b><small>Finish in the top 500 for promotion</small>${clock(true)}
  <p>Fights · ${5-G.fights} / 5</p>${pill('Defense','choose:defense:0','green small')}${pill('Redeem · '+G.medals,'shop:2','small')}</aside>
  <section class="folio">${tabs(['Nearby','Top 50','Defense log'],V.tab)}<div class="scroll keep">
   ${V.tab===2?logs||'<p class="panel">Defense results appear every four hours. Rivals fight your saved lineup while you are away.</p>':(V.tab?l.top:l.near).map(p=>rivalry(p)).join('')}</div></section></div>`;
}
function clan(){
  syncRivals(G);
  const all=clans(G),id=G.clan,member=id>=0,war=warScore(G);
  let content='';
  if(V.tab===0||!member){
    content=all.map(({id:i,score,grinders},k)=>`<div class="panel row ${i===id?'mine':''}"><b>#${k+1}</b><div class="flex">${clanName(i)} <span class="mint">${clanTag(i)}</span><small>${20+(i===id)} members · ${grinders} Hardcore · ${num(score)} pts</small></div>${pill(i===id?'My clan':'Join',i===id?'tab:1':'join:'+i,i===id?'green':'')}</div>`).join('');
  }else if(V.tab===1){
    content=`<div class="row panel">${pill('Donate · 500 '+item(29),'donate','',G.donated)}${pill('Rally','rally','green')}${pill('Leave','leave','pinkBtn')}</div>`+
    [...G.messages,...clanFeed(G)].map(s=>`<div class="panel">${safe(s)}</div>`).join('');
  }else{
    const enemy=V.tab===3?war.enemy:id;
    const rows=G.people.filter(p=>p[0]%150===enemy).sort((a,b)=>b[3]-a[3]);
    content=V.tab===3?`<div class="panel row"><h3>vs ${clanName(enemy)}</h3><div>${war.ours} – ${war.theirs}<small>${3-G.wars} attacks left · ${clock()}</small></div></div>`:'';
    content+=rows.map(([i,t,l,p],k)=>V.tab===3?rivalry({id:i,t,level:l,points:p,rank:k+1},true):
      `<div class="row panel"><span>#${k+1} · ${rivalName(i)} · ${tempo[t]}</span><span>Lv ${l} · ${p} pts</span></div>`).join('');
  }
  return screenHeader('Clan Hub')+`<div class="split"><aside class="league scroll">${item(17)}<h3>${member?clanName(id):'Find a clan'}</h3><p>${member?clanTag(id)+' · '+G.warPts+' war points':'150 active clans'}</p><small>${member?'Win stars for your clan. Attack at least once for daily war rewards.':'Join to unlock the feed, donations and wars.'}</small></aside>
  <section class="folio">${tabs(member?['Rankings','Feed','Members','War']:['Rankings'],V.tab)}<div class="scroll keep">${content}</div></section></div>`;
}
Object.assign(A,{arena:()=>go('arena'),clan:()=>go('clan',{tab:G.clan<0?0:1}),
 join:i=>{if(!joinClan(G,+i))return toast('One clan change per day. Finish any active war first.');V.tab=1;V.scroll=0;update('Joined '+clanName(G.clan))},
 leave:()=>{if(!joinClan(G,-1))return toast('Leave after the daily reset');V.tab=0;update('Left clan')},
 donate:()=>{if(donate(G))update('Received 8 skill tokens');else toast('Need 500 coins')},
 rally:()=>{G.messages.unshift(G.name+' rallied the team for the next battle!');G.messages=G.messages.slice(0,6);update('Rally posted')}
});

