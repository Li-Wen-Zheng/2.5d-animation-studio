import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'

/**
 * lights.js — UE5 物理分类灯光系统 + 动态间接漫反射 (GI Bounce)
 * -----------------------------------------------------------------------------
 * 借鉴 Unreal Engine 5 Lumen 核心光照架构（针对 WebGL 实时 60fps 优化）：
 * 1. 五大标准光源分类：DirectionalLight / PointLight / SpotLight / RectLight / SkyLight
 * 2. 物理平方反比衰减（Inverse Square Falloff, decay = 2.0）：近亮远暗、自然暗部掉落
 * 3. 严格墙体遮挡：室外天幕光使用朝向室外的 SpotLight，绝不穿墙漏进防空洞！
 * 4. 极低 SkyLight 底光：让未被照亮的角落与深处支廊真正沉入深邃暗部
 * 5. 动态间接漫反射（GI Bounce / Color Bleeding）：
 *    每盏主/实用光自动耦合一枚低能耗漫反射反弹点光（位于光斑落点，模拟地面/墙面二次漫反射着色）。
 *    - 跟随父光源开关、颜色、位置、强度实时联动；
 *    - 受 Post-Process「间接漫反射」滑块（giIntensity）全局控制（设为 0 可直观对比纯直射光）；
 *    - 清空/关闭所有发光点时反弹光同步归零，确保全场景纯黑！
 * 6. 默认布光不含昂贵的 LTC RectAreaLight，避免全场景着色器编译与逐像素矩阵采样卡顿
 *    （仍可在 UE5 添加菜单中按需手动添加 RectLight）。
 */

export const UE5_LIGHT_TYPES = {
  directional: {
    key: 'directional',
    label: '定向光',
    ueName: 'DirectionalLight',
    badge: 'DIR',
    color: '#d8be8c',
    defaults: {
      name: 'DirectionalLight',
      enabled: true,
      color: '#e8d8b8',
      intensity: 1.4,
      pos: [-2.0, 6.0, 5.0],
      target: [0.0, 0.8, -2.0],
      castShadow: true,
      bounceStrength: 0.35
    }
  },
  point: {
    key: 'point',
    label: '点光源',
    ueName: 'PointLight',
    badge: 'PNT',
    color: '#c9c9d2',
    defaults: {
      name: 'PointLight',
      enabled: true,
      color: '#f2e8d8',
      intensity: 6.0,
      pos: [0.0, 2.8, 0.0],
      distance: 8.0,
      decay: 2.0,
      castShadow: false,
      pulseTag: '',
      bounceStrength: 0.25
    }
  },
  spot: {
    key: 'spot',
    label: '聚光灯',
    ueName: 'SpotLight',
    badge: 'SPT',
    color: '#cf9e6e',
    defaults: {
      name: 'SpotLight',
      enabled: true,
      color: '#ffd9ad',
      intensity: 16.0,
      pos: [0.0, 4.4, 2.5],
      target: [0.0, 0.0, 0.0],
      distance: 10.5,
      decay: 2.0,
      angle: 38,
      penumbra: 0.86,
      castShadow: true,
      bounceStrength: 0.45
    }
  },
  rect: {
    key: 'rect',
    label: '矩形面光',
    ueName: 'RectLight',
    badge: 'RCT',
    color: '#95b2bd',
    defaults: {
      name: 'RectLight',
      enabled: true,
      color: '#d4e2df',
      intensity: 4.5,
      pos: [0.0, 4.72, 0.0],
      target: [0.0, 0.0, 0.0],
      width: 2.1,
      height: 0.36,
      bounceStrength: 0.25
    }
  },
  sky: {
    key: 'sky',
    label: '天光',
    ueName: 'SkyLight',
    badge: 'SKY',
    color: '#8898ad',
    defaults: {
      name: 'SkyLight',
      enabled: true,
      color: '#5a6e82',
      groundColor: '#050608',
      intensity: 0.06,
      envIntensity: 0.08
    }
  }
}

export const UE5_LIGHT_ORDER = ['directional', 'point', 'spot', 'rect', 'sky']

// 将光源颜色与水泥/地面反照率混合，模拟真实表面二次漫反射色溢（Color Bleeding）
function computeBounceColor(hex, tintHex = '#6c7375', tintRatio = 0.36) {
  const c = new THREE.Color(hex ?? '#ffffff')
  const t = new THREE.Color(tintHex)
  return c.lerp(t, tintRatio)
}

