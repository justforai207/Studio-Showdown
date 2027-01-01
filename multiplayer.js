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
// The same clock drives both the season banner and the defense lock.
function arenaTime(ms){
  const s=Math.max(0,Math.floor(ms/1000)),m=Math.floor(s/60),h=Math.floor(m/60);
  if(!m)return s+'s';
  return (h>=24?Math.floor(h/24)+'d ':'')+h%24+'h '+pad(m%60)+'m';
}
function arenaCrest(rank,d){
  const [light,shade]=[['#ffe4b6','#b85e34'],['#fff','#80accd'],['#fff39a','#e28a19'],['#9cfbff','#2681ef'],['#ffc5fe','#a14cf1']][Math.floor(d/3)];
  return `<span class="poolCrest" style="--light:${light};--shade:${shade}">
    <svg viewBox="0 0 168 80" aria-hidden="true">
    <g fill="var(--shade)" stroke="var(--light)" stroke-width="2" stroke-linejoin="round">
    <path d="M60 25 3 15l10 16 45 8-39-1 10 12 36 1-29 5 12 8 23-6M108 25l57-10-10 16-45 8 39-1-10 12-36 1 29 5-12 8-23-6"/>
    <path d="m84 2 36 12-5 37Q110 65 84 78 58 65 53 51l-5-37Z"/>
    <path d="M84 9 113 19 109 48Q104 61 84 71 64 61 59 48L55 19Z" fill="#271b4e"/>
    <path d="m84 7 8 9-8 8-8-8Z" fill="#fff4b0"/></g></svg><b>#${rank}</b></span>`;
}
function rivalry({id,rank,points,level,t},war=false){
  const own=id===PLAYER_SEAT,clan=own?G.clan:id%150;
  const team=own?G.defense.map(i=>stats(G.heroes[i])):squadOf(G,id);
  const locked=own&&G.arena.lockUntil>Date.now();
  const disabled=own?locked:!war&&G.fights>=ARENA_ATTACKS;
  const label=own?(locked?icon('lock')+' Defense':'Defense'):'Fight';
  const key=own?'choose:defense:0':war?'choose:war:'+id:'choose:arena:'+id+':'+G.arena.season;
  return `<div class="rival panel ${war?'':'poolRow '+arenaBand(rank)} ${own?'mine':''}"><div class="rank">#${rank}${war?'<small>'+points+' pts</small>':''}</div>
    <div class="flex"><div class="rivalName">${own?safe(G.name):rivalName(id)} <span class="mint">${clan<0?'':clanTag(clan)}</span><small>Lv ${level} · ${own?'You':tempo[t]}</small></div>
    <div class="row5">${team.map(rivalFace).join('')}</div></div>
    <div class="center">${pill(label,key,own?'green':'',disabled)}<small>Power ${num(teamPower(team))}</small></div></div>`;
}
function arenaLogs(a){
  const latest=a.history.map(e=>`<div class="panel poolLog row">
    <b class="${e.win?'mint':'lost'}">${e.win?'Won':'Lost'}<small>${e.kind}</small></b>
    <div class="flex">${rivalName(e.id)} <span class="mint">${clanTag(e.id%150)}</span>
    <small>${ARENA_DIVISIONS[e.division]} · S${e.season} · ${new Date(e.time).toLocaleString()}</small></div>
    <b>#${e.before} → #${e.after}</b></div>`).join('');
  const legacy=G.logs.slice(0,50-a.history.length).map(e=>`<div class="panel row">
    <b>Defense</b><div class="flex">${rivalName(e.id)}<small>Previous ladder · ${new Date(e.time).toLocaleDateString()}</small></div>
    <b class="${e.win?'mint':'lost'}">${e.win?'Won':'Lost'}</b></div>`).join('');
  return latest+legacy||'<p class="panel">Your last 50 attacks and defenses will appear here. Rivals can challenge your saved team while you’re away.</p>';
}
function arena(){
  const now=Date.now(),last=G.arena?.season;
  syncRivals(G,now);
  const a=advanceArena(G,now),d=a.division,lock=a.lockUntil>now;
  if(last!==a.season)save();
  V.renderedSeason=a.season;V.renderedDay=G.day;V.renderedStep=a.step;
  const l=ladder(G),left=ARENA_ATTACKS-G.fights;
  const status=divisionAfter(d,l.rank)>d?'Promotion zone':divisionAfter(d,l.rank)<d?'Demotion zone':'Staying here';
  const season=`<div class="poolClock">${icon('clock')} Season Ends in: <b data-season-end>${arenaTime(a.end-now)}</b></div>
    ${currency(30,num(G.gems),'shop:1')}${pill(arenaToken+num(G.medals)+' · Shop','shop:2','small dark')}`;
  const line=(type,label)=>`<div class="poolLine ${type}">${label}</div>`;
  const content=V.tab===1?arenaLogs(a):l.top.map(p=>rivalry(p)+
    (p.rank===15?line('up',d===14?'#15 · Apex I ceiling':'#15 · Promote above'):
      p.rank===35?line('down',d===0?'#36 · Bronze III floor':'#36 · Demote below'):'')).join('');
  const edit=lock?`<span data-defense-end>Defense Locked: ${arenaTime(a.lockUntil-now)}</span>`:icon('team')+' Defense Team';
  return screenHeader('Arena',season)+`<div class="split poolLayout">
   <aside class="poolSide scroll">
    <small>SEASON ${a.season}</small><h2>${ARENA_DIVISIONS[d]}</h2>
    ${btn(arenaCrest(l.rank,d),'findMe','poolFind')}
    <strong class="${arenaBand(l.rank)}">${status}</strong>
    <div class="poolAttempts"><b>${left}/5 Daily Battles</b>
     ${left===0&&!G.daily.arenaRefill?pill('+5 · '+item(30)+ARENA_REFRESH_PRICE,'refillArena','small'):
       '<small>Reset in '+clock()+'</small>'}</div>
    ${pill(edit,'choose:defense:0','green setGuard',lock)}
    ${pill('Rewards &amp; Rules','arenaRules','dark')}
   </aside>
   <section class="folio">${tabs(['Pool Ladder','Battle Log'],V.tab)}
    <div class="scroll keep">${content}</div></section></div>`;
}
function arenaRules(which){
  const a=G.arena,d=which==null?a.division:clamp(+which,0,14);
  const rows=ARENA_BASE.map(([end],i)=>{
    const first=i?ARENA_BASE[i-1][0]+1:1,p=arenaPayout(d,end);
    const mine=d===a.division&&poolRank(a)>=first&&poolRank(a)<=end;
    return `<tr class="${arenaBand(end)} ${mine?'myPrize':''}"><th>#${first}${end>first?'–'+end:''}</th>
      <td>${num(p.diamonds)}</td><td>${num(p.tokens)}</td><td>${num(p.coins)}</td><td>${p.shards}</td></tr>`;
  }).join('');
  popup('Rewards &amp; Rules',`<div class="arenaRules">
    <div class="row">${btn(icon('prev'),'arenaRules:'+(d-1),'round',d===0)}
    <h3>${ARENA_DIVISIONS[d]} <em>${(ARENA_MULTIPLIERS[d]/100).toFixed(2)}×</em></h3>
    ${btn(icon('next'),'arenaRules:'+(d+1),'round',d===14)}</div>
    <table><thead><tr><th>Rank</th><th>Diamonds</th><th>Arena Tokens</th><th>Coins</th><th>Shards</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="poolZones"><b class="up">#1–#15 Promote</b><b>#16–#35 Stay</b><b class="down">#36–#50 Demote</b></div>
    <div class="poolFocus">${avatar(a.focus)} Season ${a.season} shards · ${safe(CAST[a.focus].name)}</div>
    <p>Each season lasts ${ARENA_SEASON_DAYS*24} hours. Start at #25 with 49 rivals from your division. At the finish, earn the payout above and move up or down one division within Bronze III and Apex I. Shards rotate each season.</p>
    <p>Beat a higher rival to take their exact spot. They and everyone in between slide down one. Beating someone below you keeps your rank. An interrupted attack counts as a loss.</p>
    <p>Five attacks reset at 00:00 UTC. After using them, refill once a day for ${ARENA_REFRESH_PRICE} Diamonds. Your Defense Team fights while you’re away. Changing it locks those five heroes for 12 hours. Attacks use a separate lineup.</p>
    <p>Spend Arena Tokens in the Arena Shop. Your previous medals count as tokens.</p></div>`);
}
function refreshArenaClocks(now){
  const a=G.arena;
  if(!a||a.match||document.hidden)return;
  const open=V.page==='arena'&&app.classList.contains('arena');
  const choosing=V.m?.type==='arena'&&app.classList.contains('squad');
  const elapsed=now>=a.end;
  if(elapsed||open&&(G.day<Math.floor(now/86400000)||now>=a.start+(a.step+1)*poolCadence(a.division))){
    tick(G,now);save();
    if(open&&!modal.firstChild){render(true);return}
  }
  if(choosing&&V.m.season!==a.season&&!modal.firstChild){back();return}
  if(!open)return;
  const clock=app.querySelector('[data-season-end]'),lock=app.querySelector('[data-defense-end]');
  if(clock)clock.textContent=arenaTime(a.end-now);
  if(lock)lock.textContent='Defense Locked: '+arenaTime(a.lockUntil-now);
  if(!modal.firstChild&&(lock&&now>=a.lockUntil||V.renderedSeason!==a.season||V.renderedDay!==G.day||V.renderedStep!==a.step))render(true);
}
Object.assign(A,{
  arenaRules,
  findMe:()=>{V.tab=0;V.scroll=0;render()},
  refillArena:()=>{
    if(G.fights!==ARENA_ATTACKS||G.daily.arenaRefill)return;
    popup('Refill daily battles',`<p>Spend ${ARENA_REFRESH_PRICE} Diamonds for five extra Arena attacks? You can refill once before the daily reset at 00:00 UTC.</p>
      ${pill('Refill · '+item(30)+ARENA_REFRESH_PRICE,'payArena:'+G.day,'green',G.gems<ARENA_REFRESH_PRICE)}`);
  },
  payArena:day=>{
    tick();const ok=arenaRefresh(G,+day);
    closePopup();update(ok?'5 battles added':'Refill unavailable');
  }
});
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

