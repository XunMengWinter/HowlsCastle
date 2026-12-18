# HowlsCastle 开发指南

本文件适用于整个仓库。项目是可离线运行的 Three.js 互动场景，使用 TypeScript、Vite 和 npm。日常沟通和项目文档优先使用中文。

## 开始工作

- 先查看 `git status --short` 和相关文件，保留已有改动。
- 日常开发建议使用 Node.js 22.13+。如需使用部署工具，另核对 `package-lock.json` 中 `node_modules/cf` 的 `engines.node` 范围。首次安装用 `npm ci`，启动本地服务用 `npm run dev`。
- 克隆后可直接使用 `public/` 的运行资产。常规开发和构建无需原始模型、Tripo 或 cwebp。

## 模块和约定

- `src/main.ts` 负责资源加载、生命周期与渲染循环。每帧变化使用传入的秒数 `dt`，避免依赖固定帧率。
- `src/castle.ts` 用 GLTFLoader 和 MeshoptDecoder 加载城堡。`Detail` 和 `Distant` 是可互换的机身网格，`Legs` 包含底盘和四条原腿。三者共用材质和坐标变换。切换机身精度时保留腿部骨骼，升级贴图时释放旧纹理。
- `src/chassis.ts` 统一模型坐标和关节位置。原模型以 +Y 为上、+X 为前，测量采用 16 单位高度，`mount` 转换到机身局部坐标。四足顺序为后 −Z、后 +Z、前 −Z、前 +Z，需与 `src/legs.ts` 的蒙皮索引和 `src/walk.ts` 的步态相位一致。
- `src/walk.ts` 预测落点，支撑脚的位置与朝向锁定在世界坐标。`src/metal.ts` 先更新机身姿态和世界矩阵，再由 `src/legs.ts` 求解髋、膝、踝。地面高度与足底方向统一使用 `src/math.ts` 的 `ground` 和 `normal`。
- `src/meadow.ts` 维护景观分块，`src/hamlet.ts`、`src/sky.ts` 和 `src/effects.ts` 负责村庄、天空和动态细节。留意分块回收、共享几何体和材质的生命周期。
- `src/camera.ts` 处理视角与移动，`src/ui.ts`、`index.html`、`src/style.css` 组成界面。改动输入时兼顾键鼠、触屏和视角复位，并同步更新操作说明。
- `src/photo/` 使用当前镜头的副本取景。K 摄影期间仅刷新冻结时刻的景物，不推进驾驶、起降、收集或天气。J 使用探索中的城堡，G 使用独立观景时钟。三者的按键和触控状态各自恢复。
- `src/world.ts`、`src/pasture/range.ts`、`src/snow/terrain.ts` 定义道路和地形，`src/landmarks.ts` 定义实体范围。`src/atlas.ts` 和 `src/travel.ts` 绘制地图并提供导航。当前地图为 184 列、184 行。读取旧档时需区分原四区 96 × 96 和北境 96 × 184，遍历迷雾时分别使用 `grid` 和 `rows`。
- `src/east/trails.ts` 统一东部道路、足迹、建筑和船只位置。桥面、溪水和海岸高度见 `src/east/terrain.ts`。改动时同步检查 `src/landmarks.ts` 的实体、`src/pasture/directions.ts` 的岔路和 J 机位。灯塔与白帆的灯号只在探索运行时推进。
- `src/journey.ts` 管理存档。当前存档格式为 3，地图标识为 `four-regions-3`。继续探索时按世界坐标迁移旧迷雾，保留原四区成就，牧场、雪山与东部足迹单独记录。详见[摄影与雪山记录](docs/north-and-photo.md)和[东部旅行指南](docs/east-journey.md)。
- `src/cruise/` 的巡航控制器使用现有 `Walker` 和 `Flight`，按 `route.ts` 中的同一组航点控制行走、起降、镜头与地图跳转。T 巡航单独使用 `howls-castle.cruise` 存储续播状态。保持原探索角色冻结，场景仅读取 `SceneProgress`。M 查看路线，K 拍摄当前巡航机位。详见[自动巡航](docs/auto-cruise.md)。
- `src/sound.ts` 使用 Web Audio，声音默认关闭，由用户手势开启。
- 沿用现有 TypeScript 风格，使用单引号、两空格缩进和无行尾分号。保持改动聚焦。

