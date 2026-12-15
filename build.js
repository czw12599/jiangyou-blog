// 酱油大叔博客 - 零依赖静态构建脚本
// 读取 posts/*.md，生成 dist/ 下的首页、文章页、分类页，并复制 assets/ 和 admin/
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const POSTS_DIR = path.join(ROOT, 'posts');
const DIST = path.join(ROOT, 'dist');

const SITE = {
  name: '酱油大叔',
  sub: 'JIANGYOU DASHU',
  slogan: '换个角度，你会发现不一样的美',
  about: '我是酱油大叔，喜欢折腾软件、路由器、服务器和各种数码玩法。这里记录我的折腾过程和踩过的坑，让分享成为一种快乐。',
};

// 分类中文名 -> URL 目录名
const CATEGORY_SLUGS = { '视频教程': 'tech', '开箱vlog': 'life', '软件分享': 'software', '其他': 'misc' };
function catSlug(name) { return CATEGORY_SLUGS[name] || 'misc'; }
// 标签 -> URL 文件名（去掉文件名/地址里不安全的字符，中文保留）
function tagSlug(t) { return t.replace(/[\s\/\\?#%&<>"']/g, '-'); }

function parsePost(file) {
  const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const meta = {};
  if (m) {
    for (const line of m[1].split('\n')) {
      const i = line.indexOf(':');
      if (i > 0) {
        let v = line.slice(i + 1).trim();
        // CMS 会把空值写成 '' 或 ""，去掉成对引号，并把空标记统一成空字符串
        if ((v.startsWith("'") && v.endsWith("'") && v.length >= 2) || (v.startsWith('"') && v.endsWith('"') && v.length >= 2)) v = v.slice(1, -1);
        if (v === 'null' || v === '~') v = '';
        meta[line.slice(0, i).trim()] = v;
      }
    }
  }
  const body = m ? m[2] : raw;
  const slug = file.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
  return {
    slug,
    title: meta.title || slug,
    date: meta.date || '',
    category: meta.category || '其他',
    tags: (meta.tags || '').split(',').map(s => s.trim()).filter(Boolean),
    excerpt: meta.excerpt || '',
    cover: meta.cover || '',
    draft: meta.draft === 'true',
    body,
  };
}

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+?)`/g, '<code>$1</code>')
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
}
function videoEmbed(line) {
  let t = line.trim();
  // 整行是一个 Markdown 链接 [文字](地址) 时，取其中的地址
  const lm = t.match(/^\[[^\]]*\]\((https?:[^)\s]+)\)$/);
  if (lm) t = lm[1];
  let m;
  // YouTube：watch / youtu.be / shorts / embed
  if ((m = t.match(/^https?:\/\/(?:www\.|m\.)?youtube\.com\/watch\?[^ \t]*v=([\w-]{6,})/)) ||
      (m = t.match(/^https?:\/\/youtu\.be\/([\w-]{6,})/)) ||
      (m = t.match(/^https?:\/\/(?:www\.)?youtube\.com\/(?:shorts|embed)\/([\w-]{6,})/))) {
    return `<div class="video"><iframe src="https://www.youtube.com/embed/${m[1]}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
  }
  // 哔哩哔哩：整行是视频链接，或 App 分享文本里带 BV 链接（【标题】+ 链接）
  if ((m = t.match(/bilibili\.com\/video\/(BV[\w]{10})/)) && (t === t.match(/https?:\/\/\S*bilibili\.com\/video\/BV[\w]{10}\S*/)?.[0] || t.startsWith('【'))) {
    return `<div class="video"><iframe src="https://player.bilibili.com/player.html?bvid=${m[1]}&page=1&autoplay=0" loading="lazy" scrolling="no" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
  }
  if ((m = t.match(/^https?:\/\/(?:www\.)?bilibili\.com\/video\/av(\d+)/))) {
    return `<div class="video"><iframe src="https://player.bilibili.com/player.html?aid=${m[1]}&page=1&autoplay=0" loading="lazy" scrolling="no" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
  }
  return null;
}
function mdToHtml(md) {
  const lines = md.split('\n');
  let html = '', inList = false, inQuote = false;
  const closeBlocks = () => {
    if (inList) { html += '</ul>'; inList = false; }
    if (inQuote) { html += '</blockquote>'; inQuote = false; }
  };
  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (/^###\s/.test(line)) { closeBlocks(); html += `<h3>${inline(line.replace(/^###\s/, ''))}</h3>`; }
    else if (/^##\s/.test(line)) { closeBlocks(); html += `<h2>${inline(line.replace(/^##\s/, ''))}</h2>`; }
    else if (/^-\s/.test(line)) { if (inQuote) { html += '</blockquote>'; inQuote = false; } if (!inList) { html += '<ul>'; inList = true; } html += `<li>${inline(line.replace(/^-\s/, ''))}</li>`; }
    else if (/^>\s?/.test(line)) { if (inList) { html += '</ul>'; inList = false; } if (!inQuote) { html += '<blockquote>'; inQuote = true; } html += `<p>${inline(line.replace(/^>\s?/, ''))}</p>`; }
    else if (line.trim() === '') { closeBlocks(); }
    else if (videoEmbed(line)) { closeBlocks(); html += videoEmbed(line); }
    else { closeBlocks(); html += `<p>${inline(line)}</p>`; }
  }
  closeBlocks();
  return html;
}

const CSS = `
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#fdf6ec;color:#333;line-height:1.7}
a{color:inherit;text-decoration:none}
.wrap{max-width:1120px;margin:0 auto;padding:0 16px}
header.top{background:#fff7ea;border-bottom:1px solid #f0e2c8}
.top-in{display:flex;align-items:center;gap:14px;padding:16px 0}
.logo{width:52px;height:52px;border-radius:50%;overflow:hidden;flex:none}
.logo img{width:100%;height:100%;object-fit:cover;display:block}
.brand h1{margin:0;font-size:28px;letter-spacing:2px}
.brand small{color:#b08d57;letter-spacing:4px;font-size:11px}
nav.capsule{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
nav.capsule a{padding:7px 16px;border-radius:999px;background:#fff;border:1px solid #ecd9b0;font-size:14px}
nav.capsule a:hover{background:#e8833a;color:#fff;border-color:#e8833a}
.carousel{position:relative;border-radius:16px;overflow:hidden;margin:22px 0;height:200px}
.slide{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;padding:20px;opacity:0;transition:opacity .8s ease;pointer-events:none}
.slide.on{opacity:1;pointer-events:auto}
.slide .tags{font-size:13px;letter-spacing:6px;opacity:.85;margin-bottom:10px}
.slide h2{margin:0 0 8px;font-size:30px;letter-spacing:2px}
.slide p{margin:0;font-size:16px;opacity:.92}
.slide.s1{background:linear-gradient(120deg,#1f7ae0,#4db2ff)}
.slide.s2{background:linear-gradient(120deg,#7b2ff7,#e754a8)}
.slide.s3{background:linear-gradient(120deg,#f79d33,#f7cf3f);color:#4a3200}
.car-btn{position:absolute;top:50%;transform:translateY(-50%);width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.25);color:#fff;font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:3}
.car-btn:hover{background:rgba(255,255,255,.45)}
.car-btn.prev{left:14px}.car-btn.next{right:14px}
.car-dots{position:absolute;left:0;right:0;bottom:14px;display:flex;gap:8px;justify-content:center;z-index:3}
.car-dots button{width:9px;height:9px;border-radius:50%;border:0;background:rgba(255,255,255,.55);cursor:pointer;padding:0}
.car-dots button.on{background:#fff;width:22px;border-radius:99px}
@media(max-width:560px){.carousel{height:180px}.slide h2{font-size:24px}.slide p{font-size:14px}}
.clockbox{margin:22px 0 0;display:flex;flex-direction:column;align-items:center;gap:11px}
.flipclock{display:flex;align-items:flex-start;gap:5px}
.flip{position:relative;width:38px;height:54px}
.flip .half{position:absolute;left:0;width:100%;height:50%;overflow:hidden;background:#3a2f22}
.flip .half span,.flip .flap span{display:block;width:100%;height:54px;line-height:54px;text-align:center;font-size:34px;font-weight:700;color:#fdf6ea;font-family:Consolas,"Roboto Mono",monospace}
.flip .top{top:0;border-radius:8px 8px 0 0;background:#4a3826}
.flip .bottom{bottom:0;border-radius:0 0 8px 8px}
.flip .bottom span{margin-top:-27px}
.flip .flap{position:absolute;left:0;width:100%;height:50%;overflow:hidden;z-index:3;visibility:hidden}
.flip.play .flap{visibility:visible}
.flip .flap-top{top:0;background:#4a3826;border-radius:8px 8px 0 0;transform-origin:50% 100%}
.flip .flap-bottom{bottom:0;background:#3a2f22;border-radius:0 0 8px 8px;transform-origin:50% 0;transform:scaleY(0)}
.flip .flap-bottom span{margin-top:-27px}
.flip.play .flap-top{animation:foldTop .14s ease-in both}
.flip.play .flap-bottom{animation:foldBottom .14s ease-out .14s both}
@keyframes foldTop{to{transform:scaleY(0)}}
@keyframes foldBottom{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.flip::after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;margin-top:-.5px;background:rgba(0,0,0,.4);z-index:4}
.dateline{color:#8a7757;font-size:14.5px;display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.dateline .wx{color:#b3541e}
@media(max-width:560px){.flip{width:31px;height:46px}.flip .half span,.flip .flap span{height:46px;line-height:46px;font-size:28px}.flip .bottom span,.flip .flap-bottom span{margin-top:-23px}}
.layout{display:grid;grid-template-columns:1fr 300px;gap:24px;align-items:start}
@media(max-width:820px){.layout{grid-template-columns:1fr}}
.toolbar{display:flex;gap:10px;align-items:center;margin:6px 0 16px;flex-wrap:wrap}
.toolbar input{flex:1;min-width:180px;padding:9px 14px;border-radius:999px;border:1px solid #e5d3ab;background:#fff;font-size:14px}
.card{background:#fff;border:1px solid #f0e2c8;border-radius:14px;padding:16px;margin-bottom:16px;display:flex;gap:16px}
.card .cover{width:200px;height:130px;object-fit:cover;border-radius:10px;flex:none;background:#f3e3c2}
@media(max-width:560px){.card{flex-direction:column}.card .cover{width:100%;height:auto}}
.card h3{margin:0 0 6px;font-size:19px}
.card .excerpt{color:#7a6a52;font-size:14px;margin:0 0 8px}
.meta{font-size:13px;color:#a08b62;display:flex;gap:14px;flex-wrap:wrap;align-items:center}
.avatar{width:22px;height:22px;border-radius:50%;object-fit:cover;vertical-align:-6px;margin-right:5px}
.tag{display:inline-block;background:#eef4ff;color:#3a6fd8;border-radius:6px;padding:1px 8px;font-size:12px;margin-right:6px}
.side{background:#fff;border:1px solid #f0e2c8;border-radius:14px;padding:18px;margin-bottom:18px}
.side h4{margin:0 0 12px;font-size:16px;border-left:4px solid #e8833a;padding-left:8px}
.side ol{margin:0;padding-left:20px}.side ol li{margin-bottom:8px;font-size:14px}
.tagcloud a{display:inline-block;background:#fdf0dc;border-radius:999px;padding:3px 12px;font-size:13px;margin:0 6px 8px 0}
article.post{background:#fff;border:1px solid #f0e2c8;border-radius:14px;padding:28px}
article.post h1{margin-top:0;font-size:27px}
article.post .cover{width:100%;border-radius:12px;margin:10px 0 18px}
.video{position:relative;aspect-ratio:16/9;margin:14px 0;border-radius:12px;overflow:hidden;background:#000}
.video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
article.post h2{font-size:21px;margin:26px 0 8px}
article.post h3{font-size:18px;margin:20px 0 6px}
article.post blockquote{margin:14px 0;padding:10px 16px;background:#fdf6ec;border-left:4px solid #e8833a;color:#7a6a52}
article.post img{max-width:100%;border-radius:10px}
article.post code{background:#f5ecd9;padding:1px 6px;border-radius:5px;font-size:.92em}
article.post a{color:#e8833a;text-decoration:underline;text-underline-offset:3px;word-break:break-all}
article.post a:hover{color:#c96a24}
.share{border-top:1px dashed #ecd9b0;margin-top:26px;padding-top:16px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.share span{font-size:14px;color:#a08b62}
.share button{border:1px solid #ecd9b0;background:#fff7ea;color:#8a6a3b;border-radius:999px;padding:7px 18px;font-size:14px;cursor:pointer;transition:all .2s}
.share button:hover{border-color:#e8833a;color:#e8833a}
.share button.copied{background:#e8833a;color:#fff;border-color:#e8833a}
footer{margin:34px 0 26px;text-align:center;color:#a08b62;font-size:13px}
.empty{background:#fff;border:1px dashed #e5d3ab;border-radius:14px;padding:40px;text-align:center;color:#a08b62}
.pager{display:flex;gap:8px;justify-content:center;align-items:center;margin:20px 0 6px;flex-wrap:wrap}
.pager a,.pager span{padding:7px 14px;border-radius:999px;background:#fff;border:1px solid #ecd9b0;font-size:14px}
.pager a:hover{background:#e8833a;color:#fff;border-color:#e8833a}
.pager span.on{background:#e8833a;color:#fff;border-color:#e8833a;font-weight:600}
.pager span.off{color:#c9b78f;background:#fdf6ec}
`;

function header(activeCat) {
  const cats = [...new Set(Object.keys(CATEGORY_SLUGS))];
  const links = cats.map(c => `<a href="/category/${catSlug(c)}.html">${c}</a>`).join('');
  return `<header class="top"><div class="wrap top-in">
    <a class="logo" href="/"><img src="/assets/logo.jpg?v=2" alt="${SITE.name}"></a>
    <div class="brand"><a href="/"><h1>${SITE.name}</h1></a><small>${SITE.sub}</small></div>
    <nav class="capsule"><a href="/">首页</a>${links}</nav>
  </div></header>`;
}
function footer() {
  return `<footer><div class="wrap">${SITE.name} · ${SITE.slogan}<br>© ${new Date().getFullYear()} ${SITE.name}，让分享成为一种快乐<br><span id="busuanzi_container_site_pv" style="display:none">总访问量 <span id="busuanzi_value_site_pv"></span> 次</span><span id="busuanzi_container_site_uv" style="display:none"> · 访客数 <span id="busuanzi_value_site_uv"></span> 人</span></div></footer>`;
}
function sidebar(posts) {
  const hot = posts.slice(0, 5).map(p => `<li><a href="/post/${p.slug}.html">${esc(p.title)}</a></li>`).join('');
  const tags = [...new Set(posts.flatMap(p => p.tags))].map(t => `<a href="/tag/${tagSlug(t)}.html">${esc(t)}</a>`).join('');
  return `<aside>
    <div class="side"><h4>热门文章</h4><ol>${hot || '<li>暂无文章</li>'}</ol></div>
    <div class="side"><h4>标签</h4><div class="tagcloud">${tags}</div></div>
    <div class="side"><h4>关于本站</h4><p style="margin:0;font-size:14px;color:#7a6a52">${SITE.about}</p></div>
  </aside>`;
}
function card(p) {
  const cover = p.cover ? `<img class="cover" src="${esc(p.cover)}" alt="">` : '';
  const tags = p.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('');
  return `<div class="card">${cover}<div>
    <a href="/post/${p.slug}.html"><h3>${esc(p.title)}</h3></a>
    <p class="excerpt">${esc(p.excerpt)}</p>
    <div>${tags}</div>
    <div class="meta"><span><img class="avatar" src="/assets/logo.jpg?v=2" alt="">${SITE.name}</span><span>${esc(p.date)}</span><span>${esc(p.category)}</span></div>
  </div></div>`;
}
// 分页条：urlFor(页码) 给出该页地址；只有一页时不显示
const PAGE_SIZE = 6;
function pager(urlFor, cur, total) {
  if (total <= 1) return '';
  let items = cur > 1 ? `<a href="${urlFor(cur - 1)}">‹ 上一页</a>` : '<span class="off">‹ 上一页</span>';
  for (let n = 1; n <= total; n++) items += n === cur ? `<span class="on">${n}</span>` : `<a href="${urlFor(n)}">${n}</a>`;
  items += cur < total ? `<a href="${urlFor(cur + 1)}">下一页 ›</a>` : '<span class="off">下一页 ›</span>';
  return `<nav class="pager">${items}</nav>`;
}
function page(title, body) {
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} - ${SITE.name}</title>
<link rel="icon" href="/assets/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<style>${CSS}</style></head>
<body>${body}<script async src="https://cn.vercount.one/js"></script></body></html>`;
}

function main() {
  const posts = fs.readdirSync(POSTS_DIR).filter(f => f.endsWith('.md'))
    .map(parsePost).filter(p => !p.draft)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  // 短链接编号：按发表日期从旧到新编号，新文章编号往后加，旧编号不变
  [...posts].sort((a, b) => (a.date === b.date ? (a.slug < b.slug ? -1 : 1) : (a.date < b.date ? -1 : 1)))
    .forEach((p, i) => { p.shortId = i + 1; });

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'post'), { recursive: true });
  fs.mkdirSync(path.join(DIST, 'category'), { recursive: true });

  // 首页：三张横幅自动轮换（文字为站长定稿，不随文章变化）
  const hero = `<div class="carousel" id="car">
    <div class="slide s1 on"><div class="tags">教程 · 工具 · 折腾记录</div><h2>把踩过的坑，写成攻略</h2><p>每一篇文章，都源于一次真实的动手实践</p></div>
    <div class="slide s2"><div class="tags">AI · 网络 · NAS</div><h2>技术让生活更简单</h2><p>从家庭网络到智能家居，一步步搭起来</p></div>
    <div class="slide s3"><div class="tags">坚持 · 分享 · 成长</div><h2>人生 · 贵在坚持</h2><p>换个角度，你会发现不一样的风景</p></div>
    <button class="car-btn prev" aria-label="上一张">‹</button>
    <button class="car-btn next" aria-label="下一张">›</button>
    <div class="car-dots"></div>
  </div>`;
  const carJs = `<script>
(function(){
  var slides=document.querySelectorAll('#car .slide'),dotsBox=document.querySelector('#car .car-dots'),i=0,timer;
  slides.forEach(function(_,k){var b=document.createElement('button');if(k===0)b.className='on';b.setAttribute('aria-label','第'+(k+1)+'张');b.addEventListener('click',function(){go(k);restart();});dotsBox.appendChild(b);});
  var dots=dotsBox.querySelectorAll('button');
  function go(n){slides[i].classList.remove('on');dots[i].classList.remove('on');i=(n+slides.length)%slides.length;slides[i].classList.add('on');dots[i].classList.add('on');}
  function restart(){clearInterval(timer);timer=setInterval(function(){go(i+1);},4500);}
  document.querySelector('#car .prev').addEventListener('click',function(){go(i-1);restart();});
  document.querySelector('#car .next').addEventListener('click',function(){go(i+1);restart();});
  var car=document.getElementById('car');
  car.addEventListener('mouseenter',function(){clearInterval(timer);});
  car.addEventListener('mouseleave',restart);
  restart();
})();</script>`;
  const clockBand = `<div class="clockbox">
      <div class="flipclock" id="flipclock" aria-label="翻页时钟"></div>
      <div class="dateline"><span id="dateline"></span><span class="wx" id="weather"></span></div>
    </div>`;
  const clockJs = `<script>
  // 翻页时钟 + 都江堰天气（Open-Meteo 免 key）
  (function () {
    var clock = document.getElementById('flipclock');
    if (!clock) return;
    var units = [];
    function makeUnit() {
      var el = document.createElement('div');
      el.className = 'flip';
      el.innerHTML = '<div class="half top"><span>0</span></div><div class="half bottom"><span>0</span></div>'
        + '<div class="flap flap-top"><span>0</span></div><div class="flap flap-bottom"><span>0</span></div>';
      clock.appendChild(el);
      return { el: el, val: null,
        top: el.querySelector('.top span'), bottom: el.querySelector('.bottom span'),
        leafTop: el.querySelector('.flap-top span'), leafBottom: el.querySelector('.flap-bottom span') };
    }
    for (var i = 0; i < 6; i++) { var u = makeUnit(); if (i === 2 || i === 4) u.el.style.marginLeft = '12px'; units.push(u); }
    function setDigit(u, d) {
      if (u.val === d) return;
      var old = u.val === null ? d : u.val;
      u.top.textContent = d;
      u.bottom.textContent = old;
      u.leafTop.textContent = old;
      u.leafBottom.textContent = d;
      u.el.classList.remove('play');
      void u.el.offsetWidth;
      u.el.classList.add('play');
      setTimeout(function () { u.bottom.textContent = d; u.el.classList.remove('play'); }, 300);
      u.val = d;
    }
    var week = ['日', '一', '二', '三', '四', '五', '六'];
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function tick() {
      var now = new Date();
      var s = pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
      for (var i = 0; i < 6; i++) setDigit(units[i], s[i]);
      document.getElementById('dateline').textContent =
        now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日 · 星期' + week[now.getDay()];
    }
    tick(); setInterval(tick, 250);
    var wxText = {0:'晴',1:'多云',2:'多云',3:'阴',45:'雾',48:'雾',51:'毛毛雨',53:'毛毛雨',55:'毛毛雨',56:'冻雨',57:'冻雨',61:'小雨',63:'中雨',65:'大雨',66:'冻雨',67:'冻雨',71:'小雪',73:'中雪',75:'大雪',77:'雪粒',80:'阵雨',81:'阵雨',82:'暴雨',85:'阵雪',86:'阵雪',95:'雷阵雨',96:'冰雹',99:'冰雹'};
    var wxLoc = { lat: 30.99, lon: 103.65, name: '都江堰' };
    function loadWx() {
      fetch('https://api.open-meteo.com/v1/forecast?latitude=' + wxLoc.lat + '&longitude=' + wxLoc.lon + '&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto')
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var c = j.current || {};
          var t = wxText[c.weather_code] || '';
          document.getElementById('weather').textContent =
            '· ' + wxLoc.name + ' ' + t + ' ' + Math.round(c.temperature_2m) + '°C · 湿度 ' + c.relative_humidity_2m + '% · 风速 ' + Math.round(c.wind_speed_10m) + ' km/h';
        })
        .catch(function () { /* 天气取不到时只显示时钟 */ });
    }
    // 按访客 IP 定位所在城市（免 key）；任何一步失败都回落到都江堰
    function applyLoc(lat, lon, city) {
      wxLoc.lat = lat; wxLoc.lon = lon;
      if (city) wxLoc.name = city;
      loadWx();
      fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat + '&longitude=' + lon + '&localityLanguage=zh')
        .then(function (r) { return r.json(); })
        .then(function (g) {
          var name = (g && (g.locality || g.city)) || '';
          if (name) { wxLoc.name = name; loadWx(); }
        })
        .catch(function () {});
    }
    function locate() {
      fetch('https://ipwho.is/')
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.success || !j.latitude || !j.longitude) throw new Error('ipwho');
          applyLoc(j.latitude, j.longitude, j.city);
        })
        .catch(function () {
          fetch('https://ipapi.co/json/')
            .then(function (r) { return r.json(); })
            .then(function (j) {
              if (!j || !j.latitude || !j.longitude) { loadWx(); return; }
              applyLoc(j.latitude, j.longitude, j.city);
            })
            .catch(function () { loadWx(); });
        });
    }
    locate(); setInterval(loadWx, 30 * 60 * 1000);
  })();
