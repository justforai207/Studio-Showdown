'use strict';
// Normalize pre-rebalance saves on startup and on later backup imports.
// The original loader remains responsible for validation and world updates.
const prepareTrainingWorld=prepareWorld;
prepareWorld=function(g,now){
  const loaded=prepareTrainingWorld(g,now);
  syncHeroProgress(loaded);
  return loaded;
};
if(syncHeroProgress(G))save();
feed=function(h,i,amount=1){return !!useEnergy(G,h,+i,amount)};

function face(c,cl=''){
  return `<span class="face ${cl}" style="--edge:${COLORS[c.rank]}">${avatar(c.id)}<b>${c.level}</b><em>${stars(c.stars)}</em></span>`;
}
function heroCard(h,key='hero:'+h.id,cl=''){
  const c=CAST[h.id];
  return btn(`<span class="face ${h.stars?'':'grey'}" style="--edge:${COLORS[h.rank]}">${avatar(h.id)}
  ${h.stars?`<b>${h.level}</b><em>${stars(h.stars)}</em><small>${['G','Gr','B','B+','P','P+'][h.rank]}</small>`:`<span class="shards">${bar(h.shards,20)}<span>${h.shards}/20</span></span>`}</span>
  <span class="cardname">${c.name}</span>`,key,'heroCard '+cl);
}
function filter(id,label,values){
  return `<label>${label}<select data-filter="${id}">${values.map((x,i)=>`<option value="${i}" ${V[id]===i?'selected':''}>${x}</option>`).join('')}</select></label>`;
}
function roster(){
  const list=G.heroes.filter(h=>(!V.role||CAST[h.id].role===ROLES[V.role-1])&&(!V.studio||CAST[h.id].studio===V.studio-1));
  const cards=owned=>list.filter(h=>!!h.stars===owned).sort((a,b)=>V.sort===1?CAST[a.id].name.localeCompare(CAST[b.id].name):V.sort===2?b.level-a.level:owned?stats(b).power-stats(a).power:b.shards-a.shards).map(h=>heroCard(h)).join('');
  return screenHeader('Heroes · '+G.heroes.filter(h=>h.stars).length+'/60')+`<div class="split"><aside class="filters scroll">${filter('sort','Sort',['Power','Name','Level'])}${filter('role','Role',['All roles',...ROLES])}${filter('studio','Studio',['All studios',...STUDIOS])}
  ${pill(V.list?'Grid view':'List view','list','small')}</aside>
  <section class="scroll keep"><div class="collection ${V.list?'listing':''}">${cards(true)}</div><h3 class="separator">Not unlocked yet</h3><div class="collection ${V.list?'listing':''}">${cards(false)}</div></section></div>`;
}
function heroView(){
  const h=G.heroes[V.id],c=stats(h);
  return screenHeader('Hero file')+`<div class="heroSplit"><div class="showcase">
   <div><div class="gold heroStars">${'<span>★</span>'.repeat(h.stars)||'LOCKED'}</div><h2>${c.name}</h2>
   <strong style="color:${COLORS[h.rank]}">${TIERS[h.rank]} · ${c.role}</strong> ${h.stars?' · Power '+num(c.power):''}</div>
   ${avatar(h.id,true)}${btn(icon('prev'),'cycle:-1','prevHero')}${btn(icon('next'),'cycle:1','nextHero')}
   <small>${STUDIOS[c.studio]}</small></div>
   <div class="folio">${tabs(['Summary','Items','Skills','Runes'],V.tab)}<div class="folioBody scroll keep">${[summary,itemsView,skillsView,runeView][V.tab](h,c)}</div></div></div>`;
}
// A faceted shard marker, separate from the wallet diamond.
const shardGem=`<svg class="shardGem" viewBox="0 0 24 30" aria-hidden="true">
  <path fill="#841dc5" stroke="#fbddff" stroke-width="2" stroke-linejoin="round" d="M17 2 22 13 8 28 2 14Z"/>
  <path fill="#fe9cff" d="M17 3 12 14 3 14Z"/><path fill="#fff6ff" d="M17 3 9 13 3 14Z"/>
  <path fill="#e353ff" d="M17 3 21 13 12 14Z"/><path fill="#b038fb" d="M3 14 12 14 8 26Z"/>
  <path fill="#6e2dec" d="M12 14 21 13 8 26Z"/></svg>`;
