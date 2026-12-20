#!/usr/bin/env node
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createProject, addEpisode } from './lib/project-utils.mjs'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function parseArgs(argv) {
  const args = { name: null, type: null, title: null, addEpisode: false }
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    if (token === '--type') {
      args.type = argv[++i]
    } else if (token === '--title') {
      args.title = argv[++i]
    } else if (token === '--add-episode') {
      args.addEpisode = true
    } else if (!token.startsWith('--') && !args.name) {
      args.name = token
    }
  }
  return args
}

function usage() {
  console.log(`用法：
  创建新项目（必须显式指定单集或连载）：
    node scripts/new-project.mjs <项目名> --type standalone [--title "<标题>"]
    node scripts/new-project.mjs <项目名> --type series [--title "<标题>"]

  为已有连载项目新增下一集：
    node scripts/new-project.mjs <项目名> --add-episode`)
}

const args = parseArgs(process.argv.slice(2))

if (!args.name) {
  usage()
  process.exit(1)
}

try {
  if (args.addEpisode) {
    const res = addEpisode({ rootDir, name: args.name })
    console.log(`已为连载项目《${res.title}》新建剧集：${res.episode}`)
    console.log(`目录：${res.episodeDir}`)
    console.log(`\n[下一步提醒 - Step 2 必须读取前情]`)
    console.log(`- projects/${res.name}/story-bible.md`)
    console.log(`- projects/${res.name}/characters.json`)
    for (const prev of res.previousEpisodes) {
      console.log(`- projects/${res.name}/episodes/${prev}/script.md`)
    }
    console.log(`\n预览命令：node scripts/preview.mjs ${res.name} --ep ${res.episode} --stage scene`)
  } else {
    if (!args.type) {
      console.error('错误：必须通过 --type 指定是 standalone（单集）还是 series（连载）。若用户未说明，请先询问用户！')
      usage()
      process.exit(1)
    }
    const res = createProject({
      rootDir,
      name: args.name,
      title: args.title,
      type: args.type
    })
    console.log(`已创建 2.5D 动画项目：《${res.title}》（${res.type === 'series' ? '连载' : '单集'}）`)
    console.log(`项目目录：${res.projectDir}`)
    console.log(`初始剧集：${res.episodeDir}`)
    console.log(`\n[下一步提醒]`)
    console.log(`1. 请先完成 Step 2（剧情流程与各片段出场人物），写入 ${path.join('projects', res.name, 'episodes', 'ep01', 'script.md')} 并请用户确认。`)
    console.log(`2. 进入 Step 3a 场景审阅时运行：node scripts/preview.mjs ${res.name} --ep ep01 --stage scene`)
  }
} catch (err) {
  console.error(`错误：${err.message}`)
  process.exit(1)
}
