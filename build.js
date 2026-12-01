#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { minify: terserMinify } = require('terser');
const { minify: htmlMinify } = require('html-minifier-terser');
const CleanCSS = require('clean-css');
const sharp = require('sharp');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

/** Hash do conteúdo de CSS/JS — muda só quando os arquivos mudam (invalida o cache imutável) */
function getBuildId() {
  const hash = require('crypto').createHash('sha1');
  for (const dir of ['css', 'js']) {
    const base = path.join(ROOT, 'assets', dir);
    for (const f of fs.readdirSync(base).sort()) hash.update(fs.readFileSync(path.join(base, f)));
  }
  return hash.digest('hex').slice(0, 8);
}

/** Acrescenta ?v=BUILD_ID em assets locais (não afeta CDNs) */
function applyCacheBusting(content, buildId) {
  const q = `?v=${buildId}`;
  const tag = (m, pre, url, post) => (url.includes('?') ? m : `${pre}${url}${q}${post}`);
  return content
    .replace(/((?:href|src)=["'])(\/(?:css|js)\/[^"']+\.(?:css|js))(")/gi, tag)
    .replace(/((?:href|src)=["'])(\/assets\/[^"']+\.(?:jpe?g|png|webp|svg|gif|pdf|ico))(")/gi, tag)
    .replace(/((?:href|src)=["'])(\/(?:favicon\.svg|logo[^"']*\.(?:png|jpe?g|svg)|og-image\.jpg))(")/gi, tag);
}

function log(msg) { process.stdout.write(`\x1b[36m→\x1b[0m ${msg}\n`); }
function ok(msg)  { process.stdout.write(`\x1b[32m✓\x1b[0m ${msg}\n`); }
function warn(msg) { process.stderr.write(`\x1b[33m⚠\x1b[0m ${msg}\n`); }
function fail(msg) { process.stderr.write(`\x1b[31m✗\x1b[0m ${msg}\n`); }

function mkdirp(dir) { fs.mkdirSync(dir, { recursive: true }); }
function readText(p) { return fs.readFileSync(p, 'utf8'); }
function writeText(p, content) { mkdirp(path.dirname(p)); fs.writeFileSync(p, content, 'utf8'); }
function kb(bytes) { return (bytes / 1024).toFixed(1) + 'KB'; }

// Path rewrites: source layout → dist layout
function rewritePaths(content) {
  return content
    .replace(/\/assets\/css\//g, '/css/')
    .replace(/\/assets\/js\//g, '/js/')
    .replace(/\/assets\/images\//g, '/assets/');
}

// HTML pages: [srcRelative, destRelative]
const HTML_PAGES = [
  ['index.html', 'index.html'],
  ['404.html',   '404.html'],
];

const HTML_MINIFY_OPTS = {
  collapseWhitespace: true,
  removeComments: true,
  removeRedundantAttributes: true,
  removeScriptTypeAttributes: true,
  removeStyleLinkTypeAttributes: true,
  useShortDoctype: true,
  sortAttributes: true,
  sortClassName: false,
  minifyCSS: { level: 1 },
  minifyJS: false, // JS already minified by terser; inline scripts kept readable for GTM/analytics safety
  continueOnParseError: true,
};

const TERSER_OPTS = {
  compress: {
    drop_console: false,
    passes: 2,
  },
  mangle: true,
  format: { comments: /^!/ }, // mantém o aviso de licença do motor
};

// ─── STEP 1: Tailwind CLI purge ───────────────────────────────────────────────
function buildTailwind() {
  log('Gerando Tailwind CSS purgado (CLI)...');
  execSync(
    'npx tailwindcss -i ./assets/css/tailwind-input.css -o ./assets/css/tailwind-built.css --minify',
    { cwd: ROOT, stdio: 'pipe' }
  );
  const size = fs.statSync(path.join(ROOT, 'assets/css/tailwind-built.css')).size;
  ok(`tailwind-built.css → ${kb(size)}`);
}

// ─── STEP 2: CSS ─────────────────────────────────────────────────────────────
async function buildCSS() {
  log('Minificando CSS → dist/css/');
  const cleancss = new CleanCSS({ level: 2, returnPromise: true });
  const cssFiles = ['sites-incriveis.css', 'site.css', 'tailwind-built.css'];

  for (const file of cssFiles) {
    const src = path.join(ROOT, 'assets', 'css', file);
    if (!fs.existsSync(src)) { warn(`CSS não encontrado: ${file}`); continue; }
    const raw = readText(src);
    const result = await cleancss.minify(raw);
    if (result.errors.length) { warn(`CSS erros em ${file}: ${result.errors.join(', ')}`); }
    writeText(path.join(DIST, 'css', file), result.styles);
    ok(`  css/${file}  ${kb(raw.length)} → ${kb(result.styles.length)}`);
  }
}

// ─── STEP 3: JS ──────────────────────────────────────────────────────────────
async function buildJS() {
  log('Minificando JS → dist/js/');
  const jsDir = path.join(ROOT, 'assets', 'js');
  const files = fs.readdirSync(jsDir).filter(f => f.endsWith('.js'));

  for (const file of files) {
    const src = path.join(jsDir, file);
    const raw = readText(src);
    const rewritten = rewritePaths(raw);
    try {
      const result = await terserMinify(rewritten, TERSER_OPTS);
      writeText(path.join(DIST, 'js', file), result.code);
      ok(`  js/${file}  ${kb(raw.length)} → ${kb(result.code.length)}`);
    } catch (e) {
      fail(`  Terser falhou em ${file}: ${e.message}`);
      process.exit(1);
    }
  }
}

// ─── STEP 4: Imagens ─────────────────────────────────────────────────────────
async function buildImages() {
  log('Otimizando imagens → dist/assets/');

  async function processDir(srcDir, destDir) {
    if (!fs.existsSync(srcDir)) return;
    mkdirp(destDir);
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
      const srcPath = path.join(srcDir, entry.name);
      const destPath = path.join(destDir, entry.name);
      if (entry.isDirectory()) { await processDir(srcPath, destPath); continue; }

      const ext = path.extname(entry.name).toLowerCase();
      const inKB = kb(fs.statSync(srcPath).size);

      if (['.jpg', '.jpeg'].includes(ext)) {
        try {
          await sharp(srcPath).jpeg({ quality: 80, mozjpeg: true }).toFile(destPath);
          ok(`  ${entry.name}  ${inKB} → ${kb(fs.statSync(destPath).size)}`);
        } catch (e) {
          warn(`  sharp falhou em ${entry.name}: ${e.message} — copiando original`);
          fs.copyFileSync(srcPath, destPath);
        }
      } else if (ext === '.png') {
        try {
          const srcSize = fs.statSync(srcPath).size;
          await sharp(srcPath).png({ compressionLevel: 9 }).toFile(destPath);
          const destSize = fs.statSync(destPath).size;
          if (destSize >= srcSize) {
            fs.copyFileSync(srcPath, destPath); // sharp made it larger — keep original
            ok(`  ${entry.name}  ${inKB} (já otimizado, copiado)`);
          } else {
            ok(`  ${entry.name}  ${inKB} → ${kb(destSize)}`);
          }
        } catch (e) {
          fs.copyFileSync(srcPath, destPath);
        }
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }

  await processDir(path.join(ROOT, 'assets', 'images'), path.join(DIST, 'assets'));

  // docs (PDFs etc.) — copy as-is
  const docsDir = path.join(ROOT, 'assets', 'docs');
  if (fs.existsSync(docsDir)) {
    const destDocs = path.join(DIST, 'assets', 'docs');
    mkdirp(destDocs);
    for (const f of fs.readdirSync(docsDir)) {
      fs.copyFileSync(path.join(docsDir, f), path.join(destDocs, f));
    }
    ok('  docs/ copiado');
  }
}

/** Domínio final do site (sem barra no fim). Trocar aqui ou definir a variável de ambiente SITE_URL. */
const SITE_ORIGIN = (process.env.SITE_URL || 'https://www.dominio-a-definir.com.br').replace(/\/$/, '');

/** Página única: o sitemap tem uma só URL. robots.txt aponta para ele. */
function generateSitemap() {
  log('Gerando sitemap.xml e robots.txt → dist/');
  const lastmod = fs.statSync(path.join(ROOT, 'index.html')).mtime.toISOString().slice(0, 10);
  writeText(path.join(DIST, 'sitemap.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${SITE_ORIGIN}/</loc><lastmod>${lastmod}</lastmod></url>`,
    '</urlset>', '',
  ].join('\n'));
  writeText(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
  ok('  sitemap.xml + robots.txt');
  if (SITE_ORIGIN.includes('dominio-a-definir')) warn('Domínio ainda não definido (SITE_URL).');
}

// ─── STEP 5: Arquivos raiz ────────────────────────────────────────────────────
function copyRootFiles() {
  log('Copiando arquivos raiz → dist/');
  const files = ['favicon.svg', 'og-image.jpg'];
  for (const f of files) {
    const src = path.join(ROOT, f);
    if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(DIST, f)); ok(`  ${f}`); }
  }
}

// ─── STEP 6: HTML ────────────────────────────────────────────────────────────
async function buildHTML(buildId) {
  log('Minificando HTML → dist/');
  for (const [srcRel, destRel] of HTML_PAGES) {
    const src = path.join(ROOT, srcRel);
    if (!fs.existsSync(src)) { warn(`  HTML não encontrado: ${srcRel}`); continue; }
    let content = readText(src).replaceAll('__SITE_URL__', SITE_ORIGIN);
    content = rewritePaths(content);
    content = applyCacheBusting(content, buildId);
    try { content = await htmlMinify(content, HTML_MINIFY_OPTS); }
    catch (e) { warn(`  html-minifier falhou em ${srcRel}: ${e.message}`); }
    writeText(path.join(DIST, destRel), content);
    ok(`  ${destRel}`);
  }
}

function writeBuildMeta(buildId) {
  const meta = {
    buildId,
    builtAt: new Date().toISOString(),
    site: SITE_ORIGIN,
  };
  writeText(path.join(DIST, 'build-meta.json'), JSON.stringify(meta, null, 2));
  writeText(path.join(DIST, 'build-id.txt'), buildId + '\n');
  ok(`  cache bust: v=${buildId}`);
}

// ─── STEP 7: Validação de paths ───────────────────────────────────────────────
function validatePaths() {
  log('Validando paths referenciados...');
  // Negative lookbehind excludes paths inside absolute URLs (e.g. cdnjs.cloudflare.com/...css/all.min.css)
  const pattern = /(?<![a-zA-Z0-9.])\/(?:css|js|assets)\/[A-Za-z0-9_./()\-%]+\.(?:jpe?g|png|webp|svg|gif|pdf|css|js|JPG|JPEG)/g;
  let missing = 0;
  const refs = new Set();

  function collectHTML(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) collectHTML(path.join(dir, entry.name));
      else if (entry.name.endsWith('.html')) {
        const content = readText(path.join(dir, entry.name));
        let m;
        while ((m = pattern.exec(content)) !== null) refs.add(m[0]);
      }
    }
  }
  collectHTML(DIST);

  for (const ref of refs) {
    const filePath = ref.split('?')[0];
    if (!fs.existsSync(path.join(DIST, filePath))) {
      fail(`  FALTA: ${filePath}`);
      missing++;
    }
  }

  if (missing > 0) {
    fail(`${missing} arquivo(s) referenciados mas ausentes em dist/`);
    process.exit(1);
  }
  ok(`Todos os paths validados (${refs.size} refs)`);
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
async function main() {
  const t0 = Date.now();
  console.log('\x1b[1m\n  Build do site — Produção\n\x1b[0m');

  try { buildTailwind(); } catch (e) { fail(`Tailwind: ${e.message}`); process.exit(1); }

  const buildId = getBuildId();

  log('Limpando dist/');
  fs.rmSync(DIST, { recursive: true, force: true });
  mkdirp(path.join(DIST, 'css'));
  mkdirp(path.join(DIST, 'js'));
  mkdirp(path.join(DIST, 'assets'));

  await buildCSS();
  await buildJS();
  await buildImages();
  copyRootFiles();
  await buildHTML(buildId);
  generateSitemap();
  writeBuildMeta(buildId);
  validatePaths();

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  const totalSize = execSync('du -sh dist/', { cwd: ROOT }).toString().split('\t')[0];
  console.log(`\n\x1b[1m  dist/ pronto em ${elapsed}s — ${totalSize}\x1b[0m\n`);
  execSync('ls dist/', { cwd: ROOT, stdio: 'inherit' });
}

main().catch(e => { fail(e.stack || e.message); process.exit(1); });
