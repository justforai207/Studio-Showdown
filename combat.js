'use strict';
// Fixed simulation clock. The HUD contract stays the same: energy is a
// percentage and callbacks refer to fighters by stable side/slot keys.
const STEP=1/60, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const has=(u,id)=>u.fx.some(f=>f.id===id);
function effect(u,id,src,value,time,opt={}){
  const bad=opt.bad??(value<0);
  if(!u.hp||bad&&(has(u,'ward')||has(u,'immune')))return false;
  const single=['taunt','immune','ward','stun','freeze','charm','silence','blind','trap','mark','curse','push'].includes(id);
  // Burn and poison each share three slots across attackers. A stacking
  // stat belongs to its caster, so it never pushes out an ally's buff.
  const shared=id==='burn'||id==='poison';
  const matches=u.fx.filter(f=>f.id===id&&f.bad===bad&&(single||shared||f.src===src));
  const old=matches[0];
  const entry={id,src,value,time,untilTick:1,bad,priority:0,...opt};
  if(old&&!opt.stackable){
    if(single&&old.priority>entry.priority)return false;
    // A quick basic cannot overwrite or extend the same caster's stronger
    // active or ultimate. Equal magnitudes still refresh in place.
    if(!single&&Math.abs(old.value)>Math.abs(value))return false;
    // Refresh in place. Preserve the next periodic tick and FIFO order.
    if(single&&old.src!==src&&old.time>time)return false;
    if(old.value===value)entry.time=Math.max(old.time,time);
    entry.untilTick=old.untilTick;
    Object.assign(old,entry);
    return true;
  }
  if(opt.stackable&&matches.length>=(opt.maxStacks||3)){
    if(shared)entry.untilTick=old.untilTick;
    u.fx.splice(u.fx.indexOf(old),1);
  }
  u.fx.push(entry);
  return true;
}
function cleanse(u,n,bad=true){
  let removed=0;
  u.fx=u.fx.filter(f=>{
    if(removed>=n||f.protected||f.bad!==bad)return true;
    removed++;return false;
  });
  return removed;
}
function mod(u,id){
  let up=0,down=0;
  for(const f of u.fx)if(f.id===id)f.value>0?up+=f.value:down+=f.value;
  return Math.min(.8,up)+Math.max(-.75,down);
}
const effectiveSPD=u=>Math.max(10,u.spd*(1+(u.haste||0)+(u.runeSpd||0)+mod(u,'spd')));
const energyCost=u=>u.kit?.cost||100;
function charge(u,points){
  const price=energyCost(u),before=u.energy;
  if(!u.hp)return 0;
  u.energy=clamp(before+points*100/price,0,100);
  if(u.energy>99.999999)u.energy=100;
  return (u.energy-before)*price/100;
}
const weakest=list=>list.slice().sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
const stopped=u=>has(u,'stun')||has(u,'freeze');
const muted=u=>has(u,'silence')||has(u,'charm');
const fighter=(s,side,slot)=>({...s,key:side*5+slot,side,slot,max:s.hp,
  reality:s.reality??s.def,shield:0,energy:s.opening||0,gauge:0,busy:0,cd:s.firstCast??2.2,queued:false,fx:[],dealt:0,healed:0});

