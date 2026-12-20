# projects/ — 新动画项目存放目录

所有新制作的动画都必须存放在本目录下，**每个项目单独一个文件夹**：`projects/<项目名>/`。

- `_template/`：标准 2.5D 动画项目模板（3D Three.js 场景 + 2D 人物），请勿直接在此目录制作正式作品。
- 创建新项目请使用：
  ```bash
  node scripts/new-project.mjs <项目名> --type standalone --title "<作品标题>"
  # 或连载：
  node scripts/new-project.mjs <项目名> --type series --title "<作品标题>"
  ```
- 为已有连载新增下一集（会自动继承 `story-bible.md` 与 `characters.json` 路径）：
  ```bash
  node scripts/new-project.mjs <项目名> --add-episode
  ```
- 打开项目仪表盘或预览指定阶段：
  ```bash
  node scripts/preview.mjs
  node scripts/preview.mjs <项目名> --ep ep01 --stage scene
  ```

详细工作流请查看仓库根目录的 [AGENTS.md](../AGENTS.md) 与 [docs/WORKFLOW.md](../docs/WORKFLOW.md)。