function computeBouncePos(spec) {
  if (Array.isArray(spec.bouncePos) && spec.bouncePos.length === 3) {
    return spec.bouncePos
  }
  const p = spec.pos ?? [0, 3, 0]
  if (spec.type === 'spot' || spec.type === 'rect') {
    const t = spec.target ?? [p[0], 0, p[2]]
    // 沿光束落点略抬离地面 0.38m，向四周与人物下巴/墙面均匀漫反射
    return [
      p[0] + (t[0] - p[0]) * 0.85,
      Math.max(0.35, Math.min(2.6, t[1] + 0.42)),
      p[2] + (t[2] - p[2]) * 0.85
    ]
  }
  if (spec.type === 'directional') {
    return [0.0, 0.9, -9.8]
  }
  // PointLight 反弹略靠近地面或墙面
  return [p[0], Math.max(0.38, p[1] * 0.45), p[2]]
}

export function getDefaultLightActors() {
  return [
    {
      id: 'sky_main', type: 'sky', name: 'SkyLight_微弱天光', enabled: true,
      color: '#6b8299', groundColor: '#12100e', intensity: 0.14, envIntensity: 0.16
    },
    {
      id: 'dir_door', type: 'directional', name: 'Dir_门缝斜射逆光', enabled: true,
      color: '#d8e4a3', intensity: 2.8, pos: [0.35, 3.3, -17.5], target: [0.0, 0.6, 0.5], castShadow: true,
      bounceStrength: 0.78, bouncePos: [0.0, 1.9, -9.8], bounceColor: '#a8bc7a', bounceDist: 14.5
    },
    {
      id: 'spot_sky_out', type: 'spot', name: 'Spot_室外废土天幕', enabled: true,
      color: '#eae0ac', intensity: 115.0, pos: [0.0, 7.6, -13.6], target: [0.0, 4.4, -38.5],
      distance: 46.0, decay: 0.7, angle: 72, penumbra: 0.9, castShadow: false,
      bounceStrength: 0.0
    },
    {
      id: 'spot_hero', type: 'spot', name: 'Spot_主角苏醒主光', enabled: true,
      color: '#ffd59e', intensity: 40.0, pos: [-2.05, 4.45, 4.25], target: [-0.9, 0.0, 2.25],
      distance: 13.5, decay: 2.0, angle: 42, penumbra: 0.88, castShadow: true,
      bounceStrength: 0.4, bouncePos: [-0.35, 0.52, 3.35], bounceColor: '#c9a882', bounceDist: 8.5
    },
    {
      id: 'spot_ceil_front', type: 'spot', name: 'Spot_顶灯管_前段', enabled: true,
      color: '#dfe3e0', intensity: 64.0, pos: [0.0, 4.7, 1.2], target: [0.0, 0.0, 1.2],
      distance: 14.0, decay: 2.0, angle: 58, penumbra: 0.92, castShadow: false,
      bounceStrength: 0.62, bouncePos: [0.0, 1.85, 1.2], bounceColor: '#98a39f', bounceDist: 11.5
    },
    {
      id: 'spot_ceil_mid', type: 'spot', name: 'Spot_顶灯管_中段', enabled: true,
      color: '#c2dbd4', intensity: 58.0, pos: [0.0, 4.7, -5.8], target: [0.0, 0.0, -5.8],
      distance: 14.0, decay: 2.0, angle: 56, penumbra: 0.92, castShadow: false,
      bounceStrength: 0.58, bouncePos: [0.0, 1.85, -5.8], bounceColor: '#82a39c', bounceDist: 11.5
    },
    {
      id: 'point_beacon', type: 'point', name: 'Point_门顶警示红灯', enabled: true,
      color: '#ff3429', intensity: 16.0, pos: [0.0, 4.05, -12.0], distance: 10.0, decay: 2.0,
      castShadow: false, pulseTag: 'beacon',
      bounceStrength: 0.55, bouncePos: [0.0, 2.9, -11.2], bounceColor: '#cf483f', bounceDist: 8.5
    },
    {
      id: 'point_door', type: 'point', name: 'Point_门缝余光', enabled: true,
      color: '#c2d989', intensity: 28.0, pos: [0.0, 1.55, -11.6], distance: 11.5, decay: 2.0, castShadow: false,
      bounceStrength: 0.64, bouncePos: [0.0, 1.55, -9.8], bounceColor: '#99ad6e', bounceDist: 10.5
    },
    {
      id: 'point_cage', type: 'point', name: 'Point_隔离笼绿灯', enabled: true,
      color: '#46d983', intensity: 24.0, pos: [3.65, 2.55, -3.1], distance: 9.5, decay: 2.0, castShadow: false,
      bounceStrength: 0.68, bouncePos: [4.25, 1.65, -3.1], bounceColor: '#48ad72', bounceDist: 8.8
    },
    {
      id: 'point_desk', type: 'point', name: 'Point_值守台台灯', enabled: true,
      color: '#ffca78', intensity: 22.0, pos: [-3.1, 1.45, -7.2], distance: 8.5, decay: 2.0, castShadow: false,
      bounceStrength: 0.6, bouncePos: [-3.95, 1.6, -7.2], bounceColor: '#c9a168', bounceDist: 8.0
    },
    {
      id: 'point_corr_l', type: 'point', name: 'Point_B08支廊暗灯', enabled: true,
      color: '#52aba0', intensity: 14.0, pos: [-11.4, 2.45, -10.0], distance: 9.5, decay: 2.0, castShadow: false,
      bounceStrength: 0.4, bouncePos: [-10.2, 1.25, -10.0], bounceColor: '#46827b', bounceDist: 7.5
    },
    {
      id: 'point_corr_r', type: 'point', name: 'Point_右维护廊暗灯', enabled: true,
      color: '#cf914d', intensity: 12.0, pos: [11.2, 2.45, -10.0], distance: 9.5, decay: 2.0, castShadow: false,
      bounceStrength: 0.4, bouncePos: [10.0, 1.25, -10.0], bounceColor: '#996d3f', bounceDist: 7.5
    }
  ]
}