// The roster reads these same scaled values. Scaling is per purchased
// skill level. Energy price, hits and conditional multipliers are fixed.
function trainedOp(op,level){
  const n=Math.max(0,(level||1)-1);
  if(!n)return op;
  const a={...op};
  if(a.pct)a.pct=Math.round(a.pct*(1+n*(a.type==='sunder'?.003:.009)));
  if(a.def)a.def=Math.round(a.def*(1+n*.009));
  if(a.value)a.value=clamp(Math.round(a.value*(1+n*.004)),-75,80);
  if(a.points)a.points=Math.round(a.points*(1+n*.004));
  if(a.hp)a.hp+=Math.floor(n/8);
  if(a.type==='state')a.sec=Math.round(a.sec*(1+n*.002)*100)/100;
  return a;
}
function meetsCombo(name,u,v){
  switch(name){
    case 'break':return mod(v,'def')<0;
    case 'fracture':return mod(v,'reality')<0;
    case 'marked':return has(v,'mark');
    case 'slow':return mod(v,'spd')<0;
    case 'haste':return mod(u,'spd')>0;
    case 'wounded':return v.hp*2<v.max;
    case 'debuff':return v.fx.some(f=>f.bad);
    default:return has(v,name);
  }
}
// Resolve every recipient before impact. A multi-hit move sticks to its
// original target, even when a secondary operation changes its priority.
function recipients(group,u,allies,enemies,fallen){
  const high=(list,score)=>list.reduce((a,b)=>score(b)>score(a)?b:a);
  const friends=allies.filter(a=>a!==u);
  const focus=(key,fallback)=>enemies.find(v=>meetsCombo(key,u,v))||fallback;
  switch(group){
    case 'self':return [u];
    case 'friends':return friends;
    case 'team':return allies;
    case 'tank':return [allies[0]];
    case 'weak':return [weakest(allies)];
    case 'weak2':return allies.slice().sort((a,b)=>a.hp/a.max-b.hp/b.max).slice(0,2);
    case 'aid':return [weakest(allies.filter(t=>t.fx.some(f=>f.bad)))||weakest(allies)];
    case 'carry':return [friends.length?high(friends,t=>t.atk*(1+mod(t,'atk'))):u];
    case 'reserve':{
      const options=friends.filter(t=>t.energy<100);
      return [options.length?high(options,energyCost):u];
    }
    case 'fallen':return fallen?[fallen]:allies;
    case 'all':return enemies;
    case 'pair':return enemies.slice(0,2);
    case 'rear2':return enemies.slice(-2);
  }
  const taunt=enemies.find(v=>has(v,'taunt')&&!has(v,'push'));
  if(taunt)return [taunt];
  switch(group){
    case 'front':return [enemies[0]];
    case 'back':return [enemies[enemies.length-1]];
    case 'low':return [weakest(enemies)];
    case 'swift':return [high(enemies,effectiveSPD)];
    case 'ace':return [high(enemies,t=>t.atk*(1+mod(t,'atk')))];
    case 'charged':return [high(enemies,t=>t.energy)];
    case 'marked':return [focus('marked',weakest(enemies))];
    case 'cursed':return [focus('curse',weakest(enemies))];
    case 'broken':return [focus('break',weakest(enemies))];
    default:throw Error('Invalid skill target '+group);
  }
}
class Battle{
  constructor(squad,waves,seed,auto=true,send=()=>{}){
    this.party=arrange(squad).map((s,i)=>fighter(s,0,i));
    this.waves=waves;this.rand=rng(seed);this.auto=auto;this.send=send;
    this.index=-1;this.left=90;this.done=false;this.win=false;this.delay=0;this.next();
  }
  next(){
    this.index++;
    this.foes=arrange(this.waves[this.index]).map((s,i)=>fighter(s,1,i));
    this.all=this.party.concat(this.foes);this.send('wave',this.index);
  }
  manual(i){
    const u=this.party[i];
    if(!this.done&&u&&u.hp>0&&u.energy>=100)u.queued=true;
  }
  heal(u,v,n,periodic=false){
    if(!v.hp)return;
    const gain=Math.min(v.max-v.hp,Math.round(n*(1+(u.healPct||0))*(1+mod(v,'mend'))));
    v.hp+=gain;u.healed+=gain;
    if(gain)this.send('float',v,'+'+gain,'heal',u,periodic);
  }
  // Resolve shield absorption, reflection, kills and HUD events exactly
  // once per impact. Returned damage is actual HP lost, never overkill.
  impact(u,v,damage,crit,periodic,ult,beat=0){
    if(!v.hp||has(v,'immune'))return 0;
    const blocked=Math.min(v.shield,damage);
    v.shield-=blocked;
    const lost=Math.min(v.hp,damage-blocked);v.hp-=lost;
    u.dealt+=lost;
    if(v.hp)charge(v,periodic?1:v.role==='Tank'?9:5);
    this.send('float',v,lost?(crit?'✦ ':'')+'−'+lost:'BLOCK',lost?(crit?'crit':'hurt'):'guard',u,periodic,blocked,beat);
    if(!v.hp){v.queued=false;this.send('ko',v,u,ult,null,periodic)}
    return lost;
  }
  hit(u,v,n,dot=false,ult=false,magic=false,beat=0){
    if(!v?.hp)return 0;
    if(has(v,'immune')||(!dot&&this.rand()<(has(u,'blind')?.58:ult?0:.036))){
      this.send('float',v,'MISS','miss',u,dot,0,beat);return -1;
    }
    const crit=!dot&&this.rand()<(u.role==='DPS'?.16:.08);
    const defense=magic?v.reality*(1+mod(v,'reality')):v.def*(1+mod(v,'def'));
    const mul=(crit?1.65:1)*(has(v,'curse')?1.12:1)*(dot?1:65/(65+defense));
    const lost=this.impact(u,v,Math.max(1,Math.round(n*mul)),crit,dot,ult,beat);
    const rebound=!dot&&lost&&Math.round(mod(v,'reflect')*lost);
    if(rebound&&u.hp)this.impact(v,u,rebound,false,false,false,beat);
    return lost;
  }
  apply(u,v,op,ult){
    const harmful=v.side!==u.side;
    if(harmful&&op.type!=='damage'&&has(v,'immune'))return;
    const power=()=>((op.pct||0)*u.atk*(1+mod(u,'atk'))+(op.def||0)*u.def*(1+mod(u,'def')))/100;
    const say=(text,tag='good')=>this.send('float',v,text,tag,u);
    const debuffBlocked=harmful&&has(v,'ward');
    const add=(key,val,bad,stacks=1)=>{
      const resist=v.boss&&['stun','freeze','charm','silence','push'].includes(key);
      const already=v.fx.some(f=>f.id===key&&f.src===u.key&&f.bad===bad);
      if(effect(v,key,u.key,val,op.sec*(resist?.35:1),{bad,stackable:stacks>1,maxStacks:stacks})){
        if(!already||ult)this.send('status',v,key,val,op.type);
        return true;
      }
      return false;
    };
    switch(op.type){
      case 'damage':{
        const combo=op.vs&&meetsCombo(op.vs,u,v);
        const n=power()*(combo?1+op.bonus/100:1);
        let connected=false,loss=0;
        for(let k=0;k<(op.hits||1)&&v.hp&&u.hp;k++){
          const d=this.hit(u,v,n,false,ult,op.magic,k);
          if(d>=0){connected=true;loss+=d}
        }
        if(combo&&connected&&ult)say('COMBO +'+op.bonus+'%','good');
        if(loss&&op.drain)this.heal(u,u,loss*op.drain/100);
        return connected;
      }
      case 'stat':add(op.id,op.value/100,op.value<0,op.stacks);break;
      case 'state':add(op.id,harmful?-1:1,harmful);break;
      case 'poison':case 'burn':add(op.type,-power(),true,3);break;
      case 'regen':add('regen',power(),false);break;
      case 'trap':add('trap',-power(),true);break;
      case 'push':
        if(add('push',-1,true))v.gauge=Math.max(0,v.gauge-op.points*(v.boss?.35:1));
        break;
      case 'shield':
        v.shield=Math.round(Math.min(v.max*.65,v.shield+power()));say('SHIELD','guard');break;
      case 'sunder':
        if(v.shield){v.shield=Math.max(0,Math.round(v.shield*(1-op.pct/100)));say('SHRED','bad')}
        break;
      case 'heal':this.heal(u,v,power());break;
      case 'clean':if(cleanse(v,op.n))say('CLEANSE');break;
      case 'strip':if(cleanse(v,op.n,false))say('DISPEL','bad');break;
      case 'energy':case 'steal':{
        if(debuffBlocked)break;
        const steal=op.type==='steal',delta=charge(v,steal?-op.points:op.points);
        if(steal)charge(u,-delta);
        if(Math.abs(delta)>=10)say((delta>0?'+':'')+Math.round(delta)+' EN',delta>0?'good':'bad');
        break;
      }
      case 'revive':
        if(v.hp){this.heal(u,v,power());break}
        v.hp=Math.max(1,Math.round(v.max*op.hp/100));
        v.fx=[];v.queued=false;v.gauge=0;v.busy=.35;v.energy=0;v.shield=0;
        this.send('rise',v,u);say('RISE','heal');break;
    }
  }
  use(u,slot){
    // Locked traits cannot be reached by a queued command, AI, or a
    // higher rank imported in a save. Only Green unlocks the active.
    if(!u.hp||this.done||stopped(u)||![0,1,2].includes(slot)||
        (slot===1&&!u.rank)||(slot&&muted(u))||(slot===2&&u.energy<100))return;
    const move=u.kit.moves[slot],ult=slot===2;
    const own=u.side?this.foes:this.party,other=u.side?this.party:this.foes;
    const allies=own.filter(t=>t.hp>0),fallen=own.find(t=>!t.hp);
    // The fighter keeps its HUD slot. A knockback loses gauge and
    // temporarily moves it behind the other defenders for targeting.
    const enemies=other.filter(t=>t.hp>0).sort((a,b)=>Number(has(a,'push'))-Number(has(b,'push')));
    if(!enemies.length)return;
    const mine=u.fx.find(f=>f.id==='trap');
    if(mine){
      u.fx.splice(u.fx.indexOf(mine),1);
      const source=this.all.find(t=>t.key===mine.src);
      if(source&&!has(u,'immune')&&!has(u,'ward')){
        this.hit(source,u,-mine.value,true);
        if(u.hp){
          effect(u,'stun',mine.src,-1,u.boss?.42:1.2);
          this.send('status',u,'stun',-1,'trap');
        }
        return;
      }
    }
    if(!slot&&has(u,'charm')){
      u.fx=u.fx.filter(f=>f.id!=='charm');
      const peers=allies.filter(t=>t!==u);
      u.busy=.24;
      if(peers.length){
        const victim=peers[Math.floor(this.rand()*peers.length)];
        this.send('act',u,victim,0,new Map([['charm',[victim]]]));
        this.hit(u,victim,u.atk*.7*(1+mod(u,'atk')));
        this.send('castEnd',u);
      }else this.send('float',u,'DAZED','bad',u);
      return;
    }
    const targets=new Map();
    for(const group of [move.target,...move.ops.map(op=>op.to).filter(Boolean)]){
      if(!targets.has(group))targets.set(group,recipients(group,u,allies,enemies,fallen));
    }
    const aim=targets.get(move.target)[0]||u;
    // Pass the resolved groups to the stage. A cast can heal a different
    // ally, energize the team and hit an opponent in the very same turn.
    this.send('act',u,aim,slot,targets);
    if(ult){u.energy=0;u.queued=false}
    else{
      charge(u,slot===1?7:5);
      if(slot===1)u.cd=u.kit.cooldown;
    }
    u.busy=ult?.43:.24;
    const level=Math.min(u.level||1,u.skills?.[slot]||1),missed=new Set();
    operations: for(const raw of move.ops){
      const op=trainedOp(raw,level);
      for(const v of targets.get(op.to||move.target)){
        if(!u.hp)break operations;
        if(!v.hp&&op.type!=='revive'||missed.has(v)&&op.type!=='damage')continue;
        if(this.apply(u,v,op,ult)===false)missed.add(v);
      }
    }
    this.send('castEnd',u);
  }
  tickEffects(u){
    for(const f of u.fx){
      f.time-=STEP;
      if(!['regen','burn','poison'].includes(f.id))continue;
      f.untilTick-=STEP;
      if(f.untilTick>1e-8)continue;
      f.untilTick+=1;
      const source=this.all.find(t=>t.key===f.src);
      if(!source)continue;
      if(f.id==='regen')this.heal(source,u,f.value,true);
      else this.hit(source,u,-f.value,true);
      if(!u.hp)break;
    }
    if(u.fx.some(f=>f.time<=1e-8))u.fx=u.fx.filter(f=>f.time>1e-8);
  }
  step(){
    if(this.done)return;
    if(this.delay>0){this.delay-=STEP;if(this.delay<=0)this.next();return}
    this.left-=STEP;
    const queue=[];
    for(const u of this.all){
      if(!u.hp)continue;
      if(u.fx.length)this.tickEffects(u);
      if(!u.hp)continue;
      u.cd-=STEP;u.busy-=STEP;charge(u,STEP*7);
      u.speed=effectiveSPD(u);
      const total=u.gauge+u.speed*STEP;
      u.carry=u.gauge<100?Math.max(0,total-100):0;
      u.gauge=Math.min(100,total);
      if(u.busy>0||stopped(u))continue;
      const free=!muted(u);
      if(free&&u.energy>=100&&(u.side||this.auto||u.queued))queue.push([u,2]);
      else if(free&&u.rank>=1&&u.cd<=0)queue.push([u,1]);
      else if(u.gauge>=100)queue.push([u,0]);
    }
    queue.sort(([a,i],[b,j])=>j-i||b.gauge-a.gauge||b.speed-a.speed||a.slot-b.slot||a.id-b.id||a.key-b.key);
    // A higher priority skill may have drained, disabled or displaced a
    // later actor in this same frame. Recheck before consuming its turn.
    for(const [u,i] of queue){
      if(!u.hp||stopped(u)||(i&&muted(u))||(i===2&&u.energy<100)||(!i&&u.gauge<100))continue;
      if(!i)u.gauge=u.carry;
      this.use(u,i);
    }
    if(this.left<=0||!this.party.some(u=>u.hp))this.done=true;
    else if(!this.foes.some(u=>u.hp)){
      if(this.index===this.waves.length-1)this.win=this.done=true;
      else{
        this.delay=.78;this.send('clear',this.index);
        for(const u of this.party)if(u.hp){u.fx=[];this.heal(u,u,u.max*.22)}
      }
    }
  }
}

