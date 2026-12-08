// Zone floue d'un spot secret et distances (TRIBU-CONTRAT.md § B.2). Fonctions PURES, sans base ni réseau, testées seules
// (tests/pepites-zone.test.mjs).
//
// La zone est calculée UNE fois, à la création du secret, puis rangée en base et jamais recalculée :
//   1. trois nombres u1, u2, u3 dans [0, 1[ sont tirés de HMAC(HASH_KEY, "zone|<id>") : ils dépendent du secret,
//      jamais de l'heure ni de la requête. Relire cent fois la même zone n'apprend rien : il n'y a rien à moyenner ;
//   2. rayon r = 3000 + round(u1 × 2000) mètres (3 à 5 km) ;
//   3. le vrai point est déplacé de d = u2 × (r − 800) mètres dans la direction θ = u3 × 360° ;
//   4. le centre obtenu est arrondi à une grille de 0,01° (l'arrondi le déplace de 786 m au plus).
// Donc le vrai point est toujours DANS le cercle (d + 786 < r), mais jamais au centre (sauf hasard d'un tirage nul,
// et même alors l'arrondi à la grille l'en écarte).

export const RAYON_MIN = 3000;
export const RAYON_MAX = 5000;
export const MARGE_M = 800;
export const GRILLE = 0.01;
export const RAYON_TERRE_M = 6_371_008.8;

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

/** Distance en mètres entre deux points (formule de haversine, sphère moyenne). */
export function distanceM(lat1, lon1, lat2, lon2) {
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Distance au spot arrondie au kilomètre, au moins 1 (seule donnée de lieu d'une pépite publique). */
export function distanceKmArrondie(lat1, lon1, lat2, lon2) {
  return Math.max(1, Math.round(distanceM(lat1, lon1, lat2, lon2) / 1000));
}

/** Longitude ramenée dans [-180, 180[. */
export function normaliserLon(lon) {
  const x = ((((lon + 180) % 360) + 360) % 360) - 180;
  return Object.is(x, -0) ? 0 : x;
}

/** Point atteint en partant de (lat, lon) sur `d` mètres dans la direction `theta` (radians, depuis le nord). */
export function destination(lat, lon, d, theta) {
  const delta = d / RAYON_TERRE_M, p1 = rad(lat), l1 = rad(lon);
  const p2 = Math.asin(Math.min(1, Math.max(-1, Math.sin(p1) * Math.cos(delta) + Math.cos(p1) * Math.sin(delta) * Math.cos(theta))));
  const l2 = l1 + Math.atan2(Math.sin(theta) * Math.sin(delta) * Math.cos(p1), Math.cos(delta) - Math.sin(p1) * Math.sin(p2));
  return { lat: deg(p2), lon: normaliserLon(deg(l2)) };
}

const surGrille = (x) => Number((Math.round(x / GRILLE) * GRILLE).toFixed(2));

/** Trois nombres dans [0, 1[ tirés de 12 octets (4 octets chacun). */
export function tirages(octets) {
  if (!octets || octets.length < 12) throw new Error("tirages : 12 octets au moins");
  const u = [];
  for (let i = 0; i < 3; i++) {
    const n = ((octets[4 * i] << 24) >>> 0) + (octets[4 * i + 1] << 16) + (octets[4 * i + 2] << 8) + octets[4 * i + 3];
    u.push(n / 2 ** 32);
  }
  return u;
}

/** Zone floue d'un point, à partir de trois tirages [u1, u2, u3]. Renvoie { lat, lon, rayon } (centre sur la grille). */
export function zoneFloue(lat, lon, [u1, u2, u3]) {
  const rayon = RAYON_MIN + Math.round(u1 * (RAYON_MAX - RAYON_MIN));
  const d = u2 * (rayon - MARGE_M);
  const c = destination(lat, lon, d, u3 * 2 * Math.PI);
  let zl = surGrille(c.lat);
  if (zl > 90) zl = 90;
  if (zl < -90) zl = -90;
  let zo = surGrille(c.lon);
  if (zo >= 180) zo = -180;
  return { lat: zl, lon: zo, rayon };
}

/** HMAC-SHA256(cle, "zone|<id>") : 32 octets, propres à ce secret et à la clé du serveur. */
export async function octetsZone(cle, id) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(cle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`zone|${id}`)));
}

/** Zone d'un secret : déterministe pour (clé, id), indépendante de l'heure. */
export async function zoneDuSecret(cle, id, lat, lon) {
  return zoneFloue(lat, lon, tirages(await octetsZone(cle, id)));
}
