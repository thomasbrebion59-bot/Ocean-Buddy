// Photos des retours : vérification du type RÉEL (octets de tête) et retrait des métadonnées (EXIF, position GPS, XMP,
// commentaires) avant tout stockage. Une photo garde sinon l'endroit exact et l'appareil : un spot « secret » ou le
// domicile de quelqu'un se retrouverait public. Fonctions PURES sur des Uint8Array, sans dépendance.
// JPEG : segments APP1 à APP15 et COM retirés, tout ce qui suit le premier EOI coupé (MPF, Motion Photos, blocs de fin). PNG : blocs tEXt, zTXt, iTXt, eXIf, tIME retirés.
// WebP : blocs EXIF et XMP retirés, drapeaux VP8X remis à zéro, taille RIFF recalculée.

export const TYPES_PHOTO = ["image/jpeg", "image/png", "image/webp"];

/** Type réel d'après les premiers octets ; null si ce n'est pas une image acceptée. */
export function typeReel(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((x, i) => b[i] === x)) return "image/png";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "image/webp";
  return null;
}
function ascii(b, at, n) {
  let s = "";
  for (let i = at; i < at + n && i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
}
function concat(parts) {
  const n = parts.reduce((s, p) => s + p.length, 0), out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function jpeg(b) {
  const parts = [b.subarray(0, 2)];
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) return null;
    let m = b[i + 1];
    while (m === 0xff && i + 2 < b.length) { i++; m = b[i + 1]; } // octets de remplissage
    if (m === undefined) return null;
    if (m === 0xd9) { parts.push(b.subarray(i, i + 2)); return concat(parts); }
    if ((m >= 0xd0 && m <= 0xd7) || m === 0x01) { parts.push(b.subarray(i, i + 2)); i += 2; continue; }
    if (i + 4 > b.length) return null;
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) return null;
    if (m === 0xda) {
      // Données compressées d'un balayage : jusqu'au prochain vrai marqueur (FF00 = octet échappé, FFD0 à FFD7 = RST,
      // FFFF = remplissage). Ensuite on reprend la lecture des segments : un JPEG progressif enchaîne plusieurs balayages.
      // Tout ce qui suit le premier EOI (images MPF, vidéo des Motion Photos, blocs de fin avec leur EXIF/GPS) est coupé.
      let j = i + 2 + len;
      while (j < b.length) {
        if (b[j] !== 0xff) { j++; continue; }
        const n = b[j + 1];
        if (n === 0x00 || (n >= 0xd0 && n <= 0xd7) || n === 0xff) { j += n === 0xff ? 1 : 2; continue; }
        break;
      }
      parts.push(b.subarray(i, j));
      if (j >= b.length) { parts.push(new Uint8Array([0xff, 0xd9])); return concat(parts); } // EOI absent : on le pose
      i = j;
      continue;
    }
    const garder = !((m >= 0xe1 && m <= 0xef) || m === 0xfe);
    if (garder) parts.push(b.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return null;
}

const PNG_RETIRES = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
function png(b) {
  const parts = [b.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= b.length) {
    const len = ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
    const type = ascii(b, i + 4, 4);
    const fin = i + 12 + len;
    if (fin > b.length) return null;
    if (!PNG_RETIRES.has(type)) parts.push(b.subarray(i, fin));
    i = fin;
    if (type === "IEND") return concat(parts);
  }
  return null;
}

function webp(b) {
  const parts = [];
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const len = b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | ((b[i + 7] << 24) >>> 0);
    const fin = i + 8 + len + (len % 2);
    if (i + 8 + len > b.length) return null;
    if (type !== "EXIF" && type !== "XMP ") {
      const chunk = b.slice(i, Math.min(fin, b.length));
      if (type === "VP8X") chunk[8] &= ~0x0c; // drapeaux EXIF (0x08) et XMP (0x04)
      parts.push(chunk);
    }
    i = fin;
  }
  if (!parts.length) return null;
  const corps = concat(parts);
  const taille = corps.length + 4;
  const tete = new Uint8Array(12);
  tete.set(b.subarray(0, 4), 0);
  tete[4] = taille & 0xff; tete[5] = (taille >> 8) & 0xff; tete[6] = (taille >> 16) & 0xff; tete[7] = (taille >>> 24) & 0xff;
  tete.set(b.subarray(8, 12), 8);
  return concat([tete, corps]);
}

/** Vérifie que les octets sont bien du type annoncé et retire les métadonnées.
 *  { ok: true, octets } ou { ok: false, raison: "type" | "image" }. */
export function nettoyerImage(octets, typeAnnonce) {
  const b = octets instanceof Uint8Array ? octets : new Uint8Array(octets);
  const t = typeReel(b);
  if (!t || t !== typeAnnonce) return { ok: false, raison: "type" };
  const propre = t === "image/jpeg" ? jpeg(b) : t === "image/png" ? png(b) : webp(b);
  if (!propre || propre.length < 16) return { ok: false, raison: "image" };
  return { ok: true, octets: propre };
}
