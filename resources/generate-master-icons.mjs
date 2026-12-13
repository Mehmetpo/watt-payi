// Renders the app icon + splash and writes every platform size.
// Run from the repo root: node resources/generate-master-icons.mjs
import sharp from 'sharp';
import { readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The original double-bolt mark, flat on the dark "Limon" theme.
const FRONT = 'M10 30 L35 30 L20 55 L40 55 L15 90 L55 45 L35 45 L60 10 Z';
const BACK = 'M50 30 L75 30 L60 55 L80 55 L55 90 L95 45 L75 45 L100 10 Z';
const BG = '#0B0C0E';

// Drawn around (51, 50).
const BOLTS = `
    <path d="${FRONT}" fill="#DDF730"/>
    <path d="${BACK}" fill="#DDF730" opacity="0.4" transform="translate(-8,0)"/>
`;

function svg(size, scale, { bg = true, bolts = true } = {}) {
  const t = `translate(${size / 2},${size / 2}) scale(${scale}) translate(-51,-50)`;
  return Buffer.from(`<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  ${bg ? `<rect width="${size}" height="${size}" fill="${BG}"/>` : ''}
  ${bolts ? `<g transform="${t}">${BOLTS}</g>` : ''}
</svg>`);
}

const ICON = svg(1024, 6);
const png = (input) => sharp(input).png().toBuffer();
const icon = await png(ICON);
const iconFg = await png(svg(1024, 6, { bg: false }));
const iconBg = await png(svg(1024, 6, { bolts: false }));
const splash = await png(svg(2732, 8.2));

writeFileSync('resources/icon.png', icon);
writeFileSync('resources/splash.png', splash);
// App Store rejects an icon with an alpha channel.
await sharp(icon).flatten({ background: BG }).removeAlpha().png()
  .toFile('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
await sharp(icon).resize(512, 512).png().toFile('store-assets/play-store-ready/app-icon-512.png');

const iosSplash = 'ios/App/App/Assets.xcassets/Splash.imageset';
for (const f of readdirSync(iosSplash).filter((f) => f.endsWith('.png'))) {
  writeFileSync(join(iosSplash, f), splash);
}

const res = 'android/app/src/main/res';
for (const dir of readdirSync(res)) {
  if (dir.startsWith('mipmap-') && !dir.includes('anydpi')) {
    const layers = {
      'ic_launcher.png': icon,
      'ic_launcher_round.png': icon,
      'ic_launcher_foreground.png': iconFg,
      'ic_launcher_background.png': iconBg,
    };
    for (const [name, source] of Object.entries(layers)) {
      const file = join(res, dir, name);
      if (!existsSync(file)) continue;
      const { width } = await sharp(file).metadata();
      let out = sharp(source).resize(width, width);
      if (name === 'ic_launcher_round.png') {
        out = out.composite([{
          input: Buffer.from(`<svg width="${width}" height="${width}"><circle cx="${width / 2}" cy="${width / 2}" r="${width / 2}"/></svg>`),
          blend: 'dest-in',
        }]);
      }
      writeFileSync(file, await out.png().toBuffer());
    }
  }
  const file = join(res, dir, 'splash.png');
  if (dir.startsWith('drawable') && existsSync(file)) {
    const { width, height } = await sharp(file).metadata();
    writeFileSync(file, await sharp(splash).resize(width, height, { fit: 'cover' }).png().toBuffer());
  }
}

console.log('Icons and splash screens written.');
