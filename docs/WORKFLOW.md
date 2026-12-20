# 2.5D 动画制作五步工作流手册

本文档是 [AGENTS.md](../AGENTS.md) 的配套细则，供 agent 在每一步执行时对照检查。

## 目录结构

所有新动画项目位于 `projects/<项目名>/`：

```text
projects/
├── README.md
├── _template/                   # 模板（勿直接修改成某部具体作品）
└── <项目名>/
    ├── project.json             # 项目元信息（名称、类型、画风基线、帧率、分辨率、剧集列表）
    ├── story-bible.md           # 世界观、总故事线、整体画风规范、已发生剧情摘要
    ├── characters.json          # 全系列角色设定表（id、名字、配色、造型要点、2D绘制规格）
    └── episodes/
        └── ep01/                # 单集也统一放在 ep01；连载依次 ep02、ep03...
            ├── state.json       # 五步进度与确认闸门记录
            ├── script.md        # Step 2：本集故事、片段拆分、每段出场人物
            ├── camera-plan.md   # Step 4a：运镜与特效策略（先确认后开发）
            ├── index.html       # 阶段化 2.5D 预览器
            ├── scene.js         # Step 3a：3D 场景（Three.js）
            ├── actors2d.js      # Step 3b：2D 人物（Canvas 绘制融入 3D）
            ├── motion.js        # Step 4b：动作、表情、运镜实现与特效
            ├── audio.js         # Step 5a：Web Audio 音效与背景音乐
            ├── atmosphere.js    # Step 5b：灯光、雾效、色温、暗角、颗粒等氛围
            ├── main.js          # 预览器与阶段切换总控（含最终导出入口）
            └── exports/         # 经用户确认后导出的成品目录
```

---

## Step 1：立项与类型确认

**输入**：用户的初始想法。

**检查与必问**：
1. 用户是否说明了要做什么动画（主题、大致风格、受众或时长意向）？没说清的先问。
2. 用户是否明确说了是 **单集（`standalone`）** 还是 **连载（`series`）**？
   - **没说就必须问**，例如：「这部动画是做**单集**还是**连载**？如果是连载，这是第几集？项目文件夹叫什么名字？」
3. 如果是新建项目，运行：
   ```bash
   node scripts/new-project.mjs <项目名> --type <standalone|series> --title "<作品标题>"
   ```
   （项目名建议使用简短英文/拼音/中文且不含 `\/:*?"<>|` 等非法路径字符。）
4. 如果是**已有连载项目的第 2 集、第 3 集……**：
   - 先运行 `node scripts/new-project.mjs <项目名> --add-episode`（如尚未创建该集目录）。
   - **立刻记录**：进入 Step 2 前必须完整阅读前情资料。

**状态更新**：将 `state.json` 中 `step1_project.status` 设为 `"approved"`。

---

## Step 2：故事剧情与出场人物

**连载续集必读（第 2、3 集及以上）**：
在询问或构思剧情前，必须先读取：
- `projects/<项目名>/project.json`
- `projects/<项目名>/story-bible.md`
- `projects/<项目名>/characters.json`
- 所有前序剧集的 `projects/<项目名>/episodes/ep01/script.md`、`ep02/script.md`……

在向用户沟通时，简要复述前情（上一集结局、现有角色关系、未回收伏笔），再讨论本集剧情，保证连贯。

**必问（若用户一开始没说具体故事流程）**：
1. 这一集要讲什么故事（起因 → 经过 → 高潮 → 结尾）？
2. 预计时长（或大概分几个片段、每个片段几秒）？
3. **每个片段分别有哪些人物出场？**（含新角色说明：性格、造型、与其他角色关系。）
4. 本集是否有台词、字幕或纯视觉表演？

**产出**：
- 填写 `episodes/epXX/script.md`（包含故事梗概、分段表、每段出场人物、关键动作/情绪节点）。
- 如果是连载或新角色登场，同步更新 `story-bible.md`（前情摘要）和 `characters.json`（角色卡）。

**闸门**：把整理好的剧情梗概 + 片段出场表发给用户确认。**用户确认前不得进入 Step 3**。确认后更新 `state.json` 中 `step2_story.status = "approved"`。

---

## Step 3：场景与人物（2.5D：先 3D 场景，后 2D 人物）

**技术与画风硬约束**：
- 整体风格固定为 **2.5D**。
- **场景必须为 3D（Three.js 制作）**。
- **人物必须为 2D**（Canvas 2D 绘制为高分辨率透明贴图 `CanvasTexture`，按角色比例与朝向融入 3D 空间，可保留纸片立体感、阴影与层次）。

### 3a. 先做 3D 场景
1. 先和用户沟通并确定：
   - 整体画风细化（如：日系水彩、赛博霓虹、暖色调手绘插画、像素感、厚涂剪纸等）。
   - 场景构成（空间结构、前景/中景/远景、核心道具、地面/建筑/天空、时间段）。
