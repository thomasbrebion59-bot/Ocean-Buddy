/* « Ton année d’océan » : l’écran (14 déc. 2026). Le calcul est dans annee-model.js.
   Chargé à la demande par trips.js, du 10 décembre au 15 janvier seulement : aucun coût le reste de l’année.
   Des cartes plein écran qu’on passe d’un toucher ; chaque fond est la photo d’un spot du carnet de la personne.
   Animations : transform et opacity seulement (plus un fondu de couleur sur la barre du haut), coupées avec « réduire les animations ». */
(()=>{
  'use strict';
  const M=window.OceanYearModel;if(!M||typeof document==='undefined')return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const locale=()=>window.OB_LOCALE||'fr-FR';
  /* En français, une espace fine insécable (U+202F) avant « ? », « : », « ! » et « ; » : jamais un signe seul en début de
     ligne, et la typographie du reste de l’app. Ailleurs, rien ne change. */
  const fr=()=>/^fr\b/i.test(locale());
  const thin=t=>fr()?String(t).replace(/[ \u00a0]([?:!;])/g,'\u202f$1'):String(t);
  const tr=(k,...v)=>{let out=typeof obT==='function'?obT(k):k;v.forEach((x,i)=>{out=out.split('{'+i+'}').join(x);});return thin(out);};
  /* « Légende : valeur » écrit par le script (texte lu par le lecteur d’écran, image) : même règle. */
  const colon=()=>fr()?'\u202f: ':': ';
  const monthName=(m,style='long')=>new Intl.DateTimeFormat(locale(),{month:style}).format(new Date(2026,m,15));
  const cap=v=>v.charAt(0).toUpperCase()+v.slice(1);
  /* Dernier geste avant l’ouverture : une touche du clavier (Entrée sur la bannière) ou un doigt, une souris. */
  let lastKbd=false;
  document.addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey)lastKbd=true;},true);
  document.addEventListener('pointerdown',()=>{lastKbd=false;},true);
  const nb=n=>new Intl.NumberFormat(locale()).format(n);
  /* Noms des sports dans le bilan (titre, légende, tuiles, image) : des clés à lui, pour que chaque langue les dise de la
     même façon (en anglais « Surfing » à côté de « Diving », pas « Surf ») sans rien changer au reste de l’app. En
     français, et dans une langue où la clé manque, c’est le nom de l’app. */
  const SPORT_KEY={surf:'Surf (bilan de l’année)',bodyboard:'Bodyboard (bilan de l’année)',baignade:'Baignade (bilan de l’année)',paddle:'Paddle (bilan de l’année)',kayak:'Kayak (bilan de l’année)',snorkeling:'Snorkeling (bilan de l’année)',plongee:'Plongée (bilan de l’année)',kitesurf:'Kitesurf (bilan de l’année)',windsurf:'Windsurf (bilan de l’année)'};
  const appSport=id=>tr(((typeof SPORTMAP!=='undefined'&&SPORTMAP[id]?.label)||id).replace(/\s*\(.*\)/,''));
  const sportName=id=>{const k=SPORT_KEY[id],t=k?tr(k):'';return k&&t&&t!==k?t:appSport(id);};
  const photo=(id,w)=>id&&typeof spotPhotoUrl==='function'?spotPhotoUrl(id,w)||'':'';
  const srcset=id=>id&&typeof spotPhotoSrcset==='function'?spotPhotoSrcset(id):'';
  const spotOf=id=>typeof SPOTS!=='undefined'?SPOTS.find(s=>s.id===id)||null:null;
  const still=()=>document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* Souris ou pavé tactile : on clique, on ne touche pas. */
  const fine=()=>!!(window.matchMedia&&matchMedia('(pointer:fine)').matches);
  /* Dates du bilan : en anglais, à la britannique (« 21 Jun »), comme l’orthographe des textes. */
  const dates=()=>/^en\b/i.test(locale())?'en-GB':locale();
  const day=ts=>new Intl.DateTimeFormat(dates(),{day:'numeric',month:'short'}).format(new Date(ts));
  const sessionsTxt=n=>tr(n>1?'{0} sessions':'{0} session',nb(n));
  const range=(a,b)=>{const f=new Intl.DateTimeFormat(dates(),{day:'numeric',month:'short',timeZone:'UTC'}),x=new Date(a+'T12:00:00Z'),y=new Date(b+'T12:00:00Z');let t;try{t=f.formatRange(x,y);}catch(_){t=f.format(x)+'–'+f.format(y);}return t.replace(/\s*[–—-]\s*/g,'–');};
  const X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ARROW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const SHARE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>';
  /* Chevron des boutons qui ouvrent une autre page de l’app (fiche, voyages, favoris) : « Ouvrir mes voyages › ». */
  const CHEV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>';
  /* Loupe : l’aperçu de l’image s’agrandit au toucher. */
  const LOUPE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M10.5 8v5M8 10.5h5"/></svg>';
  const SAVE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M8 11l4 4 4-4M5 19h14"/></svg>';
  /* Repère de lieu (vignette d’un voyage sans photo libre). */
  const PIN='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5a7 7 0 0 0-7 7c0 5.1 7 12 7 12s7-6.9 7-12a7 7 0 0 0-7-7zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z"/></svg>';
  /* L’appareil sait-il envoyer un fichier par la feuille de partage ? Sinon le bouton dit ce qu’il fait : il enregistre l’image. */
  const canFiles=()=>{try{const Cap=window.Capacitor;if(Cap?.isNativePlatform?.()&&Cap.Plugins?.Share&&Cap.Plugins?.Filesystem)return true;return typeof File==='function'&&!!navigator.share&&!!navigator.canShare?.({files:[new File([''],'x.jpg',{type:'image/jpeg'})]});}catch(_){return false;}};

  const BRAND='Ocean Buddy',SITE='oceanbuddy.app';
  /* La photo d’un spot avec son crédit (auteur, licence) et sa taille : même choix que le reste de l’app. */
  const meta=id=>{try{return (id&&(window.OceanPhotos?.lead?.(id,typeof activeSport!=='undefined'?activeSport:undefined)||window.SPOT_PHOTOS?.[id]||spotOf(id)?.photo))||null;}catch(_){return null;}};
  const pixels=id=>{const p=meta(id);return p&&p.src?((+p.width||0)*(+p.height||0)||1):0;};
  /* Le sport que montre une photo, quand son fichier d’origine le nomme (« Kitesurfer_Tarifa_Beach.jpg ») ; sinon null.
     Sert seulement à ranger les favoris : rien n’est affiché sur cette base. Kite et planche à voile avant le surf. */
  const SHOWS=[['kitesurf',/kite/i],['windsurf',/windsurf/i],['snorkeling',/snorkel/i],['plongee',/plong|scuba|diving|diver\b/i],['bodyboard',/bodyboard/i],['paddle',/paddle|\bSUP\b/],['kayak',/kayak/i],['surf',/surf/i]];
  const shows=id=>{const p=meta(id);if(!p)return null;if(p.view==='underwater')return 'plongee';const t=[p.source,p.caption,p.label].filter(Boolean).join(' ');return (SHOWS.find(([,re])=>re.test(t))||[null])[0];};
  /* Photo prise sous l’eau (le catalogue ou le nom de son fichier le dit) : jamais en couverture s’il y en a une autre. */
  const under=id=>{const p=meta(id);return !!p&&(p.view==='underwater'||/underwater|sous[-_ ]marin|subaquatique/i.test([p.source,p.caption,p.label].filter(Boolean).join(' ')));};
  /* Éclat d’une photo : sa couleur (mesure de Hasler et Süsstrunk) et son contraste, moins un peu si elle est sombre ; mesuré
     une fois sur sa vignette réduite à 40 × 40 points, gardé en mémoire seulement. null : pas encore mesurée.
     La vignette elle-même reste en mémoire (kept) : elle sert d’attente floutée quand la grande photo d’une carte n’est pas
     encore là (stand), sans rien recharger. */
  const glow=new Map(),kept=new Map(),vivid=id=>glow.has(id)?glow.get(id):null;
  function gauge(ids){
    const todo=[...new Set(ids)].filter(id=>id&&!glow.has(id)&&photo(id,480));
    if(!todo.length)return Promise.resolve(false);
    return Promise.all(todo.map(id=>load(photo(id,480)).then(im=>{
      kept.set(id,im);
      const cv=document.createElement('canvas');cv.width=cv.height=40;const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0,40,40);
      const d=c.getImageData(0,0,40,40).data,n=d.length/4;let a=0,a2=0,b=0,b2=0,l=0,l2=0;
      for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],v=d[i+2],rg=r-g,yb=(r+g)/2-v,y=.2126*r+.7152*g+.0722*v;a+=rg;a2+=rg*rg;b+=yb;b2+=yb*yb;l+=y;l2+=y*y;}
      const sd=(s,s2)=>Math.sqrt(Math.max(0,s2/n-(s/n)**2)),mean=l/n;
      glow.set(id,Math.round(Math.hypot(sd(a,a2),sd(b,b2))+.3*Math.hypot(a/n,b/n)+.5*sd(l,l2)-.5*Math.max(0,90-mean)));
    }).catch(()=>{glow.set(id,null);}))).then(()=>true);
  }
  const poolOf=S=>[...S.places.map(p=>p.id),...S.trips.flatMap(t=>t.stepIds||[t.spotId]),...S.next.map(n=>n.id)].filter(Boolean);
  /* Pictos des sports, en vecteurs (tracés le 15 déc. 2026 d’après assets/pictos/sports/*.webp, même dessin : aplats pétrole
     et soleil). Nets à toutes les tailles, sur la carte du sport comme sur l’image. [pétrole, soleil], repère 512 × 512. */
  const PICTO={
    surf:['M202 432C161 428 132 420 106 406C58 381 35 341 42 295C48 264 83 217 124 188C171 155 226 143 258 159C271 165 278 177 271 179C254 182 245 187 229 199C189 228 175 279 194 321C198 329 206 340 216 351C222 359 245 375 261 384C269 388 295 401 296 401C296 401 299 402 302 403C318 410 336 417 355 423C358 424 355 425 349 425C342 426 328 425 320 423C317 422 310 421 304 420C280 416 272 414 257 409C190 386 143 338 139 285C138 270 135 273 130 295C116 347 154 404 218 426C227 429 229 430 228 432C227 433 209 433 202 432ZM314 376C310 372 310 371 330 347C349 325 348 328 335 318C323 309 323 309 316 320C308 331 295 340 286 340C285 340 283 340 282 341C268 348 250 347 250 339C250 336 264 327 282 320C285 319 288 317 289 316C291 314 299 291 299 285C300 278 304 271 312 263C320 255 320 253 317 253C313 253 290 260 284 262C278 265 275 266 268 263C250 258 257 246 280 244C288 244 289 243 300 238C306 235 315 231 320 229C325 227 329 225 330 225C343 219 362 217 371 220C379 223 379 223 379 214C378 196 393 184 408 189C432 196 425 235 400 235C394 235 394 236 397 240C399 243 409 265 412 274C413 279 414 280 420 283C424 285 429 289 432 290C438 294 440 295 446 298C457 301 458 314 447 313C438 312 403 296 399 291C397 290 394 283 390 277C382 263 383 263 374 269C363 276 349 283 346 284C341 285 341 287 345 288C349 289 363 303 369 312C379 327 372 340 342 365C325 378 319 381 314 376Z','M398 432C379 430 362 426 357 423C355 422 352 420 350 420C347 420 342 418 337 416C332 414 327 413 326 412C324 412 321 411 319 410C317 409 313 407 310 406C307 405 303 403 300 402C298 401 291 398 285 395C279 392 273 389 272 389C272 389 268 386 264 384C259 382 253 378 250 376C247 374 244 372 243 372C238 372 214 346 206 331C198 314 200 307 212 314C213 315 217 316 219 316C222 317 225 317 226 318C226 319 233 321 240 324C256 330 256 330 252 335C246 344 257 351 269 346C282 341 285 341 299 345C305 347 312 350 315 350C323 353 324 354 320 359C311 368 310 373 315 377C320 381 322 381 340 368C349 361 347 361 363 367C415 387 456 412 456 423C456 426 452 430 446 432C441 434 409 434 398 432Z'],
    bodyboard:['M162 410C77 400 31 351 44 285C50 252 105 194 150 173C180 159 194 155 220 154C244 154 257 157 268 168C274 173 274 174 271 174C242 181 224 193 211 217C191 254 204 301 241 323C249 329 249 329 236 334C215 342 214 342 200 335C187 328 185 327 184 329C183 332 188 336 202 343C209 346 209 346 215 345C233 341 240 338 259 324C268 318 282 316 295 319C298 320 303 320 307 320C315 319 315 319 305 333C301 339 295 347 292 352C289 359 287 362 283 365C277 369 277 370 282 370C289 369 291 367 294 361C311 330 335 300 346 295C355 290 370 291 376 297C378 298 379 299 379 299C379 299 379 295 379 291C380 263 412 249 430 269C445 286 433 321 411 321C405 321 405 322 407 329C409 335 412 338 418 338C425 338 427 346 421 349C419 350 418 350 419 352C422 359 420 365 413 369C409 371 395 371 391 369C388 368 384 368 376 370C361 373 342 375 331 375C317 374 311 375 307 380C300 387 294 390 280 390C269 390 267 387 269 378C269 377 268 377 264 377C216 379 205 378 196 374C189 371 173 358 167 349C165 346 160 341 156 338C149 330 141 319 136 309C131 299 131 299 126 302C123 303 120 304 119 305C115 306 105 306 96 305C85 303 85 304 89 312C104 342 123 356 148 356C159 356 159 356 163 362C174 377 188 388 198 388C201 388 203 388 203 389C203 392 215 400 223 403C228 405 230 406 229 407C226 410 182 412 162 410ZM384 410C384 409 387 407 390 405C406 398 456 362 456 358C456 357 459 355 462 352C468 347 470 348 470 357C470 384 437 407 392 411C385 411 384 411 384 410ZM164 326C165 325 168 323 170 321C173 319 174 318 174 317C171 308 170 305 168 298C167 293 165 285 164 280C160 264 160 263 154 267C148 272 141 274 132 274C121 274 121 275 128 285C131 290 139 300 144 309C159 331 161 332 164 326Z','M337 411C333 410 325 410 318 409C312 408 303 407 298 406C293 405 287 404 284 404C282 404 276 403 272 402C268 401 260 399 256 398C245 395 234 393 228 390C211 384 210 383 210 382C211 380 216 379 243 378C269 377 268 377 268 383C269 391 275 393 288 390C300 388 301 387 306 381C312 376 312 376 330 376C341 375 352 375 355 374C358 373 364 373 368 372C371 372 377 370 380 370C385 368 388 368 396 371C407 375 420 367 420 356C420 351 421 350 423 348C426 346 426 345 425 343C423 338 424 338 444 338C460 338 463 338 465 339C468 341 469 346 467 348C466 348 461 353 455 358C450 363 443 369 439 372C429 380 401 400 399 400C399 400 397 401 396 402C395 403 393 404 392 404C392 404 388 406 385 408C378 412 359 413 337 411ZM133 351C124 346 117 341 112 335C105 328 91 309 91 307C92 305 99 305 102 307C105 309 113 308 121 305C126 303 130 302 130 302C131 302 133 305 136 310C143 322 149 331 154 336C159 342 159 342 156 346C155 347 154 349 154 351C154 356 144 356 133 351ZM156 325C153 321 140 302 140 301C140 300 137 296 134 292C122 276 122 275 134 274C142 274 148 272 154 268C159 265 161 266 163 278C164 282 165 288 166 292C167 295 168 299 168 300C168 302 169 304 170 306C173 314 173 317 167 323C160 329 160 329 156 325Z'],
    baignade:['M263 378C246 374 229 367 218 359C210 353 210 353 198 359C161 378 123 379 86 361C70 353 47 336 47 332C47 328 81 326 89 329C90 330 92 331 94 331C96 332 101 334 106 336C121 343 145 346 158 342C160 342 164 341 166 340C171 339 187 331 197 324C211 315 218 315 226 322C239 332 242 334 249 338C271 349 294 349 318 336C324 333 341 321 344 318C347 314 353 312 360 312C368 312 370 313 381 320C392 328 409 333 418 332C420 331 424 330 426 330C436 328 451 321 461 312C477 299 463 330 445 346C422 367 390 370 359 354C353 351 352 351 342 358C315 377 288 383 263 378ZM49 325C46 321 71 297 83 291C96 285 108 285 127 291C142 296 149 297 158 295C175 291 185 286 200 276C210 270 216 265 234 250C244 241 265 227 273 223C282 218 283 219 262 198L244 181 237 189C228 198 220 206 208 218C198 226 198 227 197 232C194 246 184 257 181 249C179 246 178 246 172 251C155 266 137 261 139 243C141 235 146 227 160 213C165 208 174 197 181 190C207 158 227 139 235 135C247 130 266 139 300 164C323 182 330 191 336 212C342 234 343 238 352 251C359 263 361 266 363 265C363 264 363 263 362 261C343 214 405 176 432 218C451 248 423 289 388 282C383 281 382 281 380 282C378 284 375 284 370 284C360 284 352 288 337 299C318 314 313 317 299 321C293 322 279 322 276 321C275 321 272 320 270 319C263 317 255 312 247 304C229 287 219 287 199 302C175 321 168 323 147 323C132 323 128 323 119 318C103 311 93 310 77 314C75 314 68 317 62 320C51 326 49 327 49 325ZM420 309C411 306 408 302 410 299C412 295 419 296 425 302C428 305 431 306 434 306C439 307 440 307 439 309C438 310 425 310 420 309Z','M140 292C138 292 136 291 134 291C133 291 129 290 126 289C122 288 118 287 116 286C103 284 117 281 134 283C160 286 183 279 216 258C231 250 232 251 219 260C215 263 211 266 209 268C202 274 185 284 176 287C157 294 156 294 150 294C146 294 142 293 140 292Z'],
    paddle:['M243 429C221 427 200 422 174 412C137 398 131 396 114 393C103 391 77 391 62 393C32 398 36 392 71 380C89 374 116 371 130 373C133 373 139 374 142 375C157 377 178 384 189 390C197 394 223 402 241 405C264 409 292 403 326 386C350 374 362 374 394 384C420 393 443 395 460 390C481 385 461 402 440 408C423 413 412 413 388 409C363 405 352 406 321 417C293 428 267 431 243 429ZM133 359C131 358 132 355 137 345C140 339 145 328 148 321C156 305 162 291 166 285C168 281 168 280 169 249C170 210 171 206 181 175C194 135 201 124 217 123C226 123 225 123 222 115C213 93 237 70 255 84C273 96 265 125 243 128C238 129 238 129 241 131C247 134 260 143 263 146C266 148 287 155 288 154C289 153 289 152 288 149C285 144 286 142 291 142C295 142 295 142 298 148C301 156 301 156 305 157C312 160 315 166 312 174C311 177 311 179 325 209C343 247 344 248 339 251C335 253 334 252 328 237C325 230 322 223 321 222C319 219 316 211 304 186C299 176 296 174 284 174C274 174 262 172 254 168C253 168 248 166 244 164C241 163 235 161 232 160C225 157 225 158 232 163C239 169 239 167 233 181C228 195 226 199 222 200C220 201 217 202 215 203C212 205 212 205 218 208C226 213 226 213 236 232C258 271 258 276 243 323C237 339 237 339 246 341C255 343 259 349 254 351C251 352 233 354 225 354C216 354 216 354 218 343C219 338 221 327 222 318C223 308 225 295 226 289C229 276 230 279 214 260C205 248 202 246 202 250C192 291 193 291 168 329C163 336 157 345 155 350C152 354 149 358 148 359C147 360 134 361 133 359Z','M192 388C186 388 183 387 181 386C179 385 177 384 176 384C176 384 173 383 171 382C168 381 166 380 165 380C164 380 162 379 159 378C157 377 153 376 150 376C148 375 143 375 140 374C134 372 106 372 97 374C93 375 88 376 85 376C82 376 78 377 77 378C68 381 61 372 67 366C71 362 97 360 144 360C163 359 166 359 170 357C176 355 212 352 219 354C226 356 252 353 257 350C259 349 263 348 272 347C279 346 290 345 297 344C305 344 317 342 324 341C331 341 341 340 344 339C348 338 355 338 358 337C372 335 415 329 426 327C448 323 453 322 454 321C456 320 460 324 460 326C460 336 413 361 378 371C373 372 367 374 364 375C362 375 357 376 353 376C349 376 345 377 342 378C334 380 318 383 301 384C292 385 284 385 282 386C281 386 264 386 244 387C224 388 206 388 204 388C203 389 197 388 192 388ZM353 326C340 323 332 291 335 260C336 253 339 250 344 250C351 250 373 273 382 289C393 308 391 313 372 322C361 327 359 327 353 326Z'],
    kayak:['M336 403C312 401 292 395 278 386C271 382 270 382 262 387C233 405 207 407 172 394C149 386 144 386 122 393C94 403 72 399 54 383C42 372 42 369 52 373C63 378 81 379 89 377C91 376 95 375 97 375C100 374 107 371 113 368C140 356 145 355 170 366C178 370 188 373 197 375C210 378 224 375 239 368C244 366 250 362 253 360C267 350 270 350 290 360C304 367 312 370 322 373C334 376 338 376 354 376C369 375 374 374 384 372C386 372 389 371 392 370C394 370 399 368 404 367C412 365 419 365 427 368C435 371 439 371 449 369C461 367 462 369 452 377C441 387 432 389 416 388C404 387 403 387 388 393C374 399 364 402 353 403C349 403 344 403 342 403C341 404 338 404 336 403ZM145 314C143 313 144 307 147 303C149 299 152 297 163 289C164 288 166 284 167 280C170 268 170 267 173 266C175 266 190 271 208 279C220 283 231 286 232 285C234 284 235 284 212 275C153 251 156 253 157 249C159 242 161 242 168 244C175 247 175 248 179 239C191 208 209 192 229 193C236 193 236 193 231 188C213 162 247 130 268 153C280 167 270 196 253 196C247 196 248 198 256 202C260 204 268 210 274 215C286 224 289 224 298 221C305 218 302 222 287 236L273 248 262 243C250 236 251 235 245 250C242 256 240 260 239 261C239 261 232 258 225 255C212 248 209 247 209 249C209 250 215 254 230 263C248 273 253 273 265 262C270 257 280 248 288 240C309 222 318 212 318 209C318 203 327 196 333 196C335 196 339 193 346 186C357 176 357 176 360 180C364 184 364 184 354 193C342 203 341 204 341 209C340 213 334 219 330 220C329 221 325 226 321 232C308 251 301 257 290 256C285 255 285 255 274 266C268 272 263 277 263 278C263 279 270 279 281 277C297 274 320 281 331 293C335 297 334 297 326 299C322 299 317 300 315 301C313 301 308 301 303 302C298 302 291 303 286 304C275 305 246 308 227 310C189 313 146 315 145 314Z','M359 365C349 364 339 362 336 362C334 361 331 360 330 360C324 360 303 350 292 341C275 329 263 329 247 343C231 358 209 364 191 358C189 357 185 356 182 355C176 354 172 352 166 348C146 337 136 337 115 350C101 359 91 363 88 362C80 359 56 325 57 318C58 316 64 313 65 314C68 315 158 316 176 314C186 314 203 312 212 312C222 312 233 311 236 310C240 309 249 309 256 308C263 307 272 306 276 306C279 305 286 305 292 304C299 304 306 303 308 302C311 301 318 301 322 300C327 300 333 299 334 298C336 298 346 295 358 294C370 292 386 289 394 287C402 285 414 283 420 281C426 280 438 278 446 276C471 269 474 271 465 290C451 323 419 364 407 364C404 364 401 364 400 365C395 367 377 367 359 365ZM108 252C91 248 78 238 71 223C56 189 119 191 142 226C146 232 153 239 156 239C159 239 159 242 157 246C155 251 155 251 149 250C145 249 143 249 137 251C130 253 114 254 108 252ZM361 179C357 176 357 176 360 171C362 169 365 163 366 158C381 118 428 91 436 118C443 142 409 177 379 177C377 177 374 178 371 180C365 183 364 183 361 179Z'],
    snorkeling:['M325 462C304 458 282 447 274 436C272 433 269 431 267 430C261 428 257 421 257 412C257 402 263 398 291 391C313 385 320 389 323 409C324 413 333 416 342 416C377 416 409 386 420 345C424 327 425 291 422 253C422 246 421 235 420 228C419 221 419 214 419 213C418 212 418 206 417 200C416 193 415 184 414 178C409 144 409 141 411 139C417 133 438 128 446 131C451 133 452 133 453 144C453 149 455 162 457 173C461 199 464 219 465 234C466 241 466 251 467 256C474 334 466 378 437 415C410 450 364 469 325 462ZM158 406C122 402 91 383 78 356C76 350 75 350 73 350C65 353 51 346 47 337C41 324 39 287 44 276C48 268 59 259 67 258C70 257 70 259 68 266C65 276 66 284 69 276C83 239 101 221 142 204C184 186 275 174 317 179C339 182 354 188 364 196C367 199 372 203 376 205C398 216 408 243 407 284C406 314 399 331 380 351C358 373 333 379 312 365C306 361 305 361 301 368C291 387 262 388 236 372C231 369 230 370 226 376C213 399 189 409 158 406ZM186 377C203 371 214 359 225 335C226 333 229 328 231 324C243 296 245 293 253 288C265 281 275 285 288 304C319 346 335 354 366 343C397 332 408 297 398 245C396 236 392 227 386 220C378 212 375 210 362 207C358 206 322 207 314 208C303 209 294 211 286 212C276 214 269 215 263 216C260 216 254 217 250 218C235 221 231 221 225 222C218 223 208 225 199 226C196 227 191 227 187 228C178 229 170 231 166 232C163 232 160 233 158 233C131 239 110 251 102 269C92 289 95 326 107 350C120 375 158 388 186 377Z','M150 364C137 362 127 354 120 340C118 335 116 331 116 330C116 329 115 325 114 321C113 315 112 310 112 300C112 269 128 255 168 248C170 247 176 246 179 246C183 245 188 244 190 244C191 244 197 243 202 242C206 241 213 240 216 240C219 240 224 239 228 238C232 238 238 236 242 236C246 235 252 235 254 234C256 233 263 232 268 232C272 231 278 230 280 230C302 224 338 221 360 224C375 226 383 238 385 265C388 298 381 320 366 327C365 327 361 329 359 330C355 332 352 332 345 332C330 332 320 324 299 294C286 276 278 270 263 270C244 270 237 276 220 311C204 344 196 355 185 362C179 364 160 366 150 364ZM403 138C401 136 400 134 400 132C400 131 399 123 398 116C392 79 392 71 395 64C401 51 416 45 428 52C438 57 442 67 447 92C448 96 450 104 451 110C456 128 455 134 448 131C445 130 434 130 426 132C421 132 414 136 411 139C407 142 406 142 403 138Z'],
    plongee:['M203 365C199 364 195 362 193 362C191 361 189 360 187 360C183 360 175 356 164 348C154 342 153 341 146 344C134 347 132 345 138 337C146 325 142 315 132 320C127 323 126 323 122 319C118 314 118 313 125 306C135 295 143 294 152 303C158 309 182 320 186 318C188 318 202 293 205 286C206 285 208 283 210 282C220 276 277 215 279 206C283 192 275 176 260 169C255 166 255 166 257 161C257 159 257 157 255 156C250 152 252 144 258 140C263 136 276 140 276 145C276 146 277 148 279 150C282 154 282 154 279 158C277 160 276 162 276 163C276 164 284 171 288 173C293 176 298 184 296 186C294 189 296 193 298 191C302 188 306 204 306 223C306 231 310 246 314 257C317 264 326 275 333 280C339 285 339 287 333 301C323 320 308 331 297 324C289 320 291 310 300 303C306 299 308 294 310 285C310 278 308 278 303 285C301 287 294 294 288 299C281 306 276 310 275 314C271 321 255 342 247 349C233 363 218 368 203 365ZM337 268C326 258 320 242 318 218C317 203 315 188 313 185C312 184 312 182 312 179C312 171 311 170 308 170C300 170 294 166 294 160C293 152 297 150 312 154C315 154 316 154 319 147C336 114 386 115 401 149C404 154 405 155 409 157C416 161 415 163 407 164C378 165 370 171 370 195C370 214 385 220 397 205C404 196 404 196 406 198C409 201 409 203 404 211C397 221 399 225 410 222C427 218 435 237 422 254C412 267 392 260 393 243C393 234 389 231 380 235C371 239 360 238 351 234C345 231 342 232 343 235C345 239 345 261 344 266C343 271 342 272 337 268ZM411 200C411 200 412 196 413 192C414 189 415 183 415 179C415 175 415 173 416 173C418 174 418 190 416 195C414 199 411 202 411 200ZM271 163C273 161 273 160 270 156C266 152 265 153 265 159C266 166 268 167 271 163Z','M71 419C69 418 66 412 62 404C59 399 55 394 47 386C44 382 41 379 41 378C41 376 45 373 51 369C72 358 86 347 104 327C117 313 116 314 122 319C125 322 127 323 128 322C134 320 137 320 139 322C143 325 143 329 137 337C134 342 132 345 132 346C132 346 130 350 127 353C124 357 114 371 106 384C88 409 81 418 79 420C77 422 72 421 71 419ZM193 283C170 276 161 251 175 233C183 223 211 191 221 181C239 163 251 161 268 175C284 188 284 205 268 222C264 225 258 232 254 236C211 283 206 287 193 283ZM375 209C366 200 371 173 383 168C387 166 408 164 414 164C418 165 419 168 417 171C416 172 412 173 412 171C412 169 408 169 403 170C399 171 395 172 392 172C385 172 381 176 378 185C372 204 380 213 392 202C401 194 403 196 396 205C390 212 389 212 383 212C378 212 377 212 375 209Z'],
    kitesurf:['M208 468C182 465 155 458 121 443C92 431 76 427 56 427C40 427 39 422 55 419C59 418 64 417 66 417C73 415 104 417 115 420C117 420 120 421 122 422C128 424 131 425 142 429C148 431 155 434 157 435C159 435 162 436 163 437C164 438 166 438 167 438C168 438 169 438 170 439C171 440 176 441 183 443C186 444 190 444 192 445C200 447 242 447 258 444C286 440 308 433 339 415C365 401 372 397 390 392C413 385 444 383 460 388C472 392 470 395 457 395C438 395 409 406 380 424C313 464 269 476 208 468ZM185 426C184 425 183 423 182 421C182 417 174 390 172 386C171 384 165 383 146 381C127 379 122 376 105 351C88 327 85 312 95 305C98 303 97 300 93 300C78 296 76 271 90 263C109 251 128 280 112 295C108 300 108 300 118 300C123 301 131 301 135 302C145 302 156 298 161 290C163 287 166 284 168 284C172 282 175 278 205 217C244 141 240 148 243 148C245 148 246 148 246 150C246 151 216 212 187 270C180 284 180 284 182 286C185 289 182 290 216 265C231 253 248 241 254 237C277 220 293 208 301 202C306 199 313 194 316 191C330 181 331 181 329 176C323 158 275 107 258 100C254 98 208 127 186 146C176 154 169 160 168 160C160 160 165 120 175 99C180 89 192 75 196 73C203 71 220 72 234 76C237 77 241 77 242 78C246 78 272 92 279 96C304 114 323 135 339 162C343 168 350 184 350 186C350 187 351 189 352 191C358 205 361 218 360 238C360 262 356 270 355 251C353 231 339 188 334 188C333 188 328 191 317 200C314 202 305 208 296 214C288 220 279 227 275 230C272 232 256 244 240 256C223 269 205 282 199 287C192 291 186 297 184 299C183 302 179 305 176 306C173 308 167 312 163 315C155 321 151 323 146 324C139 325 139 326 146 334C153 343 153 343 161 342C164 341 170 339 172 339C175 338 182 338 188 338C206 338 209 340 223 366C229 377 229 377 236 377C245 376 245 377 234 387C221 398 222 398 217 391C215 388 211 382 208 378C205 375 201 370 200 368C197 365 196 364 192 364C185 363 185 364 188 368C193 373 195 380 196 393C196 405 197 406 202 405C205 405 209 406 209 408C209 410 189 428 187 428C187 428 186 427 185 426Z','M212 442C210 442 206 440 204 440C197 438 186 434 184 433C182 431 184 428 188 428C189 428 196 422 204 414C212 406 220 399 221 398C228 394 243 381 245 377C246 374 274 353 288 343C359 298 365 358 294 409C256 437 230 447 212 442ZM359 264C358 263 358 262 359 261C360 260 361 247 361 240C361 231 360 212 358 208C357 206 356 203 356 201C355 196 352 188 346 175C344 169 343 167 339 161C339 160 337 158 337 156C336 155 334 151 332 149C330 146 328 144 328 143C325 136 293 105 278 94C266 87 242 76 238 76C236 76 233 75 230 74C223 71 197 71 193 74C189 76 177 93 174 101C170 109 169 111 166 122C164 132 163 156 165 159C167 162 167 164 163 166C157 169 155 164 156 144C156 100 185 63 231 48C324 18 408 84 406 186C405 212 400 228 387 245C377 258 361 269 359 264Z'],
    windsurf:['M248 469C238 468 221 466 214 464C210 463 204 461 201 460C187 457 165 448 145 438C131 431 79 399 75 395C73 393 76 391 79 391C81 392 85 392 90 393C95 394 100 395 102 395C115 398 118 399 124 401C141 406 155 411 166 416C173 420 201 431 207 432C209 433 212 434 214 434C225 437 230 438 245 440C257 442 289 442 300 440C314 438 319 437 323 436C338 432 343 431 354 429C367 428 384 428 398 430C426 436 453 452 427 448C401 445 371 447 344 456C321 463 320 463 301 467C291 469 259 470 248 469ZM165 403C159 402 159 401 165 391C166 388 175 360 175 358C175 357 170 351 163 345C147 328 145 320 147 291C149 266 154 255 166 252C171 250 172 249 170 247C157 237 167 212 183 212C205 212 208 247 187 252C181 253 181 253 204 266C212 271 212 271 224 267C230 265 231 264 234 261C236 257 239 255 242 255C246 255 246 254 248 246C249 242 251 236 253 232C255 228 259 216 263 204C273 177 289 137 300 113C306 102 312 87 315 80C324 60 333 43 335 42C338 42 338 45 335 56C332 62 330 69 330 70C330 72 327 79 325 85C323 91 320 98 320 100C318 106 313 121 309 131C307 137 304 145 302 150C301 154 298 163 296 169C294 175 292 183 291 185C288 195 282 213 281 216C281 218 279 223 277 229C275 235 273 243 271 246C270 250 268 255 267 258C265 265 266 265 282 270C288 273 295 275 300 277C305 279 316 283 320 285C322 285 325 286 326 287C328 287 331 289 334 290C337 291 343 293 348 295C352 296 358 299 360 299C362 300 366 302 368 303C370 304 372 305 374 305C375 305 377 306 379 307C387 311 400 316 408 319C422 325 428 328 426 331C425 335 418 334 398 326C391 323 382 320 379 319C371 316 362 313 358 312C357 311 351 308 346 306C341 304 334 301 332 301C328 299 321 297 316 295C314 294 314 294 296 288C262 276 263 276 261 280C260 283 257 293 255 299C252 308 252 310 250 314C249 317 248 321 248 323C247 325 247 328 246 330C244 337 243 342 242 345C242 347 241 350 240 352C239 355 238 358 238 360C238 362 237 365 236 368C235 370 234 374 234 376C229 402 229 402 214 402C203 401 203 402 207 388C210 377 211 375 209 365C208 361 208 356 207 354C207 351 205 348 199 345C195 343 194 344 196 349C198 358 197 365 187 385C182 394 182 395 183 397C186 403 177 406 165 403ZM224 325C224 322 227 312 230 302C237 277 237 277 224 284C211 291 200 291 188 285C185 283 184 285 187 287C190 290 190 290 190 301C189 313 189 313 197 316C205 319 215 326 218 329C221 332 222 331 224 325Z','M240 434C236 433 227 432 220 432C206 430 203 429 193 426C191 425 188 424 187 424C186 424 183 423 181 422C179 421 175 419 172 418C156 411 151 410 151 409C150 408 149 408 148 408C146 408 144 407 142 406C141 405 136 403 132 402C128 401 122 399 119 398C116 397 112 396 110 396C100 396 90 380 99 377C101 376 103 376 125 382C130 384 136 385 140 386C152 388 163 391 163 392C163 393 162 394 161 396C157 402 161 404 174 404C184 404 184 404 184 399C184 391 185 391 194 391C203 392 204 393 204 398C204 403 207 405 213 403C216 403 219 402 221 402C223 402 226 401 228 400C230 398 233 397 238 397C245 396 256 394 272 391C279 390 288 388 292 388C297 387 304 385 308 385C311 384 319 382 326 381C333 379 341 377 344 376C361 371 367 370 370 374C380 384 355 409 314 427C302 433 258 437 240 434ZM313 362C312 361 317 352 326 338C328 334 333 326 335 321C338 316 341 311 341 310C341 309 343 308 345 308C348 308 350 309 363 314C365 315 368 316 369 316C369 316 372 317 374 318C376 319 379 320 380 320C381 320 383 321 385 322C387 323 389 324 390 324C391 324 394 325 397 326C412 332 413 331 381 343C365 349 340 357 324 361C317 363 313 363 313 362ZM408 318C405 317 403 315 402 315C401 314 400 312 400 307C400 298 401 299 378 290C369 286 365 284 362 282C359 281 358 281 342 275C337 273 329 270 326 269C311 263 305 261 298 258C286 255 283 253 281 249C280 246 280 246 277 247C274 247 273 245 275 241C276 239 277 237 277 235C277 232 279 230 280 230C281 230 281 233 280 237C280 242 280 243 281 243C283 242 287 232 288 226C289 222 291 214 297 197C298 193 300 188 300 186C302 179 302 179 332 179C346 180 360 180 362 181C364 181 368 182 372 183C375 184 380 185 382 186C392 188 392 188 389 174C387 164 385 161 381 160C380 160 375 158 371 156C366 154 362 152 362 152C361 152 357 150 352 148C331 138 326 136 324 136C322 136 313 129 313 127C313 124 315 121 317 121C320 121 324 116 327 104C328 102 329 99 330 97C334 89 339 71 339 67C338 65 338 61 337 59C337 55 339 47 341 46C344 45 370 84 380 102C393 130 406 165 409 188C410 190 411 198 412 206C416 229 418 244 417 278C417 321 417 323 408 318Z']
  };
  const picto=id=>{const p=PICTO[id];return p?`<svg viewBox="0 0 512 512" aria-hidden="true"><path fill-rule="evenodd" style="fill:var(--t-main)" d="${p[0]}"/><path fill-rule="evenodd" style="fill:var(--t-acc)" d="${p[1]}"/></svg>`:'';};
  const drawPicto=(c,id,x,y,s,a,b)=>{const p=PICTO[id];if(!p||typeof Path2D!=='function')return false;c.save();c.translate(x,y);c.scale(s/512,s/512);c.fillStyle=a;c.fill(new Path2D(p[0]),'evenodd');c.fillStyle=b;c.fill(new Path2D(p[1]),'evenodd');c.restore();return true;};
  /* Le sport de l’année se dit par son picto, en grand : posé sur un disque crème (le jaune des planches et des voiles
     se perdrait sur le jaune de la carte), entouré de deux ondes. Poulpy reste sur la couverture et l’image. */
  const medal=id=>`<div class="oy-medal" aria-hidden="true"><i></i><i></i>${picto(id)||`<img src="assets/pictos/sports/${esc(id)}.webp" alt="" width="256" height="256" decoding="async">`}</div>`;
  /* Grand titre : un nom long (au-delà de 16 signes) prend un corps plus petit, un très long (au-delà de 28) encore un
     peu plus petit ; s’il passe à la ligne, l’interlignage
     s’ouvre (fitTitles, à l’ouverture) pour que les accents ne touchent pas la ligne du dessus. */
  const big=t=>{const n=String(t).length;return 'oy-big'+(n>16?' oy-big-l':'')+(n>28?' oy-big-xl':'');};
  /* Nom d’un spot en titre : sans le pays entre parenthèses quand la ligne du dessous le donne déjà, et ses traits d’union
     insécables (U+2011) : « Saint‑Pierre » ne se coupe jamais en deux. */
  const fold=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const bare=(name,country)=>{const m=String(name).match(/^(.*\S)\s*\(([^)]+)\)$/);return m&&country&&[fold(country),fold(tr(country))].includes(fold(m[2]))?m[1]:String(name);};
  const glue=t=>String(t).replace(/(\S)-(?=\S)/g,'$1\u2011');
  /* Un petit mot ne finit jamais une ligne : il est soudé au mot suivant (« Épaves de la rade » ne coupe pas après « la »). */
  const weld=t=>String(t).replace(/(^|[\s\u00a0])(de|la|le|les|du|des|à|au|aux|en|et|of|the|del|el|los|las|y) /gi,'$1$2\u00a0').replace(/(^|[\s\u00a0])(de|la|le|les|du|des|à|au|aux|en|et|of|the|del|el|los|las|y) /gi,'$1$2\u00a0');
  /* Nom sur une ligne dans une tuile : s’il ne tient pas, il est coupé au dernier mot entier, sans espace avant « … »
     (measure, à l’ouverture). Le lecteur d’écran lit le nom entier. */
  const cut=t=>`<b translate="no" data-full="${esc(t)}" aria-hidden="true">${esc(t)}</b><span class="oy-sr" translate="no">${esc(t)}</span>`;
  /* Une ligne de faits (« 15 sessions · 7 spots · 2 voyages ») : une seule fonction pour la bannière, la carte des
     chiffres, celle du spot et celle des voyages. Chaque fait reste entier (nowrap, espace insécable entre le chiffre et
     son nom) ; son « · » est posé devant lui, dans une marge que la ligne cache (annee.css, .oy-fx) : celui du premier fait
     d’une ligne n’est jamais vu. Jamais un « · » en fin (ni en début) de ligne. free : les faits longs (la liste des pays)
     qui peuvent eux-mêmes passer à la ligne. tag : une étiquette en tête de ligne (« En cours »), une pastille, jamais un
     fait suivi de « · » (le point du fait qui la suit reste dans sa marge, invisible). */
  const facts=(list,free=[],tag='')=>`<span class="oy-fx">${tag?`<em class="oy-now">${esc(tag)}</em>`:''}${list.map((x,k)=>x?`<span${free.includes(k)?' class="oy-free"':''}>${esc(free.includes(k)?x:String(x).replace(/ /g,'\u00a0'))}</span>`:'').filter(Boolean).join(' ')}</span>`;
  /* Un texte à soi pour le bilan, dans les langues où il diffère du reste de l’app (« See my trips ») ; en français, et
     tant que la clé manque, le texte de l’app. */
  const own=(k,base)=>{const t=tr(k);return t===thin(k)?tr(base):t;};
  const poulpy=(pose,cls)=>`<img class="${cls}" src="assets/poulpy/adulte/${pose}-320.webp" srcset="assets/poulpy/adulte/${pose}-320.webp 1x, assets/poulpy/adulte/${pose}-640.webp 2x" alt="" width="320" height="320" decoding="async">`;

  function read(now=Date.now()){
    const W=M.season(now);
    const S=M.stats({year:W.year,now,
      sessions:typeof sessions!=='undefined'?sessions:[],
      trips:window.OceanTrips?.list?.()||[],
      favs:typeof favs!=='undefined'?[...favs]:[],
      spots:typeof SPOTS!=='undefined'?SPOTS:[],
      table:window.OCEAN_SEASON_LEVELS||null});
    const list=M.cards(S);
    return {W,S,list,back:M.backdrops(S,list,{pixels,vivid,shows,under})};
  }
  /* Taille d’une photo recadrée (object-fit: cover) : sa largeur utile est la plus grande de la largeur de sa case et de
     la hauteur de la case multipliée par le format de la photo (une case haute et étroite rogne une photo paysage : c’est
     sa hauteur qui commande), dérive comprise (×1,11). Les cases se mesurent sur la carte : l’écran entier au téléphone,
     430 × 880 au plus sur grand écran. w, h : part de la largeur et de la hauteur de la carte. */
  const card=()=>innerWidth>=760?[430,Math.min(880,innerHeight-48)]:[innerWidth,innerHeight];
  const ratio=p=>p&&+p.width>0&&+p.height>0?p.width/p.height:1.5;
  const fitPx=(p,w,h)=>{const [W,H]=card();return Math.ceil(Math.max(W*w,H*h*ratio(p))*1.11)+'px';};
  const sizes=(p,w,h)=>` sizes="${fitPx(p,w,h)}"`;
  /* Cadrage d’une photo dans le bilan : celui du catalogue s’il en donne un, sinon le réglage du bilan pour cette photo
     (le passant coupé en deux au bord gauche d’Hossegor sort du cadre). Lié au fichier : une autre photo du spot repart
     du milieu. */
  const FRAME={'assets/spots/hossegor.webp':'62% 50%','assets/spots/tarifa.webp':'50% 0%'};
  const framing=p=>{const v=p&&(p.position||FRAME[p.src]);return v&&/^[\w\d% .-]{1,40}$/.test(v)?` style="object-position:${v}"`:'';};
  /* data-id : la photo principale du spot, celle dont la vignette est en mémoire (kept) ; sert à l’attente floutée. */
  const bg=(id,eager,h=.56)=>photo(id,960)?`<div class="oy-bg"><img data-id="${esc(id)}" src="${esc(photo(id,960))}"${srcset(id)}${sizes(meta(id),1,h)}${framing(meta(id))} alt="" ${eager?'fetchpriority="high"':'loading="lazy"'} decoding="${eager?'sync':'async'}"></div>`:'<div class="oy-bg oy-bg-plain"></div>';
  /* Une autre grande photo du même spot (un million de points au moins), pour une tuile dont la photo est déjà montrée
     ailleurs dans le bilan (back.bare) ; sans elle, la même photo : jamais une case vide. */
  const other=id=>{try{const lead=meta(id);return (window.OceanPhotos?.list?.(id)||[]).find(p=>p&&p.src&&(!lead||p.src!==lead.src)&&(+p.width||0)*(+p.height||0)>=1e6)||null;}catch(_){return null;}};
  const img=(p,w,h,attrs='')=>`<img src="${esc(p.thumb||p.src)}"${window.OceanPhotos?.sharp?.(p,fitPx(p,w,h))||''}${framing(p)} alt=""${attrs} decoding="async">`;
  const PLAIN='<div class="oy-bg oy-bg-plain"></div>';
  /* Un chiffre : sa place est celle de la valeur finale (écrite dessous, invisible, et réservée d’avance en largeur : autant
     de chiffres tabulaires que la valeur finale), rien ne bouge pendant le comptage ;
     le lecteur d’écran lit la valeur finale, jamais un nombre en cours de route. */
  const fig=(n,label)=>`<li class="oy-in"><b style="--w:${String(nb(n)).length}ch"><i aria-hidden="true" translate="no">${nb(n)}</i><span data-count="${n}" aria-hidden="true" translate="no">${nb(n)}</span><span class="oy-sr">${nb(n)}</span></b><span>${esc(label)}</span></li>`;
  /* « France (dont Martinique) » : l’outre-mer compté avec la métropole (annee-model.js, countryLine). En espagnol, le
     participe s’accorde avec le lieu qui suit (« incluida Martinica », « incluido San Martín », « incluidas » au pluriel) :
     une clé par accord, le français et l’anglais n’en ont qu’une. raw : les noms du carnet, non traduits. */
  const MASC=/^saint-(martin|barthelemy)$/;
  const incl=(k,places,raw)=>{const base='{0} (dont {1})',m=(raw||[]).some(n=>MASC.test(fold(n).replace(/\s+/g,'-'))),key=places.length>1?(m?'{0} (dont {1}) (pluriel masculin)':'{0} (dont {1}) (pluriel)'):m?'{0} (dont {1}) (masculin)':base;
    return (key===base?tr(base):own(key,base)).split('{0}').join(k).split('{1}').join(places.join(', '));};
  /* Les trois chiffres du carnet (cartes et image) : seulement ceux qui existent. */
  /* Un libellé seul (« sessions ») à partir de la phrase déjà traduite (« {0} sessions ») : le pluriel et le singulier
     sont ceux du reste de l’app, dans chaque langue. */
  const unit=k=>tr(k,'').trim();
  const CELLS=S=>[S.total?[S.total,unit(S.total>1?'{0} sessions':'{0} session')]:null,S.places.length?[S.places.length,tr(S.places.length>1?'spots':'spot')]:null,S.countryCount?[S.countryCount,S.countryCount>1?tr('pays'):tr('1 pays').replace(/^1\s*/,'')]:null,S.trips.length?[S.trips.length,unit(S.trips.length>1?'{0} voyages':'{0} voyage')]:null].filter(Boolean).slice(0,3);
  /* Le sport de l’année et le spot de l’année sont deux faits séparés : deux mentions, jamais une seule ligne. */
  /* Troisième mention de l’image, toujours un fait du carnet : le mois le plus actif (s’il n’est pas partagé), sinon les jours à l’eau. */
  const busiest=S=>S.total>=M.MIN_SESSIONS&&S.bestMonth!==null&&!S.bestShared?{cap:tr('Mois le plus actif'),val:cap(monthName(S.bestMonth)),alt:tr('Mois le plus actif : {0}',monthName(S.bestMonth))}:S.days?{cap:tr('Jours à l’eau'),val:nb(S.days),alt:tr(S.days>1?'{0} jours à l’eau':'{0} jour à l’eau',nb(S.days))}:null;
  const posterFacts=S=>[S.sports[0]?sportName(S.sports[0].id):'',S.topSpot?S.topSpot.name:'',busiest(S)?.val||''];
  /* Texte de remplacement : ce que l’image montre, la troisième mention seulement si elle y a trouvé sa place (third). */
  const posterAlt=(S,third=true)=>tr('Mon année d’océan')+' '+S.year+colon()+[CELLS(S).map(([n,l])=>nb(n)+' '+l).join(', '),...posterFacts(S).slice(0,2),third?busiest(S)?.alt:''].filter(Boolean).join('. ')+'.';
  /* Lecteur d’écran : seulement les mois où il y a eu des sessions, pas douze fois « zéro ». */
  const spokenMonths=months=>months.map((n,m)=>n?monthName(m)+' '+n:'').filter(Boolean).join(', ');
  const CARD={
    cover:(S,back)=>`${bg(back.cover,true)}<div class="oy-body">
      ${poulpy('fete','oy-poulpy')}
      <p class="oy-eyebrow oy-in" translate="no">${BRAND}</p>
      <p class="oy-year oy-in" translate="no">${S.year}</p>
      <h2 class="oy-title oy-in">${esc(tr('Ton année d’océan'))}</h2>
      <p class="oy-lead oy-in">${esc(S.total>1?tr('{0} sessions notées en {1}. Voici ce qu’elles racontent.',nb(S.total),S.year):S.total===1?tr('Une session notée en {0}, et tes voyages de l’année.',S.year):tr('Tes voyages de l’année, en quelques cartes.'))}</p>
      <p class="oy-hint oy-in">${esc(tr(fine()?'Clique pour continuer':'Touche pour continuer'))}${ARROW}</p></div>`,
    numbers:(S,back)=>{
      const tiles=(back.mosaic||[]).slice(0,6),mosaic=tiles.length>=2,solo=!mosaic&&!photo(back.numbers,960),cells=CELLS(S),long=cells.some(([v])=>String(v).length>2);
      /* Les pays comptés, pas les lieux : « Maroc, France (dont Martinique), Espagne » sous « 3 pays » (annee-model.js). */
      const C=M.countryLine(S,tr,incl),land=C.shown.length?C.shown.join(', ')+(C.more?'\u00a0+'+nb(C.more):''):'';
      /* Deux photos et plus : la mosaïque (deux : deux bandes l’une sur l’autre, sur toute la largeur) ; une : la photo
         seule ; aucune dans tout le carnet : les chiffres au milieu (solo). Chaque case charge la photo à la taille de la
         case (sizes), jamais une vignette agrandie. La mosaïque occupe environ 62 % de la hauteur de la carte. */
      const rows=tiles.length>4?3:2,wide=i=>tiles.length===2||tiles.length%2&&!i;
      return `${mosaic?`<div class="oy-mosaic oy-n${tiles.length}" aria-hidden="true">${tiles.map((id,i)=>photo(id,960)?img(meta(id),wide(i)?1:.5,.62/rows,` data-id="${esc(id)}"`):'').join('')}</div>`:bg(back.numbers,false,.54)}<div class="oy-body${solo?' oy-solo':''}">
      <h2 class="oy-eyebrow oy-in">${esc(tr('Ton carnet {0}',S.year))}</h2>
      <ul class="oy-figs${long?' oy-figs-s':''}">${cells.map(([n,l])=>fig(n,l)).join('')}</ul>
      <p class="oy-foot oy-facts oy-in">${facts([land,tr(S.days>1?'{0} jours à l’eau':'{0} jour à l’eau',nb(S.days))],[0])}</p>
      ${S.undated?`<p class="oy-foot oy-note oy-in">${esc(tr(S.undated>1?'{0} sessions plus anciennes, notées sans date complète, ne sont pas comptées.':'{0} session plus ancienne, notée sans date complète, n’est pas comptée.',nb(S.undated)))}</p>`:''}</div>`;},
    sport:S=>{
      /* Au plus trois sports nommés, jamais un groupe à égalité coupé en deux (S.sportShown, annee-model.js). */
      const top=S.sports[0],shown=S.sports.slice(0,S.sportShown||3),all=S.sports.length===1&&S.sportTotal===S.total,tie=S.sportTies.length>0;
      /* Les autres sports, et les sessions notées sans sport : deux lignes, jamais un « Autres » qui mélange. */
      const more=S.sportTotal-shown.reduce((n,x)=>n+x.count,0),none=S.total-S.sportTotal;
      const rows=[...shown.map((x,i)=>({cls:'oy-s'+i,name:sportName(x.id),count:x.count})),...(more>0?[{cls:'oy-s3',name:tr('Autres sports'),count:more}]:[]),...(none>0?[{cls:'oy-s4',name:tr('Sans sport noté'),count:none}]:[])];
      return `${PLAIN}<div class="oy-body">
      ${medal(top.id)}
      <p class="oy-eyebrow oy-in">${esc(tr(tie?'Un de tes sports de l’année':'Ton sport de l’année'))}</p>
      <h2 class="${big(sportName(top.id))} oy-in">${esc(sportName(top.id))}</h2>
      <p class="oy-lead oy-in">${esc(all?tr('Toutes tes sessions de l’année.'):tie?tr('{0} sur {1}, à égalité avec {2}.',sessionsTxt(top.count),nb(S.total),S.sportTies.map(sportName).join(', ')):tr('{0} sur {1}',sessionsTxt(top.count),nb(S.total)))}</p>
      ${rows.length>1?`<div class="oy-split oy-in" aria-hidden="true">${rows.map(x=>`<i class="${x.cls}" style="flex:${x.count}"></i>`).join('')}</div>
      <ul class="oy-legend oy-in">${rows.map(x=>`<li><i class="${x.cls}"></i><span>${esc(x.name)}</span><b translate="no">${nb(x.count)}</b></li>`).join('')}</ul>`:''}</div>`;},
    spot:(S,back)=>{
      const p=S.topSpot,tie=S.spotTies.length>0,days=p.dates.slice(0,6),more=p.dates.length-days.length,name=glue(bare(p.name,p.country));
      /* Les dates en texte simple, séparées par des « · » (rien qui ressemble à un bouton), en lignes égales de trois au
         plus (3 + 3, 3 + 2, 2 + 2) : jamais un « · » en bout de ligne. Au-delà de six, « et 8 autres » à la suite. */
      const per=Math.ceil(days.length/Math.ceil(days.length/3)),rows=days.reduce((a,t,k)=>(k%per?a[a.length-1].push(t):a.push([t]),a),[]);
      const named=S.spotTies.slice(0,3).join(', '),others=S.spotTies.length-3;
      return `${bg(back.spot,false,.6)}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr(tie?'Un de tes spots de l’année':'Ton spot de l’année'))}</p>
      <h2 class="${big(name)} oy-in" translate="no">${esc(name)}</h2>
      <p class="oy-lead oy-facts oy-in">${facts([p.country?tr(p.country):'',sessionsTxt(p.count)])}</p>
      <div class="oy-dots oy-in" role="img" aria-label="${esc(tr('Tes sessions ici, mois par mois')+colon()+spokenMonths(p.months))}">${p.months.map((n,m)=>`<span class="${n?'on':''}"><i translate="no">${n||''}</i><em translate="no">${esc(monthName(m,'narrow'))}</em></span>`).join('')}</div>
      <p class="oy-days oy-in">${rows.map((r,k)=>`<span>${r.map(t=>`<span translate="no">${esc(day(t))}</span>`).join(' · ')}${k===rows.length-1&&more>0?` <span class="oy-more"><span aria-hidden="true">${esc(tr(more>1?'et {0} autres':'et {0} autre',nb(more)))}</span><span class="oy-sr">${esc(tr(more>1?'et {0} autres sessions':'et {0} autre session',more))}</span></span>`:''}</span>`).join('')}</p>
      ${tie?`<p class="oy-foot oy-tie oy-in">${esc(others>0?tr(others>1?'À égalité avec {0} et {1} autres.':'À égalité avec {0} et {1} autre.',named,others):tr('À égalité avec {0}.',named))}</p>`:''}
      ${p.id?`<button type="button" class="oy-link oy-in" data-oy="spot" data-id="${esc(p.id)}">${esc(tr('Revoir la fiche'))}${CHEV}</button>`:''}</div>`;},
    month:(S,back)=>{
      const max=S.bestCount,where=S.monthSpot;
      /* Le spot du mois ouvre sa fiche (chevron) ; un spot hors catalogue reste une simple mention, et le spot de l’année
         aussi : la carte d’avant ouvre déjà sa fiche (jamais deux cartes de suite vers la même page). Sa vignette seulement
         si la carte d’à côté ne montre pas déjà cette photo (back.month, annee-model.js). */
      const link=where&&where.id&&!(S.topSpot&&S.topSpot.id===where.id);
      const inner=where?`${back.month&&photo(back.month,480)?`<img src="${esc(photo(back.month,480))}" alt="" loading="lazy" decoding="async">`:''}<span>${esc(tr('Le plus souvent : {0}',weld(where.name)))}</span>`:'';
      return `${PLAIN}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('Ton mois le plus actif'))}</p>
      <h2 class="${big(monthName(S.bestMonth))} oy-in">${esc(cap(monthName(S.bestMonth)))}</h2>
      <p class="oy-lead oy-in">${esc(tr('{0} ce mois-là.',sessionsTxt(S.bestCount)))}</p>
      ${!where?'':link?`<button type="button" class="oy-where oy-in" data-oy="spot" data-id="${esc(where.id)}">${inner}${CHEV}</button>`:`<p class="oy-where oy-in">${inner}</p>`}
      <div class="oy-months" role="img" aria-label="${esc(tr('Sessions par mois')+colon()+spokenMonths(S.months))}">${S.months.map((n,m)=>`<span class="${m===S.bestMonth?'best':n?'':'none'}" style="--d:${m}"><b translate="no">${n||''}</b><i style="--h:${n?Math.max(.1,n/max).toFixed(3):0}"></i><em translate="no">${esc(monthName(m,'narrow'))}</em></span>`).join('')}</div>
      <p class="oy-foot oy-in">${esc(S.activeMonths>1?tr('À l’eau {0} mois sur 12.',S.activeMonths):tr('À l’eau un mois sur 12.'))}</p></div>`;},
    trips:(S,back)=>{
      const shown=S.trips.slice(0,M.shown(S.trips.length)),more=S.trips.length-shown.length,thumb=t=>back.thumbs?back.thumbs[t.id]:t.spotId;
      const title=tr(S.trips.length>1?'{0} voyages':'{0} voyage',nb(S.trips.length)),flat=!back.trips,wide=flat&&shown.length<=2;
      /* Feuille crème, titre pétrole : une autre forme que « Et maintenant ? » (pétrole, tuiles en grille) qui la suit.
         Chaque voyage est une carte postale : sa photo (une de ses étapes, jamais une photo déjà montrée dans le bilan,
         annee-model.js) et son texte à côté ou dessous, jamais posé sur la photo : aucun voile ne l’éteint. Un ou deux
         voyages : la photo en grand, le texte dessous (wide) ; trois ou quatre : en lignes, la photo à gauche. Avec une
         grande photo en haut de la carte (back.trips) : des lignes à vignette. Rien n’est un lien sur une photo : la toucher
         fait avancer, comme le reste de la carte ; un seul bouton, en bas, ouvre l’onglet Voyages. Sans photo libre, une
         case teintée et un repère. */
      return `${flat?PLAIN:bg(back.trips,false,.54)}<div class="oy-body${flat?' oy-flat':''}">
      <p class="oy-eyebrow oy-in">${esc(tr('Tes voyages'))}</p>
      <h2 class="${big(title)} oy-in">${esc(title)}</h2>
      <ul class="oy-n${shown.length}${wide?' oy-wide':''}">${shown.map(t=>{
        const id=thumb(t),pic=photo(id,480)?(wide?`<img data-id="${esc(id)}" src="${esc(photo(id,960))}"${srcset(id)}${sizes(meta(id),1,.3)}${framing(meta(id))} alt="" loading="lazy" decoding="async">`:`<img src="${esc(photo(id,480))}" alt="" loading="lazy" decoding="async">`):`<i class="oy-noimg" aria-hidden="true">${PIN}</i>`;
        /* Les dates, les étapes, la distance : une ligne de faits ; un voyage sans aucune session notée entre ses dates le dit
           (il compte quand même : l’onglet Voyages le dit terminé). « En cours » est une étiquette en tête de cette ligne,
           jamais collée au nom (elle renvoyait « Noël au / soleil » à la ligne). Le nom passe par weld (« au soleil » ne se
           coupe pas) ; trop long, il est coupé au dernier mot entier, sans ponctuation avant « … » (measure). */
        const info=[range(t.start,t.end),t.steps?tr(t.steps>1?'{0} étapes':'{0} étape',t.steps):'',t.km&&!t.ongoing?nb(t.km)+' km':'',t.logged===false?tr('aucune session notée'):''];
        return `<li class="oy-in">${pic}<span><span class="oy-tname">${cut(weld(t.name))}</span><small class="oy-facts">${facts(info,[],t.ongoing?tr('en cours'):'')}</small></span></li>`;}).join('')}</ul>
      ${more>0?`<p class="oy-rest oy-in">${esc(tr('et {0} autres voyages',more))}</p>`:''}
      <p class="oy-foot oy-lines oy-in">${[S.tripDays?(S.trips.some(t=>t.ongoing)?tr(S.tripDays>1?'{0} jours de voyage à ce jour':'{0} jour de voyage à ce jour',nb(S.tripDays)):tr(S.tripDays>1?'{0} jours de voyage':'{0} jour de voyage',nb(S.tripDays))):'',S.tripKm?tr('{0} km entre les étapes, à vol d’oiseau',nb(S.tripKm)):''].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join('')}</p>
      <button type="button" class="oy-link oy-in" data-oy="alltrips">${esc(own('Ouvrir mes voyages (bilan de l’année)','Ouvrir mes voyages'))}${CHEV}</button></div>`;},
    next:(S,back)=>{
      /* Pas la même forme que la carte des voyages, juste avant : fond pétrole, le mois et son année en jaune (« Janvier
         2027 » : après « Août », jamais lu comme un mois passé), les favoris en tuiles photo (dans l’ordre de back.next :
         photo libre et du bon sport d’abord). Une tuile dont la photo est déjà montrée ailleurs dans le bilan prend
         une autre grande photo du même spot, sinon la même (back.bare) : jamais une case vide. Sous le nom, le sport dont
         c’est la saison (celui que montre la photo quand c’en est un) et le pays, sur une ligne. Le voile ne couvre que la
         bande du nom. Les tuiles ne sont pas des liens (les toucher fait avancer) ; un seul bouton, en bas, ouvre les
         favoris. Les favoris non montrés sont dits en texte simple, avec le même mot que le titre (« meilleure période »). */
      const order=back.next||S.next.map(n=>n.id),list=order.map(id=>S.next.find(n=>n.id===id)).filter(Boolean).map(n=>({...n,spot:spotOf(n.id)})).filter(n=>n.spot),shown=list.slice(0,M.shown(list.length)),m=monthName(S.nextMonth),rest=list.length-shown.length;
      const bare=new Set(back.bare||[]),season=n=>{const s=shows(n.id);return s&&(n.sports||[]).includes(s)?s:n.sport;};
      /* « Janvier 2027 » sur une ligne : le corps des noms longs (12 signes ici, 58 px au plus). */
      const when=cap(m)+(S.nextYear?' '+S.nextYear:'');
      /* Taille des cases : une seule prend toute la zone (environ 44 % de la hauteur de la carte), deux ou trois la moitié
         en hauteur (la première de trois sur toute la largeur), quatre en grille. */
      const tw=k=>shown.length<3||shown.length===3&&!k?1:.5,th=shown.length>1?.22:.44;
      const pic=(n,k)=>{const o=bare.has(n.id)&&other(n.id),p=o||(photo(n.id,960)?meta(n.id):null);return p&&p.src?img(p,tw(k),th,' loading="lazy"'+(o?'':` data-id="${esc(n.id)}"`)):'';};
      return `${PLAIN}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('Et maintenant ?'))}</p>
      <h2 class="oy-big oy-big-l oy-in">${esc(when)}</h2>
      <p class="oy-lead oy-in">${esc(list.length>1?tr('En {0}, {1} de tes favoris sont dans leur meilleure période.',m,list.length):tr('En {0}, un de tes favoris est dans sa meilleure période.',m))}</p>
      <div class="oy-tiles oy-n${shown.length} oy-in">${shown.map((n,k)=>`<div class="oy-tile">${pic(n,k)}<p class="oy-cap">${cut(String(n.spot.name).split(' — ')[0])}<small>${esc([sportName(season(n)),n.spot.country?tr(n.spot.country):''].filter(Boolean).join(' · '))}</small></p></div>`).join('')}</div>
      ${rest>0?`<p class="oy-rest oy-in">${esc(tr(rest>1?'et {0} autres favoris dans leur meilleure période':'et {0} autre favori dans sa meilleure période',nb(rest)))}</p>`:''}
      <button type="button" class="oy-link oy-in" data-oy="favs">${esc(tr('Voir mes favoris'))}${CHEV}</button></div>`;},
    share:S=>{
      const cells=CELLS(S),send=canFiles()?[SHARE,tr('Partager mon année')]:[SAVE,tr('Enregistrer l’image')];
      /* L’aperçu s’ouvre en grand au toucher (le bouton transparent posé dessus, une petite loupe dans son coin le dit) ; son
         texte de remplacement reste lu. */
      return `${PLAIN}<div class="oy-body">
      <p class="oy-eyebrow oy-in">${esc(tr('À garder'))}</p>
      <h2 class="oy-title oy-in">${esc(tr('Ton année en une image'))}</h2>
      <div class="oy-poster oy-in"><div class="oy-poster-wait"><p class="oy-poster-year" translate="no">${S.year}</p><p class="oy-poster-title">${esc(tr('Mon année d’océan'))}</p>
        <dl>${cells.map(([n,l])=>`<div><dt translate="no">${nb(n)}</dt><dd>${esc(l)}</dd></div>`).join('')}</dl></div>
        <img alt="${esc(posterAlt(S))}" width="1080" height="1350" decoding="async" hidden><button type="button" class="oy-zoom" data-oy="zoom" aria-label="${esc(tr('Voir l’image en grand'))}" disabled><span class="oy-loupe" aria-hidden="true">${LOUPE}</span></button></div>
      <p class="oy-sharehint oy-in">${esc(tr('L’image contient seulement ce que tu vois ici.'))}</p>
      <div class="oy-actions oy-in"><button type="button" class="oy-send" data-oy="share">${send[0]}${esc(send[1])}</button><button type="button" class="oy-again" data-oy="again">${esc(tr('Recommencer'))}</button></div></div>`;}
  };

  /* ---------- Entrée dans l’onglet Voyages ---------- */
  /* La photo de la bannière est celle de la couverture (elle s’y agrandit à l’ouverture). wait : l’éclat des photos n’est
     pas encore mesuré, elle reste cachée sur le fond pétrole et arrive en fondu, déjà la bonne. */
  const entryImg=(id,wait)=>photo(id,960)?`<img${wait?' class="oy-wait"':''} data-id="${esc(id)}" src="${esc(photo(id,960))}"${srcset(id)} sizes="(max-width:959px) 100vw, 640px" alt="" loading="lazy" decoding="async">`:'';
  function entryHtml(now){
    const {W,S,list,back}=read(now);
    if(!W.open||!list.length)return '';
    comeBack();
    const ids=poolOf(S),wait=ids.some(id=>!glow.has(id)&&photo(id,480));
    if(wait)gauge(ids).then(()=>{
      const b=document.querySelector('.oy-entry');if(!b)return;
      const R2=read(),c=R2.back.cover,old=b.querySelector(':scope>img');warmUp(R2);
      if(old&&old.dataset.id===c){old.classList.remove('oy-wait');return;}
      const t=document.createElement('template');t.innerHTML=entryImg(c,true);const im=t.content.firstElementChild;
      if(old)old.remove();if(!im)return;
      const ready=()=>im.classList.remove('oy-wait');im.addEventListener('load',ready,{once:true});im.addEventListener('error',ready,{once:true});
      b.prepend(im);if(im.complete)ready();
    }).catch(()=>{document.querySelector('.oy-entry>img.oy-wait')?.classList.remove('oy-wait');});
    else setTimeout(()=>{try{warmUp(read());}catch(_){}},0);
    const id=back.cover,line=[S.total?sessionsTxt(S.total):'',S.places.length>1?tr('{0} spots',nb(S.places.length)):'',S.trips.length?tr(S.trips.length>1?'{0} voyages':'{0} voyage',nb(S.trips.length)):''];
    return `<button type="button" class="oy-entry" data-action="year" data-no-i18n translate="no">${entryImg(id,wait)}
      <span class="oy-entry-tx"><small>${esc(tr('Ton année d’océan'))}</small><b>${S.year}</b><span class="oy-facts">${facts(line)}</span></span>
      <span class="oy-entry-go">${esc(tr('Voir'))}${ARROW}</span></button>`;
  }

  /* Dès que la bannière est là, en priorité basse : Poulpy de la couverture (ses deux tailles), la grande photo de la
     couverture et les photos des deux cartes suivantes, chacune telle que la carte la demandera (mêmes srcset et sizes, la
     même adresse choisie). Gardées en mémoire : une image déjà chargée par la page est servie aussitôt, même sans cache. */
  let warm=[],warmKey='';
  function warmUp(R){
    if(!R||!R.list.length||!R.W.open)return;
    const key=JSON.stringify([R.list.slice(0,3),R.back,innerWidth,innerHeight]);if(key===warmKey)return;warmKey=key;
    const t=document.createElement('template');t.innerHTML=R.list.slice(0,3).map(id=>`<section>${CARD[id](R.S,R.back)}</section>`).join('');
    const pics=[...t.content.querySelectorAll(PICS)].filter(x=>!x.classList.contains('oy-poulpy'));
    warm=[...['fete-320','fete-640'].map(f=>({src:`assets/poulpy/adulte/${f}.webp`})),...pics.map(x=>({src:x.getAttribute('src'),srcset:x.getAttribute('srcset'),sizes:x.getAttribute('sizes')}))].filter(x=>x.src).map(x=>{
      const im=new Image();try{im.fetchPriority='low';}catch(_){}im.decoding='async';if(x.sizes)im.sizes=x.sizes;if(x.srcset)im.srcset=x.srcset;im.src=x.src;return im;});
  }

  /* ---------- Le lecteur ---------- */
  let dlg=null,state=null;
  /* La carte où l’on était à la dernière fermeture : rouvert dans le quart d’heure, le bilan reprend là. En mémoire
     seulement, rien n’est écrit. */
  const RESUME=15*60*1000;let left=null;
  /* Sortie vers une fiche, un voyage ou les favoris : au retour sur la liste des voyages (le Retour de la fiche, celui du
     voyage ou « Mes voyages »), le bilan se rouvre seul sur la même carte. Toute autre navigation l’oublie. */
  let away=null;
  const navAt=()=>{try{const n=window.OceanNavigation?.index?.();return Number.isInteger(n)?n:null;}catch(_){return null;}};
  const leave=kind=>{away={kind,idx:navAt(),at:Date.now()};};
  function comeBack(){
    if(!away)return;
    const a=away,n=navAt();away=null;
    /* Retour arrière : l’entrée d’avant la sortie. « Mes voyages » depuis le voyage : la liste est dessinée avant que
       l’entrée suivante soit écrite (navigation.js), on est encore sur celle du voyage. */
    if(Date.now()-a.at<RESUME&&(a.idx===null||n===a.idx||a.kind==='trip'&&n===a.idx+1))setTimeout(()=>{if(!dlg||!dlg.open)open();},0);
  }
  /* Les chiffres comptent au moment où ils entrent (même décalage que leur apparition), jamais avant ; une seule boucle
     par chiffre, même si l’on quitte la carte et qu’on y revient aussitôt. Tout est posé avant 0,9 s.
     Au retour en arrière (posed), la carte a déjà été vue : la valeur est écrite d’emblée. */
  function countUp(card,posed){
    card.querySelectorAll('[data-count]').forEach((el,k)=>{
      const to=+el.dataset.count,run=(el._oy=(el._oy||0)+1);
      if(posed||still()||!to){el.textContent=nb(to);return;}
      const wait=180+k*70,dur=Math.min(460,280+to*10);let t0=null;
      const tick=now=>{if(el._oy!==run)return;if(t0===null)t0=now+wait;const q=Math.max(0,Math.min(1,(now-t0)/dur)),e=1-Math.pow(1-q,3);el.textContent=nb(Math.round(to*e));if(q<1&&state&&card.classList.contains('on'))requestAnimationFrame(tick);else el.textContent=nb(to);};
      el.textContent=nb(0);requestAnimationFrame(tick);
    });
  }
  /* Le nom de chaque carte est son surtitre (le titre sur la couverture) : c’est aussi là que va le focus. */
  const head=c=>c.dataset.card==='cover'?c.querySelector('h2'):c.querySelector('.oy-eyebrow');
  /* Où une carte se trouve à l’écran en ce moment (glissement en cours, doigt posé) : décalage en px, épaisseur de son voile. */
  const pose=c=>{const cs=getComputedStyle(c);let x=0;try{if(cs.transform&&cs.transform!=='none')x=new DOMMatrixReadOnly(cs.transform).m41;}catch(_){}return {x:x+(parseFloat(cs.translate)||0),d:+getComputedStyle(c,'::after').opacity||0};};
  const DRAGGED=['--from','--wfrom','--wdim','--dim','--dur','translate','transition'];
  const clean=c=>DRAGGED.forEach(p=>c.style.removeProperty(p));
  /* La carte figée dessous (hold, voir show) : masquée quand la carte quittée a fini son glissement, au plus tard 0,7 s après. */
  let holdT=0;
  const release=()=>{clearTimeout(holdT);dlg?.querySelectorAll('.oy-hold').forEach(h=>{h.classList.remove('oy-hold');h.style.removeProperty('transform');clean(h);});};
  /* drag : la carte a été amenée au doigt ; elle finit son chemin avec la même courbe, dans le temps qui reste. */
  function show(i,dir=1,drag){
    if(!state)return;
    const n=state.list.length;i=Math.max(0,Math.min(n-1,i));
    const cards=[...dlg.querySelectorAll('.oy-card')],same=i===state.i&&cards[i].classList.contains('on'),fresh=!cards[i].classList.contains('drag');
    /* La carte qu’on quitte reste dessous le temps que la nouvelle glisse par-dessus, recule et s’assombrit, puis s’efface. */
    const old=same?null:cards.find(c=>c.classList.contains('on')),first=state.i===-1,moving=!same&&!first&&!still();
    /* Tapotage rapide, geste au doigt : chaque carte repart d’où elle est à l’écran, jamais de sa place de départ. La carte
       quittée en plein glissement continue son chemin sous un voile qui s’épaissit ; une carte rappelée revient de là où
       elle était. Celles d’avant (déjà quittées) restent figées dessous, sous leur voile, tant que la carte quittée n’a pas
       fini d’arriver (elle ne couvre pas encore tout l’écran : jamais de liseré pétrole) ; elles sont masquées à la fin du
       glissement de celle-ci (hold). */
    const seen=c=>c===old||c.classList.contains('was')||c.classList.contains('drag')||c.classList.contains('oy-hold');
    const at=new Map(moving?cards.filter(seen).map(c=>[c,pose(c)]):[]);
    const open=!!old&&at.has(old)&&Math.abs(at.get(old).x)>.5;
    state.i=i;
    cards.forEach((c,k)=>{
      const on=k===i,isOld=moving&&c===old,keep=moving&&open&&!on&&!isOld&&(c.classList.contains('was')||c.classList.contains('oy-hold'))&&at.has(c);
      if(!same)clean(c);
      c.classList.remove('oy-hold');c.style.removeProperty('transform');
      if(keep){const p=at.get(c);c.classList.add('oy-hold');c.style.transform=`translate3d(${p.x.toFixed(1)}px,0,0)`;c.style.setProperty('--dim',p.d.toFixed(3));clearTimeout(holdT);holdT=setTimeout(release,700);}
      c.classList.toggle('on',on);c.classList.toggle('first',on&&first);c.classList.remove('drag','oy-settle');
      if(on){c.classList.remove('was');c.classList.toggle('back',dir<0);const p=at.get(c);if(p){c.style.setProperty('--from',p.x.toFixed(1)+'px');c.style.setProperty('--wdim',p.d.toFixed(3));}}
      else if(isOld){c.classList.add('was');c.classList.toggle('back',dir<0);const p=at.get(c);c.style.setProperty('--wfrom',p.x.toFixed(1)+'px');c.style.setProperty('--wdim',p.d.toFixed(3));}
      else c.classList.remove('was','back');
      if(drag&&(on||isOld))c.style.setProperty('--dur',drag.dur+'ms');
      c.setAttribute('aria-hidden',on?'false':'true');c.inert=!on;
    });
    /* Au bout du parcours le bouton reste là et garde le focus : il est seulement annoncé comme inactif. */
    dlg.querySelector('.oy-prev').setAttribute('aria-disabled',i===0?'true':'false');dlg.querySelector('.oy-next').setAttribute('aria-disabled',i===n-1?'true':'false');
    dlg.querySelector('.oy-stage').dataset.card=state.list[i];
    if(same)return;
    ready(cards[i],cards[i+1],fresh);
    state.shownAt=performance.now();
    countUp(cards[i],dir<0);
    /* Le focus ne se perd pas : s’il était dans la carte qu’on quitte ou nulle part, il va au clavier sur « Carte suivante »,
       sinon (doigt, lecteur d’écran) sur le surtitre de la nouvelle carte. L’annonce dit alors seulement où l’on est ;
       sinon elle ajoute le surtitre. Jamais trois fois la même chose. */
    const f=document.activeElement,kbd=dlg.classList.contains('oy-kbd'),lost=!f||f===document.body||f===dlg||!dlg.contains(f)||!!f.closest('.oy-card:not(.on)');
    const h=head(cards[i]),toHead=lost&&!kbd&&!!h;
    if(lost&&!first)(toHead?h:dlg.querySelector('.oy-next')).focus({preventScroll:true});
    dlg.querySelector('.oy-live').textContent=tr('Carte {0} sur {1}',i+1,n)+(toHead||first?'':', '+(h?h.textContent.trim():''));
  }
  /* Photos des cartes : celles de la carte qui suit sont chargées et décodées dès que la carte en cours s’affiche (elles
     quittent loading="lazy"). fresh : la carte arrive (elle n’était pas déjà amenée au doigt). */
  const PICS='.oy-bg img,.oy-mosaic img,.oy-tile img,.oy-c-trips li img,img.oy-poulpy';
  function ready(cur,next,fresh=true){
    if(next)for(const im of next.querySelectorAll(PICS)){if(im.loading==='lazy')im.loading='eager';if(!im.complete&&!im._oyDec){im._oyDec=1;try{im.decode().catch(()=>{});}catch(_){}}}
    if(cur)arrive(cur,fresh);
  }
  const drawn=im=>im.complete&&im.naturalWidth>0;
  /* À l’arrivée d’une carte (posée par un toucher, ou amenée au doigt), jamais pendant qu’elle est à l’écran :
     - carte des chiffres : si ni ses grandes photos ni leurs vignettes ne sont là, elle prend la mise en page des chiffres
       seuls (solo), plutôt qu’un aplat sous les chiffres ;
     - une grande photo encore en route : sa vignette en mémoire, floutée (stand), en attendant ; la photo, cachée, entre
       ensuite en fondu de 200 ms par-dessus, sa dérive partant de là (annee.css). Jamais d’aplat vide. Poulpy : caché, il se
       pose (oy-perch) une fois arrivé, jamais dessiné par bandes. La couverture pendant l’envol : fly s’en charge. */
  function arrive(card,fresh){
    if(fresh&&card.dataset.card==='numbers'){
      const pics=[...card.querySelectorAll('.oy-bg img,.oy-mosaic img')],body=card.querySelector(':scope>.oy-body');
      if(body&&pics.length)body.classList.toggle('oy-solo',pics.some(im=>!drawn(im)&&!kept.has(im.dataset.id)));
    }
    const flying=dlg.classList.contains('flying'),soft=!still();
    for(const im of card.querySelectorAll(PICS)){
      if(im.loading==='lazy')im.loading='eager';
      if(im.complete||im._oyWait||im.classList.contains('oy-fly'))continue;
      const poulpy=im.classList.contains('oy-poulpy');
      if(flying&&!poulpy&&card.classList.contains('first'))continue;
      im._oyWait=1;const ph=poulpy?null:stand(im);
      if(soft)im.classList.add('oy-late');
      const lit=e=>{im._oyWait=0;if(soft){im.classList.add('oy-lit');im.classList.remove('oy-late');}
        /* Photo introuvable : l’attente floutée reste, plutôt qu’une case vide. */
        if(ph&&e.type==='load')setTimeout(()=>ph.remove(),soft?260:0);};
      im.addEventListener('load',lit,{once:true});im.addEventListener('error',lit,{once:true});
    }
  }
  /* L’attente d’une grande photo : sa vignette (déjà mesurée par gauge, en mémoire), dessinée petit dans un canvas à la
     place exacte de la photo, avec le même cadrage ; floutée (16 px) et agrandie de 12 % (les bords flous ne se voient pas),
     sous la photo (annee.css, oy-stand). Rien n’est rechargé, même sans cache. */
  function stand(im){
    const src=kept.get(im.dataset.id),box=im.parentNode,w=im.offsetWidth,h=im.offsetHeight;
    if(!src||!src.naturalWidth||!box||!w||!h)return null;
    const ph=document.createElement('div'),cv=document.createElement('canvas'),cw=Math.max(16,Math.round(w/3)),ch=Math.max(16,Math.round(h/3));
    ph.className='oy-stand';ph.setAttribute('aria-hidden','true');ph.style.left=im.offsetLeft+'px';ph.style.top=im.offsetTop+'px';ph.style.width=w+'px';ph.style.height=h+'px';
    cv.width=cw;cv.height=ch;
    try{const op=String(getComputedStyle(im).objectPosition||'50% 50%').split(' ').map(v=>v.endsWith('%')?parseFloat(v)/100:.5),k=Math.max(cw/src.naturalWidth,ch/src.naturalHeight),dw=src.naturalWidth*k,dh=src.naturalHeight*k;
      cv.getContext('2d').drawImage(src,(cw-dw)*op[0],(ch-dh)*(op[1]??.5),dw,dh);}catch(_){return null;}
    ph.appendChild(cv);box.appendChild(ph);return ph;
  }
  const EXITS=['spot','trip','favs','alltrips'];
  /* Fermeture : vers la bannière (homeward) ou la carte qui descend et s’efface (oy-shut), puis la fermeture du dialogue ;
     tout de suite en mouvement réduit. after : ce qui suit (ouvrir une fiche, un voyage), une fois le bilan fermé et le
     focus rendu. */
  let closing=0,afterClose=null;
  function shut(){
    clearTimeout(closing);closing=0;
    if(dlg){dlg.classList.remove('closing','oy-shrink');if(dlg.open)try{dlg.close();}catch(_){}}
    const f=afterClose;afterClose=null;if(f)try{f();}catch(_){}
  }
  function close(after){
    if(after)afterClose=after;
    if(!dlg||!dlg.open){shut();return;}
    if(closing)return;
    if(still()){shut();return;}
    /* Depuis la couverture (sa photo est celle de la bannière), la bannière à l’écran, sans partir vers une autre page :
       l’envol à l’envers (homeward). */
    if(!afterClose&&banner()&&homeward()){closing=setTimeout(shut,1000);return;}
    /* Depuis toute autre carte, ou la bannière hors de l’écran : pas d’envol. La carte descend d’environ 40 px (depuis là où
       le doigt l’a laissée) et s’efface en 180 ms, le voile avec elle (oy-shut, sur tout le dialogue) : la bannière n’est
       jamais couverte, jamais une plaque pétrole vide sur la liste. */
    const s=dlg.querySelector('.oy-stage');
    if(s&&typeof s.animate==='function')s.animate([{transform:'translateY(0px)'},{transform:'translateY(40px)'}],{duration:180,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards',composite:'add'});
    dlg.classList.add('closing');closing=setTimeout(shut,260);
  }
  /* La bannière de l’onglet Voyages, si elle est visible à l’écran (derrière le bilan). */
  const banner=()=>{const e=document.querySelector('.oy-entry');if(!e)return null;const B=e.getBoundingClientRect();return B.width>=40&&B.height>=40&&B.bottom>0&&B.top<innerHeight&&B.right>0&&B.left<innerWidth?B:null;};
  /* Une copie de la photo de la bannière, sans rien recharger ni attendre : la même image (même currentSrc, déjà chargée
     par la page : servie aussitôt, même sans cache), sinon une copie en canvas. */
  function twin(im){
    const c=document.createElement('img');c.alt='';c.decoding='sync';c.src=im.currentSrc||im.src;if(c.complete&&c.naturalWidth)return c;
    try{const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;cv.getContext('2d').drawImage(im,0,0);return cv;}catch(_){return null;}
  }
  /* L’envol à l’envers, depuis la couverture. Un clone de la bannière (.oy-entry : même image, même cadrage, ses textes) se
     pose sur la photo de la carte, à sa taille et à sa place du moment (le doigt a peut-être descendu la carte), pixel pour
     pixel, voile du haut compris.
     - Les 100 premières ms, rien ne bouge : le clone apparaît en fondu sur la photo (identique à elle, on ne le voit pas
       venir) et le contenu de la carte (textes, Poulpy, barre, croix) s’efface (annee.css, oy-shrink).
     - Puis il rejoint la bannière : déplacement, échelle et découpe (haut et bas : la bande gardée est exactement le
       cadrage de la bannière) en 340 ms, une seule courbe ; la photo contre-déformée image par image (jamais étirée), le
       voile du haut de la carte cède la place à celui de la bannière. La carte (sa feuille) s’efface en 90 ms quand il part,
       le fond avec le vol.
     - « 2026 » et « Voir » reviennent en fondu dans les 120 dernières ms, à leur taille (jamais étirés).
     - Posé, le clone a les pixels de la bannière : le bilan se ferme dans la même image (il part avec le dialogue), sans
       fondu. */
  function homeward(){
    if(!state||state.list[state.i]!=='cover')return false;
    const f=launch(state),s=dlg.querySelector('.oy-stage'),v=dlg.querySelector('.oy-veil'),card=dlg.querySelector('.oy-card.on'),box=card&&card.querySelector(':scope>.oy-bg'),real=box&&box.querySelector('img:not(.oy-fly)');
    if(!f||!s||!real||typeof s.animate!=='function')return false;
    const pic=twin(f.el);if(!pic)return false;
    const G=box.getBoundingClientRect(),body=card.querySelector(':scope>.oy-body'),Bd=body&&body.getBoundingClientRect();if(!G.width||!G.height)return false;
    /* Ce qu’on voit de la photo : la case, jusqu’au bord de la feuille ; l’image telle qu’elle est dessinée (cadrage,
       dérive), celle de l’envol d’ouverture si elle est encore là (la grande photo en route). */
    real.style.animationPlayState='paused';
    const F0={x:G.left,y:G.top,w:G.width,h:Math.max(8,(Bd&&Bd.width?Math.min(G.bottom,Bd.top):G.bottom)-G.top)},hold=box.querySelector('.oy-fly');
    let P0;
    if(hold){const H=hold.getBoundingClientRect();P0={x:H.left,y:H.top,w:H.width,h:H.height};}
    else{const RR=real.getBoundingClientRect(),lw=real.offsetWidth||G.width,lh=real.offsetHeight||G.height,q=RR.width/lw,op=String(getComputedStyle(real).objectPosition||'50% 50%').split(' ').map(x=>x.endsWith('%')?parseFloat(x)/100:.5),c0=Math.max(lw/f.iw,lh/f.ih);
      P0={x:RR.left+(lw-f.iw*c0)*op[0]*q,y:RR.top+(lh-f.ih*c0)*(op[1]??.5)*q,w:f.iw*c0*q,h:f.ih*c0*q};}
    const r0=(parseFloat(getComputedStyle(s).borderTopLeftRadius)||0)*(G.width/(box.offsetWidth||G.width)),B=f.B;
    const home=document.createElement('div');home.className='oy-home';home.setAttribute('aria-hidden','true');
    home.style.left=B.x+'px';home.style.top=B.y+'px';home.style.width=B.w+'px';home.style.height=B.h+'px';
    pic.className='oy-home-pic';pic.style.width=f.P.w+'px';pic.style.height=f.P.h+'px';
    const shade=document.createElement('i'),tint=document.createElement('i'),face=document.createElement('div');
    shade.className='oy-home-shade';shade.style.height=(G.height/F0.h*100).toFixed(2)+'%';tint.className='oy-home-tint';
    face.classList.add('oy-entry','oy-ghost','oy-face');face.style.width=B.w+'px';face.style.height=B.h+'px';
    for(const n of f.el.parentNode.children)if(n!==f.el&&n.tagName!=='IMG')face.appendChild(n.cloneNode(true));
    home.append(pic,shade,tint,face);dlg.appendChild(home);
    const lerp=(a,b,e)=>a+(b-a)*e,mix=(A,Z,e)=>({x:lerp(A.x,Z.x,e),y:lerp(A.y,Z.y,e),w:lerp(A.w,Z.w,e),h:lerp(A.h,Z.h,e)}),px=x=>x.toFixed(2)+'px';
    const outer=[],inner=[],up=[],N=24;
    for(let i=0;i<=N;i++){
      const t=i/N,r=mix(F0,B,t),P=mix(P0,f.P,t),sx=r.w/B.w,sy=r.h/B.h,rad=lerp(r0,f.r,t);
      outer.push({offset:t,transform:`translate(${px(r.x-B.x)},${px(r.y-B.y)}) scale(${sx.toFixed(5)},${sy.toFixed(5)})`,borderRadius:`${px(rad/sx)} / ${px(rad/sy)}`});
      inner.push({offset:t,transform:`translate(${px((P.x-r.x)/sx)},${px((P.y-r.y)/sy)}) scale(${(P.w/sx/f.P.w).toFixed(5)},${(P.h/sy/f.P.h).toFixed(5)})`});
      up.push({offset:t,transform:`scale(${(1/sx).toFixed(5)},${(1/sy).toFixed(5)})`});
    }
    const HOLD=100,FLY=340,o={duration:FLY,delay:HOLD,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'};
    dlg.classList.add('oy-shrink');
    home.animate([{opacity:0},{opacity:1}],{duration:HOLD,easing:'linear',fill:'backwards'});
    const a=home.animate(outer,o);pic.animate(inner,o);face.animate(up,o);
    shade.animate([{opacity:1},{opacity:0}],o);tint.animate([{opacity:0},{opacity:1}],o);
    face.animate([{opacity:0},{opacity:0,offset:(FLY-120)/FLY},{opacity:1}],{duration:FLY,delay:HOLD,easing:'linear',fill:'both'});
    s.animate([{opacity:1},{opacity:0}],{duration:90,delay:HOLD,easing:'linear',fill:'both'});
    if(v)v.animate([{opacity:getComputedStyle(v).opacity},{opacity:0}],{duration:FLY,delay:HOLD,easing:'linear',fill:'both'});
    a.finished.then(shut,shut);
    return true;
  }
  /* L’image à partager, en grand (toucher l’aperçu) ; le même toucher, ou Échap, la referme. */
  const zoomed=()=>!!dlg&&!!dlg.querySelector('.oy-view:not([hidden])');
  function zoom(on){
    const v=dlg.querySelector('.oy-view');if(!v||!state)return;
    if(on){if(!state.url)return;v.querySelector('img').src=state.url;v.hidden=false;v.querySelector('button').focus({preventScroll:true});}
    else{v.hidden=true;dlg.querySelector('.oy-zoom')?.focus({preventScroll:true});}
  }
  /* Grands titres qui passent à la ligne : interlignage ouvert. Feuilles qui débordent (petit écran, police agrandie) :
     elles défilent au doigt ; les autres laissent le geste au bilan (glisser vers le bas ferme). */
  function measure(){
    if(!dlg||!dlg.open)return;
    dlg.querySelectorAll('.oy-big').forEach(h=>{h.classList.remove('oy-wrap');if(h.offsetHeight>(parseFloat(getComputedStyle(h).fontSize)||1)*1.3)h.classList.add('oy-wrap');});
    /* Nom coupé (tuile sur une ligne, voyage sur deux) : au dernier mot entier qui tient, sans la ponctuation de fin
       (, ; : · –) ni l’espace avant « … » : « avec toute la bande… », jamais « bande,… ». */
    dlg.querySelectorAll('b[data-full]').forEach(b=>{
      const full=b.dataset.full,over=()=>b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1;b.textContent=full;if(!over())return;
      const w=full.split(' ');while(w.length>1){w.pop();b.textContent=w.join(' ').replace(/[\s,;:·–—-]+$/,'')+'…';if(!over())return;}
      let t=full;while(t.length>1&&over()){t=t.slice(0,-1);b.textContent=t.replace(/[\s,;:·–—-]+$/,'')+'…';}
    });
    dlg.querySelectorAll('.oy-body').forEach(b=>b.classList.toggle('oy-scroll',b.scrollHeight>b.clientHeight+1));
  }
  window.addEventListener('resize',measure);
  /* ---------- Le geste ----------
     La carte suit le doigt : la suivante (ou la précédente) entre par le bord, celle qu’on quitte recule et s’assombrit,
     comme pendant le glissement normal. Lâchée au-delà de 40 px, ou d’un geste vif, elle finit son chemin avec la même
     courbe ; sinon tout revient en place. Vers le bas, la scène descend avec le doigt et le bilan se ferme, comme une story.
     En mouvement réduit le geste marche, sans rien suivre. */
  let g=null,settling=0;
  /* Voile de la carte quittée : 0,5 au plus, 0,3 sur la carte jaune (au-delà, le jaune sous le pétrole vire à l’olive). */
  const dimMax=c=>c&&c.dataset.card==='sport'?.3:.5;
  const EASE='cubic-bezier(.22,.8,.3,1)';
  function follow(){
    const cards=[...dlg.querySelectorAll('.oy-card')],cur=cards[state.i],dir=g.dx<0?1:-1,nx=cards[state.i+dir];
    cards.forEach(c=>{if(c!==nx&&c.classList.contains('drag')){c.classList.remove('drag','back');clean(c);}});
    if(!nx){cur.style.translate=(g.dx*.22).toFixed(1)+'px';cur.style.removeProperty('--dim');return;}
    const p=Math.min(1,Math.abs(g.dx)/g.w);
    if(!nx.classList.contains('drag'))arrive(nx,true);
    nx.classList.add('drag');nx.classList.toggle('back',dir<0);
    nx.style.translate=(dir>0?g.w+g.dx:g.dx-g.w).toFixed(1)+'px';
    cur.style.translate=(g.dx*.16).toFixed(1)+'px';cur.style.setProperty('--dim',(dimMax(cur)*p).toFixed(3));
  }
  /* Tirer vers le bas : la scène suit le doigt et rapetisse un peu, le fond s’éclaircit et laisse voir l’app derrière. Le
     contenu de la carte reste lisible pendant la tirée (v11 : l’effacer laissait tirer une dalle pétrole vide sur la
     bannière) ; lâchée sous 90 px, la carte revient telle quelle. Au-delà, la fermeture s’en charge : envol vers la
     bannière depuis la couverture, sinon la carte descend et s’efface (close), jamais un texte de la carte sur la liste. */
  function drop(){const s=dlg.querySelector('.oy-stage'),d=Math.max(0,g.dy),p=Math.min(1,d/g.h);s.style.translate='0 '+d.toFixed(1)+'px';s.style.scale=(1-p*.1).toFixed(4);dlg.classList.add('oy-pull');dlg.style.setProperty('--veil',Math.max(.25,1-p*2.2).toFixed(3));}
  function settle(){
    const tok=++settling,s=dlg.querySelector('.oy-stage'),cards=[...dlg.querySelectorAll('.oy-card')],cur=cards[state.i],moved=cards.filter(c=>c.classList.contains('drag'));
    const done=()=>{if(tok!==settling||!dlg||!state)return;/* Seulement ce que le doigt a posé : une carte encore en train d’arriver garde ses repères (--from), sans saut. */
      [cur,...moved].forEach(c=>{c.classList.remove('oy-settle');if(!c.classList.contains('was'))['transition','translate','--dim'].forEach(p=>c.style.removeProperty(p));});moved.forEach(c=>{if(!c.classList.contains('on'))c.classList.remove('drag','back');});['transition','translate','scale'].forEach(p=>s.style.removeProperty(p));dlg.classList.remove('oy-pull');dlg.style.removeProperty('--veil');};
    if(still()){done();return;}
    const T=['translate','scale'].map(p=>p+' .3s '+EASE).join();
    [s,cur,...moved].forEach(c=>{c.style.transition=T;});cur.classList.add('oy-settle');dlg.classList.add('oy-veil-back');
    cur.style.translate='0px';cur.style.setProperty('--dim','0');s.style.translate='0px';s.style.scale='1';dlg.style.setProperty('--veil','1');setTimeout(()=>dlg?.classList.remove('oy-veil-back'),320);
    moved.forEach(c=>{c.style.translate=(c.classList.contains('back')?-1:1)*cur.clientWidth+'px';});
    setTimeout(done,320);
  }

  /* ---------- Ouverture : la photo de la bannière devient celle de la couverture ----------
     launch : où est la photo de la bannière à l’écran (cadre, image entière, arrondi), si elle est visible et chargée, et
     si c’est bien la photo de la couverture. fly : la photo de la couverture part de là et grandit jusqu’à sa place en
     350 ms ; son cadre change de forme (translate + scale) et l’image, posée dessus en entier, est contre-déformée image
     par image : elle n’est jamais étirée. Cette image est celle de la bannière elle-même, déjà chargée et décodée (twin :
     même adresse, servie aussitôt, sinon une copie en canvas) : rien n’est rechargé, l’envol n’est jamais sauté, jamais
     un cadre vide. La feuille crème est accrochée sous la photo tout du long (même largeur, même bord) :
     jamais de bande pétrole entre les deux. Transform et opacity seulement (plus l’arrondi du cadre). */
  let opened=0;
  function launch(R){
    const e=document.querySelector('.oy-entry'),im=e&&e.querySelector(':scope>img');
    if(!im||!im.complete||!im.naturalWidth||im.classList.contains('oy-wait')||im.dataset.id!==R.back.cover)return null;
    const B=e.getBoundingClientRect();if(B.bottom<=0||B.top>=innerHeight||B.width<40||B.height<40)return null;
    const cs=getComputedStyle(im),pos=String(cs.objectPosition||'50% 50%').split(' ').map(v=>v.endsWith('%')?parseFloat(v)/100:.5);
    const iw=im.naturalWidth,ih=im.naturalHeight,s=Math.max(B.width/iw,B.height/ih),pw=iw*s,ph=ih*s;
    let k=1;try{if(cs.transform&&cs.transform!=='none')k=new DOMMatrixReadOnly(cs.transform).a||1;}catch(_){}
    const cx=B.left+B.width/2,cy=B.top+B.height/2,x=B.left+(B.width-pw)*pos[0],y=B.top+(B.height-ph)*(pos[1]??.5);
    return {B:{x:B.left,y:B.top,w:B.width,h:B.height},P:{x:cx+(x-cx)*k,y:cy+(y-cy)*k,w:pw*k,h:ph*k},el:im,iw,ih,r:parseFloat(getComputedStyle(e).borderTopLeftRadius)||0};
  }
  function fly(f){
    const box=dlg.querySelector('.oy-card.on .oy-bg'),real=box&&box.querySelector('img');
    if(!real||typeof box.animate!=='function'||!f.img){dlg.classList.remove('flying');return;}
    const G=box.getBoundingClientRect(),F={x:G.left,y:G.top,w:G.width,h:G.height},Rf=parseFloat(getComputedStyle(box).borderTopLeftRadius)||0;
    /* À l’arrivée, l’image est exactement celle de la carte : recadrée comme elle (object-position), agrandie de 3 % autour
       du centre de la case (début de sa dérive). */
    const op=String(getComputedStyle(real).objectPosition||'50% 50%').split(' ').map(v=>v.endsWith('%')?parseFloat(v)/100:.5);
    const s0=Math.max(F.w/f.iw,F.h/f.ih),IW=f.iw*s0,IH=f.ih*s0,cx=F.x+F.w/2,cy=F.y+F.h/2,K=1.03;
    const PF={w:IW*K,h:IH*K,x:cx+(F.x+(F.w-IW)*op[0]-cx)*K,y:cy+(F.y+(F.h-IH)*(op[1]??.5)-cy)*K};
    const im=f.img;im.className='oy-fly';im.style.width=PF.w+'px';im.style.height=PF.h+'px';box.appendChild(im);
    /* La grande photo de la couverture pas encore décodée (réseau lent) : cachée sous l’image de l’envol, sa dérive en
       attente (annee.css, oy-late) ; voir land. */
    const late=!(real.complete&&real.naturalWidth);let got=!late;
    if(late){real.classList.add('oy-late');const ok=()=>{got=true;swap();};real.addEventListener('load',ok,{once:true});}
    /* Le « 2026 » et le « Voir » de la bannière partent avec la photo et s’effacent en 60 ms, dès la première image de
       l’ouverture, dans la même image que le voile (une copie, posée sur la photo à la taille de la bannière) : rien ne
       disparaît d’une image à l’autre. Fondu en courbe (le quart de l’opacité à mi-chemin) : jamais « 2026 » lisible sur
       la photo qui grandit. */
    const e0=document.querySelector('.oy-entry'),ghost=e0?document.createElement('div'):null;
    if(ghost){ghost.classList.add('oy-entry','oy-ghost');ghost.setAttribute('aria-hidden','true');for(const n of e0.children)if(n.tagName!=='IMG')ghost.appendChild(n.cloneNode(true));ghost.style.width=f.B.w+'px';ghost.style.height=f.B.h+'px';box.appendChild(ghost);}
    /* La feuille : son bord haut suit le bas de la photo (posé dessous au départ, chevauchant de 34 px à l’arrivée), sa
       largeur celle de la photo (échelle égale sur les deux axes : le texte n’est jamais déformé). Opaque dès sa première
       image, jamais en fondu : elle sort de dessous la photo (déroulée vers le bas en 105 ms, quand ses textes ne sont pas
       encore entrés), pendant que le voile pétrole couvre déjà la liste. */
    const body=box.parentNode.querySelector(':scope>.oy-body'),Bd=body&&body.getBoundingClientRect(),ov=Bd?F.y+F.h-Bd.top:0,sheet=[],gh=[];
    const lerp=(a,b,e)=>a+(b-a)*e,mix=(A,Z,e)=>({x:lerp(A.x,Z.x,e),y:lerp(A.y,Z.y,e),w:lerp(A.w,Z.w,e),h:lerp(A.h,Z.h,e)}),px=v=>v.toFixed(2)+'px';
    const outer=[],inner=[],N=20;
    for(let i=0;i<=N;i++){
      const t=i/N,e=1-Math.pow(1-t,3),r=mix(f.B,F,e),P=mix(f.P,PF,e),sx=r.w/F.w,sy=r.h/F.h,rad=lerp(f.r,Rf,e),u=1-Math.pow(1-Math.min(1,t/.3),2),k=r.w/(Bd?Bd.width:1);
      outer.push({offset:t,transform:`translate(${px(r.x-F.x)},${px(r.y-F.y)}) scale(${sx.toFixed(5)},${sy.toFixed(5)})`,borderRadius:`${px(rad/sx)} / ${px(rad/sy)}`});
      inner.push({offset:t,transform:`translate(${px((P.x-r.x)/sx)},${px((P.y-r.y)/sy)}) scale(${(P.w/sx/PF.w).toFixed(5)},${(P.h/sy/PF.h).toFixed(5)})`});
      if(Bd)sheet.push({offset:t,transform:`translate(${px(r.x-Bd.left)},${px(r.y+r.h-ov*e-Bd.top)}) scale(${k.toFixed(5)},${(k*Math.max(.001,u)).toFixed(5)})`});
      if(ghost)gh.push({offset:t,opacity:(Math.max(0,1-t*350/60)**2).toFixed(3),transform:`scale(${(1/sx).toFixed(5)},${(1/sy).toFixed(5)})`});
    }
    const o={duration:350,easing:'linear',fill:'backwards'},a=box.animate(outer,o);im.animate(inner,o);if(Bd)body.animate(sheet,o);
    if(ghost)ghost.animate(gh,{duration:350,easing:'linear',fill:'forwards'}).finished.then(()=>ghost.remove(),()=>ghost.remove());
    /* À l’arrivée : la grande photo déjà là, l’image de l’envol s’en va (identique, à la même place). Sinon elle reste,
       figée à sa place finale, sous la grande photo, qui entre par-dessus en fondu de 200 ms une fois décodée (sa dérive
       part alors de 3 %, comme l’image de l’envol) ; l’image de l’envol s’en va ensuite. */
    let landed=false;
    function swap(){
      if(!landed||!im.parentNode)return;
      if(!late){im.remove();return;}
      if(!got)return;
      real.classList.add('oy-lit');real.classList.remove('oy-late');setTimeout(()=>im.remove(),260);
    }
    const land=()=>{landed=true;dlg?.classList.remove('flying');if(late&&im.parentNode){im.style.transform=`translate(${px(PF.x-F.x)},${px(PF.y-F.y)})`;box.insertBefore(im,real);}swap();};
    a.finished.then(land,land);
  }

  /* Ouvrir : tout de suite. L’envol prend l’image de la bannière elle-même (twin), sans attente : jamais sauté faute
     d’avoir décodé à temps (v10 : sur réseau lent, il l’était toujours). Deux touchers n’ouvrent qu’une fois (le dialogue
     est déjà ouvert). */
  function open(now){
    if(dlg&&dlg.open&&!closing)return true;
    const R=read(now);if(!R.list.length)return false;
    /* Fermé sur la dernière carte, le bilan a été vu en entier : il repart du début. */
    const at=left&&left.key===R.list.join()&&Date.now()-left.at<RESUME&&R.list.indexOf(left.card)<R.list.length-1?R.list.indexOf(left.card):0;
    const from=!still()&&at<=0?launch(R):null;
    if(from)from.img=twin(from.el);
    build(R,at,from&&from.img?from:null);
    return true;
  }
  /* La barre de progression et la croix sont dessinées dans chaque carte (aria-hidden) : elles glissent avec elle, toujours
     de la couleur de sa carte, jamais un mélange des deux pendant le glissement. Le vrai bouton Fermer, transparent, est
     posé au-dessus, à la même place. */
  const chrome=(list,k)=>`<div class="oy-chrome" aria-hidden="true"><div class="oy-bars">${list.map((_,j)=>`<i class="${j<k?'done':j===k?'cur':''}"><b></b></i>`).join('')}</div><span class="oy-x">${X}</span></div>`;
  function build(R,at,from){
    if(!dlg){
      dlg=document.createElement('dialog');dlg.className='oy';dlg.setAttribute('data-no-i18n','');dlg.setAttribute('translate','no');
      document.body.appendChild(dlg);
      dlg.addEventListener('close',()=>{
        clearTimeout(closing);closing=0;dlg.classList.remove('closing');
        if(state?.url)URL.revokeObjectURL(state.url);
        /* L’image écrite pour la feuille de partage de l’iPhone ne reste pas sur l’appareil. */
        if(state?.file)try{window.Capacitor?.Plugins?.Filesystem?.deleteFile({path:state.file,directory:'CACHE'})?.catch?.(()=>{});}catch(_){}
        if(state&&state.i>=0)left={card:state.list[state.i],key:state.list.join(),at:Date.now()};
        state=null;g=null;dlg.innerHTML='';document.documentElement.classList.remove('oy-open');
      });
      /* Échap : referme d’abord l’image en grand, puis le bilan, avec le même fondu. */
      dlg.addEventListener('cancel',e=>{e.preventDefault();if(zoomed())zoom(false);else close();});
      /* Les boutons ronds se montrent au clavier, jamais au doigt : Safari et Chrome n’appliquent pas toujours la même règle à
         :focus-visible quand le focus est donné par le script, alors c’est le dernier geste qui décide. */
      dlg.addEventListener('pointerdown',()=>dlg.classList.remove('oy-kbd'),true);
      dlg.addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey)dlg.classList.add('oy-kbd');},true);
      dlg.addEventListener('keydown',e=>{if(!state||closing||zoomed())return;if(e.key==='ArrowRight'){e.preventDefault();show(state.i+1,1);}if(e.key==='ArrowLeft'){e.preventDefault();show(state.i-1,-1);}});
      dlg.addEventListener('pointerdown',e=>{
        /* Un geste déjà engagé continue ; un toucher resté sans suite (pointerup perdu) ne bloque jamais le suivant. */
        if(!state||closing||g&&g.mode||!e.isPrimary||e.button>0||zoomed())return;
        const s=dlg.querySelector('.oy-stage');if(!s||!s.contains(e.target))return;
        g={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),mode:null,dx:0,dy:0,w:s.clientWidth,h:s.clientHeight};
      });
      dlg.addEventListener('pointermove',e=>{
        if(!g||e.pointerId!==g.id||!state)return;
        const dx=e.clientX-g.x,dy=e.clientY-g.y;
        if(!g.mode){
          if(Math.abs(dx)<8&&Math.abs(dy)<8)return;
          g.mode=Math.abs(dx)>Math.abs(dy)?'x':dy>0?'y':'';
          /* Vers le haut, rien ; vers le bas sur une feuille qui défile et n’est pas en haut, c’est la feuille qui défile. */
          const body=e.target.closest?.('.oy-body.oy-scroll');
          if(!g.mode||g.mode==='y'&&body&&body.scrollTop>0){g=null;return;}
          ++settling;state.swiped=Date.now();
          try{dlg.querySelector('.oy-stage').setPointerCapture(e.pointerId);}catch(_){}
        }
        g.dx=dx;g.dy=dy;
        if(still())return;
        if(g.mode==='x')follow();else drop();
      });
      const end=e=>{
        if(!g||e.pointerId!==g.id)return;
        const G=g;g=null;if(!G.mode||!state)return;
        /* Le clic qui suit un geste ne change pas de carte une seconde fois. */
        state.swiped=Date.now();
        const v=(G.mode==='x'?Math.abs(G.dx):G.dy)/Math.max(1,performance.now()-G.t),cancel=e.type==='pointercancel';
        if(G.mode==='x'){
          const dir=G.dx<0?1:-1,to=state.i+dir,ok=!cancel&&to>=0&&to<state.list.length&&(Math.abs(G.dx)>40||Math.abs(G.dx)>12&&v>.35);
          if(ok)show(to,dir,{dur:Math.max(180,Math.round(430*(1-Math.min(1,Math.abs(G.dx)/G.w))))});else settle();
        }else if(!cancel&&(G.dy>90||G.dy>24&&v>.5))close();
        else settle();
      };
      dlg.addEventListener('pointerup',end);dlg.addEventListener('pointercancel',end);
      dlg.addEventListener('click',e=>{
        if(!state||closing)return;
        if(e.target===dlg||e.target.classList.contains('oy-veil')){close();return;}
        const b=e.target.closest('[data-oy]');
        /* Le clic qui suit un geste tombe sur la scène (capture du pointeur) : il est ignoré ; un bouton touché ensuite répond. */
        if(!b&&Date.now()-(state.swiped||0)<350)return;
        /* Toucher la carte elle-même : le tiers gauche revient en arrière, le reste avance (comme une story).
           Une tuile (un favori, un voyage, photo et texte compris) fait toujours avancer, où qu’on la touche : toucher une
           photo fait avancer (décision 1) ; le tiers gauche ne fait reculer qu’en dehors des tuiles (le glissé vers la
           droite, lui, recule toujours). Sur la première carte il n’y a pas d’arrière : tout toucher avance, les mots
           « Touche pour continuer » compris. Jamais sur l’image à partager : on la touche pour la regarder. */
        if(!b){
          if(e.target.closest('a,button,input,.oy-poster'))return;
          const r=dlg.querySelector('.oy-stage').getBoundingClientRect();
          if(e.clientX<r.left||e.clientX>r.right)return;
          if(e.target.closest('.oy-tile,.oy-c-trips li'))show(state.i+1,1);
          else if(state.i>0&&e.clientX-r.left<r.width*.3)show(state.i-1,-1);else show(state.i+1,1);
          return;
        }
        const a=b.dataset.oy;
        /* Un toucher d’avance (on tapote pour passer les cartes) ne fait pas sortir du bilan : pendant la demi-seconde où une
           carte arrive, ses lignes et ses tuiles (voyage, fiche, favoris) ne répondent pas au doigt. Le clavier n’attend pas. */
        if(e.detail>0&&EXITS.includes(a)&&performance.now()-(state.shownAt||0)<500)return;
        if(a==='close')close();
        if(a==='prev')show(state.i-1,-1);
        if(a==='next')show(state.i+1,1);
        if(a==='again')show(0,-1);
        if(a==='zoom')zoom(true);
        if(a==='unzoom')zoom(false);
        /* Fiche, voyage, favoris : au retour, le bilan se rouvre sur cette carte (comeBack). */
        if(a==='spot'){const id=b.dataset.id;leave('spot');close(()=>{try{openSpot(id);}catch(_){}});}
        if(a==='trip'){const id=b.dataset.id;leave('trip');close(()=>{try{window.OceanTrips.openTrip(id);}catch(_){}});}
        if(a==='favs'){leave('favs');close(()=>{try{openFavorites();}catch(_){}});}
        /* Les autres voyages sont dans la liste, juste sous la bannière : on y va. */
        if(a==='alltrips')close(()=>{const t=document.querySelector('#tripContent .tv .ui-title');if(!t)return;t.setAttribute('tabindex','-1');t.scrollIntoView({block:'start',behavior:still()?'auto':'smooth'});t.focus({preventScroll:true});});
        if(a==='share')share(b);
      });
      dlg.addEventListener('animationend',e=>{
        if(e.target===dlg){if(e.animationName==='oy-shut')shut();return;}
        /* L’ouverture est finie quand la barre du haut de la première carte est arrivée. */
        if(e.animationName==='oy-top-in'){dlg.classList.remove('opening');return;}
        const c=e.target;if(e.pseudoElement||!c.classList?.contains('oy-card'))return;
        if(c.classList.contains('was')){c.classList.remove('was','back');clean(c);release();}
        else if(c.classList.contains('on'))['--from','--wdim','--dur'].forEach(p=>c.style.removeProperty(p));
      });
    }
    clearTimeout(closing);closing=0;afterClose=null;dlg.classList.remove('closing','oy-shrink');
    dlg.classList.toggle('oy-kbd',lastKbd);
    state={...R,i:-1};
    dlg.setAttribute('aria-label',tr('Ton année d’océan {0}',R.S.year));
    /* Les deux boutons de navigation précèdent les cartes : après « Carte suivante », la lecture continue dans la carte. */
    dlg.innerHTML=`<div class="oy-veil"></div><button type="button" class="oy-prev" data-oy="prev" aria-label="${esc(tr('Carte précédente'))}">${ARROW}</button><button type="button" class="oy-next" data-oy="next" aria-label="${esc(tr('Carte suivante'))}">${ARROW}</button>
      <div class="oy-stage">
      <div class="oy-top"><button type="button" class="oy-close" data-oy="close" aria-label="${esc(tr('Fermer'))}">${X}</button></div>
      <div class="oy-cards">${R.list.map((id,k)=>`<section class="oy-card oy-c-${id}" data-card="${id}" role="group">${chrome(R.list,k)}${CARD[id](R.S,R.back)}</section>`).join('')}</div>
      <p class="oy-live" aria-live="polite"></p></div>
      <div class="oy-view" hidden><button type="button" data-oy="unzoom" aria-label="${esc(tr('Fermer l’image'))}"><img alt=""></button></div>`;
    /* Chaque carte porte le nom de son surtitre (aria-labelledby) : court, et dit une seule fois. */
    dlg.querySelectorAll('.oy-card').forEach(c=>{const h=head(c);if(!h)return;h.id='oy-h-'+c.dataset.card;h.tabIndex=-1;c.setAttribute('aria-labelledby',h.id);});
    document.documentElement.classList.add('oy-open');
    /* Ouverture (rien en mouvement réduit) : le fond pétrole vient en 120 ms ; la photo de la bannière elle-même (twin,
       déjà décodée) grandit jusqu’à sa place sur la couverture (fly), la feuille collée sous elle, sans bande pétrole
       entre les deux ; la barre suit. Sans bannière visible (réouverture sur une autre carte), la photo apparaît en fondu. */
    dlg.classList.toggle('opening',!still());dlg.classList.toggle('flying',!!from);dlg.classList.toggle('oy-plain',!from);
    /* Filet de sécurité : l’ouverture se termine d’elle-même (oy-top-in, fin de l’envol) ; sinon au bout de 1,6 s. */
    clearTimeout(opened);opened=setTimeout(()=>{dlg?.classList.remove('opening','flying');},1600);
    if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');
    show(Math.max(0,at));
    if(from)fly(from);
    /* Focus de départ : au clavier « Carte suivante » (visible) ; au doigt et au lecteur d’écran, le surtitre de la carte. */
    const card=dlg.querySelectorAll('.oy-card')[state.i];
    (lastKbd?dlg.querySelector('.oy-next'):head(card)||dlg.querySelector('.oy-next')).focus({preventScroll:true});
    measure();try{document.fonts?.ready?.then(measure);}catch(_){}
    /* L’aperçu de la dernière carte est l’image elle-même : ce qu’on voit est ce qu’on envoie. Elle n’est dessinée qu’une
       fois arrivées (et décodées) les photos des trois premières cartes : sur réseau lent, elle ne leur prend pas le débit
       (8 s au plus d’attente). */
    const mine=state,first=[...dlg.querySelectorAll('.oy-card')].slice(Math.max(0,at),Math.max(0,at)+3).flatMap(c=>[...c.querySelectorAll(PICS)]);
    Promise.race([Promise.all(first.map(im=>{if(im.loading==='lazy')im.loading='eager';return (im.complete?Promise.resolve():new Promise(r=>{im.addEventListener('load',r,{once:true});im.addEventListener('error',r,{once:true});})).then(()=>im.decode?.().catch(()=>{}));})),new Promise(r=>setTimeout(r,8000))]).then(()=>state===mine?poster(R):null).then(blob=>{
      if(!blob||state!==mine)return;
      const img=dlg.querySelector('.oy-poster img');if(!img)return;
      mine.url=URL.createObjectURL(blob);
      img.onload=()=>{img.parentNode.classList.add('ready');img.previousElementSibling?.setAttribute('aria-hidden','true');const z=dlg.querySelector('.oy-zoom');if(z)z.disabled=false;};
      if(blob.alt)img.alt=blob.alt;img.hidden=false;img.src=mine.url;
    }).catch(()=>{});
    return true;
  }

  /* ---------- Image à partager (1080 × 1350) ----------
     Même dessin que les cartes : la photo en haut, sans agrandissement (elle reste nette), la feuille crème en bas, Poulpy sur le bord.
     La photo quitte l’app : son auteur et sa licence sont écrits dessus.
     Préparée dès l’ouverture : elle sert d’aperçu, et au toucher de « Partager » la feuille de partage part tout de suite (iOS exige un geste récent). */
  let posterJob=null,posterKey='';
  const load=src=>new Promise((res,rej)=>{const im=new Image();im.decoding='async';im.onload=()=>res(im);im.onerror=rej;im.src=src;});
  const sheet=(c,x,y,w,h,r)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fill();};
  const font=(weight,px,family)=>weight+' '+px+'px '+family;
  /* Texte coupé sur l’image : jamais de ponctuation ni d’espace avant « … » (même règle que l’écran). */
  const fit=(c,t,max)=>{t=String(t);if(c.measureText(t).width<=max)return t;while(t.length>1&&c.measureText(t+'…').width>max)t=t.slice(0,-1);return t.replace(/[\s,;:·–—-]+$/,'')+'…';};
  /* Coupe un texte en lignes, aux espaces ; au-delà du nombre de lignes voulu, le reste va sur la dernière (à resserrer ou couper ensuite). */
  const wrap=(c,t,max,lines)=>{const out=[''];for(const w of String(t).split(/\s+/)){const k=out.length-1,next=out[k]?out[k]+' '+w:w;if(!out[k]||c.measureText(next).width<=max||out.length>=lines)out[k]=next;else out.push(w);}return out;};
  /* Coupe équilibrée d’un nom en n lignes au plus (aux espaces) : la coupe dont la plus longue ligne est la plus courte,
     sans jamais finir une ligne par un petit mot (« de », « la », « du », « of »…). null : rien ne tient dans la largeur. */
  const WEAK=/^(de|la|le|les|du|des|d’|d'|l’|l'|à|au|aux|et|en|sur|un|une|of|the|a|an|and|at|on|in|del|el|los|las|y|al)$/i;
  function balance(c,t,max,n){
    const w=String(t).split(/\s+/).filter(Boolean),W=x=>c.measureText(x).width;
    if(W(w.join(' '))<=max)return [w.join(' ')];
    let best=null,score=Infinity;
    const cuts=(from,left,acc)=>{
      if(left===1){const ls=[...acc,w.slice(from).join(' ')];if(ls.some(x=>W(x)>max))return;if(ls.slice(0,-1).some(x=>WEAK.test(x.split(' ').pop())))return;const m=Math.max(...ls.map(W));if(m<score){score=m;best=ls;}return;}
      for(let i=from+1;i<=w.length-left+1;i++)cuts(i,left-1,[...acc,w.slice(from,i).join(' ')]);
    };
    for(let k=2;k<=n&&!best;k++)if(w.length>=k)cuts(0,k,[]);
    return best;
  }
  /* Repère de lieu : une goutte renversée, dessinée (pas de fichier à charger). */
  const pin=(c,x,y,s)=>{c.beginPath();c.arc(x+s/2,y+s*.4,s*.36,Math.PI*.85,Math.PI*.15);c.lineTo(x+s/2,y+s);c.closePath();c.fill();};
  function poster(R){
    const key=JSON.stringify([R.S.year,CELLS(R.S),posterFacts(R.S),R.back.share,window.OB_I18N?.lang,document.documentElement.dataset.act]);
    if(posterJob&&key===posterKey)return posterJob;
    posterKey=key;
    posterJob=(async()=>{
      const S=R.S,W=1080,H=1350,L=76,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
      const css=getComputedStyle(document.body),v=n=>css.getPropertyValue(n).trim();
      const main=v('--t-main'),deep=v('--t-deep')||main,acc=v('--t-acc'),cream=v('--t-cream'),ink=v('--t-ink'),ink2=v('--t-ink2'),rule=v('--t-line'),on=v('--t-on-main'),scrim=v('--t-scrim');
      const IMPACT=v('--impact'),BODY=v('--body');
      try{await Promise.all([document.fonts.load(font(800,200,IMPACT)),document.fonts.load(font(600,40,BODY)),document.fonts.load(font(800,40,BODY))]);}catch(_){}
      const get=src=>src?load(src).catch(()=>null):Promise.resolve(null);
      const [im,mascot]=await Promise.all([get(photo(R.back.share,960)),get('assets/poulpy/adulte/fete-640.webp')]);
      /* Bas de l’image : jusqu’à trois mentions, chacune sous sa petite légende, calées sur les trois colonnes des chiffres :
         le sport, le spot, puis le mois le plus actif (ou les jours à l’eau). Le spot tient dans sa colonne sur une ligne,
         sinon deux, sinon deux en corps réduit ; sinon sans le pays entre parenthèses, jusqu’à trois lignes : la rangée garde
         ses trois colonnes. Seulement s’il n’y tient toujours pas, il prend aussi la troisième colonne (la troisième mention
         s’efface) et n’est coupé qu’au-delà. La feuille crème monte d’autant : la photo cède la place, le texte n’est jamais serré. */
      /* Une seule grille : trois colonnes égales de L à E (E = 1040, le bord droit du bandeau, des mentions et du pied), aux
         x = X(0), X(1), X(2). Le bandeau des chiffres et la rangée Sport / Spot / Mois s’y alignent tous deux, chaque case
         calée à gauche sur sa colonne : chaque chiffre part du même x que la légende dessous, deux écarts égaux, comme sur
         la carte des chiffres (v11 : plus de troisième chiffre calé à droite). Le titre reste calé à gauche. */
      const E=W-40,[sport,spot]=posterFacts(S),more=busiest(S),col=(E-L)/3,X=k=>L+k*col,spotX=X(sport?1:0),spotTX=spotX+54;
      const short=spot?bare(spot,S.topSpot&&S.topSpot.country):'';
      const spaced=(f,ls,t)=>{c.font=f;try{c.letterSpacing=ls;}catch(_){}const w=c.measureText(t).width;try{c.letterSpacing='0px';}catch(_){}return w;};
      /* Le spot dans sa colonne (jusqu’à 24 px de la mention de droite), en une ligne, sinon deux lignes équilibrées (corps 38
         puis 32). S’il n’y tient pas, il prend aussi la place de la mention de droite (span) et le mois le plus actif passe
         sous le sport ; là, deux lignes, sinon trois en corps 30. */
      const tryFit=(t,w,steps)=>{for(const [px,n] of steps){c.font=font(700,px,BODY);const ls=balance(c,t,w,n);if(ls)return {px,ls};}return null;};
      const ONE=[[38,1],[38,2],[32,2]],TWO=[[38,1],[38,2],[32,2],[30,3]];
      let spotPx=38,spotLines=[],span=false,thirdX=more?X((sport?1:0)+(spot?1:0)):null,stack=false;
      if(spot){
        let r=thirdX!==null&&thirdX>spotTX?tryFit(spot,thirdX-24-spotTX,ONE)||tryFit(short,thirdX-24-spotTX,ONE):null;
        if(!r){
          span=true;const w=E-spotTX;
          r=tryFit(spot,w,TWO.slice(0,3))||tryFit(short,w,TWO)||{px:30,ls:(c.font=font(700,30,BODY),wrap(c,short,w,3))};r.ls=r.ls.map(t=>fit(c,t,w));
          /* Le mois ne disparaît pas : il passe sous le sport. (Sans sport noté de l’année, le spot prend toute la largeur et
             le mois n’a plus de place : il n’est pas écrit, et le texte de remplacement ne le dit pas.) */
          if(more){if(sport){thirdX=L;stack=true;}else thirdX=null;}
        }
        spotPx=r.px;spotLines=r.ls;
      }
      if(thirdX!==null&&thirdX>=E)thirdX=null;
      /* Hauteur du bas de l’image : la dernière ligne reste au-dessus de l’adresse du site, en pied (marge basse de 72 px, 30 px
         au moins entre les deux). Mois sous le sport : sa légende 62 px sous la valeur du sport, sa valeur 50 px plus bas. */
      const STACK=112,extra=Math.max(spot?(spotLines.length-1)*(spotPx+8):0,stack?STACK:0),TOP=spot||sport||thirdX!==null?Math.round(508-extra):600;
      c.fillStyle=deep;c.fillRect(0,0,W,H);
      if(im){const ph=TOP+64,k=Math.max(W/im.naturalWidth,ph/im.naturalHeight),w=im.naturalWidth*k,h=im.naturalHeight*k;c.drawImage(im,(W-w)/2,(ph-h)/2,w,h);}
      c.fillStyle=cream;sheet(c,0,TOP,W,H-TOP+120,64);
      if(mascot){
        /* Ombre de contact sous Poulpy, comme sur la couverture : il est posé sur la feuille, pas collé. */
        const mx=W-22-340,my=TOP-128,MS=340,g=c.createRadialGradient(0,0,0,0,0,150);g.addColorStop(0,scrim);g.addColorStop(1,'transparent');
        c.save();c.translate(mx+MS/2,my+MS*.937);c.scale(MS/380,.2*MS/380);c.globalAlpha=.26;c.fillStyle=g;c.beginPath();c.arc(0,0,150,0,Math.PI*2);c.fill();c.restore();
        c.drawImage(mascot,mx,my,MS,MS);
      }
      c.textBaseline='alphabetic';
      c.fillStyle=acc;sheet(c,L,TOP+66,56,10,5);
      c.fillStyle=main;c.font=font(800,32,BODY);try{c.letterSpacing='5px';}catch(_){}c.fillText(BRAND.toUpperCase(),L+76,TOP+83);try{c.letterSpacing='0px';}catch(_){}
      c.font=font(800,250,IMPACT);c.fillText(String(S.year),L-6,TOP+290);
      {const title=tr('Mon année d’océan').toUpperCase();let px=92;c.font=font(800,px,IMPACT);while(px>56&&c.measureText(title).width>W-2*L){px-=4;c.font=font(800,px,IMPACT);}c.fillText(title,L,TOP+382);}
      /* Les trois chiffres en jaune sur un bandeau pétrole, comme sur la carte des chiffres : un trophée, pas une fiche. Le
         bandeau va de 40 à E (1040) ; dedans, chaque chiffre et sa légende sur sa colonne de la grille (X(0), X(1), X(2)),
         calés à gauche. */
      const cells=CELLS(S),cellX=i=>X(i);
      c.fillStyle=deep;sheet(c,L-36,TOP+412,E-(L-36),196,28);
      cells.forEach(([n,l],i)=>{const x=cellX(i);c.fillStyle=acc;c.font=font(800,120,IMPACT);c.fillText(nb(n),x,TOP+526);c.fillStyle=on;c.font=font(800,34,IMPACT);try{c.letterSpacing='2px';}catch(_){}c.fillText(fit(c,l.toUpperCase(),col-14),x,TOP+578);try{c.letterSpacing='0px';}catch(_){}});
      const CAP=TOP+662,VAL=TOP+712;
      const legend=(t,x,w,y)=>{c.fillStyle=ink2;c.font=font(800,23,BODY);try{c.letterSpacing='3px';}catch(_){}c.fillText(fit(c,t.toUpperCase(),w),x,y);try{c.letterSpacing='0px';}catch(_){}};
      if(sport){
        /* Le picto du sport, en vecteurs (net à toute taille). */
        const w=(spot||thirdX!==null?col-24:E-L);legend(tr('Sport de l’année'),L,w,CAP);
        const x=drawPicto(c,S.sports[0].id,L-4,VAL-48,64,main,acc)?L+70:L;
        c.fillStyle=ink;c.font=font(700,38,BODY);c.fillText(fit(c,sport,L+w-x),x,VAL);
      }
      if(spotLines.length){
        legend(tr('Spot de l’année'),spotX,(thirdX!==null&&!stack?thirdX-24-spotX:E-spotX),CAP);
        c.fillStyle=main;pin(c,spotX+6,VAL-36,40);c.fillStyle=cream;c.beginPath();c.arc(spotX+26,VAL-20,6,0,Math.PI*2);c.fill();
        c.fillStyle=ink;c.font=font(700,spotPx,BODY);spotLines.forEach((t,i)=>c.fillText(t,spotTX,VAL+i*(spotPx+8)));
      }
      if(thirdX!==null){
        /* Un petit calendrier dessiné, à la hauteur du repère de lieu, puis la valeur. Sous le sport (stack) : même dessin, une
           rangée plus bas, dans la colonne du sport. */
        const x=thirdX,V=stack?VAL+STACK:VAL,w=stack?col-24:E-x;legend(more.cap,x,w,V-50);
        c.fillStyle=main;sheet(c,x+4,V-29,36,34,7);c.fillStyle=cream;c.fillRect(x+9,V-17,26,17);c.fillStyle=main;c.fillRect(x+12,V-35,4,10);c.fillRect(x+28,V-35,4,10);
        c.fillStyle=ink;c.font=font(700,38,BODY);c.fillText(fit(c,more.val,w-54),x+54,V);
      }
      /* En pied, l’adresse du site à gauche ; à droite, le crédit de la photo, court (auteur · licence), sur la feuille :
         jamais sur le sujet de la photo. */
      c.fillStyle=ink2;c.font=font(600,26,BODY);try{c.letterSpacing='1px';}catch(_){}c.fillText(SITE,L,H-72);const siteW=c.measureText(SITE).width;try{c.letterSpacing='0px';}catch(_){}
      const m=im?meta(R.back.share):null,author=m&&m.author?String(m.author).replace(/https?:\S+/g,'').replace(/\s+from\s+.+$/i,'').replace(/,\s*user:.*$/i,'').replace(/\s*\([^)]*\)/g,'').replace(/\s+/g,' ').trim():'';
      /* La photo n’est pas celle du spot de l’année (trop terne : celle de la couverture, annee-model.js) : le crédit nomme
         son lieu, pour qu’on ne la prenne pas pour le spot écrit dessous. */
      const sp=im&&R.back.share&&R.back.share!==(S.topSpot&&S.topSpot.id)?spotOf(R.back.share):null,where=sp?bare(String(sp.name).split(' — ')[0],sp.country):'';
      const said=[author,author&&m.license].filter(Boolean).join(' · '),credit=where?(said?tr('Photo ({0}) : {1}',where,said):tr('Photo : {0}',where)):said?tr('Photo : {0}',said):'';
      if(credit){c.save();c.font=font(600,22,BODY);c.textAlign='right';c.fillStyle=ink2;const line=fit(c,credit,E-L-siteW-48);c.fillText(line,E,H-72);c.restore();}
      const alt=posterAlt(S,thirdX!==null);
      return new Promise(res=>cv.toBlob(b=>{if(b)b.alt=alt;res(b);},'image/jpeg',.92));
    })();
    posterJob.catch(()=>{posterJob=null;});
    return posterJob;
  }
  const say=m=>{try{toast(m);}catch(_){}};
  const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(blob);});
  async function share(btn){
    if(!state)return;
    const mine=state,year=state.S.year,name='ocean-buddy-'+year+'.jpg',text=tr('Mon année d’océan {0}',year)+' · '+SITE;
    btn.disabled=true;
    try{
      const blob=await poster(state);if(!blob)throw Error('image');
      const Cap=window.Capacitor,P=Cap?.Plugins;
      if(Cap?.isNativePlatform?.()&&P?.Share&&P?.Filesystem){
        const f=await P.Filesystem.writeFile({path:name,data:await b64(blob),directory:'CACHE'});mine.file=name;
        await P.Share.share({title:BRAND,text,files:[f.uri],dialogTitle:tr('Partager mon année')});
      }else{
        const file=typeof File==='function'?new File([blob],name,{type:'image/jpeg'}):null;
        if(file&&navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file],title:BRAND,text});
        else{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);say(tr('Image enregistrée.'));}
      }
    }catch(err){if(err?.name!=='AbortError')say(tr('Partage impossible sur cet appareil.'));}
    btn.disabled=false;
  }
  window.OceanYear={read,entryHtml,open,close,poster:()=>state?poster(state):null};
})();