function farmLinks(h){
  const sources=shardStages(h.id),available=n=>unlocked(G,n,true);
  const next=sources.find(n=>available(n)&&attemptsLeft(G,n))??sources.find(available)??sources[0];
  return `<div class="farmLinks"><button class="farmJump" data-do="farm:${next}">${shardGem} Find shards</button>${sources.map(n=>{
    const open=unlocked(G,n,true),left=attemptsLeft(G,n);
    return `<button class="pill small ${open&&left?'':'dark'}" data-do="farm:${n}">
      Elite ${nodeName(n)} ${!open?icon('lock'):''}<b>${left}/${ELITE_LIMIT}</b></button>`;
  }).join('')}</div>`;
}
function findShards(n){
  if(V.page!=='hero'||!shardStages(V.id).includes(n))return;
  go('map',{ch:chapterOf(n),elite:true,focus:n});
  A.stage(n);
}
// Keep these controls local to the hero summary so no stylesheet patch is needed.
function trainingPanel(h){
  const i=V.cell??Math.max(0,G.cells.findIndex(n=>n>0)),cap=heroLimit(G);
  const capped=h.level>=cap;
  const status=capped?(cap===MAX_HERO_LEVEL?'Max level':'Raise your Profile Level to train')
    :!G.cells[i]?'Out of stock':G.coins<CELL_COST[i]?'More coins needed':'Extra XP stays with this hero';
  const tiles=CELLS.map((name,k)=>`<button class="cell" data-do="selectCell:${k}"
      aria-pressed="${i===k}" aria-label="${name}, ${num(ENERGY_CONSUMABLE_XP[k])} XP, ${G.cells[k]} owned">
      ${item(24+k)}<b>×${num(G.cells[k])}</b><span>${num(ENERGY_CONSUMABLE_XP[k])} XP</span></button>`).join('');
  function action(label,amount,cl){
    const q=trainingQuote(G,h,i,amount);
    const title=label+(q&&amount!==1&&(amount==='max'||q.count<10)?' · ×'+num(q.count):'');
    const preview=q?`${item(29)} ${num(q.coins)} · Lv ${q.level}`:'—';
    return btn(`${title}<small>${preview}</small>`,`feed:${i}:${amount}`,'pill '+cl,!q);
  }
  return `<section class="xpLab">
    <style>
      .xpLab{margin:.55rem 0}
      .xpLab .cell{min-width:0;padding:.32rem 0 .38rem;border:.1rem solid #ac93cf66}
      .xpLab .cell[aria-pressed=true]{border-color:#85ffff;background:linear-gradient(#297ac8,#184985);box-shadow:0 0 .6rem #48d7ff55}
      .xpLab .cell b{background:#160d31dd;border-radius:.4rem;padding:.05rem .21rem;right:.1rem}
      .xpLab .cell span,.xpLab .cell b,.xpLab .pill small{font-family:Cond,Arial,sans-serif;font-size:.93rem;letter-spacing:0}
      .xpLab .row{margin:.42rem 0;font-size:1.02rem}
      .xpLab .row span{color:#fada82}
      .xpLab .amounts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.34rem}
      .xpLab .pill{flex-direction:column;gap:.14rem;padding:.37rem .05rem;min-height:3rem;border-radius:.88rem}
      .xpLab .pill small{display:flex;align-items:center;justify-content:center;gap:.15rem;text-transform:none}
      .xpLab .pill .item{width:1rem}
      .xpLab footer{color:#dfd2ff;font-size:.9rem;text-align:center;margin-top:.32rem}
    </style>
    <div class="training">${tiles}</div>
    <div class="row"><strong>${CELLS[i]}</strong><span>${num(CELL_COST[i])} coins each</span></div>
    <div class="amounts">${action('Use 1',1,'')}${action('+10',10,'')}${action('Max','max','green')}</div>
    <footer>${h.storedXP?num(h.storedXP)+' XP stored · Releases as your profile levels up':status}</footer>
  </section>`;
}
function summary(h,c){
  const q=STARS[h.stars],cap=heroLimit(G),capped=h.level>=cap,need=heroLevelCost(h.level);
  const progress=capped?(cap===MAX_HERO_LEVEL?'Max level':'Profile cap · '+cap):num(h.xp)+' / '+num(need)+' XP';
  return `<div class="row"><h3>${h.stars?'Level '+h.level:'Base stats'}</h3><strong>${h.stars?progress:''}</strong></div>
  ${h.stars?bar(capped?need:h.xp,need)+trainingPanel(h):''}
  <div class="statGrid">${['HP','ATK','DEF','SPD'].map(s=>`<div>${s} <b>${c[s.toLowerCase()]}</b></div>`).join('')}</div>
  <div class="row"><div>${!q?'Max stars':h.shards+' / '+q+' shards'}${bar(h.shards,q||1,'pink')}</div>
  ${q?pill(h.stars?'Star up':'Unlock','star','green',h.shards<q):''}</div>
  ${farmLinks(h)}
  ${h.stars?'':'<p>Unlock at 20 shards. Each Elite win drops 1–2 shards for this hero. Clear the matching Normal stage to unlock Elite.</p>'}`;
}
// The 48-badge wheel and crafting preview live in market.js.
function itemsView(h){return badgeWheel(h)}
function badge(s){showRecipe(s)}
// Skill cards, tooltips and enemy scouting all use the live combat values.
const SKILL_RIMS=['#8de2ff','#74fdba','#ffce61','#ff819b'];
const SKILL_TYPES=['Basic','Active','Ultimate','Red passive'];
const SKILL_TARGETS={
  self:'Self',friends:'Other allies',team:'Whole squad',tank:'Front ally',weak:'Weakest ally',
  weak2:'Two weakest allies',aid:'Debuffed ally',carry:'Top ATK ally',reserve:'Costliest ultimate',
  fallen:'Fallen ally',all:'All foes',pair:'Front two',rear2:'Back two',front:'Front foe',back:'Back foe',
  low:'Weakest foe',swift:'Fastest foe',ace:'Top ATK foe',charged:'Fullest meter',marked:'Marked foe',
  cursed:'Cursed foe',broken:'Armor-broken foe'
};
const COMBO_TEXT={
  break:'reduced armor',fracture:'reduced reality',stun:'stun',burn:'burn',freeze:'freeze',
  slow:'slow',marked:'mark',wounded:'under 50% HP',poison:'poison',curse:'curse',haste:'caster haste',
  blind:'blind',silence:'silence',debuff:'any debuff'
};
const SKILL_STATES={
  immune:['Invulnerable','Avoids damage and hostile effects'],
  ward:['Ward','Blocks new debuffs and energy loss'],
  taunt:['Taunt','Draws single-target attacks while in position'],
  stun:['Stun','Stops all actions'],freeze:['Freeze','Stops all actions'],
  charm:['Charm','Redirects the next basic at a teammate, or wastes it if alone'],
  silence:['Silence','Prevents actives and ultimates'],blind:['Blind','Hits have a 58% miss chance'],
  mark:['Mark','Exposes a target to mark bonuses'],curse:['Curse','Increases damage taken by 12%']
};
function skillOpText(op,full=false){
  const {type,id,points,pct,value,sec,n,stacks}=op;
  const sign=v=>v>0?'+'+v:String(v);
  const ratio=[pct&&pct+'% ATK',op.def&&op.def+'% DEF'].filter(Boolean).join(' + ');
  const stat={atk:'ATK',def:'Armor',reality:'Reality',spd:'Speed',mend:full?'Healing received':'Healing',reflect:'Reflect'};
  switch(type){
    case 'damage':{
      const hits=op.hits?op.hits+' × ':'';
      const base=op.hits&&op.def?'('+ratio+')':ratio;
      const extra=op.vs?' · +'+op.bonus+'% '+(op.vs==='haste'?'while hasted':'vs '+COMBO_TEXT[op.vs]):'';
      const drain=op.drain?' · Drain '+op.drain+'%':'';
      return hits+base+(op.magic?' magic':full?' physical':'')+extra+drain;
    }
    case 'stat':return stat[id]+' '+sign(value)+'% for '+sec+'s'+(stacks>1?' · Up to '+stacks+' stacks':'');
    case 'state':return SKILL_STATES[id][0]+' '+sec+'s'+(full?' · '+SKILL_STATES[id][1]:'');
    case 'poison':case 'burn':case 'regen':
      return ({poison:'Poison',burn:'Burn',regen:'Regen'})[type]+' '+ratio+'/s for '+sec+'s'+
        (full&&type!=='regen'?' · Up to 3 stacks, ignores defenses':'');
    case 'heal':return 'Heal '+ratio;
    case 'shield':return 'Shield '+ratio;
    case 'sunder':return 'Break '+Math.min(100,pct)+'% of the shield';
    case 'clean':return 'Cleanse '+n+' debuff'+(n===1?'':'s');
    case 'strip':return 'Dispel '+n+' buff'+(n===1?'':'s');
    case 'push':return full?'Knockback '+sec+'s · −'+points+' action gauge':'Push '+sec+'s (−'+points+' gauge)';
    case 'energy':return sign(points)+' energy';
    case 'steal':return 'Steal '+points+' energy';
    case 'trap':return 'Trap '+sec+'s · '+ratio+(full?' and 1.2s stun on the next action':' + stun');
    case 'revive':return 'Revive at '+op.hp+'% HP or heal team for '+ratio;
  }
}
function skillGroups(move,level,full=false){
  if(move.preview)return move.preview;
  const groups=[];
  for(const raw of move.ops){
    const to=raw.to||move.target;
    if(groups.at(-1)?.to!==to)groups.push({to,lines:[]});
    groups.at(-1).lines.push(skillOpText(trainedOp(raw,level),full));
  }
  const precise={
    aid:'Weakest debuffed ally, otherwise weakest ally',reserve:'Ally with the costliest unfilled ultimate',
    fallen:'One fallen ally, otherwise the whole team',charged:'Foe with the fullest energy meter',
    marked:'Marked foe or weakest foe',cursed:'Cursed foe or weakest foe',broken:'Armor-broken foe or weakest foe'
  };
  return groups.map(({to,lines})=>full?
    `<div class="skGroup"><b>${precise[to]||SKILL_TARGETS[to]}</b>${lines.map(s=>'<div>'+s+'</div>').join('')}</div>`:
    (to==='fallen'?'':SKILL_TARGETS[to]+' · ')+lines.join(' · ')).join(full?'':' / ');
}
function skillTag(kit,i){
  return SKILL_TYPES[i]+(i===1?' · '+kit.cooldown+'s':i===2?' · '+kit.cost+' EN':'');
}
function skillsView(h,c){
  return `<div class="skBook"><div class="row"><small>Tap a skill for details</small>
    <button data-do="skillGuide">Combat guide</button><strong>${num(G.tokens)} tokens</strong></div>
    ${c.kit.moves.map((m,i)=>{
      const lock=i===3?'Red':!h.stars?'Locked':i===1&&!h.rank?'Green':'';
      const l=c.skills[i]||1,cap=l>=h.level;
      const action=lock?`<span class="skLock">${icon('lock')} ${lock}</span>`:cap?
        `<span class="skLock">Lv ${l}<small>At cap</small></span>`:
        pill('Lv '+l+' · +1<br>'+num(l*40)+' coins','levelMove:'+i,'small green');
      return `<div class="skill panel" style="--skill-rim:${SKILL_RIMS[i]}">
        <button class="skCard" data-do="skillRead:${i}">${skillIcon(h.id,i)}
        <span><b>${m.name}</b> <span class="skTag">${skillTag(c.kit,i)}</span>
        <small>${skillGroups(m,l)}</small></span></button>${action}</div>`;
    }).join('')}</div>`;
}
// Find teammates via their actual effects. Never recommend a locked trait,
// a self-only speed buff, or a move that relies on its own caster.
function setupTag(op,move){
  if(op.type==='state')return op.id==='mark'?'marked':op.id;
  if(op.type==='trap')return 'stun';
  if(op.type==='stat'){
    if(op.value<0)return {spd:'slow',def:'break',reality:'fracture'}[op.id];
    if(op.id==='spd'&&(op.to||move.target)!=='self')return 'haste';
  }
  if(op.type==='burn'||op.type==='poison')return op.type;
}
function skillPartner(id,move){
  const needs=move.ops.find(o=>o.vs&&o.vs!=='wounded'&&o.vs!=='debuff')?.vs;
  const gives=move.ops.map(op=>setupTag(op,move)).filter(Boolean);
  if(!needs&&!gives.length)return '';
  const options=[];
  for(const c of CAST){
    if(c.id===id)continue;
    for(const [i,m] of c.kit.moves.slice(0,3).entries()){
      for(const op of m.ops){
        const key=needs?setupTag(op,m):op.vs;
        if(!key||(needs?needs!==key:!gives.includes(key)))continue;
        const h=G.heroes[c.id];
        const score=(h.stars?6:0)+(h.rank||i!==1?2:0)+(i===0?1:0);
        options.push({c,m,i,key,score});
      }
    }
  }
  const best=options.sort((a,b)=>b.score-a.score)[0];
  if(!best)return '';
  const {c,m,i,key}=best;
  return `<button class="skPair panel" data-do="skillAlly:${c.id}">${avatar(c.id)}
    <span><small>${needs?'Setup':'Follow-up'} · ${COMBO_TEXT[key]}</small>
    <b>${c.name}</b> · ${m.name} <small>${skillTag(c.kit,i)}${i===1?' · Green':''}</small></span>${icon('next')}</button>`;
}
function skillRead(index){
  const h=G.heroes[V.id],c=stats(h),m=c.kit.moves[index],l=c.skills[index]||1;
  const preview=index===3,locked=!h.stars||index===1&&!h.rank;
  const statLine=preview?'Red / Awakened · Preview only':
    `${locked?'Preview':'Lv '+l+' / '+h.level} · ${skillTag(c.kit,index)}`;
  const detail=preview?`<div class="skGroup"><b>Signature passive</b><div>${m.preview}</div></div>
    <small>Red is a future rank. This trait has no effect in battle.</small>`:
    skillGroups(m,l,true)+skillPartner(c.id,m);
  const info=preview?'':!h.stars?'Unlock this hero to train skills.':locked?'Promote to Green to unlock this active.':
      'Training costs one token and 40 coins per current skill level. Skills stop at hero level.';
  popup(m.name,`<div class="skDetail" style="--skill-rim:${SKILL_RIMS[index]}">
    <div>${skillIcon(c.id,index,false,6.75)}<small>${c.name}</small></div>
    <section><h3>${statLine}</h3>${detail}</section></div>${info?'<small>'+info+'</small>':''}`);
}
Object.assign(A,{skillRead:i=>skillRead(+i),skillAlly:id=>go('hero',{id:+id,tab:2})});


