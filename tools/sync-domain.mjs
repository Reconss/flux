// ════════════════════════════════════════════════════════════
// sync-domain.mjs — 把 seo-config.json 中的域名同步到所有 SEO 产物
//
// 用法：node tools/sync-domain.mjs
//   --check  只校验，不写文件（CI 可用；不一致时退出码 1）
//
// 同步目标：
//   index.html  canonical / og:url / twitter:url / JSON-LD WebSite.url
//   go.html     canonical（页面 noindex）
//   flux.html   canonical（旧版重定向页 noindex）
//   sitemap.xml <loc>
//   robots.txt  Sitemap 声明
// ════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const checkOnly = process.argv.includes('--check');

const cfg = JSON.parse(fs.readFileSync(path.join(root, 'seo-config.json'), 'utf8'));
let siteUrl = String(cfg.siteUrl || '').trim();
if (!/^https?:\/\/[^\s]+$/i.test(siteUrl)) throw new Error('seo-config.json siteUrl 非法');
siteUrl = siteUrl.replace(/\/+$/, ''); // 无尾斜杠，便于拼接

const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(root, f), s);

function sync(name, transform) {
  const before = read(name);
  const after = transform(before);
  if (before === after) return false;
  if (!checkOnly) write(name, after);
  return true;
}

const changed = [];

changed.push(sync('index.html', s => {
  // 只替换明确标记的 SEO URL 行，避免误伤正文中的外链
  s = s.replace(/(<link rel="canonical" href=")[^"]*("\/>)/g, `$1${siteUrl}/$2`);
  s = s.replace(/(<meta property="og:url" content=")[^"]*("\/>)/g, `$1${siteUrl}/$2`);
  s = s.replace(/(<meta name="twitter:url" content=")[^"]*("\/>)/g, `$1${siteUrl}/$2`);
  s = s.replace(/("url": ")[^"]*(",\n  "description": "精选型网站导航站)/g, `$1${siteUrl}/$2`);
  return s;
}) && 'index.html');

for (const name of ['go.html', 'flux.html']) {
  changed.push(sync(name, s =>
    s.replace(/(<link rel="canonical" href=")[^"]*("\/>)/g, `$1${siteUrl}/$2`)
  ) && name);
}

changed.push(sync('sitemap.xml', s =>
  s.replace(/(<loc>)[^<]*(<\/loc>)/g, `$1${siteUrl}/$2`)
) && 'sitemap.xml');

changed.push(sync('robots.txt', s =>
  s.replace(/(Sitemap: )[^\s]+/g, `$1${siteUrl}/sitemap.xml`)
) && 'robots.txt');

const names = changed.filter(Boolean);
if (checkOnly) {
  if (names.length) {
    console.error('域名不同步，需运行 node tools/sync-domain.mjs：' + names.join(', '));
    process.exit(1);
  }
  console.log('域名同步校验通过：' + siteUrl);
} else {
  console.log(names.length ? '已同步：' + names.join(', ') : '无需改动：' + siteUrl);
}
