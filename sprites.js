'use strict';
// Atlases are regular grids. x,y,width,height are integer source pixels.
// Set a replacement atlas here without changing the view or battle logic.
const ATLAS={
  skill1:['skills_sheet_1',12,12,168],skill2:['skills_sheet_2',12,12,168],
  badge:['badges_sheet',6,8,192],
  item:['sprites_items',6,6,192],rune:['runes',5,1,192],foe:['sprites_enemies',5,3,288]
};
for(let k=0;k<6;k++){
  ATLAS['body'+k]=['heroes_'+k,5,2,320];
  ATLAS['head'+k]=['portraits_'+k,5,2,160];
}
function spriteRect(type,i){
  const [file,cols,rows,size]=ATLAS[type];
  return {url:'assets/'+file+'.webp',cols,rows,x:i%cols*size,y:Math.floor(i/cols)*size,width:size,height:size};
}
function sprite(type,i,cl='',rem=0){
  const {url,cols,rows,x,y,width}=spriteRect(type,i);
  const px=x/width*100/(cols-1),py=y/width*100/Math.max(1,rows-1);
  let size=rem>0?'width:'+rem+'rem;':'';
  if(type==='skill1'||type==='skill2'){
    size+='aspect-ratio:1;border-radius:.48rem;box-shadow:0 0 0 .095rem var(--skill-rim,#fada99),0 .19rem .35rem #0d0629cc;';
  }
  return `<i class="sprite ${cl}" aria-hidden="true" style="${size}background-image:url('${url}');background-size:${cols*100}% ${rows*100}%;background-position:${px}% ${py}%"></i>`;
}
const avatar=(id,body=false)=>sprite((body?'body':'head')+Math.floor(id/10),id%10,body?'bodyArt':'portrait');
const item=i=>sprite('item',i,'item');
// IDs 0–47 map to x = (id % 6) * 192 and y = floor(id / 6) * 192.
const badgeSprite=id=>sprite('badge',id,'item badgeArt');
const badgeIcon=(rank,slot,heroId=0)=>badgeSprite(BADGE_WHEELS[heroId][rank][slot]);
function preload(names){
  return names.map(name=>{const im=new Image();im.src='assets/'+name+'.webp';return im});
}
// Rows 0–9 hold 30 sets of 4 moves. Rows 10–11 hold 8 sets of 3
// enemy moves on sheet one and 7 sets plus 3 guide tiles on sheet two.
// Enemy IDs here are the zero-based foe sprite IDs, not combat IDs.
function skillTile(id,slot,foe=false){
  if(!Number.isInteger(id)||id<0||id>=(foe?15:60)||
    !Number.isInteger(slot)||slot<0||slot>=(foe?3:4))throw RangeError('Invalid skill tile');
  if(foe)return [id<8?'skill1':'skill2',120+id%8*3+slot];
  return [id<30?'skill1':'skill2',id%30*4+slot];
}
const skillRect=(id,slot,foe=false)=>spriteRect(...skillTile(id,slot,foe));
const skillIcon=(id,slot,foe=false,size=3)=>sprite(...skillTile(id,slot,foe),'skillIcon',size);
const guideIcon=i=>sprite('skill2',141+i,'skillIcon',3);
// Cache both sheets offline, but leave decoding until an icon is shown.
const pictures=preload(['city',...Object.values(ATLAS).map(a=>a[0]).filter(n=>!n.startsWith('skills_sheet_')),'scenes','sets']);