## 资产和离线版

- 保留本地 `设计资产/` 中的原始 GLB、旧 FBX 与贴图。仅在明确需要重新导出时运行 `npm run model`，它会从新 GLB 重新生成 `public/hull.glb` 与两档 WebP 贴图。
- `scripts/model.mjs` 的底盘分界、`src/legs.ts` 的权重区间和 `src/chassis.ts` 的各关节坐标均针对当前模型。更换源模型时重新测量，减面时锁定机身与底盘的公共边缘，并复核齿轮、窗灯、蒸汽和旗杆的位置。
- 网页使用 `public/` 下的城堡、村庄和湖区三个 GLB、4K 底色与云图、湖区远山。牧场和雪山按需加载 `summits.jpg`、`pasture.jpg`。网页近景可额外加载 `enamel-8k.webp`，离线入口使用 4K。
- `scripts/standalone.mjs` 内嵌三个 GLB 与 `assets/standalone/` 下五张 WebP，将程序压缩后交给 `scripts/offline-boot.js` 解压。调整资源路径或打包逻辑后检查主入口、牧场入口与自动巡航入口，保证三份 HTML 都能单独断网运行。
- `dist/` 和根目录的离线 HTML 由构建生成。修改源文件后重新生成，保持这些产物和原始设计资产在 Git 之外。
- 画面和模型相关素材的范围见 README。不要在提交中包含凭据、本机绝对路径或未经说明的第三方资产。

## 验证

1. 改动模型、步态、地形或机械结构时运行 `npm test`。`scripts/walk-test.mjs` 覆盖四档帧率，`scripts/legs-test.mjs` 读取实际网页 GLB，检查蒙皮脚趾的支撑漂移、地面间隙、骨骼伸展和单帧转角。
2. 改动代码、样式或打包逻辑时运行 `npm run build`，检查 TypeScript、网站构建和单文件输出。
3. 画面及交互变更可用 `npm run check -- quick` 预览首屏，或用 `npm run check` 在 Chrome 中跑完整离线流程。检查特写、昼夜、天气、自由漫游和竖屏画面。这些命令会刷新 `screenshots/`，仅提交需要更新的截图。
4. 变更贴图或细节切换后，用 `npm run preview` 查看网站版。在浏览器网络面板确认首屏仅请求 4K 底色贴图，符合条件的桌面浏览器持续拉近后才请求 8K。拉远再靠近，检查底盘接缝和步态连续性。单文件检查不覆盖 8K。
5. 提交前检查 `git diff --cached --check` 和 `git diff --cached --name-status`。确认 `public/` 中模型、两档贴图和云图都受版本控制，原始导出、离线 HTML 和 `dist/` 未暂存。说明实际完成的检查，区分浏览器模拟与真机测试。

### 按改动范围复测

- 摄影和离线打包可在构建后运行 `npm run check:photo`、`npm run check:pasture`。分别覆盖照片导出、失败重试、驾驶状态恢复，以及 G 观景与两个入口。
- 巡航改动在构建后运行 `npm run check:cruise`，加 `-- --loop` 检查连续循环。`npm test` 也会验证多帧率行驶、各站跳转、七种起降与移动阶段的续播和存储不可用时的行为。
- 地形、碰撞和导航可运行 `npm run check:range`、`npm run check:snow`、`npm run check:east`。后者检查花瓣、灯号、来信、读档和返程。存档或收集改动还可运行 `npm run check:revisit` 和 `npm run check:tour`。交互与布局检查使用 `npm run check:touch`。
- `npm run check:perf -- --snow` 测量雪山四个机位，`npm run check:soak -- --snow` 连续往返四区与雪山 15 分钟。将 `--snow` 换成 `--east` 可测量东部六个机位，或连续往返四区、东部与北境。性能对照单独运行，保留测试环境和采样条件。