</script>`;
  const searchJs = `<script>
document.getElementById('q').addEventListener('input',function(){
  var q=this.value.trim();
  document.querySelectorAll('.card').forEach(function(c){c.style.display=(!q||c.textContent.indexOf(q)>=0)?'':'none';});
});</script>`;
  // 首页分页：每页 6 篇，第 1 页是 index.html，其余在 page/<n>.html
  const totalHome = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
  fs.mkdirSync(path.join(DIST, 'page'), { recursive: true });
  for (let n = 1; n <= totalHome; n++) {
    const slice = posts.slice((n - 1) * PAGE_SIZE, n * PAGE_SIZE);
    const urlFor = k => (k === 1 ? '/' : `/page/${k}.html`);
    const homeBody = `${header()}
  <div class="wrap">${clockBand}${hero}
    <div class="layout"><main>
      ${n === 1
        ? '<div class="toolbar"><strong>排序 ｜ 最新</strong><input id="q" type="search" placeholder="搜索文章…"></div>'
        : `<div class="toolbar"><strong>全部文章 · 第 ${n} / ${totalHome} 页</strong></div>`}
      <div id="list">${slice.map(card).join('') || '<div class="empty">还没有文章，去后台写第一篇吧。</div>'}</div>
      ${pager(urlFor, n, totalHome)}
    </main>${sidebar(posts)}</div>
  </div>${footer()}${n === 1 ? searchJs : ''}${carJs}${clockJs}`;
    const file = n === 1 ? path.join(DIST, 'index.html') : path.join(DIST, 'page', n + '.html');
    fs.writeFileSync(file, page(n === 1 ? '首页' : `首页 · 第${n}页`, homeBody));
  }

  // 文章页
  for (const p of posts) {
    const body = `${header()}
    <div class="wrap" style="margin-top:22px"><div class="layout"><main>
      <article class="post"><h1>${esc(p.title)}</h1>
      <div class="meta"><span><img class="avatar" src="/assets/logo.jpg?v=2" alt="">${SITE.name}</span><span>${esc(p.date)}</span><span>${esc(p.category)}</span><span id="busuanzi_container_page_pv" style="display:none">阅读量 <span id="busuanzi_value_page_pv"></span> 次</span></div>
      ${p.cover ? `<img class="cover" src="${esc(p.cover)}" alt="">` : ''}
      ${mdToHtml(p.body)}
      <div class="share"><span>分享</span><button type="button" id="copyLink" data-short="/s/${p.shortId}">🔗 复制链接</button></div>
      <script>
      document.getElementById('copyLink').addEventListener('click',function(){
        var btn=this,url=location.origin+btn.getAttribute('data-short');
        function done(){btn.textContent='链接已复制 ✓';btn.classList.add('copied');setTimeout(function(){btn.textContent='🔗 复制链接';btn.classList.remove('copied');},1800);}
        if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(done).catch(function(){fallback();});}else{fallback();}
        function fallback(){var ta=document.createElement('textarea');ta.value=url;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');done();}catch(e){prompt('复制这个链接：',url);}document.body.removeChild(ta);}
      });
      </script>
      <p style="margin-top:30px"><a href="/">← 返回列表</a></p></article>
    </main>${sidebar(posts)}</div></div>${footer()}`;
    fs.writeFileSync(path.join(DIST, 'post', p.slug + '.html'), page(p.title, body));
  }

  // 分类页：同样每页 6 篇，第 1 页是 category/<slug>.html，其余是 category/<slug>-<n>.html
  for (const cat of Object.keys(CATEGORY_SLUGS)) {
    const list = posts.filter(p => p.category === cat);
    const slug = catSlug(cat);
    const total = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    const urlFor = k => (k === 1 ? `/category/${slug}.html` : `/category/${slug}-${k}.html`);
    for (let n = 1; n <= total; n++) {
      const slice = list.slice((n - 1) * PAGE_SIZE, n * PAGE_SIZE);
      const body = `${header()}
    <div class="wrap" style="margin-top:22px"><div class="layout"><main>
      <h2 style="margin-top:0">${esc(cat)}</h2>
      ${slice.map(card).join('') || '<div class="empty">这个分类还没有文章。</div>'}
      ${pager(urlFor, n, total)}
    </main>${sidebar(posts)}</div></div>${footer()}`;
      const file = n === 1 ? path.join(DIST, 'category', slug + '.html') : path.join(DIST, 'category', `${slug}-${n}.html`);
      fs.writeFileSync(file, page(n === 1 ? cat : `${cat} · 第${n}页`, body));
    }
  }

  // 标签页：每个标签一页（同样每页 6 篇），侧边栏标签云点进来就是这里
  fs.mkdirSync(path.join(DIST, 'tag'), { recursive: true });
  for (const tag of [...new Set(posts.flatMap(p => p.tags))]) {
    const list = posts.filter(p => p.tags.includes(tag));
    const slug = tagSlug(tag);
    const total = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    const urlFor = k => (k === 1 ? `/tag/${slug}.html` : `/tag/${slug}-${k}.html`);
    for (let n = 1; n <= total; n++) {
      const slice = list.slice((n - 1) * PAGE_SIZE, n * PAGE_SIZE);
      const body = `${header()}
    <div class="wrap" style="margin-top:22px"><div class="layout"><main>
      <h2 style="margin-top:0">标签：${esc(tag)}</h2>
      ${slice.map(card).join('') || '<div class="empty">这个标签还没有文章。</div>'}
      ${pager(urlFor, n, total)}
    </main>${sidebar(posts)}</div></div>${footer()}`;
      const file = n === 1 ? path.join(DIST, 'tag', slug + '.html') : path.join(DIST, 'tag', `${slug}-${n}.html`);
      fs.writeFileSync(file, page(n === 1 ? `标签：${tag}` : `标签：${tag} · 第${n}页`, body));
    }
  }

  // 短链接 /s/编号 -> 文章页（_redirects 跳转 + 静态兜底页，双保险）
  fs.mkdirSync(path.join(DIST, 's'), { recursive: true });
  const redirectLines = [];
  for (const p of posts) {
    const target = '/post/' + encodeURIComponent(p.slug);
    redirectLines.push(`/s/${p.shortId} ${target} 302`);
    fs.writeFileSync(path.join(DIST, 's', p.shortId + '.html'),
      `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(p.title)} - ${SITE.name}</title><link rel="canonical" href="${target}"><meta http-equiv="refresh" content="0;url=${target}"><script>location.replace(${JSON.stringify(target)});</script></head><body><a href="${target}">正在打开文章…</a></body></html>`);
  }
  fs.writeFileSync(path.join(DIST, '_redirects'), redirectLines.join('\n') + '\n');

  // 静态资源与后台
  for (const dir of ['assets', 'admin']) {
    const src = path.join(ROOT, dir);
    if (fs.existsSync(src)) fs.cpSync(src, path.join(DIST, dir), { recursive: true });
  }
  // 根目录图标（让 /favicon.ico、/apple-touch-icon.png 标准路径可直接访问）
  for (const f of ['favicon.ico', 'apple-touch-icon.png']) {
    const src = path.join(ROOT, 'assets', f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(DIST, f));
  }
  console.log(`构建完成：${posts.length} 篇文章 -> dist/`);
}
main();