// Counterplay notes refer to basic, active and ultimate effects only.
const ENEMY_NOTES=[
  'Restore reality or cleanse the beam before the magic burst.',
  'Cleanse marks before the camera fires. Shields protect the back line.',
  'Cleanse poison stacks. Healing reduction limits the brute’s drain.',
  'Dispel the guard’s taunt and reflect before using a burst attack.',
  'Ward the rear line and cleanse curses to blunt Roost Rush.',
  'Spend energy early. Protect the squad from charm and silence with ward.',
  'Use healing when Guard Split breaks shields. Dispel Golden Standard.',
  'Ward the back line and clear poison before Needle Rain.',
  'Cleanse the trap before the next action. Remove slow to cut barrage damage.',
  'Target the medic with silence or healing reduction before Stone Renewal.',
  'Cleanse burns before Caldera Tide. Ward prevents the healing penalty.',
  'Strip reflect and restore armor before committing your strongest combo.',
  'Cleanse blind and raise reality before the vortex drains the team.',
  'Keep wounded allies above half HP. Clear marks and dispel haste.',
  'Protect against silence, then cleanse curses before the reel detonates.'
];
function enemyMoves(u){
  return `<div class="skEnemies">${u.kit.moves.slice(0,3).map((m,i)=>{
    const tag=i===1&&!u.rank?'Active · Locked at Grey':skillTag(u.kit,i);
    return `<details class="panel" style="--skill-rim:${SKILL_RIMS[i]}">
      <summary>${skillIcon(u.foe??u.id,i,u.foe!=null,2.87)}
        <span><b>${m.name}</b> <span class="skTag">${tag}</span><small>${skillGroups(m,1)}</small></span>${icon('next')}</summary>
      ${skillGroups(m,1,true)}</details>`;
  }).join('')}</div>`;
}
function enemyAdvice(u){
  return `<p>${u.foe!=null?ENEMY_NOTES[u.foe]:'Guest hero · Uses the same moves as your roster.'}</p>`+
    (u.boss?'<small>Boss resistance reduces stun, freeze, charm, silence and knockback by 65%.</small>':'');
}
function scoutWaves(){
  const waves=wavesFor(G,V.m);
  const rows=waves.map((wave,i)=>`<h3>Wave ${i+1}</h3><div class="skTeam">${arrange(wave).map((u,j)=>
    btn((u.foe==null?avatar(u.id):sprite('foe',u.foe))+`<small>${u.name}</small>`,
        'scoutSlot:'+i+':'+j,u.boss?'panel skBoss':'panel')).join('')}</div>`);
  popup('Enemy squads','<p>Tap a fighter for skills and counters.</p>'+rows.join(''));
}
function scoutSlot(wave,seat){
  const u=arrange(wavesFor(G,V.m)[+wave])[+seat];
  popup(u.name,`<div class="row"><h3>${u.job} · ${u.role}</h3>${pill('All waves','scoutWaves','small dark')}</div>`+
    enemyAdvice(u)+enemyMoves(u));
}
function skillGuide(){
  const lessons=[
    ['Defense & cleanse','Physical hits check armor. Magic checks reality. Both start at DEF. Burn and poison ignore both defenses. Each stacks three times. Cleanse removes the oldest debuff first. Dispel removes buffs in the same order.'],
    ['Energy & speed','A full meter is 100% of the listed energy cost. A battery can speed up expensive ultimates. Haste fills the basic action gauge faster. Silence blocks active skills and ultimates. Green unlocks the timed active.'],
    ['Control & timing','Time a finisher while its target has the matching debuff. Curse adds 12% damage. Knockback delays the next basic and puts the defender last in target order. Ward stops new debuffs. Cleanse traps before the next action.']
  ];
  popup('Combat guide',lessons.map(([title,text],i)=>`<div class="panel row">${guideIcon(i)}<section>
    <h3>${title}</h3><small>${text}</small></section></div>`).join('')+
    pill('Enemy skills','enemyIndex','small'));
}
function enemyIndex(){
  popup('Enemy skills',FOES.map((s,id)=>btn(`<span>${s}<small>${FOE_JOBS[id]}</small></span>`+
    SKILL_BOOK.enemies[id].moves.map((m,i)=>skillIcon(id,i,true,2.7)).join('')+icon('next'),'foeKit:'+id,'panel skPair')).join(''));
}
function foeKit(id){
  const u=enemy(+id,22,+id>=10);
  popup(u.name,`<div class="row"><h3>${u.job}</h3>${pill('All enemies','enemyIndex','small dark')}</div>`+
    enemyAdvice(u)+enemyMoves(u));
}
Object.assign(A,{skillGuide,enemyIndex,foeKit,scoutSlot,scoutWaves});
function installSkillCards(){
  // Extend the installed campaign view without changing its navigation,
  // saving, spending or battle-launch handlers.
  const scout=A.scout,squad=views.squad;
  A.scout=i=>{
    scout(i);
    if(V.page!=='intel')return;
    const section=modal.querySelector('.cpDetails section>small');
    if(!section)return;
    const u=campaignIntel(G,V.m).foes[+i];
    section.textContent=u.job;
    const intel=modal.querySelector('.dialogbody');
    intel.classList.add('skScout');
    intel.insertAdjacentHTML('beforeend',enemyMoves(u)+enemyAdvice(u));
  };
  views.squad=()=>{
    const html=squad();
    return ['docks','raid','tower'].includes(V.m.type)?
      html.replace('</h1>','</h1>'+pill('Scout','scoutWaves','small dark')):html;
  };
  const css=document.createElement('style');
  css.textContent=`
    .folioBody:has(.skBook){padding:.1rem .65rem .3rem}
    .skBook>.row{padding:.1rem .15rem;font-size:.92rem;min-height:2rem}
    .skBook>.row button{padding:.3rem .82rem;color:#9beaff;background:#2111377a;border:1px solid #75daff6b;border-radius:1rem}
    .skBook>.row strong{color:var(--mint)}
    .skBook .skill{margin:0 0 .24rem;padding:.26rem .45rem;gap:.35rem;min-height:3.68rem;border-left:.18rem solid var(--skill-rim)}
    .skBook .skill:last-child{margin:0;background:linear-gradient(110deg,#451834bd,#311a42b3)}
    .skCard,.skPair,.skDetail,.skEnemies summary{display:flex;align-items:center;gap:.7rem;min-width:0;text-align:left}
    .skCard{flex:1;line-height:1.08;min-height:3.05rem}
    .skCard>span,.skPair>span,.skDetail>section,.skEnemies summary>span{flex:1;min-width:0}
    .skCard b,.skEnemies b{font-size:1.06rem;color:#ffe28a}
    .skTag{font-size:.84rem;color:var(--skill-rim);white-space:nowrap;margin-left:.25rem}
    .skCard small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:.87rem;line-height:1.1;margin-top:.1rem}
    .skLock{color:#dfcef5;font-size:.95rem;white-space:nowrap;text-align:center;min-width:3.35rem}
    .skLock small{font-size:.78rem}
    .skLock .ico{font-size:.82rem}
    .skBook .skill .pill.small{width:4.75rem;min-height:2.52rem;padding:.18rem .2rem;flex:none}
    .skDetail{align-items:flex-start;gap:1.1rem;margin:.12rem 0 .65rem}
    .skDetail>div{width:7rem;text-align:center}
    .skDetail>div small{color:#fff;margin-top:.48rem}
    .skDetail h3{color:var(--skill-rim);font-size:1rem}
    .skGroup{padding:.42rem 0;font-size:1rem}
    .skGroup>b{display:block;font-size:.88rem;color:var(--mint)}
    .skGroup div+div{margin-top:.15rem}
    .skPair{width:100%;margin:.32rem 0 .52rem;padding:.52rem;border-color:#8ac8ff70}
    .skPair b{color:var(--gold)}
    .skPair small{font-size:.87rem;color:#d9c5ff}
    .skPair>.ico{color:#9ce4ff}
    .skScout{padding:.56rem .9rem}
    .skScout .cpDetails>div>.sprite{width:4.85rem}
    .skScout .cpDetails section{position:relative}
    .skScout .cpDetails section>small{position:absolute;right:0;top:.05rem;color:#ffd681}
    .skScout .cpDetails p{font-size:.95rem;margin:.22rem 0}
    .skScout .cpDetails .statGrid{grid-template-columns:repeat(4,1fr);margin:.17rem 0;font-size:.9rem}
    .skScout .cpDetails .statGrid>div{padding:.28rem .06rem}
    .skEnemies{margin-top:.42rem}
    .skEnemies>.panel{padding:.34rem .56rem;margin-bottom:.28rem}
    .skEnemies summary{cursor:pointer;list-style:none}
    .skEnemies summary::-webkit-details-marker{display:none}
    .skEnemies summary small{font-size:.87rem}
    .skEnemies summary>.ico{color:var(--skill-rim);width:.92rem}
    .skEnemies details[open] summary>.ico{transform:rotate(90deg)}
    .skEnemies details[open] summary small{display:none}
    .skEnemies .skGroup{padding:.18rem 0 .2rem 3.57rem;font-size:.94rem}
    .skTeam{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.3rem;margin-top:.28rem}
    .skTeam button{padding:.16rem .1rem}
    .skTeam .sprite{width:3.5rem}
    .skTeam .skBoss{border-color:var(--gold)}
    .skTeam .skBoss small{color:var(--gold)}
    @media(max-aspect-ratio:18/10){
      .skBook .skill{margin-bottom:.16rem;padding:.23rem .35rem;min-height:3.63rem}
      .skCard{gap:.48rem}
      .skCard b{font-size:.96rem}
      .skCard small{font-size:.84rem}
      .skTag{font-size:.77rem}
    }
  `;
  document.head.append(css);
}
window.addEventListener('DOMContentLoaded',installSkillCards,{once:true});

