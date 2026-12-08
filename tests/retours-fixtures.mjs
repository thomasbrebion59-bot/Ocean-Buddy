/* Images d'essai des retours (octets fabriqués à la main, métadonnées factices) : tests seulement. */
export const bytes = (...p) => new Uint8Array(p.flatMap((x) => (typeof x === 'string' ? [...x].map((c) => c.charCodeAt(0)) : x)));
function seg(marker, payload) { const n = payload.length + 2; return [0xff, marker, n >> 8, n & 0xff, ...payload]; }
export const txt = (s) => [...s].map((c) => c.charCodeAt(0));
export function jpegAvecExif() {
  return bytes([0xff, 0xd8], seg(0xe0, txt('JFIF\0\x01\x01\0\0\x01\0\x01\0\0')), seg(0xe1, txt('Exif\0\0GPS 43.66 -1.44 iPhone')), seg(0xfe, txt('commentaire')),
    seg(0xdb, new Array(20).fill(1)), seg(0xda, [1, 2, 3, 4, 5, 6]), [9, 9, 9, 9, 9, 9, 9, 9], [0xff, 0xd9]);
}
export function chunk(type, data) { const n = data.length; return [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255, ...txt(type), ...data, 0, 0, 0, 0]; }
export function pngAvecTexte() {
  return bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], chunk('IHDR', new Array(13).fill(0)), chunk('tEXt', txt('Author\0Lea')), chunk('eXIf', txt('GPS')),
    chunk('IDAT', [1, 2, 3, 4]), chunk('IEND', []));
}
function le32(n) { return [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]; }
function riff(type, data) { const d = [...txt(type), ...le32(data.length), ...data]; return data.length % 2 ? [...d, 0] : d; }
export function webpAvecExif() {
  const corps = [...txt('WEBP'), ...riff('VP8X', [0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ...riff('VP8 ', [1, 2, 3, 4, 5, 6, 7, 8]), ...riff('EXIF', txt('GPS 43.6')), ...riff('XMP ', txt('<x/>'))];
  return bytes(txt('RIFF'), le32(corps.length), corps);
}
