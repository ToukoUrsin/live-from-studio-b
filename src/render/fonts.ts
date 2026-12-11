// Fonts ship with the game (OFL, via @fontsource): no network at run time.
import limelight from '@fontsource/limelight/files/limelight-latin-400-normal.woff2?url';
import poiret from '@fontsource/poiret-one/files/poiret-one-latin-400-normal.woff2?url';
import courier from '@fontsource/courier-prime/files/courier-prime-latin-400-normal.woff2?url';
import courierB from '@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff2?url';
export async function loadFonts(): Promise<void> {
  const faces = [new FontFace('Limelight', `url(${limelight})`), new FontFace('Poiret One', `url(${poiret})`), new FontFace('Courier Prime', `url(${courier})`), new FontFace('Courier Prime', `url(${courierB})`, { weight: '700' })];
  await Promise.race([Promise.all(faces.map(async f => { try { await f.load(); document.fonts.add(f); } catch { /* fall back to serif */ } })), new Promise(r => setTimeout(r, 2500))]);
}