function runeView(h,c){
  return `<div class="row">${sprite('rune',RUNES.indexOf(c.rune),'runeIcon')}<h3>${c.rune} Rune</h3>${icon('lock')} Post-launch</div>
    <p>Preview only · 1,415 Runes to reach level 10. No bonuses apply in V1.</p>
    ${RUNE_COST.map((q,i)=>`<div class="runeRow"><b>Lv ${i+1}</b><span>${q} Runes · ${num(RUNE_COINS[i])} coins</span><span>${runePreview(c.rune,i)}</span></div>`).join('')}`;
}
Object.assign(A,{
 roster:()=>go('roster'),list:()=>{V.list=!V.list;render()},hero:id=>go('hero',{id:+id}),
 cycle:d=>{V.id=(V.id+60+(+d))%60;V.scroll=0;render()},
 farm:n=>findShards(+n),star:starAction,
 selectCell:i=>{
   if(V.page!=='hero'||V.tab!==0||!CELLS[+i]||modal.firstChild)return;
   V.cell=+i;render(true);
 },
 feed:(i,amount='1')=>trainAction(+i,amount==='max'?'max':+amount),
 badge:i=>badge(+i),equip:i=>badgeAction([+i]),
 allBadges:()=>badgeAction([0,1,2,3,4,5]),promote:promoteAction,
 levelMove:i=>{if(levelMove(G.heroes[V.id],+i))update('Skill upgraded');else toast('Need more coins or tokens')}
});
function starAction(){
  const h=G.heroes[V.id];
  if(modal.firstChild||!starUp(h))return;
  update();
  if(h.stars===1)return heroUnlock(h.id);
  const star=app.querySelector('.heroStars span:last-child');
  star.classList.add('newStar');
  heroBurst(h,h.stars+' stars!','#ffdf60',170);
}
function trainAction(i,amount=1){
  if(modal.firstChild||V.page!=='hero'||V.tab!==0)return;
  const h=G.heroes[V.id],old=h.level;
  const q=useEnergy(G,h,i,amount);
  if(!q)return toast(h.level>=heroLimit(G)?'Level cap reached':'Need more coins or cells');
  V.cell=i;
  update();
  if(h.level>old)heroBurst(h,'Level '+h.level+'!','#63faff');
  else app.querySelector('.folioBody .bar')?.classList.add('trained');
  toast(num(q.count)+' × '+CELLS[i]+' · +'+num(q.grant)+' XP');
}
function badgeAction(slots){
  const h=G.heroes[V.id],equipped=slots.filter(i=>equip(h,i));
  if(!equipped.length)return toast('Tap a badge to find materials');
  closePopup();update();
  equipped.forEach((slot,index)=>{
    const el=app.querySelector(`[data-do="badge:${slot}"]`);
    el.style.setProperty('--lag',index*65+'ms');
    el.classList.add('snapBadge');
  });
  blip(760,.17,.025,'triangle');
}
function heroBurst(h,label,color,delay=0,power=null){
  const view=app.querySelector('.showcase');
  if(!view)return;
  view.querySelector('.riseFX')?.remove();
  const fx=document.createElement('div');
  fx.className='riseFX';
  fx.style.cssText=`--tone:${color};--lag:${delay}ms`;
  fx.innerHTML=`<div class="powerAura"></div><div class="powerRing"></div>
    <div class="upgradeTag">${label}${power==null?'':`<small>Team power <b>${num(power)}</b></small>`}</div>`;
  view.append(fx);
  if(power!=null&&typeof uiTween==='function')uiTween(fx.querySelector('b'),0,power,695,delay);
  const art=view.querySelector('.bodyArt');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)art.animate([{transform:'none'},{transform:'translateY(-1.15rem) scale(1.09)',filter:'brightness(1.7)'},{transform:'none'}],{duration:560,delay});
  setTimeout(()=>{
    if(!fx.isConnected)return;
    if(typeof uiSpray==='function')uiSpray(fx,50,51,24);
    blip(980,.25,.025,'triangle');
  },delay);
  setTimeout(()=>fx.remove(),delay+1590);
}
function promoteAction(){
  const h=G.heroes[V.id],slots=[...app.querySelectorAll('.wheelBtn.worn')];
  if(slots.length!==6||!promote(h))return;
  // Capture the old wheel before repainting. The save is never dependent on
  // animation completion and the counter shows the actual active party total.
  save();
  const origins=slots.map(el=>({box:el.getBoundingClientRect(),art:el.querySelector('.item').outerHTML}));
  render(true);
  const view=app.querySelector('.heroSplit'),end=view.querySelector('.bodyArt').getBoundingClientRect();
  const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:540;
  if(delay){
    const wheel=view.querySelector('.wheel');
    const mid=wheel.getBoundingClientRect();
    wheel.animate([{opacity:0},{opacity:1}],{duration:300,delay:320,fill:'backwards'});
    origins.forEach(({box,art},i)=>{
      const badge=document.createElement('div');
      badge.className='promoFlight';badge.innerHTML=art;
      const x=box.left+box.width/2,y=box.top+box.height/2;
      badge.style.cssText=`left:${x}px;top:${y}px;width:${box.width}px`;
      view.append(badge);
      const travel=rect=>`translate(${rect.left+rect.width/2-x}px,${rect.top+rect.height/2-y}px)`;
      badge.animate([{transform:'scale(1)'},{transform:'scale(1.19)',offset:.16},
        {transform:travel(mid)+' scale(.83) rotate(120deg)',offset:.52},
        {transform:travel(end)+' scale(.14) rotate(330deg)',opacity:0}],
        {duration:540,delay:i*18,easing:'ease-in-out',fill:'both'}).onfinish=()=>badge.remove();
    });
  }
  heroBurst(h,TIERS[h.rank]+' · Promoted!',COLORS[h.rank],delay,teamPower(G.party.map(i=>stats(G.heroes[i]))));
}


