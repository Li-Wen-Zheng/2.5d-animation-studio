import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  validateProjectName,
  nextEpisodeId,
  createProject,
  addEpisode,
  listProjects,
  resolveSafeStaticPath
} from '../scripts/lib/project-utils.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function makeTempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anim-workflow-'))
  fs.cpSync(path.join(repoRoot, 'projects', '_template'), path.join(dir, 'projects', '_template'), { recursive: true })
  return dir
}

test('validateProjectName accepts valid Chinese/ASCII names and rejects unsafe ones', () => {
  assert.equal(validateProjectName('月光小店'), '月光小店')
  assert.equal(validateProjectName('  sky-runner-01  '), 'sky-runner-01')
  assert.throws(() => validateProjectName(''))
  assert.throws(() => validateProjectName('_template'))
  assert.throws(() => validateProjectName('..'))
  assert.throws(() => validateProjectName('bad/name'))
  assert.throws(() => validateProjectName('bad:name'))
})

test('nextEpisodeId increments correctly with zero padding', () => {
  assert.equal(nextEpisodeId([]), 'ep01')
  assert.equal(nextEpisodeId(['ep01']), 'ep02')
  assert.equal(nextEpisodeId(['ep01', 'ep09']), 'ep10')
  assert.equal(nextEpisodeId(['ep01', 'ep03', 'ep02']), 'ep04')
})

test('createProject scaffolds standalone and rejects duplicate or invalid type', () => {
  const ws = makeTempWorkspace()
  try {
    assert.throws(() => createProject({ rootDir: ws, name: 'demo', title: '测试', type: 'movie' }))
    const res = createProject({ rootDir: ws, name: '晨雾茶馆', title: '晨雾茶馆', type: 'standalone' })
    const proj = JSON.parse(fs.readFileSync(path.join(res.projectDir, 'project.json'), 'utf8'))
    const state = JSON.parse(fs.readFileSync(path.join(res.episodeDir, 'state.json'), 'utf8'))
    const script = fs.readFileSync(path.join(res.episodeDir, 'script.md'), 'utf8')

    assert.equal(proj.type, 'standalone')
    assert.equal(proj.title, '晨雾茶馆')
    assert.deepEqual(proj.episodes, ['ep01'])
    assert.equal(state.project, '晨雾茶馆')
    assert.equal(state.episode, 'ep01')
    assert.equal(state.gates.step5b_export.status, 'pending')
    assert.ok(!script.includes('__PROJECT_TITLE__'))
    assert.throws(() => createProject({ rootDir: ws, name: '晨雾茶馆', title: '晨雾茶馆', type: 'standalone' }))
    assert.throws(() => addEpisode({ rootDir: ws, name: '晨雾茶馆' }))
  } finally {
    fs.rmSync(ws, { recursive: true, force: true })
  }
})

test('series project supports adding episodes and listing projects without template', () => {
  const ws = makeTempWorkspace()
  try {
    createProject({ rootDir: ws, name: 'star-post', title: '星际邮差', type: 'series' })
    const ep2 = addEpisode({ rootDir: ws, name: 'star-post' })
    assert.equal(ep2.episode, 'ep02')
    assert.deepEqual(ep2.previousEpisodes, ['ep01'])

    const ep2State = JSON.parse(fs.readFileSync(path.join(ep2.episodeDir, 'state.json'), 'utf8'))
    assert.equal(ep2State.episode, 'ep02')

    const projects = listProjects(ws)
    assert.equal(projects.length, 1)
    assert.equal(projects[0].name, 'star-post')
    assert.equal(projects[0].type, 'series')
    assert.deepEqual(projects[0].episodes.map((e) => e.id), ['ep01', 'ep02'])
  } finally {
    fs.rmSync(ws, { recursive: true, force: true })
  }
})

test('resolveSafeStaticPath prevents directory traversal', () => {
  const ws = makeTempWorkspace()
  try {
    assert.ok(resolveSafeStaticPath(ws, '/projects/_template/project.json')?.endsWith(path.join('projects', '_template', 'project.json')))
    assert.equal(resolveSafeStaticPath(ws, '/../../etc/passwd'), null)
    assert.equal(resolveSafeStaticPath(ws, '/projects/%2e%2e/%2e%2e/secret'), null)
  } finally {
    fs.rmSync(ws, { recursive: true, force: true })
  }
})
