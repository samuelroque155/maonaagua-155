// Gera os ícones PNG do PWA a partir da logo verdadeira (public/logo.png).
//
// O envio de arquivos pelo conector do GitHub não carrega binários, então os
// PNGs são gerados no build (workflow do GitHub Pages) dentro de dist/:
//   icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
// Todos opacos, com fundo branco, para o Chrome/Android usar a logo certa
// como ícone do app instalado.
//
// Uso: node scripts/gerar-icones-pwa.mjs [diretorio-destino]   (padrão: dist)
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.resolve(raiz, process.argv[2] || 'dist');
const origem = path.join(raiz, 'public', 'logo.png');

// sharp já vem no lockfile como dependência de @capacitor/assets.
const requireLocal = createRequire(import.meta.url);
let sharp;
try {
  sharp = requireLocal('sharp');
} catch {
  const pacoteAssets = requireLocal.resolve('@capacitor/assets/package.json');
  sharp = createRequire(pacoteAssets)('sharp');
}

const FUNDO = { r: 255, g: 255, b: 255, alpha: 1 };

async function gerar(nome, tamanho, margem = 0) {
  const interno = Math.round(tamanho * (1 - margem * 2));
  const logo = await sharp(origem)
    .resize(interno, interno, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await sharp({
    create: { width: tamanho, height: tamanho, channels: 4, background: FUNDO },
  })
    .composite([{ input: logo, gravity: 'center' }])
    .png()
    .toFile(path.join(destino, nome));
  console.log(`ícone gerado: ${nome} (${tamanho}x${tamanho})`);
}

await mkdir(destino, { recursive: true });
await gerar('icon-192.png', 192);
await gerar('icon-512.png', 512);
await gerar('apple-touch-icon.png', 180);
// Maskable: logo dentro da zona segura (~80% centrais), fundo branco opaco.
await gerar('icon-maskable-512.png', 512, 0.1);