// The cutscene never modifies the save. Replays, Skip and Continue are visual only.
function heroUnlock(id,after){
  const stage=document.createElement('section'),hero=CAST[id],h=G.heroes[id];
  const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const palette=['#ffca48','#83f6ff','#ff77d0','#9d94ff','#ff785e','#a3ffad'];
  const chips=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('');
  const particles=quiet?'':chips(30,i=>`<i style="--angle:${i*137%360}deg;--delay:${i*79%810}ms;--ray:${palette[i%6]}"></i>`);
  const fireworks=quiet?'':[[19,32,0],[81,36,85],[32,62,210],[69,64,295],[10,55,480],[91,57,520]]
    .map(([x,y,ms],i)=>`<div class="castFirework" style="left:${x}%;top:${y}%;--delay:${ms}ms;--ray:${palette[i]}">
      ${chips(14,j=>`<i style="--angle:${j*360/14+i*18}deg;--reach:${j%2?13:21}vh"></i>`)}</div>`).join('');
  stage.className='debut';
  stage.setAttribute('role','dialog');stage.setAttribute('aria-modal','true');
  stage.setAttribute('aria-label','New hero unlocked! '+hero.name);
  stage.innerHTML=`<div class="debutWorld">
    <div class="debutLight"></div><div class="debutFans"></div>
    <div class="castBeams"></div><div class="debutDust">${particles}</div>
    <div class="debutFloor"></div>${fireworks}<div class="castRipple"></div>
    <div class="debutFighter">${avatar(id,true)}</div>
    <div class="debutBanner"><h1>New hero unlocked!</h1></div>
    <div class="debutLabel"><div class="debutStars" aria-label="${h.stars} stars">${stars(h.stars)}</div>
      <h2>${hero.name}</h2><div class="debutTraits"><b>${hero.role}</b>
      <span style="--studio:${palette[hero.studio]}">${icon('play')}${STUDIOS[hero.studio]}</span></div>
    </div><div class="castFlash"></div></div>
    ${pill('Skip','debutSkip','small dark')}${pill(after?'View loot':'Continue','debutDone','green')}`;
  modal.replaceChildren(stage);
  let shown=false,closed=false;
  const skip=stage.querySelector('[data-do="debutSkip"]'),done=stage.querySelector('[data-do="debutDone"]');
  done.disabled=true;
  function show(){
    if(shown||closed||!stage.isConnected)return;
    shown=true;
    stage.classList.add('revealed');skip.hidden=true;done.disabled=false;
    done.focus({preventScroll:true});
    if(!quiet)blip(930,.27,.035,'triangle');
  }
  function finish(){
    if(!shown||closed||!stage.isConnected)return;
    closed=true;closePopup();
    delete A.debutSkip;delete A.debutDone;
    if(after)after();
  }
  A.debutSkip=show;A.debutDone=finish;
  // The animated menus delegate Back to the current skippable presentation.
  if(typeof showPrizes==='function')fanfare={stage,skip:()=>shown?finish():show()};
  if(quiet){show();return}
  skip.focus({preventScroll:true});
  blip(125,.44,.032,'sine');
  setTimeout(show,1550);
}

