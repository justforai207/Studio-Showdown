'use strict';
// Atlases are regular grids. x,y,width,height are integer source pixels.
// Set a replacement atlas here without changing the view or battle logic.
const ATLAS={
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
  const size=rem>0?'width:'+rem+'rem;':'';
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
const pictures=preload(['city','sprites_items','sprites_enemies','scenes','sets',...Object.values(ATLAS).map(a=>a[0])]);
