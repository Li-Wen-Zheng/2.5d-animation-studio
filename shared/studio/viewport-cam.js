import * as THREE from 'three'

/**
 * viewport-cam.js — 大厂引擎（UE5 / Blender / Maya）风格视口相机控制器
 * --------------------------------------------------
 * - 右键拖拽 (RMB)：第一人称自由环视（绕自身镜头位置旋转，杜绝走廊里甩飞）
 * - 右键 + WASD / QE：丝滑飞行穿梭（Shift 加速；按住右键滚动滚轮实时调节飞行速度，UE5 同款！）
 * - 中键拖拽 (MMB)：屏幕平面精准平移 (Pan)
 * - 左键拖拽 / Alt + 左键：绕焦点优雅环绕 (Orbit)
 * - 滚轮（未按右键）：沿视线方向无死角推进/拉远 (Dolly，永不卡死在 target 点)
 * - 单按 WASD / QE：同样支持即时飞行，便于笔记本触控板操作
 */
export function createViewportCamera(camera, domElement, { onStart, onChange, onEnd, onSpeedChange } = {}) {
  const target = new THREE.Vector3(0, 1.4, -4)
  let yaw = 0
  let pitch = 0
  let orbitDist = 6.0
  let flySpeed = 4.2 // m/s (UE5 default feel)
  let enabled = true

  let dragMode = null // 'look' | 'orbit' | 'pan' | null
  let lastX = 0
  let lastY = 0
  const keys = new Set()

  const _fwd = new THREE.Vector3()
  const _right = new THREE.Vector3()
  const _up = new THREE.Vector3()
  const _worldUp = new THREE.Vector3(0, 1, 0)
  const _vel = new THREE.Vector3()
  const _tmp = new THREE.Vector3()
  const _euler = new THREE.Euler(0, 0, 0, 'YXZ')

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

  function syncAnglesFromCamera() {
    _tmp.subVectors(target, camera.position)
    const dist = Math.max(0.25, _tmp.length())
    orbitDist = dist
    _tmp.normalize()
    yaw = Math.atan2(-_tmp.x, -_tmp.z)
    pitch = clamp(Math.asin(clamp(_tmp.y, -0.999, 0.999)), -1.48, 1.48)
  }

  function applyLook() {
    _euler.set(pitch, yaw, 0, 'YXZ')
    camera.quaternion.setFromEuler(_euler)
    camera.getWorldDirection(_fwd)
    target.copy(camera.position).addScaledVector(_fwd, orbitDist)
  }

  function applyOrbit() {
    _euler.set(pitch, yaw, 0, 'YXZ')
    _fwd.set(0, 0, -1).applyEuler(_euler)
    camera.position.copy(target).addScaledVector(_fwd, -orbitDist)
    camera.quaternion.setFromEuler(_euler)
  }

  function setPose(posArr, tgtArr) {
    camera.position.set(posArr[0], posArr[1], posArr[2])
    target.set(tgtArr[0], tgtArr[1], tgtArr[2])
    syncAnglesFromCamera()
    applyLook()
  }

  function getPose() {
    return {
      pos: [camera.position.x, camera.position.y, camera.position.z],
      tgt: [target.x, target.y, target.z]
    }
  }

  function setFlySpeed(v) {
    flySpeed = clamp(Number(v) || 4.2, 0.5, 24)
    onSpeedChange?.(flySpeed)
  }

  function getFlySpeed() {
    return flySpeed
  }

  function beginDrag(mode, e) {
    if (!enabled) return
    dragMode = mode
    lastX = e.clientX
    lastY = e.clientY
    domElement.setPointerCapture?.(e.pointerId)
    syncAnglesFromCamera()
    onStart?.(mode)
  }

  function onPointerDown(e) {
    if (!enabled) return
    if (e.button === 2) {
      e.preventDefault()
      beginDrag('look', e)
    } else if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      e.preventDefault()
      beginDrag('pan', e)
    } else if (e.button === 0) {
      e.preventDefault()
      beginDrag('orbit', e)
    }
  }

  function onPointerMove(e) {
    if (!dragMode || !enabled) return
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    if (dx === 0 && dy === 0) return

    const lookSens = 0.0038
    if (dragMode === 'look') {
      yaw -= dx * lookSens
      pitch = clamp(pitch - dy * lookSens, -1.48, 1.48)
      applyLook()
      onChange?.('look')
    } else if (dragMode === 'orbit') {
      yaw -= dx * lookSens * 1.15
      pitch = clamp(pitch - dy * lookSens * 1.15, -1.48, 1.48)
      applyOrbit()
      onChange?.('orbit')
    } else if (dragMode === 'pan') {
      const panScale = Math.max(0.003, orbitDist * 0.0014)
      camera.getWorldDirection(_fwd)
      _right.crossVectors(_fwd, _worldUp).normalize()
      _up.crossVectors(_right, _fwd).normalize()
      _tmp.set(0, 0, 0).addScaledVector(_right, -dx * panScale).addScaledVector(_up, dy * panScale)
      camera.position.add(_tmp)
      target.add(_tmp)
      onChange?.('pan')
    }
  }

  function onPointerUp(e) {
    if (!dragMode) return
    const finished = dragMode
    dragMode = null
    try { domElement.releasePointerCapture?.(e.pointerId) } catch {}
    onEnd?.(finished)
  }

  function onWheel(e) {
    if (!enabled) return
    e.preventDefault()
    // UE5 招牌手感：按住右键滚动滚轮 → 实时调节飞行速度！
    if (dragMode === 'look' || e.buttons === 2) {
      const mult = e.deltaY < 0 ? 1.18 : 1 / 1.18
      setFlySpeed(flySpeed * mult)
      return
    }
    // 普通滚轮：沿视线自由推进/拉远（永不卡死）
    syncAnglesFromCamera()
    onStart?.('dolly')
    const step = -Math.sign(e.deltaY) * Math.min(2.2, Math.max(0.28, flySpeed * 0.22))
    camera.getWorldDirection(_fwd)
    camera.position.addScaledVector(_fwd, step)
    target.addScaledVector(_fwd, step)
    onChange?.('dolly')
    onEnd?.('dolly')
  }

  function onContextMenu(e) {
    e.preventDefault()
  }

  function onKeyDown(e) {
    const tag = document.activeElement?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
      keys.add(e.code)
    }
  }

  function onKeyUp(e) {
    const had = keys.delete(e.code)
    if (had && keys.size === 0 && !dragMode) {
      onEnd?.('fly')
    }
  }

  function onBlur() {
    keys.clear()
    dragMode = null
  }

  function update(dt) {
    if (!enabled) return false
    const safeDt = Math.min(0.05, Math.max(0.001, dt))
    const input = _tmp.set(0, 0, 0)
    if (keys.size > 0) {
      camera.getWorldDirection(_fwd)
      _right.crossVectors(_fwd, _worldUp).normalize()
      if (keys.has('KeyW')) input.add(_fwd)
      if (keys.has('KeyS')) input.sub(_fwd)
      if (keys.has('KeyD')) input.add(_right)
      if (keys.has('KeyA')) input.sub(_right)
      if (keys.has('KeyE')) input.y += 1
      if (keys.has('KeyQ')) input.y -= 1
      if (input.lengthSq() > 0) input.normalize()
    }
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.6 : 1.0
    const goalX = input.x * flySpeed * sprint
    const goalY = input.y * flySpeed * sprint
    const goalZ = input.z * flySpeed * sprint
    // 丝滑惯性阻尼（UE5/Blender 飞行质感）
    const k = 1 - Math.exp(-14 * safeDt)
    _vel.x += (goalX - _vel.x) * k
    _vel.y += (goalY - _vel.y) * k
    _vel.z += (goalZ - _vel.z) * k

    if (_vel.lengthSq() > 0.00001) {
      if (keys.size > 0 && !dragMode) onStart?.('fly')
      camera.position.addScaledVector(_vel, safeDt)
      target.addScaledVector(_vel, safeDt)
      onChange?.('fly')
      return true
    }
    return false
  }

  domElement.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  domElement.addEventListener('wheel', onWheel, { passive: false })
  domElement.addEventListener('contextmenu', onContextMenu)
  document.addEventListener('keydown', onKeyDown)
  document.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)

  return {
    target,
    setPose,
    getPose,
    syncAnglesFromCamera,
    update,
    setFlySpeed,
    getFlySpeed,
    isDragging: () => dragMode !== null || keys.size > 0,
    setEnabled: (v) => { enabled = Boolean(v) },
    dispose: () => {
      domElement.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      domElement.removeEventListener('wheel', onWheel)
      domElement.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }
}