2. 编写 `episodes/epXX/scene.js`。
3. 通过控制台启动预览并**自动打开默认浏览器**：
   ```bash
   node scripts/preview.mjs <项目名> --ep <epXX> --stage scene
   ```
4. 询问用户场景是否满意（构图、比例、材质、色调、景深感等）。
   - **不满意**：严格按用户意见修改 `scene.js` → 提醒用户刷新浏览器（或重开预览）→ 再次询问。
   - **满意**：更新 `state.json` 中 `step3a_scene.status = "approved"`，**然后才允许开始 3b**。

### 3b. 后做 2D 人物
1. 与用户确认本集出场角色的 2D 造型细节（头身比、描边粗细、配色、服装细节、基础表情、与 3D 场景的融合方式）。
   - 若为连载旧角色，直接沿用 `characters.json` 中已确认的设定。
2. 编写 `episodes/epXX/actors2d.js`（可在 `stage=characters` 模式下站在已确认的 3D 场景里展示所有出场角色）。
3. 通过控制台打开默认浏览器预览：
   ```bash
   node scripts/preview.mjs <项目名> --ep <epXX> --stage characters
   ```
4. 询问用户人物是否满意（形象、配色、描边、比例、站位与场景融合度）。
   - **不满意**：按反馈修改 `actors2d.js` → 刷新复审。
   - **满意**：更新 `state.json` 中 `step3b_characters.status = "approved"`，进入 Step 4。

---

## Step 4：人物动作、运镜方式与特效

**严禁直接写代码！必须先出运镜策略！**

### 4a. 先提交运镜策略
编写 `episodes/epXX/camera-plan.md`，至少包含：
- **分段镜头表**：每段的景别（远景/全景/中景/近景/特写）、机位角度、运镜方式（固定/推/拉/摇/移/环绕/跟拍/切镜/震动）、时长与帧区间。
- **转场方式**（硬切、甩镜、遮挡转场等）。
- **特效规划**（速度线、冲击帧、粒子、拖尾、光晕、文字拟声等）。
- **重点表演节奏**（蓄力、定帧、缓冲、情绪转折）。

将 `camera-plan.md` 摘要发给用户确认。**用户明确同意后**，更新 `state.json` 中 `step4a_camera_plan.status = "approved"`，才进入 4b。

### 4b. 实现人物动作、运镜与特效并预览
1. 按已同意的 `camera-plan.md` 与 `script.md` 编写 `episodes/epXX/motion.js`（人物位移、肢体/表情动画、镜头关键帧曲线、特效）。
2. 通过控制台启动预览并自动打开默认浏览器：
   ```bash
   node scripts/preview.mjs <项目名> --ep <epXX> --stage animation
   ```
3. 提醒用户在浏览器中播放、拖动时间轴或逐帧查看，并询问是否满意。
   - **不满意**：按意见修改 `motion.js`（如运镜策略也大改，同步更新 `camera-plan.md`）→ 刷新复审。
   - **满意**：更新 `state.json` 中 `step4b_animation.status = "approved"`，进入 Step 5。

---

## Step 5：音效、音乐、整体氛围与确认导出

### 5a. 添加音效、音乐与整体氛围
1. 询问用户偏好的氛围与听觉方向（若有未明确的风格，如：轻快/紧张/抒情、是否有环境音、整体冷暖光影、雾气/暗角/颗粒感等）。
2. 编写：
   - `episodes/epXX/audio.js`（基于 Web Audio API 生成或加载的 BGM、环境音、动作音效，严格对齐帧号/时间轴）。
   - `episodes/epXX/atmosphere.js`（灯光升级、色温色调、雾效、体积光感、暗角、胶片颗粒、景深感等画面表现）。
3. 通过控制台启动最终预览并自动打开默认浏览器：
   ```bash
   node scripts/preview.mjs <项目名> --ep <epXX> --stage final
   ```
4. 询问用户整体视听效果是否满意。
   - **不满意**：按意见调整 `audio.js` / `atmosphere.js`（及必要的画面细节）→ 刷新复审。
   - **满意**：更新 `state.json` 中 `step5a_polish.status = "approved"`。

### 5b. 最终导出确认（硬性闸门）
- **绝对禁止在用户未明确要求导出时自动导出视频。**
- 向用户确认导出规格（分辨率、帧率、格式 WebM / 音轨开关、输出文件名），并明确询问：**「是否确认现在导出最终视频？」**
- 收到用户**明确确认**后：
  - 通过预览页面中的「导出视频」按钮（复用 `/demo/src/video.js` 逐帧编码）或导出脚本将成品保存到 `projects/<项目名>/episodes/epXX/exports/`。
  - 更新 `state.json` 中 `step5b_export.status = "approved"` 并记录导出文件名。
  - 如果是连载，提醒将本集关键结局与新伏笔补充进 `story-bible.md`，方便下一集衔接。
