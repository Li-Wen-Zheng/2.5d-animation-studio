# 2.5D 动画制作工作台

基于 **Three.js（3D 场景）+ Canvas 2D（2D 人物）** 的 2.5D 动画制作与协作工作空间。

> **Agent 入口**：开始任何新动画或续集任务前，请先阅读 [AGENTS.md](AGENTS.md) 和 [docs/WORKFLOW.md](docs/WORKFLOW.md)。

## 目录结构

```text
.
├── projects/          # ★ 所有新动画项目（每个项目一个文件夹，含 _template/ 模板）
├── scripts/           # 项目创建与自动打开默认浏览器的预览脚本
├── docs/              # 五步制作工作流手册（WORKFLOW.md）
├── tests/             # 自动化单元测试（工作流校验 + 原型核心逻辑）
├── demo/              # 既有原型《叠影》完整归档（详见 demo/README.md）
│   └── archive/       # 原 work/ 历史视频、压缩包、旧脚本与临时帧（已 gitignore）
├── node_modules/      # npm 依赖（Three.js 0.180.0 等）
├── AGENTS.md          # Agent 强制协作规则
├── package.json       # npm 脚本与依赖配置
└── README.md          # 本文件
```

## 快速开始

> Windows PowerShell 若限制 `npm.ps1`，请改用 `npm.cmd` 或直接运行 `node scripts/...`。

```bash
# 安装依赖（首次）
npm.cmd ci

# 启动项目控制台（自动用系统默认浏览器打开）
node scripts/preview.mjs

# 创建单集项目
node scripts/new-project.mjs <项目名> --type standalone --title "<中文标题>"

# 创建连载项目（自动建立 ep01）
node scripts/new-project.mjs <项目名> --type series --title "<中文标题>"

# 为连载项目新增下一集（ep02、ep03...）
node scripts/new-project.mjs <项目名> --add-episode

# 预览指定剧集与阶段（自动打开默认浏览器）
node scripts/preview.mjs <项目名> --ep ep01 --stage scene       # Step 3a：3D 场景
node scripts/preview.mjs <项目名> --ep ep01 --stage characters  # Step 3b：2D 人物
node scripts/preview.mjs <项目名> --ep ep01 --stage animation   # Step 4b：动作、运镜与特效
node scripts/preview.mjs <项目名> --ep ep01 --stage final       # Step 5：音效、音乐与氛围
```

## 五步制作流程

| 步骤 | 目标 | 核心确认闸门 |
| --- | --- | --- |
| **Step 1 立项与类型** | 确定项目名、主题、**单集 / 连载** | 未说明单集/连载时必须先询问，再创建 `projects/<项目名>/` |
| **Step 2 剧情与人物** | 确定本集故事与**每段出场人物** | 未说明剧情必须询问；连载第 2/3+ 集必须先读取前情与角色档案 |
| **Step 3 场景与人物** | **先 3D 场景，后 2D 人物**（2.5D） | 分别在默认浏览器预览审阅；场景满意后再做人物 |
| **Step 4 动作运镜特效** | **先运镜策略，后动作特效** | 先确认 `camera-plan.md`，再写 `motion.js` 并打开浏览器预览 |
| **Step 5 氛围音效与导出** | BGM/SFX + 灯光雾效 + 成品导出 | 终审满意且**用户明确确认导出后**，才执行导出 |

每个剧集的 `projects/<项目名>/episodes/epXX/state.json` 会记录各步骤确认状态，方便续做与跨对话衔接。

## 常用脚本与测试

```bash
# 运行全部单元测试（工作流 + 原型核心逻辑）
npm.cmd test

# 重新打包旧版原型 demo/dist/studio.js（仅在修改 demo/src/ 后需要）
npm.cmd run build
```

新动画项目模板位于 `projects/_template/`，采用原生 ES Modules + `importmap` 离线引用 `node_modules/three/`，**无需打包步骤**，改完代码直接刷新浏览器即可预览；导出视频功能直接复用 `demo/src/video.js`（WebCodecs VP8 + Opus WebM）。

## 相关文档

- [AGENTS.md](AGENTS.md) — Agent 进入仓库后的必读协作规则
- [docs/WORKFLOW.md](docs/WORKFLOW.md) — 五步制作流程完整操作细则
- [projects/README.md](projects/README.md) — 新项目命名与存放规范
- [demo/README.md](demo/README.md) — 旧版原型《叠影》使用与扩展说明
