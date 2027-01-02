'use strict';
// Increment VERSION when publishing changes to the static files.
const VERSION='1.11.0', PREFIX='studio-showdown:'+self.registration.scope+':', CACHE=PREFIX+VERSION;
const FILES=[
  "./",
  "battle-ui.js",
  "battle.css",
  "characters.js",
  "combat.js",
  "economy.js",
  "game.js",
  "index.html",
  "manifest.json",
  "market.js",
  "missions.js",
  "modes.js",
  "multiplayer.js",
  "players.js",
  "roster.js",
  "sprites.js",
  "start.js",
  "style.css",
  "ui.js",
  "views.css",
  "assets/barlow-condensed-license.txt",
  "assets/barlow-condensed.woff",
  "assets/city.webp",
  "assets/leaderboard_monument.webp",
  "assets/heroes_0.webp",
  "assets/heroes_1.webp",
  "assets/heroes_2.webp",
  "assets/heroes_3.webp",
  "assets/heroes_4.webp",
  "assets/heroes_5.webp",
  "assets/icon-192.webp",
  "assets/icon-512.webp",
  "assets/poppins-license.txt",
  "assets/poppins.woff",
  "assets/portraits_0.webp",
  "assets/portraits_1.webp",
  "assets/portraits_2.webp",
  "assets/portraits_3.webp",
  "assets/portraits_4.webp",
  "assets/portraits_5.webp",
  "assets/runes.webp",
  "assets/scenes.webp",
  "assets/sets.webp",
  "assets/sprites_enemies.webp",
  "assets/badges_sheet.webp",
  "assets/skills_sheet_1.webp",
  "assets/skills_sheet_2.webp",
  "assets/sprites_items.webp"
];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(FILES.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    const cached=await c.match(e.request,{ignoreSearch:true});
    if(cached)return cached;
    try{return await fetch(e.request)}
    catch(err){if(e.request.mode==='navigate')return c.match('index.html');throw err}
  })());
});

// User-initiated refresh for single-file edits made from Spck.
// addAll commits the batch together, so a failed fetch leaves the previous copy available.
self.addEventListener('message',e=>{
  if(e.data!=='refresh'||!e.ports[0])return;
  e.waitUntil((async()=>{
    try{
      const cache=await caches.open(CACHE);
      await cache.addAll(FILES.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})));
      e.ports[0].postMessage('updated');
    }catch{e.ports[0].postMessage('offline')}
  })());
});


