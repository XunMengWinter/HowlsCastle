# HowlsCastle 开发指南

本文件适用于整个仓库。项目是可离线运行的 Three.js 互动场景，使用 TypeScript、Vite 和 npm。日常沟通和项目文档优先使用中文。

## 开始工作

- 先查看 `git status --short` 和相关文件，保留已有改动。
- 建议使用 Node.js 22.13+。首次安装用 `npm ci`，启动本地服务用 `npm run dev`。使用仓库内的 `package-lock.json`。
- 克隆后可直接使用 `public/` 的运行资产。常规开发和构建无需原始模型、Tripo 或 cwebp。

## 模块和约定

- `src/main.ts` 负责资源加载、生命周期与渲染循环。每帧变化使用传入的秒数 `dt`，避免依赖固定帧率。
- `src/walk.ts` 维护步态和落点，`src/metal.ts` 根据模拟结果更新机械结构。支撑脚固定在世界坐标，地面高度统一由 `src/math.ts` 的 `ground` 计算。
- `src/meadow.ts` 维护景观分块，`src/hamlet.ts`、`src/sky.ts` 和 `src/effects.ts` 负责村庄、天空和动态细节。留意分块回收、共享几何体和材质的生命周期。
- `src/camera.ts` 处理视角与移动，`src/ui.ts`、`index.html`、`src/style.css` 组成界面。改动输入时兼顾键鼠、触屏和视角复位，并同步更新操作说明。
- `src/sound.ts` 使用 Web Audio，声音默认关闭，由用户手势开启。
- 沿用现有 TypeScript 风格，使用单引号、两空格缩进和无行尾分号。保持改动聚焦。

## 资产和离线版

- 保留本地 `设计资产/` 中的原始 FBX 与贴图。仅在明确需要重新导出时运行 `npm run model`，它会改写 `public/hull.glb`，仅在 WebP 不存在时转换贴图。
- `public/hull.glb`、`public/enamel.webp` 和 `public/clouds.jpg` 是运行必需文件。调整资源名称、加载路径或新增资源时，同步检查 `scripts/standalone.mjs` 的内嵌逻辑。
- `dist/` 和根目录的离线 HTML 由构建生成。修改源文件后重新生成，保持这些产物和原始设计资产在 Git 之外。
- 画面和模型相关素材的范围见 README。不要在提交中包含凭据、本机绝对路径或未经说明的第三方资产。

## 验证

1. 改动步态、地形或机械结构时运行 `npm test`，检查落脚、转向与暂停。
2. 改动代码、样式或打包逻辑时运行 `npm run build`，检查 TypeScript、网站构建和单文件输出。
3. 画面及交互变更可用 `npm run check -- quick` 预览首屏，或用 `npm run check` 在 Chrome 中跑完整离线流程。检查特写、昼夜、天气、自由漫游和竖屏画面。这些命令会刷新 `screenshots/`，仅提交需要更新的截图。
4. 提交前检查 `git diff --cached --check` 和暂存文件列表。说明实际完成的检查，区分浏览器模拟与真机测试。
