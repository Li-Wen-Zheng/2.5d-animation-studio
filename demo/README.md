# 《叠影》 · 既有原型工作台（归档参考）

本目录保存仓库早期的可离线运行动画原型《叠影》及其历史产物（`archive/`）。

- **新动画项目请勿放在这里**，统一放在根目录的 `projects/<项目名>/`（详见 [AGENTS.md](../AGENTS.md)）。
- 双击 [index.html](index.html)（支持 WebGL 2 的 Chrome 或 Edge），页面会读取同目录的 `studio.css` 与 `dist/studio.js`，无需启动服务器。
- `src/video.js` 提供的 WebCodecs WebM 编码器（VP8 + 可选 Opus 音轨）目前被新项目模板复用。

## 目录内容

| 路径 | 说明 |
| --- | --- |
| `index.html` / `studio.css` | 离线工作台页面与样式 |
| `src/motion.js` | 分镜、基础动作、关键帧插值与工程参数校验 |
| `src/actors.js` | 机械角色、两段式 IK 关节求解、动态面罩纹理 |
| `src/stage.js` | 三维屋顶场景、镜头、灯光、骨骼辅助线、拖尾与冲击特效 |
| `src/layers.js` | 第三方角色（Spine / Live2D）和屏幕合成扩展点 |
| `src/app.js` | 时间轴、编辑、撤销重做、工程导入导出 |
| `src/video.js` | 逐帧编码与 WebM 封装 |
| `src/slice/` | 12 秒二维动画《最后一片》（`acting.js`、`figure.js`、`faces.js`、`diner.js`、`movie.js`、`sound.js`） |
| `dist/` | 打包产物（`studio.js` 与 `THREE-LICENSE.txt`） |
| `archive/` | 原 `work/` 归档（`videos/`、`packages/`、`scripts/`、`temp-frames/`，已在 `.gitignore` 中忽略） |

## 常用操作（原原型）

- **《最后一片》**：默认选中 12 秒二维动画（288 帧）。空格播放/暂停，方向键逐帧查看，拖动画面平移多层场景，滚轮缩放。四个接触点分别是第 72 帧对拳、第 122 帧上勾拳、第 155 帧伸长手臂反击和第 193 帧飞踢。
- **三维样片**：「双人攻防」第 24 帧直拳接触、第 51 帧下潜闪避、第 70 帧侧踢格挡；「肢体表演」可微调赤焰/青岚关键帧偏移。拖动环绕、滚轮缩放，按 `Esc` 退出全屏。
- **编辑与工程**：滑杆记录相对原动作的偏移，双击滑杆归零，`Ctrl+Z` 撤销、`Ctrl+Y` 重做；支持 JSON 工程导入导出及浏览器本地草稿。
- **导出**：导出 PNG（含骨骼辅助线）或 WebM（1280×720，24 FPS，自动隐藏骨骼，需浏览器支持 WebCodecs）。

## 开发与扩展

- 修改 `demo/src/` 后，在仓库根目录运行 `npm.cmd run build` 重新打包到 `demo/dist/studio.js`，并运行 `npm.cmd test` 检查核心逻辑。
- 如需接入 **Spine** / **Live2D** / **GLB 3D 人物**，可在 `src/layers.js` 的 `extensions` 中注册工厂函数（提供 `sample({id, frame, time})` 与 `overlay(ctx, {id, frame})`），或按 `src/stage.js` 的 `joints` 结构接入 `GLTFLoader`。异步模型应在播放前完成加载，并注意对应运行库授权。
