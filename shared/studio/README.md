# 全局导演工作台

第一集、第二集和新项目模板都从这里加载工作台。修改页面结构用 `layout.html`，样式用 `studio.css`，交互用 `studio.js`。共享入口 `main.js` 负责装配当前剧集的场景、人物、动作、音频和氛围模块。

每集的 `index.html` 只加载公共样式、Three.js 映射和该集的 `main.js`。后者调用 `startStudio(config)`，可按需传入以下配置。

- `title` 是单集标题。项目名和集号分别来自项目与剧集元数据。默认按项目名和集号隔离浏览器编辑记录，旧剧集可传入原有 `storageKey`。
- `stages` 列出可预览的阶段。只审阅场景时传入 `['scene']` 和已确认的 `timeline`，不会加载人物、动画或音频。进入后续阶段时同步启用对应入口。默认使用剧集 `motion.js` 的时间线。
- `views` 也可由 `buildScene` 返回，每项包含 `label`、`position`、`target`。场景可返回 `lightSpecs` 作为恢复默认布光的数据源。
- `cast` 定义角色分类，`tracks` 对应动作轨道。未提供动作轨道时显示剧本分段。各集可用 `camera.js` 的 `createCameraTrack` 管理独立镜头数据。

用仓库的 `scripts/preview.mjs` 启动预览。共享资源通过站点根目录加载，单独拷贝剧集文件夹不能脱离仓库运行。
