import { createActors as createShelterCast } from '../ep01/actors2d.js'
import { attachSpeech } from './actors/speech.js'
import { mountReview, reviewCamera } from './actors/review.js'

// 沿用各职业模块的造型与关节，只设置第二集的站位和静态表情。
const principal = {
  hero: { position:[-.31,0,-2.45], yaw:.56, expression:'alert', label:'07' },
  crowd_3: { position:[2.18,0,-3.37], yaw:.84, expression:'dread', label:'女学生' },
  infected: { position:[3.54,0,-2.97], yaw:-1.22, expression:'dread', label:'父亲' },
  guard_b: { position:[.88,0,-4.65], yaw:.2, expression:'panic', label:'门卫' },
  guard_a: { position:[-2.54,0,-6.01], yaw:.62, expression:'suspicious', label:'登记员' }
}

export function createActors(scene) {
  const cast = createShelterCast(scene)
  const speakers = Object.entries(principal).map(([id, profile])=>{
    const actor = cast.byId[id]
    actor.spec.position = profile.position
    actor.setPosition(...profile.position)
    actor.setWorldYaw(profile.yaw)
    actor.name = profile.label
    attachSpeech(actor)
    actor.reviewPose = {
      expression:profile.expression,
      ...({
        hero: { armRRot:.14, armLRot:-.17, headRot:-.06 },
        infected: { armRRot:.29, armLRot:-.21, headRot:.13, tilt:.08 },
        crowd_3: { headRot:.07, armRRot:-.19, armLRot:.08 },
        guard_a: { armRRot:-.38, headRot:-.06 },
        guard_b: { armRRot:.17, armLRot:-.31, headRot:-.05 }
      })[id]
    }
    actor.setPose(actor.reviewPose)
    return actor
  })
  // 撤到过道两旁，让铁网、立柱及门卫的视线保持通畅。
  const retreat = {
    crowd_11:[3.47,0,2.45], crowd_2:[-2.9,0,-3.15],
    crowd_12:[2.85,0,-8.32], crowd_13:[3.94,0,-9.08]
  }
  for (const [id,position] of Object.entries(retreat)) {
    const actor=cast.byId[id]
    actor.spec.position=position
    actor.setPosition(...position)
  }
  for (const actor of cast.actors) {
    if (actor.spec.type === 'crowd' && !principal[actor.id]) {
      const [x,,z] = actor.spec.position
      actor.setWorldYaw(Math.atan2(2.9-x,-3.1-z))
    }
  }
  for(const actor of cast.actors) actor.reviewYaw=actor.worldYaw
  return {
    ...cast, reviewCamera,
    mountReview: ui=>mountReview(ui, speakers)
  }
}
