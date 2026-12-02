/* Собирает чистый dist/ только с файлами сайта и функциями.
   Нужен, чтобы деплой не утаскивал в Netlify node_modules, тесты, .env.local
   и прочие служебные файлы (из-за них Netlify отвечает 403 на production-деплой). */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');

const FILES = [
  'favicon.svg',
  'site.webmanifest',
  'robots.txt',
  'sitemap.xml',
  '_headers',
  'netlify.toml'
];

/* Все страницы .html из корня — чтобы новые праздники не забывались
   при добавлении (раньше список был фиксированным и страницы не попадали в деплой). */
const pages = fs.readdirSync(root)
  .filter((name) => name.endsWith('.html'))
  .sort();

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const file of [...FILES, ...pages]) {
  const from = path.join(root, file);
  if (fs.existsSync(from)) fs.copyFileSync(from, path.join(dist, file));
}

fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
fs.mkdirSync(path.join(dist, 'netlify', 'functions'), { recursive: true });
for (const entry of fs.readdirSync(path.join(root, 'netlify', 'functions'))) {
  if (!entry.endsWith('.js')) continue;
  fs.copyFileSync(
    path.join(root, 'netlify', 'functions', entry),
    path.join(dist, 'netlify', 'functions', entry)
  );
}

let count = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) walk(path.join(dir, entry.name));
    else count += 1;
  }
}
walk(dist);
const kb = Number(
  (function size(dir) {
    let total = 0;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      total += entry.isDirectory() ? size(full) : fs.statSync(full).size;
    }
    return total;
  })(dist) / 1024
).toFixed(0);
console.log(`dist собран: ${count} файлов, ${kb} КБ`);
