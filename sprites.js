'use strict';
// Atlases are regular grids. x,y,width,height are integer source pixels.
// Set a replacement atlas here without changing the view or battle logic.
const ATLAS={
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
function sprite(type,i,cl=''){
  const {url,cols,rows,x,y,width}=spriteRect(type,i);
  const px=x/width*100/(cols-1),py=y/width*100/Math.max(1,rows-1);
  return `<i class="sprite ${cl}" aria-hidden="true" style="background-image:url('${url}');background-size:${cols*100}% ${rows*100}%;background-position:${px}% ${py}%"></i>`;
}
const avatar=(id,body=false)=>sprite((body?'body':'head')+Math.floor(id/10),id%10,body?'bodyArt':'portrait');
const item=i=>sprite('item',i,'item');
const badgeIcon=(rank,i)=>item([0,6,12,12,18,18][rank]+i);
function preload(names){
  return names.map(name=>{const im=new Image();im.src='assets/'+name+'.webp';return im});
}
const pictures=preload(['city','sprites_items','sprites_enemies','scenes','sets',...Object.values(ATLAS).map(a=>a[0])]);
