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
  if((V.page==='arena'||V.page==='clan'||V.page==='warLog'||V.page==='leaders')&&app.classList.contains(V.page))render(true);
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
function rivalry({id,rank,level,t}){
  const own=id===PLAYER_SEAT,clan=guildByPlayer(G,id);
  const team=own?G.defense.map(i=>stats(G.heroes[i])):squadOf(G,id);
  const locked=own&&G.arena.lockUntil>Date.now();
  const disabled=own?locked:G.fights>=ARENA_ATTACKS;
  const label=own?(locked?icon('lock')+' Defense':'Defense'):'Fight';
  const key=own?'choose:defense:0':'choose:arena:'+id+':'+G.arena.season;
  return `<div class="rival panel poolRow ${arenaBand(rank)} ${own?'mine':''}"><div class="rank">#${rank}</div>
    <div class="flex"><div class="rivalName">${btn(clanWho(id),'member:'+id,'playerLink')} ${clan<0?'':btn(guildTag(G.social.clubs[clan]),'inspectClan:'+clan,'guildLink')}<small>Lv ${level} · ${own?'You':tempo[t]}</small></div>
    <div class="row5">${team.map(rivalFace).join('')}</div></div>
    <div class="center">${pill(label,key,own?'green':'',disabled)}<small>Power ${num(teamPower(team))}</small></div></div>`;
}
function arenaLogs(a){
  const latest=a.history.map(e=>`<div class="panel poolLog row">
    <b class="${e.win?'mint':'lost'}">${e.win?'Won':'Lost'}<small>${e.kind}</small></b>
    <div class="flex">${btn(clanWho(e.id),'member:'+e.id,'playerLink')} ${guildByPlayer(G,e.id)<0?'':btn(guildTag(G.social.clubs[guildByPlayer(G,e.id)]),'inspectClan:'+guildByPlayer(G,e.id),'guildLink')}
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
// Clan screens share the normal navigation stack with the Arena and City.
const clubColours=[['#65fff2','#097e9f'],['#ffa487','#be3063'],['#ffd674','#c36c18'],
  ['#e398ff','#743dde'],['#96ff9d','#178e6c'],['#9ac6ff','#2c63c9']];
const clubMarks=[
 'M40 20 46 32 60 34 50 44 53 58 40 51 27 58 30 44 20 34 34 32Z',
 'M44 17 22 43H36L32 63 57 32H43L50 17Z',
 'M20 26 31 35 40 21 49 35 60 26 55 50H25ZM26 53H54V57H26Z',
 'M19 24H35L40 34 45 24H61L54 34H48L50 38H56L40 58 24 38H30L32 34H26Z',
 'M40 18 58 37 40 60 22 37ZM40 29 32 37 40 48 48 37Z',
 'M19 21 29 24 51 46 56 41 60 45 55 50 61 56 56 61 50 55 45 60 41 56 46 51 24 29ZM61 21 57 30 46 41 40 35 52 24ZM32 43 38 49 34 53 39 57 35 61 30 56 24 62 19 57 25 51 20 46 24 42 29 47Z'
];
function clanCrest(index){
  const [a,b]=clubColours[index%6],mark=clubMarks[(index+Math.floor(index/6))%6];
  return `<svg class="guildCrest" viewBox="0 0 80 88" aria-hidden="true">
   <path d="M40 3 75 14 72 48Q69 68 40 84 11 68 8 48L5 14Z" fill="#9b5526" stroke="#291334" stroke-width="4"/>
   <path d="M40 3 75 14 71 46Q68 65 40 80 12 65 9 46L5 14Z" fill="#ffd777" stroke="#fff3be" stroke-width="2"/>
   <path d="M40 10 68 19 65 44Q63 60 40 73 17 60 15 44L12 19Z" fill="${b}" stroke="#4f2854" stroke-width="3"/>
   <path d="M40 11 67 20 64 44Q62 58 40 72Z" fill="#100931" opacity=".27"/>
   <path d="M40 12 15 21 17 40 26 35 26 24 40 17 54 24 54 35 63 40 65 21Z" fill="${a}" opacity=".62"/>
   <path d="${mark}" fill="#fff1b2" stroke="#4b2045" stroke-width="1.8" stroke-linejoin="round" fill-rule="evenodd"/>
   <path d="M40 69 46 76 40 82 34 76Z" fill="${a}" stroke="#4b2045"/></svg>`;
}
const guildCoin=`<svg class="guildCoin item" role="img" aria-label="Clan Coins" viewBox="0 0 64 64">
  <path fill="#ba681c" stroke="#ffd763" stroke-width="2" d="M32 2 59 16V48L32 62 5 48V16Z"/>
  <path fill="#ffdf75" d="M32 2 59 16V43L32 57 5 43V16Z"/>
  <path fill="#0b676c" stroke="#69391a" stroke-width="2" d="M32 9 53 20V40L32 51 11 40V20Z"/>
  <path fill="#4ad5bf" d="M32 11 13 21V38L32 49Z"/>
  <path fill="#fff1a0" stroke="#583834" d="M17 21 26 27 32 17 38 27 47 21 43 38H21ZM22 40H42V43H22Z"/></svg>`;
const warBadge=c=>`<b class="guildRank gr${c.rank}">${WAR_RANKS[c.rank]}</b>`;
const roleBadge=role=>role<0?'':`<b class="guildRole role${role}">${ROLE_NAMES[role]}</b>`;
function guildTag(c){
  if(!c)return '';
  if(c.id<CLAN_COUNT)return clanTag(c.id);
  const tag=c.name.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,2)||'SS';
  return '['+tag+(c.id+1)+']';
}
const isHomeClub=c=>c===myClub(G);
const guildName=c=>safe(c.name);
const clanWho=id=>safe(clanPlayer(G,id));
function streakPips(c){
  const text=Array.from({length:3},(_,i)=>i<Math.abs(c.streak)?c.streak>0?'W':'L':'_').join('-');
  return `<b class="streak ${c.streak<0?'loss':''}" aria-label="Streak ${text}">${text}</b>`;
}
function memberStatus(id){
  if(id===PLAYER_SEAT)return 'Online';
  const now=Date.now(),span=[40,130,460][G.people[id][1]];
  const minutes=Math.min(Math.floor((now-G.social.joined[id])/60000),
    (Math.floor(now/60000)+Math.floor(rivalRoll(G.seed,id,851)*span))%span);
  return minutes<6?'Online':'Last seen '+(minutes<60?minutes+'m':Math.floor(minutes/60)+'h')+' ago';
}
function guildAvatar(id){
  // Rivals pick a stable favourite from their five, including backliners.
  const face=id===PLAYER_SEAT?G.party[0]:rivalLineup(G,id,G.people[id][1])[Math.floor(rivalRoll(G.seed,id,317)*5)];
  return `<span class="guildAvatar">${avatar(face)}<i class="${memberStatus(id)==='Online'?'here':''}"></i></span>`;
}
function guildHeader(title){
  return screenHeader(title,`<span class="guildMoney">${guildCoin} ${num(G.clanCoins)}</span>
    ${pill('Find clans','browseClans','small dark')}${pill('Leaderboards','leaders:2','small')}`);
}
function guildCard(c){
  const own=isHomeClub(c),why=clanAccess(G,c);
  return `<aside class="guildSide scroll">${clanCrest(c.crest)}
    <h2>${guildName(c)}</h2><div>${warBadge(c)} <b>Lv ${clanLevel(c)}</b></div>
    <div class="clanXP">${bar(c.xp%1000,1000)}<small>${c.xp%1000}/1,000 Clan XP</small></div>
    <div class="guildTotals"><strong>${num(clanPower(G,c))}</strong><small>Total clan power</small></div>
    <span>${clubCount(c)}/20 members · Lv ${c.min}+</span>
    ${own?pill('Clan settings','clubSettings','dark'):pill(why||'Join clan','join:'+c.id,'green',!!why)}
  </aside>`;
}
function memberRows(c){
  const rows=c.seats.flatMap((id,i)=>id===null?[]:[{id,role:clanRole(i),power:rosterPower(G,id)}])
    .sort((a,b)=>a.role-b.role||b.power-a.power||a.id-b.id);
  const space=20-rows.length;
  return rows.map(({id,role,power})=>btn(`${guildAvatar(id)}
    <span class="flex"><strong>${clanWho(id)}${id===PLAYER_SEAT?' · You':''}</strong>
    <small>Lv ${id===PLAYER_SEAT?G.level:G.people[id][2]} · ${memberStatus(id)}</small></span>
    ${roleBadge(role)}<span class="guildPower">${num(power)}<small>Roster power</small></span>${icon('next')}`,
    'member:'+id,'guildMember panel'+(id===PLAYER_SEAT?' mine':''))).join('')+
    (space?`<div class="panel">${space} open ${space===1?'seat':'seats'} · Requires profile level ${c.min}</div>`:'');
}
// The searchable recruitment directory stays separate from global ranks.
function clubBoard(){
  const s=G.social,query=(V.query||'').toLowerCase();
  const rows=s.clubs.filter(c=>(!query||(c.name+' '+guildTag(c)).toLowerCase().includes(query))&&
    (V.filter===2||clubCount(c)<20&&(V.filter===1||c.min<=G.level)));
  const count=15,pages=Math.max(1,Math.ceil(rows.length/count));
  V.index=clamp(V.index||0,0,pages-1);
  return screenHeader('Find Clans',
    (myClub(G)?pill('My clan','clan','small green'):pill('Create clan','createClub','small green'))+
    pill('Leaderboards','leaders:2','small dark'))+
    `<div class="guildBoard">
    <div class="boardTools">
      <input id="clanSearch" type="search" autocapitalize="off" maxlength="24" aria-label="Search clans" placeholder="Name or tag" value="${safe(V.query||'')}">
      ${pill('Search','searchClans','small')}
      ${tabs(['Eligible','Open','All'],V.filter||0,'clubFilter')}
      ${btn(icon('prev'),'clubPage:-1','round',!V.index)} ${V.index+1}/${pages} ${btn(icon('next'),'clubPage:1','round',V.index===pages-1)}</div>
    <div class="scroll keep">${rows.slice(V.index*count,(V.index+1)*count).map(c=>{
      const open=clubCount(c)<20,own=isHomeClub(c);
      return `<div class="panel guildEntry ${own?'mine':''}">
        ${btn(`${clanCrest(c.crest)}<span class="flex"><strong>${guildName(c)}</strong> <span class="mint">${guildTag(c)}</span>
          <small>Lv ${clanLevel(c)} · ${clubCount(c)}/20 members · Requires Lv ${c.min}</small></span>${warBadge(c)}${icon('next')}`,'inspectClan:'+c.id,'guildVisit')}
        ${!own&&!myClub(G)?pill(!open?'Full':c.min>G.level?'Lv '+c.min:'Join','join:'+c.id,'small green',!!clanAccess(G,c)):''}</div>`;
    }).join('')||'<p class="panel">No clans match. Try another name or show all clans.</p>'}</div></div>`;
}

function clubForm(create){
  const c=myClub(G);
  if(create&&c||!create&&!c)return;
  const leader=!create&&c.seats[0]===PLAYER_SEAT;
  const editor=create||leader&&canManage(G,c);
  const levels=Array.from({length:G.level},(_,i)=>i+1);
  const fields=editor?`<div class="guildForm">
    ${create?'<label>Name <input id="newClanName" maxlength="20" placeholder="Your clan name" autocomplete="off"></label>':''}
    <label>Minimum profile level <select id="clanMinimum">${levels.map(n=>`<option value="${n}" ${n===(c?.min||1)?'selected':''}>Lv ${n}</option>`).join('')}</select></label>
    ${create?`<div class="crestPick">${Array.from({length:12},(_,i)=>`<label><input type="radio" name="emblem" value="${i}" ${i?'':'checked'}>${clanCrest(i)}</label>`).join('')}</div>`:''}
    ${pill(create?'Found clan':'Save requirement',create?'foundClub':'clubMinimum','green')}</div>`:'';
  const locked=c&&warTime(G.social.war,Date.now())==='Attacking';
  const info=create?'Lead a new Bronze clan. AI recruits fill open seats.':
    locked?'Membership is locked until the Rest phase.':
    canManage(G,c)?'Tap a member to manage roles. At capacity, choose a role exchange. Vacancies fill automatically before attacks.':
    'Your Leader and Elders can manage the roster. Leaving transfers your seat to the clan.';
  popup(create?'Create clan':'Clan settings',fields+`<p>${info}</p>`+(create?'':`<div class="row">
    ${canManage(G,c)?pill('Recruit','clubRecruit','',clubCount(c)===20):''}
    ${pill('Leave clan','askLeave','pinkBtn',locked)}</div>`));
}
function clubAction(error){
  if(error)return toast(error);
  closePopup();update('Clan updated');
}
function enterHomeClan(){
  closePopup();save();
  // Drop stale roster pages from the stack after a membership change.
  while(stack.length&&['clan','browse','leaders','warLog'].includes(stack.at(-1).page))stack.pop();
  V={page:myClub(G)?'clan':'browse',tab:0};render();
}
function clanSettingsFor(id,c){
  if(!canManage(G,c)||id<0)return '';
  const role=clanRole(c.seats.indexOf(id)),me=clanRole(c.seats.indexOf(PLAYER_SEAT));
  if(role<=me)return '';
  return `<div class="roleControls">${pill(role===1?'Transfer lead':'Promote','role:promote:'+id,'green small')}
    ${role<3?pill('Demote','role:demote:'+id,'small'):''}${pill('Kick','role:kick:'+id,'pinkBtn small')}</div>`;
}
function roleOptions(op,id){
  const c=myClub(G);
  if(!canManage(G,c))return;
  if(op==='kick'){
    popup('Remove member',`<p>Remove ${clanWho(id)} from ${guildName(c)}? Their slot will be available to a recruit.</p>${pill('Remove member','applyRole:kick:'+id,'pinkBtn')}`);return;
  }
  const role=clanRole(c.seats.indexOf(id)),target=role+(op==='promote'?-1:1),me=clanRole(c.seats.indexOf(PLAYER_SEAT));
  const slots=c.seats.map((v,j)=>({v,j})).filter(({v,j})=>clanRole(j)===target&&(target>me||v===null||v===PLAYER_SEAT));
  const free=slots.find(x=>x.v===null);
  popup(ROLE_NAMES[target]+' · '+clanWho(id),
    `<p>${free?'Fill the open '+ROLE_NAMES[target]+' seat.':'Choose who becomes '+ROLE_NAMES[role]+' in exchange. This changes both roles.'}</p>`+
    (free?[free]:slots).map(({v,j})=>pill(v===null?'Confirm role':v===PLAYER_SEAT?'Swap my role with '+clanWho(id):'Swap with '+clanWho(v),
      'applyRole:'+op+':'+id+':'+j,'wide '+(v===PLAYER_SEAT?'pinkBtn':'green'))).join(''));
}
// Player and clan inspectors use a single dialog. Preserve the prior
// inspector's scroll position without pushing pages on the City stack.
function inspectProfile(entry,title,body,path){
  const previous=modal.querySelector('.inspectDialog');
  if(!path){
    path=previous?.profilePath.slice()||[];
    if(previous){
      path.at(-1).scroll=previous.querySelector('.inspectScroll').scrollTop;
    }
  }
  path.push(entry);
  if(path.length>16)path.shift();
  popup(title,body);
  const dialog=modal.querySelector('.dialog'),bar=dialog.firstElementChild;
  dialog.classList.add('inspectDialog',entry.kind==='clan'?'inspectGuild':'inspectPlayer');
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  dialog.setAttribute('aria-label',title);
  dialog.profilePath=path;
  bar.querySelector('button').setAttribute('aria-label','Close profile');
  if(path.length>1)bar.insertAdjacentHTML('afterbegin',
    `<button class="round profileBack" data-do="profileBack" aria-label="Previous profile">${icon('back')}</button>`);
  const scroller=dialog.querySelector('.inspectScroll')||dialog.querySelector('.dialogbody');
  scroller.classList.add('inspectScroll');
  scroller.scrollTop=entry.scroll||0;
}
function previousProfile(){
  const path=modal.querySelector('.inspectDialog')?.profilePath.slice(0,-1);
  if(!path?.length)return closePopup();
  const last=path.pop();
  if(last.kind==='clan')clanProfile(last.id,path,last.scroll);
  else playerProfile(last.id,last.side,last.index,path,last.scroll);
}
function clanProfile(id,path,scroll){
  const c=G.social.clubs[id];
  if(!c)return;
  const body=`<div class="clanInspector">${guildCard(c)}
    <section class="folio"><h3 class="guildRosterTitle">Members · ${clubCount(c)}/20</h3>
      <div class="scroll inspectScroll">${memberRows(c)}</div></section></div>`;
  inspectProfile({kind:'clan',id,scroll},'Clan profile',body,path);
}
function playerProfile(id,side=-1,index=-1,path,scroll){
  if(id!==PLAYER_SEAT&&!G.people[id])return;
  const c=G.social.clubs[guildByPlayer(G,id)],team=clanLine(G,id);
  const join=c?(id===PLAYER_SEAT?G.social.since:G.social.joined[id]):G.started;
  const role=c?clanRole(c.seats.indexOf(id)):-1;
  const status=memberStatus(id),level=id===PLAYER_SEAT?G.level:G.people[id][2];
  const {best,total}=playerPower(G,id),{division,rank,simulated}=profileArena(G,id);
  const details=c?btn(clanCrest(c.crest)+`<span>${guildName(c)}<small>${ROLE_NAMES[role]} · Clan Lv ${clanLevel(c)}</small></span>`+
    icon('next'),'profileClan:'+c.id,'profileClub'):'<span class="profileClub freeAgent">Free agent</span>';
  const date=new Date(join).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
  const combat=side>=0&&G.social.war?.grid?.[side]?.[index]?.id===id;
  const body=`<div class="memberProfile">
    <aside class="profileBio">
      <div class="guildBio">${guildAvatar(id)}<div class="flex"><h3>${clanWho(id)}</h3>
        <span>Profile Lv ${level}</span><small class="${status==='Online'?'mint':''}">${status}</small></div></div>
      <small>Joined: ${date}</small>
      <div class="profileLeague">${arenaCrest(rank,division)}
        <div><b class="guildRank gr${Math.floor(division/3)}">${ARENA_DIVISIONS[division]}</b>
          <small>${simulated?'Simulated pool':'Arena pool'} #${rank}</small></div></div>
      ${details}
    </aside>
    <section class="profileTeam">
      <div class="guildStats"><span>Best squad power<em>${num(best)}</em></span>
        <span>Total roster power<em>${num(total)}</em></span></div>
      ${combat?warSlotControls(side,index,id):''}
      <div class="profileLatest">Most recently used <small>Power ${num(teamPower(team))}</small></div>
      <div class="row5">${team.map(rivalFace).join('')}</div>
      ${side<0?clanSettingsFor(id,c):''}
    </section></div>`;
  inspectProfile({kind:'player',id,side,index,scroll},'Player profile',body,path);
}

function guildFeedView(c){
  const w=G.social.war,items=clanFeed(G,c);
  for(const hit of w.log){
    items.push({at:hit.at,hit});
  }
  return `<div class="feedActions">${pill('Donate 500 '+item(29),'donate','small',G.donated||G.coins<500)}
    <small>+15 Clan XP · +8 skill tokens</small>${pill('Rally','rally','green small')}</div>`+
    items.sort((a,b)=>b.at-a.at).slice(0,90).map(e=>e.hit?warEventRow(e.hit):
    `<div class="panel feedEntry"><div>${e.id!=null?btn(clanWho(e.id),'member:'+e.id,'guildLink'):''}
      ${safe(e.text)}</div><small>${clanStamp(e.at)}</small></div>`).join('');
}
function clanStamp(at){return new Date(at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}
function clan(){
  const s=G.social,c=s.clubs[V.club??s.home];
  if(!c)return clubBoard();
  const own=isHomeClub(c),war=own&&V.tab===1;
  V.warRevision=s.revision;V.warPhase=s.war?warTime(s.war,Date.now()):'';
  const bar=own?tabs(['Members','Clan Wars','Clan Feed'],V.tab):'<h3 class="guildRosterTitle">Members</h3>';
  const content=war?warPanel(c,s.war):`<div class="scroll keep">${own&&V.tab===2?guildFeedView(c):memberRows(c)}</div>`;
  return (war?warHeader(s.war):guildHeader(own?'Clan Hub':'Clan Profile'))+
   `<div class="split guildLayout">${war?warSide(c,s.war):guildCard(c)}
     <section class="folio">${bar}${content}</section></div>`;
}
Object.assign(A,{
  arena:()=>go('arena'),
  clan:()=>go(myClub(G)?'clan':'browse'),
  browseClans:()=>go('browse'),
  leaders:(tab=0)=>{
    tick();save();
    if(V.page==='leaders'){closePopup();V.tab=+tab;V.scroll=0;render();return}
    go('leaders',{tab:+tab});
  },
  profileClan:id=>clanProfile(+id),
  profileBack:previousProfile,
  inspectClan:id=>{if(G.social.clubs[+id])go('clan',{club:+id})},
  clubPage:n=>{V.index+=+n;V.scroll=0;render()},
  clubFilter:n=>{V.filter=+n;V.index=0;V.scroll=0;render()},
  searchClans:()=>{V.query=app.querySelector('#clanSearch').value.trim();V.index=0;V.scroll=0;render()},
  member:id=>playerProfile(+id),
  createClub:()=>clubForm(true),clubSettings:()=>clubForm(false),
  foundClub:()=>{
    const error=createClan(G,modal.querySelector('#newClanName').value,+modal.querySelector('#clanMinimum').value,
      +modal.querySelector('input[name=emblem]:checked').value);
    if(error)return toast(error);
    enterHomeClan();
  },
  join:id=>{
    if(!joinClan(G,+id))return toast(clanAccess(G,G.social.clubs[+id])||'Clan unavailable');
    enterHomeClan();
  },
  askLeave:()=>popup('Leave clan?',`<p>Leave ${guildName(myClub(G))}? Your Clan Coins stay with your profile. Your seat will open for another member.</p>${pill('Leave clan','leave','pinkBtn')}`),
  leave:()=>{if(!joinClan(G,-1))return toast('Membership is locked during attacks');enterHomeClan()},
  clubMinimum:()=>clubAction(manageClan(G,+modal.querySelector('#clanMinimum').value,'minimum')),
  clubRecruit:()=>clubAction(manageClan(G,null,'recruit')),
  role:(op,id)=>roleOptions(op,+id),
  applyRole:(op,id,swap)=>clubAction(manageClan(G,+id,op,+swap)),
  donate:()=>{if(donate(G))update('Received 8 skill tokens · +15 Clan XP');else toast('Donation unavailable')},
  rally:()=>{clanNotice(myClub(G),Date.now(),'rallied the team for battle!',PLAYER_SEAT);update('Rally posted')}
});

function warHeader(w){
  const now=Date.now(),phase=warTime(w,now),day=warDay(w,now);
  const label=phase==='Rest'?'Rest &amp; Prep':phase==='Attacking'?'Attacking · Day '+(day+1):'Defending';
  return screenHeader('Clan Wars',`<div class="warClock">${icon('clock')} ${label}
    <b data-until="${warDeadline(w,now)}">${clockText(warDeadline(w,now)-now)}</b></div>
    ${pill('War Log','warLog','small dark',w.waiting)}${pill('War Rules &amp; Rewards','warRules','small')}`);
}
function warSide(c,w){
  const enemy=G.social.clubs[w.clans[1]??w.next],now=Date.now(),day=warDay(w,now);
  const remain=w.waiting?[]:w.grid.map(survivingSlots);
  const score=(club,i)=>`<div class="warContestant">
    ${btn(clanCrest(club.crest)+`<span>${guildName(club)}</span>`,'inspectClan:'+club.id,'warInspect')}
    ${w.waiting?'':`<small><b>${remain[i]}/20</b> standing</small><small>${num(w.damage[i])} DMG</small>`}</div>`;
  const reset=w.start+WAR_LOCK+(day+1)*WAR_DAY;
  const action=w.waiting?'Next war pending':w.result?warOutcomeText(w):
    !w.locked?w.seat===null?'Auto defense · Tap a slot':'Defense placed':
    `${w.used[day]?0:1}/1 attack · Day ${day+1}<small>${day===0?'Reset':'Ends'} in <b data-until="${reset}"></b></small>`;
  return `<aside class="warSide scroll">${warBadge(c)} ${streakPips(c)}
    ${score(c,0)}<div class="clanVersus">${w.waiting?'UP NEXT':'VS'}</div>
    ${score(enemy,1)}<div class="warTicket">${action}</div></aside>`;
}
function warOutcomeText(w){return ['Victory','Defeat'][w.result.winner]||'Draw'}
function warPanel(c,w){
  const now=Date.now(),phase=warTime(w,now);
  V.warDay=warDay(w,now);V.warStart=w.start;
  if(phase==='Rest'||w.waiting){
    const rival=G.social.clubs[w.next];
    return `<div class="scroll keep warRest">
      <div class="warFinish">${w.result?warOutcomeText(w)+' · '+safe(w.result.reason):'Roster locked · Joining next war'}</div>
      <small>NEXT OPPONENT</small>${btn(clanCrest(rival.crest)+`<div><h2>${guildName(rival)}</h2>
      ${warBadge(rival)} · Lv ${clanLevel(rival)} · ${clubCount(rival)}/20<small>Power ${num(clanPower(G,rival))}</small></div>${icon('next')}`,'inspectClan:'+rival.id,'nextGuild')}
      <div class="warPrep">${pill('Scout members','inspectClan:'+rival.id,'green')}${pill('Clan settings','clubSettings','dark')}</div>
      <small>Defense begins in <b class="timer" data-until="${w.start+WAR_WEEK}"></b></small></div>`;
  }
  if(V.viewPhase!==phase||V.viewCycle!==w.start){
    V.side=phase==='Attacking'?1:0;
    V.viewPhase=phase;V.viewCycle=w.start;
  }
  const side=V.side,slots=w.grid[side],front=frontRow(slots);
  const hint=w.result?warOutcomeText(w)+' · '+safe(w.result.reason):
    !w.locked?(side?'Scout defenses':'Tap to place your team'):
    side?'Row '+(front+1)+' active':'Defense locked';
  const row=i=>{
    const cleared=slots.slice(i*5,i*5+5).every(x=>x&&x.hp===0);
    const state=!w.locked?'ready':cleared?'cleared':front===i&&!w.result?'active':'sealed';
    return `<div class="defRow ${state}"><b>R${i+1}</b>${slots.slice(i*5,i*5+5).map((slot,j)=>{
      const n=i*5+j,key='warSlot:'+side+':'+n;
      if(!slot)return btn('+ Open',key,'warCell',!!side);
      const mine=slot.id===PLAYER_SEAT,percent=Math.ceil(slot.hp/slot.max*100);
      const tag=!slot.hp?'CLEARED':w.locked?percent+'% HP':num(slot.power);
      return btn(`${avatar(slot.builds[0].id)}<span><b>${mine?'You':clanWho(slot.id)}</b>
        <small>${state==='sealed'&&slot.hp?icon('lock'):!slot.hp?icon('check'):''}${tag}</small></span>
        ${w.locked?'<i style="width:'+percent+'%"></i>':''}`,key,
        'warCell'+(mine?' mine':'')+(!slot.hp?' out':''));
    }).join('')}</div>`;
  };
  return `<div class="warBoard">
    <div class="fieldSwitch">${tabs(['Our defense','Enemy'],side,'warSide')}<b>${hint}</b></div>
    <div class="defGrid">${[0,1,2,3].map(row).join('')}</div></div>`;
}
function warSlotControls(side,index,id){
  const w=G.social.war,slot=w.grid[side][index],now=Date.now();
  if(!slot||slot.id!==id)return '<small>Slot changed. Reopen the grid.</small>';
  const row=1+Math.floor(index/5),info='Row '+row+' · Slot '+(index%5+1);
  let act='';
  if(!w.locked&&!side){
    act=pill('Place my team here','warPlace:'+index+':'+w.start,'green');
  }else if(w.locked&&side){
    const m=warMission(w,index,now);
    const why=warAccess(G,m,now);
    act=pill(!slot.hp?'Cleared':why||'Attack · 1 ticket','warFight:'+index+':'+id+':'+w.start+':'+m.day,'green',!!why);
  }else act='<span>'+(side?'Scouting':'Defense locked')+'</span>';
  const header=`<div class="defenseInfo"><span>${info}<small>${num(slot.hp)}/${num(slot.max)} HP · ${num(slot.power)} power</small></span>${act}</div>`;
  const line=slot.builds.map(h=>({...stats(h),grade:h.grade}));
  return `<small>War defense</small><div class="row5">${line.map(rivalFace).join('')}</div>`+header;
}
function warMission(w,seat,now){
  return {type:'war',seat,n:w.grid[1][seat]?.id,enemy:w.clans[1],start:w.start,day:warDay(w,now)};
}
function warEventRow(h){
  const who=id=>btn(clanWho(id),'member:'+id,'guildLink');
  return `<div class="warEvent panel">
    <div class="flex"><b class="${h.side?'enemyHit':'mint'}">${h.side?'Enemy':'Ally'}</b> ${who(h.id)} → ${who(h.target)}
      <small>${clanStamp(h.at)} · R${1+Math.floor(h.index/5)} / ${h.index%5+1} · ${num(h.damage)} DMG</small></div>
    <div class="warHitStats"><strong>${h.hp?Math.ceil(100*h.hp/h.max)+'% HP':'Cleared'}</strong>
    <small>${num(h.hp)}/${num(h.max)} HP · <em>${stars(h.stars)||'0★'}</em></small></div></div>`;
}
function warLogPage(){
  const w=G.social.war;
  V.warRevision=G.social.revision;
  const entries=V.tab?w.log.filter(h=>h.side===V.tab-1):w.log;
  return screenHeader('War Log',`<b class="gold">${entries.length} attacks</b>${pill('War Rules &amp; Rewards','warRules','small')}`)+
    `<div class="folio warEvents">${tabs(['All attacks','Allies','Enemies'],V.tab)}
    <div class="scroll keep">${entries.slice().reverse().map(warEventRow).join('')||
      '<p class="panel">No attacks yet. Tap a name in the log to inspect the player.</p>'}</div></div>`;
}
function warRules(){
  const c=myClub(G),w=G.social.war;
  const rows=WAR_RANKS.map((name,d)=>[true,false].map(win=>{
    const p=warPayout(d,win);
    return `<tr class="${d===c.rank?'warCurrent':''}">${win?'<th rowspan="2">'+name+'</th>':''}
      <td class="${win?'mint':'enemyHit'}">${win?'Win':'Loss'}</td><td>${num(p.diamonds)}</td>
      <td>${num(p.clanCoins)}</td><td>${num(p.coins)}</td><td>${p.shards}</td><td>+${num(p.xp)}</td></tr>`;
  }).join('')).join('');
  popup('War Rules &amp; Rewards',`<section class="warRules">
    <div class="phasePath"><b>${WAR_DEFEND_DAYS} days · Defend</b>→<b>${WAR_ATTACK_DAYS} days · Attack</b>→<b>${WAR_REST_DAYS} days · Rest</b></div>
    <table><thead><tr><th>Rank</th><th>Result</th><th>Diamonds</th><th>Clan Coins</th><th>Coins</th><th>Shards</th><th>Clan XP</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <p>${w.waiting?'':('Featured shards · '+safe(CAST[warHero(G,w)].name)+'. ')}All locked defenders earn rewards at the end of day ${WAR_DEFEND_DAYS+WAR_ATTACK_DAYS} using their starting rank. Clan XP is shared once.</p>
    <h3>Victory order</h3>
    <ol><li>Clear all 20 slots first to win immediately. The earlier full clear wins.</li>
      <li>Without a full clear, the clan with more surviving teams wins.</li>
      <li>If tied, higher total damage wins. An exact tie is a draw. Both clans receive loss rewards and reset streaks.</li></ol>
    <h3>Streaks</h3><p>Three straight wins promote one rank. Three straight losses demote one. Streaks then reset. Bronze cannot drop and Apex cannot climb.</p>
    <h3>War orders</h3>
    <p>Tap any home slot to place your five heroes. Unplaced squads use their saved defense. At attack time, lineups lock. Clear all five defenders in the front row to open the next row. Damage carries over.</p>
    <p>Each member gets one attack per 24-hour attack day. No purchases or carryover. Retreats and interrupted attacks spend the ticket. After battle, scout your next rival and recruit during Rest.</p>
    </section>`);
}
function refreshWarClock(now){
  const s=G.social,w=s?.war;
  if(!w||document.hidden||w.match)return;
  const phase=warTime(w,now),day=warDay(w,now);
  const due=now>=w.start+WAR_WEEK||!w.waiting&&(
    !w.locked&&phase!=='Defending'||!w.paid&&phase==='Rest'||
    w.locked&&!w.result&&w.plan[w.cursor]?.due<=now);
  if(due){tick(G,now);save()}
  if(modal.firstChild||!app.classList.contains(V.page))return;
  if(V.page==='squad'&&['war','warDefense'].includes(V.m.type)){
    if(V.m.start!==s.war.start||(V.m.type==='war'?warAccess(G,V.m,now):phase!=='Defending')){
      back();toast('War updated · Check the grid');return;
    }
  }
  if((V.page==='clan'||V.page==='warLog')&&
    (s.revision!==V.warRevision||V.page==='clan'&&(phase!==V.warPhase||myClub(G)===s.clubs[V.club??s.home]&&V.tab===1&&day!==V.warDay)))render(true);
}
Object.assign(A,{
  warRules,warLog:()=>go('warLog'),
  warSide:n=>{V.side=+n;render()},
  warSlot:(side,i)=>{
    const w=G.social.war,slot=w.grid[+side][+i];
    if(!slot)return A.warPlace(+i,w.start);
    playerProfile(slot.id,+side,+i);
  },
  warPlace:(index,start)=>{
    advanceClans(G);
    const w=G.social.war;
    if(w.start!==+start||w.waiting||w.locked)return toast('Defense has closed');
    go('squad',{m:{type:'warDefense',seat:+index,start:w.start,n:0},squad:G.social.defense.slice()});
  },
  warFight:(index,id,start,day)=>{
    const w=G.social.war;
    if(w.waiting||w.start!==+start)return toast('War has ended');
    const m=warMission(w,+index,Date.now());
    if(m.n!==+id||m.day!==+day)return toast('Choose a current slot');
    const why=canPlay(G,m);
    if(why){closePopup();update(why);return}
    go('squad',{m,squad:G.party.slice()});
  }
});
