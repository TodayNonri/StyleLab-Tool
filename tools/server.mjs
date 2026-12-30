// Style Lab 로컬 서버 (의존성 없음): 정적 파일 + Godot 내보내기 수신.
//   node tools/server.mjs [port]
// POST /api/godot/<그림id>  body: { files: { "<파일명>": "<base64>" } }
//   → godot/art/<그림id>/ 를 비우고(png·tscn만) 새로 씀. Godot 에디터가 열려 있으면 자동 재임포트.
// POST /api/ui/<테마id>   → export/ui/<테마id>/ 에 UI 부품 PNG 묶음 (ui/themes.html 에서 보냄)
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const PORT = +(args.find(a => /^\d+$/.test(a)) || 5970);
// 내보낼 Godot 프로젝트와 그 안의 폴더. 예) --godot C:\내게임 --art-dir assets/characters
const GODOT = path.resolve(opt('--godot', path.join(ROOT, 'godot')));
const ART_DIR = opt('--art-dir', 'art').replace(/\\/g, '/').replace(/^\/|\/$/g, '');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.md': 'text/plain; charset=utf-8' };

async function readBody(req, limit = 64 * 1024 * 1024) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw new Error('too large'); chunks.push(c); }
  return Buffer.concat(chunks).toString('utf8');
}

async function godotExport(id, req, res) {
  if (!/^[a-z0-9-]+$/.test(id)) { res.writeHead(400).end('bad id'); return; }
  const { files } = JSON.parse(await readBody(req));
  const dir = path.join(GODOT, ...ART_DIR.split('/'), id);
  await fs.mkdir(dir, { recursive: true });
  // 캐릭터 루트 스크립트가 대상 프로젝트에 없으면 복사
  const rig = path.join(GODOT, 'stylelab', 'rig.gd');
  if (!(await fs.stat(rig).catch(() => null))) {
    await fs.mkdir(path.dirname(rig), { recursive: true });
    await fs.copyFile(path.join(ROOT, 'godot', 'stylelab', 'rig.gd'), rig);
  }
  for (const f of await fs.readdir(dir)) if (/\.(png|tscn)$/.test(f)) await fs.rm(path.join(dir, f));
  const written = [];
  for (const [name, b64] of Object.entries(files)) {
    if (!/^[\w.-]+\.(png|tscn)$/.test(name)) continue;
    await fs.writeFile(path.join(dir, name), Buffer.from(b64, 'base64'));
    written.push(name);
  }
  console.log(`[godot] ${id}: ${written.length} files`);
  res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ dir, files: written }));
}

// UI 테마 묶음: POST /api/ui/<테마>  body: { files: { "buttons/btn_l_primary.png": base64 }, slices, theme }
//   → export/ui/<테마>/ 의 이전 PNG를 지우고 새로 씀 + ui_slices.json + README.txt
async function uiExport(id, req, res) {
  if (!/^[a-z0-9-]+$/.test(id)) { res.writeHead(400).end('bad id'); return; }
  const { files, slices, theme } = JSON.parse(await readBody(req)), dir = path.join(ROOT, 'export', 'ui', id);
  for (const f of await fs.readdir(dir, { recursive: true }).catch(() => [])) if (f.endsWith('.png')) await fs.rm(path.join(dir, f));
  let count = 0;
  for (const [name, b64] of Object.entries(files)) {
    if (!/^([a-z]+\/)?[\w-]+\.png$/.test(name)) continue;
    await fs.mkdir(path.dirname(path.join(dir, name)), { recursive: true });
    await fs.writeFile(path.join(dir, name), Buffer.from(b64, 'base64')); count++;
  }
  await fs.writeFile(path.join(dir, 'ui_slices.json'), '{\n' + Object.entries(slices).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
  await fs.writeFile(path.join(dir, 'README.txt'), (await fs.readFile(path.join(ROOT, 'ui', 'themes', 'PACK-README.txt'), 'utf8')).replaceAll('{name}', theme.name).replaceAll('{id}', id).replaceAll('{fonts}', [...new Set([theme.font.title, theme.font.body])].join(', ')).replaceAll('{mode}', theme.tile ? '반복(tile)' : '늘리기(stretch)'));
  console.log(`[ui] ${id}: ${count} files`);
  res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ dir, count }));
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const m = url.pathname.match(/^\/api\/godot\/([^/]+)$/);
    if (m && req.method === 'POST') return await godotExport(m[1], req, res);
    const um = url.pathname.match(/^\/api\/ui\/([^/]+)$/);
    if (um && req.method === 'POST') return await uiExport(um[1], req, res);
    // 셀프리뷰용 고해상도 캡처: POST /api/snap/<이름> { png: base64 } → snaps/<이름>.png
    const sm = url.pathname.match(/^\/api\/snap\/([\w-]+)$/);
    if (sm && req.method === 'POST') {
      const { png } = JSON.parse(await readBody(req));
      await fs.mkdir(path.join(ROOT, 'snaps'), { recursive: true });
      const file = path.join(ROOT, 'snaps', sm[1] + '.png');
      await fs.writeFile(file, Buffer.from(png, 'base64'));
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ file }));
      return;
    }
    if (url.pathname === '/api/config') {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ godot: GODOT, artDir: ART_DIR }));
      return;
    }
    let p = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));
    if (!p.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    if ((await fs.stat(p).catch(() => null))?.isDirectory()) p = path.join(p, 'index.html');
    const data = await fs.readFile(p);
    res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(data);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : 500).end(String(e.message));
  }
}).listen(PORT, () => console.log(`Style Lab → http://localhost:${PORT}   Godot: ${GODOT} (res://${ART_DIR}/)`));
