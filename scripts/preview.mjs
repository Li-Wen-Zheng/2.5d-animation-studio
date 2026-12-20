#!/usr/bin/env node
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { listProjects, resolveSafeStaticPath, VALID_STAGES } from './lib/project-utils.mjs'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
}

function parseArgs(argv) {
  const args = { name: null, ep: 'ep01', stage: 'scene', port: 4173, noOpen: false }
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    if (token === '--ep') args.ep = argv[++i]
    else if (token === '--stage') args.stage = argv[++i]
    else if (token === '--port') args.port = Number(argv[++i]) || 4173
    else if (token === '--no-open') args.noOpen = true
    else if (!token.startsWith('--') && !args.name) args.name = token
  }
  return args
}

function openBrowser(url) {
  if (process.platform === 'win32') {
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', 'Start-Process -FilePath $env:PREVIEW_URL'], {
      env: { ...process.env, PREVIEW_URL: url },
      detached: true,
      stdio: 'ignore'
    })
    child.unref()
  } else if (process.platform === 'darwin') {
    const child = spawn('open', [url], { detached: true, stdio: 'ignore' })
    child.unref()
  } else {
    const child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' })
    child.unref()
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function renderDashboardHtml() {
  const projects = listProjects(rootDir)
  const cards = projects.length
    ? projects.map((p) => {
        const typeLabel = p.type === 'series' ? '连载' : '单集'
        const epLinks = p.episodes.map((ep) => {
          const base = `/projects/${encodeURIComponent(p.name)}/episodes/${encodeURIComponent(ep.id)}/index.html`
          const step = escapeHtml(ep.state?.currentStep ?? '未记录')
          return `
            <div class="ep">
              <strong>${escapeHtml(ep.id)}</strong> <span class="muted">当前进度：${step}</span>
              <div class="links">
                <a href="${base}?stage=scene">3a 场景</a>
                <a href="${base}?stage=characters">3b 人物</a>
                <a href="${base}?stage=animation">4b 动作运镜</a>
                <a href="${base}?stage=final">5 音效氛围</a>
              </div>
            </div>`
        }).join('')
        return `
          <section class="card">
            <div class="head"><h2>《${escapeHtml(p.title)}》</h2><span class="tag">${typeLabel}</span></div>
            <p class="muted">目录：projects/${escapeHtml(p.name)} · 画风：${escapeHtml(p.style)}</p>
            ${epLinks}
          </section>`
      }).join('')
    : `<section class="card"><h2>暂无新项目</h2><p class="muted">先使用以下命令创建第一个 2.5D 动画项目：</p><code>node scripts/new-project.mjs &lt;项目名&gt; --type standalone --title "&lt;标题&gt;"</code></section>`

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>动画项目控制台</title>
<style>
  body{margin:0;background:#11131d;color:#eef1f8;font-family:"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;padding:28px;}
  h1{margin:0 0 8px;font-size:22px;}
  .sub{color:#9aa3bd;margin:0 0 22px;font-size:14px;}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px;}
  .card{background:#191d2b;border:1px solid #2a3047;border-radius:10px;padding:16px;}
  .head{display:flex;align-items:center;justify-content:space-between;gap:8px;}
  h2{margin:0;font-size:17px;}
  .tag{font-size:12px;padding:2px 8px;border-radius:999px;background:rgba(114,224,209,.15);color:#72e0d1;border:1px solid rgba(114,224,209,.35);}
  .muted{color:#9aa3bd;font-size:13px;}
  .ep{margin-top:12px;padding-top:10px;border-top:1px solid #2a3047;}
  .links{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}
  a{color:#eef1f8;text-decoration:none;font-size:12px;background:#23283b;border:1px solid #353d59;padding:4px 9px;border-radius:6px;}
  a:hover{border-color:#ff9a68;color:#ff9a68;}
  code{display:block;margin-top:10px;padding:8px 10px;border-radius:6px;background:#0e1019;color:#ffd09e;font-size:12px;overflow:auto;}
</style>
</head>
<body>
  <h1>2.5D 动画项目控制台</h1>
  <p class="sub">所有新制作动画存放在 <code>projects/&lt;项目名&gt;/</code> · <a href="/demo/index.html">查看旧版原型《叠影》</a></p>
  <div class="grid">${cards}</div>
</body>
</html>`
}

const args = parseArgs(process.argv.slice(2))
if (!VALID_STAGES.has(args.stage)) {
  console.error(`无效的 --stage 参数：${args.stage}（可选：scene | characters | animation | final）`)
  process.exit(1)
}

if (args.name) {
  const targetHtml = path.join(rootDir, 'projects', args.name, 'episodes', args.ep, 'index.html')
  if (!fs.existsSync(targetHtml)) {
    console.error(`未找到预览页面：${targetHtml}`)
    process.exit(1)
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  if (url.pathname === '/favicon.ico') {
    res.writeHead(204)
    res.end()
    return
  }
  if (url.pathname === '/' || url.pathname === '/projects' || url.pathname === '/projects/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(renderDashboardHtml())
    return
  }

  const filePath = resolveSafeStaticPath(rootDir, url.pathname)
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('404 Not Found')
    return
  }

  const ext = path.extname(filePath).toLowerCase()
  res.writeHead(200, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': 'no-store'
  })
  fs.createReadStream(filePath).pipe(res)
})

function startListen(port, retriesLeft = 10) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && retriesLeft > 0) {
      startListen(port + 1, retriesLeft - 1)
    } else {
      console.error(`启动预览服务器失败：${err.message}`)
      process.exit(1)
    }
  })

  server.listen(port, '127.0.0.1', () => {
    const targetPath = args.name
      ? `/projects/${encodeURIComponent(args.name)}/episodes/${encodeURIComponent(args.ep)}/index.html?stage=${args.stage}`
      : '/'
    const openUrl = `http://127.0.0.1:${port}${targetPath}`
    console.log(`预览服务已启动：${openUrl}`)
    console.log('按 Ctrl+C 停止服务。')
    if (!args.noOpen) {
      openBrowser(openUrl)
      console.log('已尝试使用系统默认浏览器打开预览页面。')
    }
  })
}

startListen(args.port)
