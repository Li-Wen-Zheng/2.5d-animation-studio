# 公共音效库（`shared/audio/`）

供仓库内 **所有动画项目与连载剧集**（`projects/<项目名>/episodes/epXX/`）共用的免费/CC0 音效库。

## 目录结构

- `packs/` — 外部下载的 **CC0 公有领域** 完整音效包（可商用、无需署名）：
  - `impact-sounds/`（Kenney Impact Sounds，133 个文件）：真实混凝土/木板/地毯/草地/雪地脚步声、重型金属撞击、铁板撞击、拳击、玻璃碎裂、闷响等。
  - `digital-audio/`（Kenney Digital Audio，67 个文件）：电子警报、双音/三音提示、降频/升频、科幻告警音。
  - `interface-sounds/`（Kenney Interface Sounds，103 个文件）：按键、开关、卡片、确认/关闭等 UI/交互音效。
- `sfx/` — 跨项目高频场景专用 WAV（`genny` 离线合成 + `edge-tts` 多角色中文群像混音）：
  - 警报与辐射：`alarm_red_alert.wav`、`alarm_air_raid.wav`、`geiger_ambient.wav`、`geiger_spike.wav`
  - 防空洞与物理：`door_blast_slam.wav`、`door_creak.wav`、`bunker_vent_drone.wav`、`card_flip.wav`
  - 情绪与生物：`heartbeat_slow.wav`、`heartbeat_fast.wav`、`monster_growl.wav`
  - 混乱与人群人声：`crowd_walla_bed.wav`（通用底噪）、`crowd_zh_murmur.wav`（中文避难低语群像）、`crowd_zh_panic.wav`（中文惊慌拥挤喊叫）、`crowd_zh_chaos.wav`（中文混乱逃散与安保喝止）
- `catalog.json` — 机器可读全量分类索引。
- `genny_batch.json` — 可修改重渲的 `genny` 批量配方。

## 在项目中复用方式

浏览器端可直接通过相对/根路径 fetch，例如：
```js
const res = await fetch('/shared/audio/sfx/alarm_red_alert.wav')
```
或通过 `ffmpeg` / Python 混音后导出单轨 48kHz WAV 接入剧集的 `audio.js`，确保实时预览与 WebM 导出音画完全一致。
