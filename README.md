# 哈尔的移动城堡 · Howl’s Moving Castle

用 Three.js 和 TypeScript 制作的非官方 3D 互动作品。跟着四足机械城堡走过花海和风车村，在山脚停下看日落，或切换到自由视角，靠近观察每一步中齿轮、连杆和足爪的运动。

[阅读初始创作 Prompt](PROMPT.md)，看看这段旅程如何从一个没有机械腿和动画的 Tripo 3D 模型开始。

![午后的移动城堡](screenshots/castle.jpg)

## 快速开始

推荐使用 Node.js 22.13+、npm 和开启硬件加速的 WebGL 2 浏览器。仓库已包含网页模型与纹理，运行无需 Tripo、建模工具或 API 密钥。

```sh
git clone https://github.com/XunMengWinter/HowlsCastle.git
cd HowlsCastle
npm ci
npm run dev
```

打开终端显示的本地地址，通常是 [http://localhost:5173](http://localhost:5173)。

### 生成离线版

```sh
npm run build
```

构建完成后，双击项目根目录的 **哈尔的移动城堡.html** 即可离线体验。这个文件内嵌模型、纹理、样式和程序，可以单独复制。构建还会生成适合部署在站点根路径的 `dist/` 目录。两种输出均由本地构建生成。

## 第一次旅行

- 想安静观赏，可以打开右上角声音，选「流转」和「电影视角」，按 H 隐藏界面。每 25 秒切换一次时段。再次按 H 或轻触右下角即可恢复。
- 想观察机械结构，可以选「机械特写」，拖动观察支撑脚和伸缩杆。在「环绕视角」里，双击城堡表面可拉近，右键上下拖动可以改变观察高度。
- 想独自逛一逛，可以先让城堡停下，切到「自由探索」，朝风车飞去。左下角罗盘或 R 键会带你回到城堡。

| 操作 | 控制 |
| --- | --- |
| 环顾、缩放 | 拖动、滚轮或双指捏合 |
| 行走、暂停 | 空格或底部按钮。暂停后正在摆动的脚会先落下 |
| 转弯、加速、停步 | A / D、按住 W、S。触屏可长按画面左右边缘转弯 |
| 切换视角、返回城堡 | C、R |
| 自由漫游 | WASD 移动，Q / E 下降或上升，左 Shift 加速。触屏使用方向键和拖动 |
| 声音、全屏、隐藏界面 | M、F、H |
| 时间、天气 | 底部菜单。清晨、午后、黄昏、星夜可与晴朗、细雨、薄雾自由组合 |

## 画面预览

| 黄昏 | 星夜 |
| --- | --- |
| ![山谷日落](screenshots/dusk.jpg) | ![星光下的城堡](screenshots/night.jpg) |
| **机械特写** | **电影视角** |
| ![四足机械结构](screenshots/legs.jpg) | ![环绕运镜](screenshots/film.jpg) |

更多实机截图见 [screenshots](screenshots/)，其中包括手机竖屏模拟画面。

## 开发与验证

- `npm run build` 先做 TypeScript 检查，生成网站目录 `dist/` 和根目录离线单文件。网站版适合托管在站点根路径。
- `npm run preview` 预览网站构建结果。
- `npm test` 检查四档帧率下的足部锁定、离地间隙、转向、暂停和行程。
- `npm run check` 使用已安装的桌面 Google Chrome 和 Playwright 离线打开生成的 HTML，检查交互并刷新 `screenshots/`。先运行构建。开发服务器默认端口为 5173 时，也可执行 `npm run check -- dev`。
- `npm run model` 仅供持有原始 Tripo 导出的开发者使用。脚本读取 `设计资产/*/*.fbx` 并覆盖 `public/hull.glb`。若 `public/enamel.webp` 不存在，还需安装 cwebp 并提供 `设计资产/*/*/*.jpg`。原始 FBX 与 8K JPEG 未纳入仓库。

## 作品结构

- `src/walk.ts` 计算四足相位、根据行进方向预测落点，并让支撑脚锁定在世界坐标。地形和脚底共用同一高度函数。
- `src/metal.ts` 建立铆钉、齿轮、关节、伸缩杆与足爪。根据机身姿态、髋关节和落脚点求解膝关节，使用可伸缩的机械连杆适应坡度。
- `src/meadow.ts`、`src/hamlet.ts` 和 `src/sky.ts` 管理分块草地、风车村、远山、云层、日月和雾效。云层纹理由内置 imagegen 生成，JPG 位于 `public/clouds.jpg`，完整生成提示词见 [sky-prompt.txt](scripts/sky-prompt.txt)。
- `src/effects.ts` 驱动旗帜、蒸汽、鸟群、扬尘、窗灯、雨丝和光点。`src/sound.ts` 通过 Web Audio 实时合成原创旋律、风声与机械落脚声，默认静音。
- `src/camera.ts`、`src/ui.ts` 分别处理镜头和交互。`src/main.ts` 负责加载和逐帧更新。

## 已知边界

原始城堡为一体式网格，新增了独立的活动齿轮与腿部组件，原模型纹理中的机械件保持静态。自由探索使用飞行镜头，设有地面高度限制，机身和村庄没有实体碰撞或可进入的室内空间，近距离可能穿模。远山属于背景层，草地与林地会随镜头重建。手机竖屏和触控使用浏览器模拟检查，实际设备的性能仍需实测。

## 贡献与许可

开发约定及验证流程见 [AGENTS.md](AGENTS.md)。提交画面或交互修改时，请附上相关视角的截图和验证环境。

- 项目源码按 [Apache License 2.0](LICENSE) 开源。第三方依赖沿用各自的许可证。
- 城堡模型和贴图由项目作者通过 Tripo 3D 制作，网页副本为 `public/hull.glb` 和 `public/enamel.webp`。云层贴图由 AI 生成。模型、纹理与截图随项目提供，用于运行和展示本作品，源码许可不包含对这些美术素材的单独再授权。
- 本项目是独立制作的同人作品，与原作权利方无官方关联。原作名称、形象及相关权益归各自权利人所有。
