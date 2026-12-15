import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);

async function resolveCardFile(name, suffix) {
  const files = await fs.readdir(path.join(ROOT, 'profile', 'cards'));
  const prefix = `${name}-${suffix}`;
  return files.find((f) => f.startsWith(prefix) && f.endsWith('.svg')) || `${prefix}.svg`;
}

async function buildHtml(mode) {
  const isDark = mode === 'dark';
  const bg = isDark ? '#0D1117' : '#FFFFFF';
  const border = isDark ? '#30363D' : '#D0D7DE';
  const fg = isDark ? '#E6EDF3' : '#1F2328';
  const muted = isDark ? '#8B949E' : '#656D76';
  const suffix = isDark ? 'dark' : 'light';
  const [headerF, aboutF, stackF, sceneF, langF, streakF, footerF] = await Promise.all([
    resolveCardFile('header', suffix),
    resolveCardFile('about', suffix),
    resolveCardFile('stack', suffix),
    resolveCardFile('scene', suffix),
    resolveCardFile('languages', suffix),
    resolveCardFile('streak', suffix),
    resolveCardFile('footer', suffix),
  ]);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>FlukeJirayu — GitHub Profile README Preview (${mode})</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 28px 20px 64px;
    background: ${bg};
    color: ${fg};
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
  }
  .toolbar {
    max-width: 896px;
    margin: 0 auto 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 12px;
    border-bottom: 1px solid ${border};
    font-size: 13px;
    color: ${muted};
  }
  .toolbar a {
    color: ${fg};
    text-decoration: none;
    padding: 5px 12px;
    border-radius: 6px;
    border: 1px solid ${border};
    margin-left: 8px;
    font-weight: 600;
  }
  .toolbar a.active {
    background: #2563EB;
    border-color: #2563EB;
    color: #fff;
  }
  .readme {
    max-width: 896px;
    margin: 0 auto;
    padding: 24px;
    border: 1px solid ${border};
    border-radius: 8px;
  }
  .readme-title {
    font-size: 12px;
    color: ${muted};
    margin: 0 0 16px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .row {
    margin: 0 0 12px;
    text-align: center;
  }
  .row img {
    display: inline-block;
    vertical-align: top;
    border-radius: 10px;
  }
  .row.full img { width: 100%; }
  .row.pair {
    display: flex;
    justify-content: space-between;
    gap: 1.5%;
  }
  .row.pair img { width: 49.2%; }
</style>
</head>
<body>
  <div class="toolbar">
    <span>GitHub README Width Preview (896px) — <strong>${mode.toUpperCase()}</strong></span>
    <div>
      <a href="/?mode=dark" class="${isDark ? 'active' : ''}">Dark</a>
      <a href="/?mode=light" class="${!isDark ? 'active' : ''}">Light</a>
    </div>
  </div>
  <main class="readme">
    <p class="readme-title">FlukeJirayu / README.md</p>
    <div class="row full"><img src="/profile/cards/${headerF}" alt="Header" /></div>
    <div class="row full"><a href="https://pathumma.in.th" target="_blank" rel="noreferrer"><img src="/profile/cards/${aboutF}" alt="About" /></a></div>
    <div class="row full"><img src="/profile/cards/${stackF}" alt="Stack" /></div>
    <div class="row pair">
      <img src="/profile/cards/${sceneF}" alt="Rainy Night Swing" />
      <img src="/profile/cards/${langF}" alt="Languages" />
    </div>
    <div class="row full"><img src="/profile/cards/${streakF}" alt="Streak" /></div>
    <div class="row full"><img src="/profile/cards/${footerF}" alt="Footer" /></div>
  </main>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  if (url.pathname === '/' || url.pathname === '/index.html') {
    const mode = url.searchParams.get('mode') === 'light' ? 'light' : 'dark';
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(await buildHtml(mode));
    return;
  }

  if (url.pathname.startsWith('/profile/cards/') && url.pathname.endsWith('.svg')) {
    const file = path.join(ROOT, path.normalize(url.pathname).replace(/^\/+/, ''));
    if (!file.startsWith(path.join(ROOT, 'profile', 'cards'))) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    try {
      const svg = await fs.readFile(file);
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(svg);
      return;
    } catch {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview running at http://127.0.0.1:${PORT}/?mode=dark and http://127.0.0.1:${PORT}/?mode=light`);
});
