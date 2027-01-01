'use strict';
const views={home,roster,hero:heroView,map:mapView,squad:squadView,arena,clan,shop,quests,profile,docks:sideMode,raid:sideMode,tower:sideMode};
document.addEventListener('click',ev=>{
  const button=ev.target.closest('button[data-do]');
  if(!button||button.disabled||matchMedia('(orientation:portrait)').matches)return;
  const [key,...args]=button.dataset.do.split(':');
  if(!live)blip(620,.065,.018);
  A[key]?.(...args);
});
document.addEventListener('change',ev=>{
  const k=ev.target.dataset.filter;
  if(k){V[k]=+ev.target.value;V.scroll=0;render()}
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(live){if(live.paused)A.resume();else pauseGame()}
  else if(app.className!=='combat')back();
});
matchMedia('(orientation:portrait)').addEventListener('change',e=>{if(e.matches)pauseGame()});
setInterval(refreshClocks,1000);
render();
