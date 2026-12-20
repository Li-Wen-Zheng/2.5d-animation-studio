# AGENTS.md — 动画项目协作规则（必读）

你进入的是 **2.5D 动画制作工作台**（3D Three.js 场景 + 2D 人物）。
接到任何新动画或续集制作任务时，**先阅读本文件和 [docs/WORKFLOW.md](docs/WORKFLOW.md)**，严格按五步流程推进。

## 核心规则

1. **目录规范**：所有新制作的动画必须放在 `projects/<项目名>/` 下，**严禁**在仓库根目录或 `demo/` 中新建动画项目。
   - `demo/` 目录存放既有原型《叠影》（`index.html`、`src/`、`dist/`、`studio.css` 及 `archive/` 归档，保留参考，勿破坏）。
   - 使用 `npm run new-project` 创建新项目或为连载新增剧集。
2. **固定画风基线**：整体风格为 **2.5D** —— **场景为 3D（Three.js 制作），人物为 2D**（Canvas 2D 绘制并通过 `CanvasTexture` 等方式融入 3D 空间）。具体色调、材质、线条、光影气质需在第三步与用户确认。
3. **预览方式**：每当需要用户审阅场景、人物、动作运镜或最终成片时，**必须通过控制台启动本地服务并自动打开系统默认浏览器**：
   ```bash
   node scripts/preview.mjs <项目名> --ep <ep01> --stage <scene|characters|animation|final>
   ```
   （启动前若后台已有同端口服务，可复用或先停掉旧实例；不要只让用户自己双击 HTML 或只贴代码。）
4. **硬性确认闸门**：每一步涉及用户决策或满意度确认时，**必须停下来询问用户，等用户明确同意/满意后再进入下一步**。禁止一次把所有步骤做完。
5. **严禁擅自导出**：**第五步必须等用户明确说"确定导出/可以导出"之后，才能执行导出视频。**

---

## 五步制作流程总览（不可跳步、不可乱序）

| 步骤 | 目标 | 必问 / 必做 | 放行条件 |
| --- | --- | --- | --- |
| **Step 1 立项与类型** | 确定项目名、动画主题、**单集还是连载** | 若用户没说单集/连载 → **必须先问**。确定后用 `node scripts/new-project.mjs` 创建目录。若为连载第 2/3+ 集 → 定位已有目录并准备读取前情。 | 用户确认项目名、类型、集号 |
| **Step 2 剧情与人物** | 确定本集故事、分段结构、每段出场人物 | 若用户没说具体故事流程 → **必须在此询问**。**连载第 2 集及以上必须先读取** `story-bible.md`、`characters.json` 和前序 `episodes/epXX/script.md`！写入 `script.md`（必要时同步 `story-bible.md` / `characters.json`）。 | 用户确认剧情与各片段出场人物 |
| **Step 3 场景与人物（2.5D）** | **先 3D 场景，后 2D 人物** | **3a 场景**：与用户确认整体画风细则与场景内容 → 制作 `scene.js`（Three.js 3D）→ 控制台预览 `--stage scene`（自动打开默认浏览器）→ 询问是否满意，不满意就改。<br>**3b 人物**：**仅在场景确认满意后**制作 `actors2d.js`（2D 人物）→ 控制台预览 `--stage characters`（自动打开默认浏览器）→ 询问是否满意，不满意就改。 | 用户先确认场景满意，再确认人物满意 |
| **Step 4 动作、运镜与特效** | 先定运镜策略，再做动作特效 | **4a 运镜策略**：先写出 `camera-plan.md`（景别、机位、推拉摇移切、特效计划）**询问用户**。<br>**4b 实现与审阅**：**用户同意策略后**再写 `motion.js`（人物动作、表情、运镜、特效）→ 控制台预览 `--stage animation`（自动打开默认浏览器）→ 不满意就改。 | 用户先同意运镜策略，再确认实际动画满意 |
| **Step 5 音效音乐、氛围与导出** | BGM/SFX + 灯光色温氛围 + 最终导出 | 编写 `audio.js`（音效与音乐）与 `atmosphere.js`（灯光、雾效、后期氛围）→ 控制台预览 `--stage final`（自动打开默认浏览器）→ 询问用户是否满意。<br>**只有用户明确确认导出后**，才执行导出（写入 `episodes/epXX/exports/`）。 | 用户满意且**明确确认导出** |

## 常用命令

```bash
# 查看所有项目
node scripts/preview.mjs

# 创建单集项目
node scripts/new-project.mjs <项目名> --type standalone --title "<中文标题>"

# 创建连载项目（会自动建立 ep01）
node scripts/new-project.mjs <项目名> --type series --title "<中文标题>"

# 为连载项目新增下一集（ep02、ep03...）
node scripts/new-project.mjs <项目名> --add-episode

# 控制台启动预览并自动打开默认浏览器
node scripts/preview.mjs <项目名> --ep ep01 --stage scene
node scripts/preview.mjs <项目名> --ep ep01 --stage characters
node scripts/preview.mjs <项目名> --ep ep01 --stage animation
node scripts/preview.mjs <项目名> --ep ep01 --stage final

# 运行测试（修改脚本或根目录原型后）
npm.cmd test
```

## 状态记录

每一集的 `projects/<项目名>/episodes/epXX/state.json` 记录当前步骤与每项闸门的确认状态（`pending` / `approved`）。每次推进或得到用户确认后，必须同步更新该文件，这样下次开启新对话或制作续集时可以准确衔接。

完整操作细则请见 [docs/WORKFLOW.md](docs/WORKFLOW.md)。
