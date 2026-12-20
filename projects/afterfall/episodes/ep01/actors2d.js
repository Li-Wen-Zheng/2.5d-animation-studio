import * as THREE from 'three'
import { makeShadowTexture } from './actors/core.js'
import { createHeroActors } from './actors/hero.js'
import { createGuardActors } from './actors/guards.js'
import { createInfectedActors } from './actors/infected.js'
import { createStudentActors } from './actors/students.js'
import { createWorkerActors } from './actors/workers.js'
import { createElderActors } from './actors/elders.js'
import { createFamilyActors } from './actors/families.js'
import { createCitizenActors } from './actors/citizens.js'

/**
 * Step 3b/4b：2D 人物总装配入口（分类模块化架构）
 * --------------------------------------------------
 * 各类人物已按职业/身份拆分至 ./actors/ 目录：
 * - core.js      共用赛璐璐绘图引擎（参考 HD-2D 闭合墨线 + fillRimStroke + 表情规范）与 8 方向骨骼装配器
 * - hero.js      主角类（失忆男主 07）
 * - guards.js    值守员/安保类（值守员 A/B）
 * - infected.js  感染者/丧尸类（初变异灰衣男子）
 * - students.js  学生类
 * - workers.js   上班族/工人类
 * - elders.js    老年人类
 * - families.js  家庭/妇幼类
 * - citizens.js  普通市民/坐姿避难者类
 * 后期新增类别（如老师 teachers.js、医生 doctors.js、军人 soldiers.js）只需新建文件并在此接入！
 */
export function createActors(scene) {
  const shadowTex = makeShadowTexture()
  const group = new THREE.Group()
  scene.add(group)

  const actors = [
    ...createHeroActors(shadowTex),
    ...createGuardActors(shadowTex),
    ...createInfectedActors(shadowTex),
    ...createStudentActors(shadowTex),
    ...createWorkerActors(shadowTex),
    ...createElderActors(shadowTex),
    ...createFamilyActors(shadowTex),
    ...createCitizenActors(shadowTex)
  ]

  actors.forEach((a) => group.add(a.mesh, a.shadow))

  const updateTurnaround = (camera) => {
    actors.forEach((a) => a.updateTurnaround(camera))
  }

  return {
    group,
    actors,
    byId: Object.fromEntries(actors.map((a) => [a.id, a])),
    updateTurnaround
  }
}