export const LIGHT_RIG_PRESETS = {
  apoc_cyan: {
    label: '末日冷青',
    post: { exposure: 1.02, contrast: 1.06, saturation: 1.04, bloom: 0.14, bloomTh: 1.25, fog: 0.028, fogCol: '#07090b', gi: 1.0 },
    build: () => getDefaultLightActors()
  },
  red_alert: {
    label: '应急红警',
    post: { exposure: 1.0, contrast: 1.12, saturation: 1.12, bloom: 0.2, bloomTh: 1.1, fog: 0.032, fogCol: '#0a0505', gi: 1.1 },
    build: () => [
      { id: 'sky_main', type: 'sky', name: 'SkyLight_红警微光', enabled: true, color: '#4f2020', groundColor: '#0c0505', intensity: 0.09, envIntensity: 0.1 },
      { id: 'dir_door', type: 'directional', name: 'Dir_门缝暗光', enabled: true, color: '#c47462', intensity: 1.6, pos: [0.4, 3.4, -17.5], target: [0, 0.6, 0.5], castShadow: true, bounceStrength: 0.65, bouncePos: [0, 1.8, -9.8] },
      { id: 'spot_hero', type: 'spot', name: 'Spot_主角红警', enabled: true, color: '#ff9678', intensity: 38.0, pos: [-2.05, 4.45, 4.25], target: [-0.9, 0.0, 2.25], distance: 12.5, decay: 2.0, angle: 40, penumbra: 0.88, castShadow: true, bounceStrength: 0.4, bouncePos: [-0.35, 0.52, 3.35] },
      { id: 'point_beacon', type: 'point', name: 'Point_主警报红灯', enabled: true, color: '#ff2f24', intensity: 38.0, pos: [0.0, 4.05, -11.8], distance: 14.0, decay: 2.0, castShadow: false, pulseTag: 'beacon', bounceStrength: 0.65, bouncePos: [0, 2.0, -9.5] },
      { id: 'point_mid_red', type: 'point', name: 'Point_大厅红警点光', enabled: true, color: '#d9382d', intensity: 34.0, pos: [0.0, 3.8, 0.5], distance: 12.5, decay: 2.0, castShadow: false, pulseTag: 'beacon', bounceStrength: 0.6 },
      { id: 'point_cage', type: 'point', name: 'Point_隔离笼绿灯', enabled: true, color: '#3bc97c', intensity: 18.0, pos: [3.65, 2.55, -3.1], distance: 8.5, decay: 2.0, castShadow: false, bounceStrength: 0.6 }
    ]
  },
  dawn_back: {
    label: '破晓逆光',
    post: { exposure: 1.05, contrast: 1.06, saturation: 1.06, bloom: 0.16, bloomTh: 1.2, fog: 0.026, fogCol: '#0f0c0a', gi: 1.2 },
    build: () => [
      { id: 'sky_main', type: 'sky', name: 'SkyLight_破晓暗调', enabled: true, color: '#787e8a', groundColor: '#1a140f', intensity: 0.14, envIntensity: 0.16 },
      { id: 'dir_door', type: 'directional', name: 'Dir_破晓强逆光', enabled: true, color: '#ffc97a', intensity: 4.0, pos: [0.45, 2.8, -17.5], target: [0.0, 0.5, 2.0], castShadow: true, bounceStrength: 0.85, bouncePos: [0.0, 1.8, -9.4], bounceColor: '#e0ae6e', bounceDist: 14.5 },
      { id: 'spot_sky_out', type: 'spot', name: 'Spot_室外破晓天幕', enabled: true, color: '#ffdda1', intensity: 130.0, pos: [0.0, 7.6, -13.6], target: [0.0, 4.4, -38.5], distance: 46, decay: 0.7, angle: 72, penumbra: 0.9, castShadow: false, bounceStrength: 0.0 },
      { id: 'spot_hero', type: 'spot', name: 'Spot_主角轮廓', enabled: true, color: '#ffd9ad', intensity: 38.0, pos: [-2.0, 4.3, 4.2], target: [-0.9, 0.0, 2.2], distance: 13.0, decay: 2.0, angle: 42, penumbra: 0.88, castShadow: true, bounceStrength: 0.4, bouncePos: [-0.35, 0.52, 3.35] },
      { id: 'point_door', type: 'point', name: 'Point_门缝晨光', enabled: true, color: '#ffca7a', intensity: 36.0, pos: [0.0, 1.5, -11.4], distance: 12.5, decay: 2.0, castShadow: false, bounceStrength: 0.68 }
    ]
  },
  studio_bright: {
    label: '棚拍审阅',
    post: { exposure: 1.06, contrast: 1.0, saturation: 1.0, bloom: 0.04, bloomTh: 1.8, fog: 0.008, fogCol: '#141416', gi: 0.8 },
    build: () => [
      { id: 'sky_main', type: 'sky', name: 'SkyLight_棚拍环境', enabled: true, color: '#c8cdd4', groundColor: '#36393e', intensity: 0.72, envIntensity: 0.32 },
      { id: 'dir_key', type: 'directional', name: 'Dir_主审阅光', enabled: true, color: '#f5f2ed', intensity: 1.25, pos: [-4.5, 8.0, 7.5], target: [0.0, 1.0, -2.0], castShadow: true, bounceStrength: 0.0 },
      { id: 'spot_ceil_front', type: 'spot', name: 'Spot_顶柔光_前', enabled: true, color: '#f2f4f6', intensity: 54.0, pos: [0.0, 4.7, 2.4], target: [0.0, 0.0, 2.4], distance: 15, decay: 1.6, angle: 64, penumbra: 0.95, castShadow: false, bounceStrength: 0.45 },
      { id: 'spot_ceil_mid', type: 'spot', name: 'Spot_顶柔光_中', enabled: true, color: '#eef0f2', intensity: 54.0, pos: [0.0, 4.7, -4.6], target: [0.0, 0.0, -4.6], distance: 15, decay: 1.6, angle: 64, penumbra: 0.95, castShadow: false, bounceStrength: 0.45 }
    ]
  },
  pitch_black: {
    label: '全灭黑灯',
    post: { exposure: 0.92, contrast: 1.05, saturation: 1.0, bloom: 0.08, bloomTh: 1.3, fog: 0.03, fogCol: '#040405', gi: 1.0 },
    build: () => []
  }
}

