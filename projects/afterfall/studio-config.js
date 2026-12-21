const ACTOR_CATEGORY_MAP = {
  hero: 'hero',
  guard_a: 'guards',
  guard_b: 'guards',
  infected: 'infected',
  crowd_3: 'students',
  crowd_11: 'students',
  crowd_2: 'workers',
  crowd_7: 'workers',
  crowd_8: 'workers',
  crowd_13: 'workers',
  crowd_4: 'elders',
  crowd_14: 'elders',
  crowd_1: 'families',
  crowd_9: 'families',
  crowd_0: 'citizens',
  crowd_5: 'citizens',
  crowd_6: 'citizens',
  crowd_10: 'citizens',
  crowd_12: 'citizens'
}

const ACTOR_GROUPS = [
  { key: 'hero', label: '主角 · 07', color: '#f5a65b' },
  { key: 'guards', label: '值守员 / 安保', color: '#68b5ff' },
  { key: 'infected', label: '感染者', color: '#68e89e' },
  { key: 'students', label: '学生', color: '#ebe05c' },
  { key: 'workers', label: '工友 / 上班族', color: '#9ab0c4' },
  { key: 'elders', label: '老年人', color: '#c4a68b' },
  { key: 'families', label: '妇幼家庭', color: '#e698b0' },
  { key: 'citizens', label: '市民 / 坐姿', color: '#7fa1b8' }
]

export const cast = { groups: ACTOR_GROUPS, categories: ACTOR_CATEGORY_MAP }
