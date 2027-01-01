'use strict';
// All intervals use simulation seconds. Rendering and wall time stay outside this file.
const MOVE_INFO={
  basic:'Strike the nearest enemy. Scales with ATK.',
  taunt:'Draw attacks for 3s and gain 40% DEF.',
  mend:'Restore 22% of own HP and strike with DEF.',
  cover:'Shield the most injured ally and raise their DEF.',
  rend:'Strike and lower DEF by 32% for 5s.',
  burn:'Deal a hit and burn for 4s. Stacks up to 3 times.',
  rally:'Give the squad 18% haste for 4s.',
  ramp:'Hit and gain 12% ATK per stack, up to 3 stacks.',
  stun:'Stun the front enemy for 1.6s.',
  slow:'Slow all enemies by 20% for 3s.',
  heal:'Heal the weakest ally and cleanse one debuff.',
  clean:'Cleanse 2 effects per ally and raise team ATK.',
  weaken:'Lower enemy ATK by 22% for 4s.',
  silence:'Block the strongest foe’s skills for 3s.',
  evade:'Become invulnerable for 1.7s and strike.',
  wall:'Shield all allies and draw attacks for 4s.',
  quake:'Hit all foes with ATK and DEF. Stun the front foe.',
  burst:'Deal 380% ATK to the nearest foe.',
  nova:'Strike every enemy for 155% ATK.',
  flurry:'Three blows across the front line. Strip a buff.',
  hunt:'Strike the lowest HP enemy for 345% ATK.',
  freeze:'Deal damage and stun all enemies for 1.4s.',
  plague:'Poison all enemies for 5s and lower their DEF.',
  drain:'Drain 35 energy from each foe and deal damage.',
  leech:'Strike the front target and absorb 60% of damage.',
  restore:'Restore squad HP and cleanse two debuffs each.',
  revive:'Return one fallen ally at 32% HP or heal the squad.',
  locked:'Signature trait preview. Requires Red / Awakened.'
};
const STEP=1/60, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function effect(u,id,src,value,time,opt={}){
  const exclusive=['taunt','immune','silence'].includes(id);
  const same=u.fx.filter(f=>f.id===id&&(exclusive||f.src===src));
  if(exclusive && same.some(f=>f.priority>(opt.priority||0)))return;
  if(same.length && !opt.stackable){
    const old=same[0];
    if(old.src===src){old.time=Math.max(old.time,time);old.value=value;return}
    u.fx.splice(u.fx.indexOf(old),1);
  }
  const match=u.fx.filter(f=>f.id===id);
  if(opt.stackable && match.length>=(opt.maxStacks||3))u.fx.splice(u.fx.indexOf(match[0]),1);
  u.fx.push({id,src,value,time,untilTick:1,bad:value<0,priority:0,...opt});
}
function cleanse(u,n,bad=true){
  u.fx=u.fx.filter(f=>!(f.bad===bad && !f.protected && n-->0));
}
const has=(u,id)=>u.fx.some(f=>f.id===id);
function mod(u,id){
  let up=0,down=0;
  for(const f of u.fx)if(f.id===id)f.value>0?up+=f.value:down+=f.value;
  return clamp(Math.min(.8,up)+Math.max(-.75,down),-.75,.8);
}
const effectiveSPD=u=>Math.max(10,u.spd*(1+(u.haste||0)+(u.runeSpd||0)+mod(u,'spd')));
const charge=(u,v)=>u.energy=clamp(u.energy+v,0,100);
const weakest=list=>list.slice().sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
const fighter=(s,side,slot)=>({...s,key:side*5+slot,side,slot,max:s.hp,shield:0,energy:0,gauge:0,busy:0,cd:2.2,queued:false,fx:[],dealt:0,healed:0});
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
    if(u&&u.hp>0&&u.energy>=100)u.queued=true;
  }
  heal(u,v,n){
    if(v.hp<=0)return;
    const gain=Math.min(v.max-v.hp,Math.round(n*(1+(u.healPct||0))));
    v.hp+=gain;u.healed+=gain;
    if(gain)this.send('float',v,'+'+gain,'heal',u);
  }
  hit(u,v,n,dot=false,ult=false){
    if(!v||v.hp<=0)return 0;
    if(has(v,'immune')||(!dot&&!ult&&this.rand()<.036)){
      this.send('float',v,'MISS','miss',u,dot);return 0;
    }
    const crit=!dot&&this.rand()<(u.role==='DPS'?.16:.08);
    const def=v.def*(1+mod(v,'def'));
    const damage=Math.max(1,Math.round(n*(crit?1.65:1)*(dot?1:65/(65+def))));
    const blocked=Math.min(v.shield,damage);
    v.shield-=blocked;
    const lost=Math.min(v.hp,damage-blocked);v.hp-=lost;
    u.dealt+=lost;charge(u,dot?1:5);charge(v,v.role==='Tank'?9:5);
    this.send('float',v,lost?(crit?'✦ ':'')+'−'+lost:'BLOCK',lost?(crit?'crit':'hurt'):'guard',u,dot);
    if(!v.hp)this.send('ko',v,u,ult,null,dot);
    return lost;
  }
  use(u,slot){
    const allies=this.all.filter(t=>t.side===u.side&&t.hp>0),en=this.all.filter(t=>t.side!==u.side&&t.hp>0);
    if(!en.length)return;
    const weak=weakest(allies),ult=slot===2;
    const target=en.find(t=>has(t,'taunt'))||en[0],kind=u.effects[slot];
    const boost=1+.017*((u.skills?.[slot]||1)-1);
    const power=(baseMult,defMult=0)=>((baseMult??0)*u.atk*(1+mod(u,'atk'))+u.def*(1+mod(u,'def'))*defMult)*boost;
    const strike=(v,m=1,d=0)=>this.hit(u,v,power(m,d),false,ult);
    const apply=(t,key,val,sec,opts)=>{
      effect(t,key,u.key,val,t.boss&&['stun','silence'].includes(key)?sec*.35:sec,opts);
      if(t.hp)this.send('status',t,key,val,kind);
    };
    const shield=(v,n)=>{v.shield=Math.min(v.max*.65,Math.round(v.shield+n));this.send('float',v,'SHIELD','guard',u)};
    // Identify the actual recipient before starting the wind-up. Presentation
    // callbacks never select a target, advance a timer or consume a random roll.
    let aim=target;
    if(kind==='hunt')aim=weakest(en);
    if(kind==='silence')aim=en.slice().sort((a,b)=>b.atk-a.atk)[0];
    if(kind==='cover'||kind==='heal')aim=weak;
    if(kind==='revive')aim=this.all.find(v=>v.side===u.side&&!v.hp)||weak;
    if(['taunt','rally','wall','restore','clean'].includes(kind))aim=u;
    this.send('act',u,aim,slot);
    if(ult){u.energy=0;u.queued=false}
    else if(slot===1)u.cd=5.4;
    u.busy=ult?.43:.24;
    switch(kind){
      case 'basic':strike(target,.69,u.role==='Tank'?.17:0);break;
      case 'taunt':apply(u,'taunt',1,3);apply(u,'def',.4,3);break;
      case 'mend':this.heal(u,u,u.max*.22*boost);strike(target,null,1.25);break;
      case 'cover':shield(weak,power(1.4,.8));apply(weak,'def',.35,4);break;
      case 'rend':strike(target,1.35);apply(target,'def',-.32,5);break;
      case 'burn':strike(target,1);apply(target,'dot',-power(.26),4.02,{stackable:true});break;
      case 'rally':allies.forEach(v=>apply(v,'spd',.18,4));break;
      case 'ramp':strike(target,1.25);apply(u,'atk',.12,18,{stackable:true});break;
      case 'stun':strike(target,1.1);apply(target,'stun',-1,1.6);break;
      case 'slow':en.forEach(v=>apply(v,'spd',-.2,3));break;
      case 'heal':this.heal(u,weak,power(2.45));cleanse(weak,1);break;
      case 'clean':allies.forEach(v=>{cleanse(v,2);apply(v,'atk',.18,4)});break;
      case 'weaken':en.forEach(v=>apply(v,'atk',-.22,4));break;
      case 'silence':{strike(aim,1.05);apply(aim,'silence',-1,3);break}
      case 'evade':apply(u,'immune',1,1.7);strike(target,1.18);break;
      case 'wall':allies.forEach(v=>shield(v,power(.6,1.3)));apply(u,'taunt',1,4);break;
      case 'quake':en.forEach(v=>strike(v,.78,.55));apply(target,'stun',-1,1.8);break;
      case 'burst':strike(target,3.8);break;
      case 'nova':en.forEach(v=>strike(v,1.55));break;
      case 'flurry':for(let k=0;k<3;k++){const v=en[k%Math.min(2,en.length)];cleanse(v,1,false);strike(v,1.52)}break;
      case 'hunt':strike(aim,3.45);break;
      case 'freeze':en.forEach(v=>{strike(v,.84);apply(v,'stun',-1,1.4)});break;
      case 'plague':en.forEach(v=>{apply(v,'dot',-power(.31),5.02,{stackable:true});apply(v,'def',-.24,5)});break;
      case 'drain':en.forEach(v=>{charge(v,-35);strike(v,1)});break;
      case 'leech':this.heal(u,u,.6*strike(target,3.1));break;
      case 'revive':{
        const fallen=this.all.find(v=>v.side===u.side&&v.hp<=0);
        if(fallen){fallen.hp=Math.round(fallen.max*.32);fallen.fx=[];this.send('rise',fallen,u);this.send('float',fallen,'RISE','heal',u);break}
        allies.forEach(v=>this.heal(u,v,power(1.65)));break;
      }
      case 'restore':allies.forEach(v=>{this.heal(u,v,power(2.1));cleanse(v,2)});break;
    }
  }
  step(){
    if(this.done)return;
    if(this.delay>0){this.delay-=STEP;if(this.delay<=0)this.next();return}
    this.left-=STEP;
    const queue=[];
    for(const u of this.all){
      if(!u.hp)continue;
      for(const f of u.fx){
        f.time-=STEP;
        if(f.id==='dot'&&(f.untilTick-=STEP)<=0){
          f.untilTick+=1;this.hit(this.all[f.src],u,-f.value,true);
        }
      }
      if(u.fx.length)u.fx=u.fx.filter(f=>f.time>0);
      if(!u.hp)continue;
      u.cd-=STEP;u.busy-=STEP;charge(u,STEP*7);
      u.speed=effectiveSPD(u);
      const total=u.gauge+u.speed*STEP;
      u.carry=u.gauge<100?Math.max(0,total-100):0;
      u.gauge=Math.min(100,total);
      if(u.busy>0||has(u,'stun'))continue;
      const free=!has(u,'silence');
      if(free&&u.energy>=100&&(u.side||this.auto||u.queued))queue.push([u,2]);
      else if(free&&u.rank>=1&&u.cd<=0)queue.push([u,1]);
      else if(u.gauge>=100)queue.push([u,0]);
    }
    queue.sort(([a,i],[b,j])=>j-i||b.gauge-a.gauge||b.speed-a.speed||a.slot-b.slot||a.id-b.id||a.key-b.key);
    for(const [u,i] of queue){
      if(!u.hp||has(u,'stun')||(i&&has(u,'silence'))||(i===2&&u.energy<100))continue;
      if(!i)u.gauge=u.carry;
      this.use(u,i);
    }
    if(this.left<=0||!this.party.some(u=>u.hp))this.done=true;
    else if(!this.foes.some(u=>u.hp)){
      if(this.index===this.waves.length-1)this.win=this.done=true;
      else{
        this.delay=.78;
        this.send('clear',this.index);
        for(const u of this.party)if(u.hp){u.fx=[];this.heal(u,u,u.max*.22)}
      }
    }
  }
}