let rectLibInitialized = false

export function createLightManager(scene) {
  const lightRoot = new THREE.Group()
  lightRoot.name = 'ue5LightActors'
  const bounceRoot = new THREE.Group()
  bounceRoot.name = 'ue5DiffuseBounceGI'
  const gizmoRoot = new THREE.Group()
  gizmoRoot.name = 'ue5LightGizmos'
  scene.add(lightRoot, bounceRoot, gizmoRoot)

  const entries = new Map() // id -> { spec, light, targetObj, bounceLight, gizmo }
  let showGizmos = true
  let selectedId = null
  let giIntensity = 0.9
  let lastMod = { beaconPulse: 1.0 }

  function ensureRectLib() {
    if (!rectLibInitialized) {
      RectAreaLightUniformsLib.init()
      rectLibInitialized = true
    }
  }

  function disposeObject(obj) {
    obj.traverse?.((ch) => {
      if (ch.geometry) ch.geometry.dispose()
      if (ch.material) {
        if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose())
        else ch.material.dispose()
      }
    })
  }

  function clearAll() {
    for (const entry of entries.values()) {
      lightRoot.remove(entry.light)
      if (entry.targetObj) lightRoot.remove(entry.targetObj)
      if (entry.bounceLight) {
        bounceRoot.remove(entry.bounceLight)
        entry.bounceLight.dispose?.()
      }
      if (entry.gizmo) {
        gizmoRoot.remove(entry.gizmo)
        disposeObject(entry.gizmo)
      }
      entry.light.dispose?.()
    }
    entries.clear()
    scene.environmentIntensity = 0.0
  }

  function buildGizmo(spec, isSel) {
    const g = new THREE.Group()
    const baseHex = spec.enabled ? (isSel ? '#ffffff' : spec.color || '#a1a1aa') : '#45454a'
    const col = new THREE.Color(baseHex)
    const opacity = spec.enabled ? (isSel ? 1.0 : 0.65) : 0.28
    const lineMat = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity })
    const dotMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: spec.enabled ? 0.9 : 0.26 })

    if (spec.type === 'point') {
      const s = isSel ? 0.16 : 0.09
      const sph = new THREE.Mesh(
        new THREE.OctahedronGeometry(s, 0),
        new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: spec.enabled ? (isSel ? 0.95 : 0.45) : 0.2 })
      )
      g.add(sph)
      if (isSel) {
        const pts = [
          new THREE.Vector3(-s * 1.8, 0, 0), new THREE.Vector3(s * 1.8, 0, 0),
          new THREE.Vector3(0, -s * 1.8, 0), new THREE.Vector3(0, s * 1.8, 0),
          new THREE.Vector3(0, 0, -s * 1.8), new THREE.Vector3(0, 0, s * 1.8)
        ]
        g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat))
        if (spec.distance > 0) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(spec.distance - 0.02, spec.distance, 48),
            new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.18 })
          )
          ring.rotation.x = -Math.PI / 2
          g.add(ring)
        }
      }
      g.position.set(...(spec.pos ?? [0, 2, 0]))
    } else if (spec.type === 'spot') {
      const pos = new THREE.Vector3(...(spec.pos ?? [0, 4, 0]))
      const tgt = new THREE.Vector3(...(spec.target ?? [0, 0, 0]))
      const core = new THREE.Mesh(new THREE.SphereGeometry(isSel ? 0.12 : 0.075, 8, 6), dotMat)
      g.add(core)
      const len = isSel ? 2.2 : 0.48
      const angRad = THREE.MathUtils.degToRad(spec.angle ?? 38)
      const r = Math.tan(Math.min(angRad, 1.3)) * len
      const segs = isSel ? 16 : 8
      const pts = []
      const ringPts = []
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2
        ringPts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -len))
      }
      for (let i = 0; i < segs; i++) {
        pts.push(new THREE.Vector3(0, 0, 0), ringPts[i])
        pts.push(ringPts[i], ringPts[(i + 1) % segs])
      }
      if (isSel) pts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -len))
      const sm = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: spec.enabled ? (isSel ? 0.85 : 0.36) : 0.16 })
      g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), sm))
      g.position.copy(pos)
      g.lookAt(tgt)
      g.rotateY(Math.PI)
    } else if (spec.type === 'rect') {
      const pos = new THREE.Vector3(...(spec.pos ?? [0, 4, 0]))
      const tgt = new THREE.Vector3(...(spec.target ?? [0, 0, 0]))
      const hw = (spec.width ?? 2) * 0.5
      const hh = (spec.height ?? 0.4) * 0.5
      const pts = [
        new THREE.Vector3(-hw, -hh, 0), new THREE.Vector3(hw, -hh, 0),
        new THREE.Vector3(hw, -hh, 0), new THREE.Vector3(hw, hh, 0),
        new THREE.Vector3(hw, hh, 0), new THREE.Vector3(-hw, hh, 0),
        new THREE.Vector3(-hw, hh, 0), new THREE.Vector3(-hw, -hh, 0)
      ]
      if (isSel) pts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0.9))
      const rm = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: spec.enabled ? (isSel ? 0.9 : 0.4) : 0.18 })
      g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), rm))
      if (isSel) {
        const plate = new THREE.Mesh(
          new THREE.PlaneGeometry(hw * 2, hh * 2),
          new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: spec.enabled ? 0.16 : 0.04 })
        )
        g.add(plate)
      }
      g.position.copy(pos)
      g.lookAt(tgt)
    } else if (spec.type === 'directional') {
      const pos = new THREE.Vector3(...(spec.pos ?? [0, 6, 4]))
      const tgt = new THREE.Vector3(...(spec.target ?? [0, 0, 0]))
      const sun = new THREE.Mesh(
        new THREE.OctahedronGeometry(isSel ? 0.2 : 0.12, 0),
        new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: spec.enabled ? (isSel ? 0.9 : 0.45) : 0.2 })
      )
      g.add(sun)
      const arrowLen = isSel ? 1.8 : 0.7
      const pts = [
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, arrowLen),
        new THREE.Vector3(0, 0, arrowLen), new THREE.Vector3(-0.14, 0, arrowLen - 0.28),
        new THREE.Vector3(0, 0, arrowLen), new THREE.Vector3(0.14, 0, arrowLen - 0.28)
      ]
      const dm = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: spec.enabled ? (isSel ? 0.85 : 0.42) : 0.18 })
      g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), dm))
      g.position.copy(pos)
      g.lookAt(tgt)
    } else if (spec.type === 'sky') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(isSel ? 0.3 : 0.2, 0.011, 6, 24),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: spec.enabled ? (isSel ? 0.85 : 0.34) : 0.14 })
      )
      ring.rotation.x = Math.PI / 2
      if (isSel) {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.26, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.42 })
        )
        g.add(dome)
      }
      g.add(ring)
      g.position.set(0, 4.55, -2.0)
    }
    return g
  }

  function calcBounceIntensity(spec, mult = 1.0) {
    if (!spec.enabled || spec.type === 'sky') return 0
    const bStr = spec.bounceStrength ?? (spec.type === 'spot' ? 0.38 : spec.type === 'directional' ? 0.42 : 0.24)
    if (bStr <= 0.001 || giIntensity <= 0.001) return 0
    const baseI = spec.intensity ?? 0
    // Three.js r155+ 使用物理坎德拉单位（decay=2），反弹光需按表面反照率与距离平方合理标定，
    // 才能让墙面、拱顶与人物暗面真实吃到底色漫反射色溢（Color Bleeding）
    const raw = spec.type === 'directional' ? baseI * 4.8 * bStr : baseI * 0.62 * bStr
    return raw * giIntensity * mult
  }

  function createBounceLight(spec) {
    if (spec.type === 'sky') return null
    const bStr = spec.bounceStrength ?? (spec.type === 'spot' ? 0.38 : spec.type === 'directional' ? 0.42 : 0.24)
    if (bStr <= 0) return null
    const bCol = spec.bounceColor ? new THREE.Color(spec.bounceColor) : computeBounceColor(spec.color)
    const bDist = spec.bounceDist ?? (spec.type === 'directional' ? 14.0 : Math.max(6.5, (spec.distance ?? 9.0) * 0.85))
    const bl = new THREE.PointLight(bCol, calcBounceIntensity(spec, lastMod.beaconPulse), bDist, 2.0)
    const bp = computeBouncePos(spec)
    bl.position.set(bp[0], bp[1], bp[2])
    bl.castShadow = false
    bl.visible = Boolean(spec.enabled && giIntensity > 0.001)
    return bl
  }

  function createEntry(spec) {
    let light
    let targetObj = null
    if (spec.type === 'directional') {
      light = new THREE.DirectionalLight(spec.color ?? '#ffffff', spec.enabled ? (spec.intensity ?? 1) : 0)
      light.position.set(...(spec.pos ?? [0, 6, 4]))
      targetObj = new THREE.Object3D()
      targetObj.position.set(...(spec.target ?? [0, 0, 0]))
      light.target = targetObj
      light.castShadow = Boolean(spec.castShadow)
      light.shadow.mapSize.set(1024, 1024)
      light.shadow.bias = -0.0005
      light.shadow.normalBias = 0.03
      light.shadow.camera.near = 0.5
      light.shadow.camera.far = 34
      light.shadow.camera.left = -8.5
      light.shadow.camera.right = 8.5
      light.shadow.camera.top = 6.5
      light.shadow.camera.bottom = -2.5
    } else if (spec.type === 'point') {
      light = new THREE.PointLight(
        spec.color ?? '#ffffff',
        spec.enabled ? (spec.intensity ?? 5) : 0,
        spec.distance ?? 8,
        spec.decay ?? 2.0
      )
      light.position.set(...(spec.pos ?? [0, 2.5, 0]))
      light.castShadow = Boolean(spec.castShadow)
      if (light.castShadow) {
        light.shadow.mapSize.set(512, 512)
        light.shadow.bias = -0.0005
      }
    } else if (spec.type === 'spot') {
      light = new THREE.SpotLight(
        spec.color ?? '#ffffff',
        spec.enabled ? (spec.intensity ?? 14) : 0,
        spec.distance ?? 10.5,
        THREE.MathUtils.degToRad(spec.angle ?? 38),
        spec.penumbra ?? 0.86,
        spec.decay ?? 2.0
      )
      light.position.set(...(spec.pos ?? [0, 4, 2]))
      targetObj = new THREE.Object3D()
      targetObj.position.set(...(spec.target ?? [0, 0, 0]))
      light.target = targetObj
      light.castShadow = Boolean(spec.castShadow)
      light.shadow.mapSize.set(1024, 1024)
      light.shadow.bias = -0.0004
      light.shadow.normalBias = 0.025
    } else if (spec.type === 'rect') {
      ensureRectLib()
      light = new THREE.RectAreaLight(
        spec.color ?? '#ffffff',
        spec.enabled ? (spec.intensity ?? 4) : 0,
        spec.width ?? 2.0,
        spec.height ?? 0.36
      )
      light.position.set(...(spec.pos ?? [0, 4.5, 0]))
      light.lookAt(...(spec.target ?? [0, 0, 0]))
    } else {
      light = new THREE.HemisphereLight(
        spec.color ?? '#5b7085',
        spec.groundColor ?? '#050608',
        spec.enabled ? (spec.intensity ?? 0.05) : 0
      )
    }
    light.visible = Boolean(spec.enabled)
    lightRoot.add(light)
    if (targetObj) lightRoot.add(targetObj)

    const bounceLight = createBounceLight(spec)
    if (bounceLight) bounceRoot.add(bounceLight)

    const gizmo = buildGizmo(spec, spec.id === selectedId)
    gizmoRoot.add(gizmo)
    entries.set(spec.id, { spec, light, targetObj, bounceLight, gizmo })
  }

  function syncSkyEnvironment() {
    let totalEnv = 0
    for (const { spec } of entries.values()) {
      if (spec.type === 'sky' && spec.enabled) {
        totalEnv += spec.envIntensity ?? (spec.intensity ?? 0) * 0.8
      }
    }
    scene.environmentIntensity = Math.max(0, Math.min(2.0, totalEnv))
  }

  function syncLights(specs, selId = selectedId) {
    selectedId = selId
    clearAll()
    if (Array.isArray(specs)) {
      specs.forEach((s) => createEntry(s))
    }
    syncSkyEnvironment()
    applyPulseMod(lastMod)
  }

  function updateOneLight(spec) {
    const entry = entries.get(spec.id)
    if (!entry) return
    entry.spec = spec
    const { light, targetObj, bounceLight } = entry
    light.visible = Boolean(spec.enabled)
    light.color.set(spec.color ?? '#ffffff')
    const baseI = spec.enabled ? (spec.intensity ?? 0) : 0
    const mod = spec.pulseTag === 'beacon' ? lastMod.beaconPulse : 1.0
    light.intensity = baseI * mod

    if (spec.type === 'directional') {
      light.position.set(...(spec.pos ?? [0, 6, 4]))
      targetObj?.position.set(...(spec.target ?? [0, 0, 0]))
      light.castShadow = Boolean(spec.castShadow)
    } else if (spec.type === 'point') {
      light.position.set(...(spec.pos ?? [0, 2.5, 0]))
      light.distance = spec.distance ?? 8
      light.decay = spec.decay ?? 2.0
      light.castShadow = Boolean(spec.castShadow)
    } else if (spec.type === 'spot') {
      light.position.set(...(spec.pos ?? [0, 4, 2]))
      targetObj?.position.set(...(spec.target ?? [0, 0, 0]))
      light.distance = spec.distance ?? 10.5
      light.decay = spec.decay ?? 2.0
      light.angle = THREE.MathUtils.degToRad(spec.angle ?? 38)
      light.penumbra = spec.penumbra ?? 0.86
      light.castShadow = Boolean(spec.castShadow)
    } else if (spec.type === 'rect') {
      light.position.set(...(spec.pos ?? [0, 4.5, 0]))
      light.width = spec.width ?? 2.0
      light.height = spec.height ?? 0.36
      light.lookAt(...(spec.target ?? [0, 0, 0]))
    } else if (spec.type === 'sky') {
      light.groundColor.set(spec.groundColor ?? '#050608')
      syncSkyEnvironment()
    }

    if (bounceLight) {
      const bp = computeBouncePos(spec)
      bounceLight.position.set(bp[0], bp[1], bp[2])
      bounceLight.color.copy(spec.bounceColor ? new THREE.Color(spec.bounceColor) : computeBounceColor(spec.color))
      const bi = calcBounceIntensity(spec, mod)
      bounceLight.intensity = bi
      bounceLight.visible = bi > 0.001
    }

    if (entry.gizmo) {
      gizmoRoot.remove(entry.gizmo)
      disposeObject(entry.gizmo)
    }
    entry.gizmo = buildGizmo(spec, spec.id === selectedId)
    gizmoRoot.add(entry.gizmo)
  }

  function applyPulseMod(mod = {}) {
    lastMod = { beaconPulse: mod.beaconPulse ?? 1.0 }
    for (const { spec, light, bounceLight } of entries.values()) {
      if (!spec.enabled) {
        light.intensity = 0
        if (bounceLight) { bounceLight.intensity = 0; bounceLight.visible = false }
        continue
      }
      const mult = spec.pulseTag === 'beacon' ? lastMod.beaconPulse : 1.0
      light.intensity = (spec.intensity ?? 0) * mult
      if (bounceLight) {
        const bi = calcBounceIntensity(spec, mult)
        bounceLight.intensity = bi
        bounceLight.visible = bi > 0.001
      }
    }
  }

  function setGIIntensity(val) {
    giIntensity = Math.max(0, Math.min(2.5, Number(val) || 0))
    applyPulseMod(lastMod)
  }

  function getTotalEnergy() {
    let sum = 0
    for (const { spec } of entries.values()) {
      if (spec.enabled) sum += spec.intensity ?? 0
    }
    return sum
  }

  function setSelected(id) {
    if (selectedId === id) return
    const prev = entries.get(selectedId)
    selectedId = id
    if (prev) {
      gizmoRoot.remove(prev.gizmo)
      disposeObject(prev.gizmo)
      prev.gizmo = buildGizmo(prev.spec, false)
      gizmoRoot.add(prev.gizmo)
    }
    const next = entries.get(selectedId)
    if (next) {
      gizmoRoot.remove(next.gizmo)
      disposeObject(next.gizmo)
      next.gizmo = buildGizmo(next.spec, true)
      gizmoRoot.add(next.gizmo)
    }
  }

  function setGizmosVisible(vis) {
    showGizmos = Boolean(vis)
    gizmoRoot.visible = showGizmos
  }

  return {
    syncLights,
    updateOneLight,
    applyPulseMod,
    setGIIntensity,
    getGIIntensity: () => giIntensity,
    getTotalEnergy,
    setSelected,
    setGizmosVisible,
    isGizmosVisible: () => showGizmos,
    getCount: () => entries.size
  }
}
