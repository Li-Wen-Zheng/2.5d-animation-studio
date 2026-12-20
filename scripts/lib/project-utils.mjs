import fs from 'node:fs'
import path from 'node:path'

export const INVALID_NAME_RE = /[\\/:*?"<>|\u0000-\u001f]/
export const VALID_TYPES = new Set(['standalone', 'series'])
export const VALID_STAGES = new Set(['scene', 'characters', 'animation', 'final'])

export function validateProjectName(name) {
  if (typeof name !== 'string') throw new Error('项目名必须是字符串')
  const trimmed = name.trim()
  if (!trimmed) throw new Error('项目名不能为空')
  if (trimmed === '.' || trimmed === '..' || trimmed === '_template') {
    throw new Error(`项目名不能为 "${trimmed}"`)
  }
  if (trimmed.startsWith('_') || trimmed.startsWith('.')) {
    throw new Error('项目名不能以 "_" 或 "." 开头')
  }
  if (INVALID_NAME_RE.test(trimmed)) {
    throw new Error('项目名不能包含 \\ / : * ? " < > | 等非法字符')
  }
  return trimmed
}

export function formatEpisodeId(num) {
  if (!Number.isInteger(num) || num < 1) throw new Error('集号必须是大于等于 1 的整数')
  return `ep${String(num).padStart(2, '0')}`
}

export function nextEpisodeId(existingEpisodes = []) {
  let maxNum = 0
  for (const ep of existingEpisodes) {
    const match = /^ep(\d+)$/i.exec(String(ep))
    if (match) maxNum = Math.max(maxNum, Number(match[1]))
  }
  return formatEpisodeId(maxNum + 1)
}

export function replacePlaceholders(content, vars) {
  let out = content
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`__${key}__`, String(value))
  }
  return out
}

const TEXT_EXTENSIONS = new Set(['.json', '.md', '.js', '.mjs', '.html', '.css', '.txt'])

export function copyDirWithPlaceholders(srcDir, dstDir, vars) {
  fs.mkdirSync(dstDir, { recursive: true })
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name)
    const dstPath = path.join(dstDir, entry.name)
    if (entry.isDirectory()) {
      copyDirWithPlaceholders(srcPath, dstPath, vars)
    } else if (TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      const raw = fs.readFileSync(srcPath, 'utf8')
      fs.writeFileSync(dstPath, replacePlaceholders(raw, vars), 'utf8')
    } else {
      fs.copyFileSync(srcPath, dstPath)
    }
  }
}

export function createProject({ rootDir, name, title, type }) {
  const safeName = validateProjectName(name)
  if (!VALID_TYPES.has(type)) {
    throw new Error(`项目类型必须是 standalone（单集）或 series（连载），当前为：${type}`)
  }
  const safeTitle = (title && title.trim()) || safeName
  const projectsDir = path.join(rootDir, 'projects')
  const templateDir = path.join(projectsDir, '_template')
  const targetDir = path.join(projectsDir, safeName)

  if (!fs.existsSync(templateDir)) {
    throw new Error(`未找到模板目录：${templateDir}`)
  }
  if (fs.existsSync(targetDir)) {
    throw new Error(`项目目录已存在：${targetDir}`)
  }

  const createdAt = new Date().toISOString()
  copyDirWithPlaceholders(templateDir, targetDir, {
    PROJECT_NAME: safeName,
    PROJECT_TITLE: safeTitle,
    PROJECT_TYPE: type,
    EPISODE_ID: 'ep01',
    CREATED_AT: createdAt
  })

  return {
    name: safeName,
    title: safeTitle,
    type,
    episode: 'ep01',
    projectDir: targetDir,
    episodeDir: path.join(targetDir, 'episodes', 'ep01')
  }
}

export function addEpisode({ rootDir, name }) {
  const safeName = validateProjectName(name)
  const projectsDir = path.join(rootDir, 'projects')
  const templateEpDir = path.join(projectsDir, '_template', 'episodes', 'ep01')
  const targetDir = path.join(projectsDir, safeName)
  const projectJsonPath = path.join(targetDir, 'project.json')

  if (!fs.existsSync(projectJsonPath)) {
    throw new Error(`未找到项目：${safeName}（缺少 ${projectJsonPath}）`)
  }
  const meta = JSON.parse(fs.readFileSync(projectJsonPath, 'utf8'))
  if (meta.type !== 'series') {
    throw new Error(`项目「${safeName}」当前类型为 ${meta.type}（单集）。如需续集，请先确认并将 project.json 中的 type 改为 "series"。`)
  }

  const epId = nextEpisodeId(meta.episodes ?? [])
  const epDir = path.join(targetDir, 'episodes', epId)
  if (fs.existsSync(epDir)) {
    throw new Error(`剧集目录已存在：${epDir}`)
  }

  const createdAt = new Date().toISOString()
  copyDirWithPlaceholders(templateEpDir, epDir, {
    PROJECT_NAME: meta.name ?? safeName,
    PROJECT_TITLE: meta.title ?? safeName,
    PROJECT_TYPE: meta.type,
    EPISODE_ID: epId,
    CREATED_AT: createdAt
  })

  meta.episodes = [...(meta.episodes ?? []), epId]
  fs.writeFileSync(projectJsonPath, JSON.stringify(meta, null, 2) + '\n', 'utf8')

  return {
    name: safeName,
    title: meta.title ?? safeName,
    episode: epId,
    previousEpisodes: meta.episodes.slice(0, -1),
    projectDir: targetDir,
    episodeDir: epDir
  }
}

export function listProjects(rootDir) {
  const projectsDir = path.join(rootDir, 'projects')
  if (!fs.existsSync(projectsDir)) return []
  const items = []
  for (const entry of fs.readdirSync(projectsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('_') || entry.name.startsWith('.')) continue
    const projectJsonPath = path.join(projectsDir, entry.name, 'project.json')
    if (!fs.existsSync(projectJsonPath)) continue
    try {
      const meta = JSON.parse(fs.readFileSync(projectJsonPath, 'utf8'))
      const episodes = Array.isArray(meta.episodes) ? meta.episodes : []
      const episodeStates = episodes.map((ep) => {
        const statePath = path.join(projectsDir, entry.name, 'episodes', ep, 'state.json')
        let state = null
        if (fs.existsSync(statePath)) {
          try { state = JSON.parse(fs.readFileSync(statePath, 'utf8')) } catch {}
        }
        return { id: ep, state }
      })
      items.push({
        name: entry.name,
        title: meta.title ?? entry.name,
        type: meta.type ?? 'standalone',
        style: meta.style ?? '2.5D',
        episodes: episodeStates
      })
    } catch {
      // 跳过损坏的 project.json
    }
  }
  return items
}

export function resolveSafeStaticPath(rootDir, urlPathname) {
  let decoded
  try {
    decoded = decodeURIComponent(urlPathname)
  } catch {
    return null
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null
  if (decoded.split('/').some((seg) => seg === '..')) return null
  const normalized = path.posix.normalize(decoded)
  const rel = normalized.replace(/^\/+/, '')
  const resolved = path.resolve(rootDir, rel)
  const rootWithSep = rootDir.endsWith(path.sep) ? rootDir : rootDir + path.sep
  if (resolved !== rootDir && !resolved.startsWith(rootWithSep)) return null
  return resolved
}
