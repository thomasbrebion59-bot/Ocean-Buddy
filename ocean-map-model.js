/* Pure map helpers: grouping, antimeridian-safe bounds and visible-area queries. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanMapModel=api;})(typeof window!=='undefined'?window:globalThis,()=>{
  /* Screen-space grouping kept for callers that draw their own markers. */
  function group(points,width=116,height=68){
    const groups=[];
    for(const point of points){
      const group=groups.find(g=>Math.abs(g.x-point.x)<width&&Math.abs(g.y-point.y)<height);
      if(group){group.items.push(point);const n=group.items.length;group.x+=(point.x-group.x)/n;group.y+=(point.y-group.y)/n;}
      else groups.push({x:point.x,y:point.y,items:[point]});
    }
    return groups;
  }
  /* [[west,south],[east,north]] around points {lon,lat}. When the points sit on both
     sides of the date line (Tahiti and Australia), the shorter span crossing 180° wins:
     east may then exceed 180, which MapLibre accepts. */
  function bounds(points){
    const valid=points.filter(p=>p&&Number.isFinite(p.lon)&&Number.isFinite(p.lat));
    if(!valid.length)return null;
    let s=90,n=-90;for(const p of valid){s=Math.min(s,p.lat);n=Math.max(n,p.lat);}
    const lons=valid.map(p=>((p.lon+540)%360)-180).sort((a,b)=>a-b);
    let gap=0,at=-1;
    for(let i=0;i<lons.length;i++){const next=i===lons.length-1?lons[0]+360:lons[i+1],g=next-lons[i];if(g>gap){gap=g;at=i;}}
    let w=lons[0],e=lons[lons.length-1];
    if(at!==lons.length-1&&lons.length>1){w=lons[at+1];e=lons[at]+360;}
    return [[w,s],[e,n]];
  }
  /* True when a point lies in a view that may extend past ±180 (world copies). */
  function inView(lon,lat,view){
    if(lat<view.south||lat>view.north)return false;
    if(view.east-view.west>=360)return true;
    for(const shift of [0,360,-360]){const x=lon+shift;if(x>=view.west&&x<=view.east)return true;}
    return false;
  }
  /* Rough on-screen distance, good enough to sort a list around the map centre. */
  function distance(a,b){
    let d=Math.abs(a.lon-b.lon)%360;if(d>180)d=360-d;
    const k=Math.cos(((a.lat+b.lat)/2)*Math.PI/180);
    return Math.hypot(d*k,a.lat-b.lat);
  }
  /* Most frequent labels first, ties kept in first-seen order. */
  function top(values,limit=3){
    const counts=new Map();for(const v of values)if(v)counts.set(v,(counts.get(v)||0)+1);
    return [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,limit).map(x=>x[0]);
  }
  /* ---------- Globe 3D ---------- */
  const RAD=Math.PI/180,EARTH_KM=6371,EQUATOR_KM=40075.016686;
  /* Point de la sphère unité : longitude 0 face à +z, nord vers +y (convention du globe). */
  function vec(lat,lon){const a=lat*RAD,b=lon*RAD,c=Math.cos(a);return [c*Math.sin(b),Math.sin(a),c*Math.cos(b)];}
  function latLon(v){const l=Math.hypot(v[0],v[1],v[2])||1;return {lat:Math.asin(Math.max(-1,Math.min(1,v[1]/l)))/RAD,lon:Math.atan2(v[0],v[2])/RAD};}
  /* Angle au centre de la Terre entre deux points, en radians. */
  function arc(a,b){const p=vec(a.lat,a.lon),q=vec(b.lat,b.lon);return Math.acos(Math.max(-1,Math.min(1,p[0]*q[0]+p[1]*q[1]+p[2]*q[2])));}
  const wrapLon=lon=>((lon%360)+540)%360-180;
  /* Échelle MapLibre (Web Mercator, tuiles de 512 px) ↔ kilomètres par pixel à une latitude. */
  function mapZoom(kmPerPx,lat){return Math.log2(EQUATOR_KM*Math.cos(lat*RAD)/(512*kmPerPx));}
  function kmPerPx(zoom,lat){return EQUATOR_KM*Math.cos(lat*RAD)/(512*2**zoom);}
  /* Rayon de regroupement (px) : plus large quand on voit toute la planète. */
  const clusterPx=kpp=>kpp>10?42:kpp>1.9?34:26;
  /* Échelles de regroupement, de la plus fine à la plus large (km par pixel). */
  const LEVELS=Array.from({length:26},(_,i)=>0.3*1.25**i);
  /* Regroupement hiérarchique et stable : chaque échelle regroupe les groupes de l’échelle plus fine,
     sur la sphère (indépendant de la rotation). points : [{id,lat,lon,...}] ; renvoie, pour chaque
     échelle de LEVELS, des groupes {ids,lat,lon,n}. Les groupes ne se chevauchent jamais d’une échelle à l’autre. */
  function clusterLevels(points,levels=LEVELS){
    let items=points.map(p=>({ids:[p.id],v:vec(p.lat,p.lon),n:1,key:String(p.id)}));
    const out=[];
    for(const kpp of levels){
      const r=clusterPx(kpp)*kpp/EARTH_KM,cos=Math.cos(r);
      /* Les plus gros groupes attirent d’abord ; à égalité, ordre stable par clé. */
      const order=items.slice().sort((a,b)=>b.n-a.n||(a.key<b.key?-1:a.key>b.key?1:0));
      const byLat=order.map((it,i)=>({i,lat:Math.asin(Math.max(-1,Math.min(1,it.v[1])))})).sort((a,b)=>a.lat-b.lat);
      const pos=new Array(order.length);byLat.forEach((x,k)=>{pos[x.i]=k;});
      const used=new Uint8Array(order.length),next=[];
      for(let i=0;i<order.length;i++){
        if(used[i])continue;used[i]=1;
        const lead=order[i],members=[lead],lat=byLat[pos[i]].lat;
        for(const dir of [-1,1])for(let k=pos[i]+dir;k>=0&&k<byLat.length&&Math.abs(byLat[k].lat-lat)<=r;k+=dir){
          const j=byLat[k].i;if(used[j])continue;const o=order[j];
          if(lead.v[0]*o.v[0]+lead.v[1]*o.v[1]+lead.v[2]*o.v[2]>=cos){used[j]=1;members.push(o);}
        }
        if(members.length===1){next.push(lead);continue;}
        const v=[0,0,0];let n=0;const ids=[];
        for(const m of members){v[0]+=m.v[0]*m.n;v[1]+=m.v[1]*m.n;v[2]+=m.v[2]*m.n;n+=m.n;ids.push(...m.ids);}
        const l=Math.hypot(...v)||1;
        next.push({ids,v:[v[0]/l,v[1]/l,v[2]/l],n,key:members.map(m=>m.key).sort()[0]});
      }
      items=next;
      out.push(items.map(it=>({ids:it.ids,n:it.n,key:it.key,...latLon(it.v)})));
    }
    return out;
  }
  /* Échelle la plus proche (en progression géométrique) du km/px courant. */
  function levelFor(kpp,levels=LEVELS){let best=0,d=Infinity;levels.forEach((k,i)=>{const e=Math.abs(Math.log(k/kpp));if(e<d){d=e;best=i;}});return best;}
  /* Centre et rayon angulaire (radians) d’un ensemble de points, pour cadrer une région sur le globe. */
  function cap(points){
    const valid=points.filter(p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon));if(!valid.length)return null;
    const s=[0,0,0];for(const p of valid){const v=vec(p.lat,p.lon);s[0]+=v[0];s[1]+=v[1];s[2]+=v[2];}
    const c=Math.hypot(...s)<1e-9?valid[0]:latLon(s);
    return {...c,radius:Math.max(0,...valid.map(p=>arc(c,p)))};
  }
  /* Surface 8K du globe : jamais dans l'app iOS (textures 4K seulement), jamais pour le petit globe de l'accueil (hd:false), jamais en économie de données.
     Hors mobile dès 8192 px de texture ; sur mobile seulement si le GPU annonce 16384 px (choix assumé : téléphones récents). */
  function wantsHd8k({hd,native,mobile,maxTex,saveData}){
    if(hd===false||native||saveData)return false;
    return mobile?maxTex>=16384:maxTex>=8192;
  }
  /* Bandes horizontales d'une texture envoyée au GPU par morceaux (ocean-globe.js) : au plus maxBytes
     de pixels RGBA par bande (1 Mo par défaut : 32 lignes en 8K, 64 en 4K), sans trou ni recouvrement.
     Au-delà de 2 Mo, un envoi peut attendre le processus GPU (mesuré : jusqu'à 88 ms pour 4 Mo). */
  function textureStrips(width,height,maxBytes=1048576){
    const rows=Math.max(1,Math.min(height,Math.floor(maxBytes/(Math.max(1,width)*4))));
    const out=[];for(let y=0;y<height;y+=rows)out.push({y,h:Math.min(rows,height-y)});
    return out;
  }
  /* ---------- Plongée cinématique : du globe à la carte rapprochée, en un seul vol ----------
     Un plan de vol relie deux poses {lat,lon,kmPerPx}. La planète tourne par le plus court chemin (grand cercle),
     la caméra descend en échelle logarithmique (vitesse de zoom perçue régulière, départ et arrivée en douceur),
     prend de la hauteur si le trajet est long vu de près, et s’incline légèrement pendant la descente sur la carte.
     « globe » (1 → 0) dit quelle part de l’image revient au globe : le fondu ne dépend que de l’altitude, il est
     donc identique à la descente et à la remontée (plan lu à l’envers : diveAt(plan,1-t)). */
  const clamp01=t=>Math.max(0,Math.min(1,t));
  const smoother=t=>t*t*t*(t*(t*6-15)+10);
  /* Point à la fraction t du plus court chemin entre a et b sur la sphère. */
  function slerp(a,b,t){
    const p=vec(a.lat,a.lon),q=vec(b.lat,b.lon),d=Math.acos(Math.max(-1,Math.min(1,p[0]*q[0]+p[1]*q[1]+p[2]*q[2])));
    if(d<1e-6)return {lat:b.lat,lon:wrapLon(b.lon)};
    /* Points presque opposés : le grand cercle n’est pas défini, on passe par le méridien de départ. */
    if(Math.PI-d<1e-4)return {lat:a.lat+(b.lat-a.lat)*t,lon:wrapLon(a.lon+wrapLon(b.lon-a.lon)*t)};
    const s=Math.sin(d),x=Math.sin((1-t)*d)/s,y=Math.sin(t*d)/s;
    return latLon([p[0]*x+q[0]*y,p[1]*x+q[1]*y,p[2]*x+q[2]*y]);
  }
  /* side : petit côté utile de l’écran (px) ; handHi → handLo : km/px entre lesquels le globe laisse la place à la carte ;
     worldKpp : km/px de la planète entière ; pitch : inclinaison maximale (degrés) pendant la descente. */
  function divePlan(from,to,{side=400,handHi=8,handLo=3.6,worldKpp=28,pitch=26,minMs=1600,maxMs=2400}={}){
    const angle=arc(from,to),far=clamp01(angle/RAD/100);
    const k0=Math.max(1e-4,from.kmPerPx),k1=Math.max(1e-4,to.kmPerPx);
    const octaves=Math.abs(Math.log2(k0/k1));
    /* Trajet long vu de près : on remonte jusqu’à voir à peu près tout le parcours (jamais plus haut que la planète entière). */
    const need=Math.min(worldKpp,angle*EARTH_KM*1.25/Math.max(1,side));
    const lift=Math.max(0,Math.log(need/Math.max(k0,k1)));
    const ms=Math.round(Math.max(minMs,Math.min(maxMs,1450+520*far+48*octaves+180*Math.min(1,lift))));
    return {from:{lat:from.lat,lon:from.lon,kmPerPx:k0},to:{lat:to.lat,lon:to.lon,kmPerPx:k1},angle,octaves,lift,ms,
      warp:1+.4*far,turn:.42+.18*far,handHi:Math.max(handHi,handLo*1.2),handLo,pitch,cardAt:.72};
  }
  /* Avancement le long du plan selon le temps écoulé (0 → 1) : la descente (dir > 0) démarre franchement dès le toucher
     et se pose en douceur ; la remontée (dir < 0) relit le même trajet à l’envers et décolle sans attendre. */
  function diveProgress(t,dir=1){t=clamp01(t);return dir>0?t**.82:1-t**.7;}
  /* Allure visée (0 → 1) à l’approche du relais globe → carte tant que la carte n’est pas prête : pleine vitesse
     jusqu’à 7 % du vol avant le relais (hand), puis ralentissement régulier jusqu’à planer juste au-dessus. */
  function diveBrake(t,hand,span=.07){return clamp01((hand-t)/span);}
  function diveAt(plan,t){
    t=clamp01(t);
    const a=Math.log(plan.from.kmPerPx),b=Math.log(plan.to.kmPerPx),u=Math.min(1,t/plan.turn);
    const hump=Math.sin(Math.PI*u)**2;
    const logk=a+(b-a)*smoother(t**plan.warp)+plan.lift*hump;
    const at=slerp(plan.from,plan.to,smoother(u));
    const hi=Math.log(plan.handHi),lo=Math.log(plan.handLo),low=Math.min(a,b);
    const g=clamp01((logk-lo)/(hi-lo)),w=lo>low?clamp01((lo-logk)/(lo-low)):0;
    return {lat:at.lat,lon:at.lon,kmPerPx:Math.exp(logk),globe:g*g*(3-2*g),pitch:plan.pitch*Math.sin(Math.PI*w)**2,low:w};
  }
  /* ---------- Récupération après perte du contexte WebGL ---------- */
  /* Densité de pixels des canevas WebGL : celle de l’écran, jusqu’à ×3 (un iPhone ×3 dessiné en ×2 donne une image molle).
     tight : le système a déjà retiré un contexte WebGL (mémoire graphique courte) ; téléphones et tablettes tactiles
     reviennent alors à ×2 au plus, soit 2,25 fois moins de pixels à garder en mémoire. */
  function pixelRatio(dpr,mobile,tight=false){const d=Number.isFinite(dpr)&&dpr>0?dpr:1;return Math.min(d,mobile&&tight?2:3);}
  /* Plafond de mémoire des grands canevas (Explorer en grand écran, lot C du 14 déc. 2026) : la densité qui garde le tampon
     de dessin sous `max` pixels (6 millions par défaut). Un écran Retina de 1470 × 840 (4,2 millions en ×2) reste en pleine
     définition ; 1920 × 1080 en ×2 passe à 1,81, 2560 × 1440 en ×2 à 1,34. Taille inconnue : aucun plafond. */
  function budgetRatio(w,h,max=6e6){const a=(Number(w)||0)*(Number(h)||0);return a>0&&max>0?Math.sqrt(max/a):Infinity;}
  /* Cache de tuiles de la carte détaillée : plus petit sur mobile (mémoire GPU partagée avec le globe). */
  const tileCache=(mobile,mini=false)=>mini?(mobile?40:60):(mobile?64:120);
  /* Pertes récentes (horodatages en ms) : reconstruction automatique tant qu’il y en a au plus max dans la fenêtre ;
     au-delà, le système manque de mémoire de façon répétée et on propose le bouton « Recharger la carte ». */
  function recovery(losses,now,{max=3,windowMs=60000}={}){
    const recent=(losses||[]).filter(t=>Number.isFinite(t)&&now-t>=0&&now-t<windowMs);
    return {recent,auto:recent.length<=max};
  }
  /* Tuiles en échec : on prévient quand plusieurs erreurs récentes ne sont suivies d’aucune tuile réussie. */
  function tilesFailing(errors,lastOk,now,{windowMs=4000,min=3}={}){
    const recent=(errors||[]).filter(t=>now-t>=0&&now-t<windowMs);
    return recent.length>=min&&!(Number.isFinite(lastOk)&&lastOk>=recent[0]);
  }
  return {slerp,divePlan,diveAt,diveProgress,diveBrake,pixelRatio,budgetRatio,tileCache,recovery,tilesFailing,wantsHd8k,textureStrips,group,bounds,inView,distance,top,vec,latLon,arc,wrapLon,mapZoom,kmPerPx,clusterPx,LEVELS,clusterLevels,levelFor,cap,EARTH_KM};
});
