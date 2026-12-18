# 山脊牧场 · Wallpaper Engine 本地版

## 在 Windows 上安装

1. 解压 `output/wallpaper-engine/RidgePasture.zip`。找到直接包含 `project.json` 和 `index.html` 的 `RidgePasture` 文件夹。
2. 在 Steam 库中打开 Wallpaper Engine 的本地文件目录。把整个文件夹放到 `projects\myprojects\` 中。放好后，路径末尾应为 `wallpaper_engine\projects\myprojects\RidgePasture\project.json`，避免多套一层文件夹。
3. 重新打开 Wallpaper Engine，在本地项目中选择「山脊牧场 · Ridge Pasture」。也可以在编辑器中打开此项目，选择「文件 → 应用壁纸」。
4. 在属性面板切换构图和画质，按需调高环境声。只想看画面时，直接用支持 WebGL 2 的浏览器打开解压后的 `index.html` 即可。单独导入 HTML 建立新项目时，原有的属性面板配置可能丢失。

[官方网页壁纸说明](https://docs.wallpaperengine.io/en/web/first/gettingstarted.html) · [使用 project.json 打开壁纸](https://help.wallpaperengine.io/functionality/cli.html)

## 默认效果

- 固定日间，24 秒一轮。全景保留城堡顶部和羊群，原构图保留参考画面的上沿裁切，近景聚焦牧羊人。桌面鼠标移动、点击图标和键盘输入不会调出网页控件。
- 环境声初始为 0。调高后播放合成的山风、羊铃、鸟鸣与脚步。音量归零或暂停时停止音源，恢复时从当前画面继续。
- 均衡模式将渲染像素数限制在约 207 万，高清约 829 万，节能约 92 万且关闭动态阴影。输出随桌面比例调整。默认 30 FPS，收到 Wallpaper Engine 的帧率设置后跟随宿主。
- 适配 [Wallpaper Engine 属性和暂停事件](https://docs.wallpaperengine.io/en/web/api/propertylistener.html)。本地包未上传创意工坊。公开分发前应另行确认模型与美术授权。

## 开发与复测

在仓库根目录使用 Node.js 22.13+ 运行，构建机需有 zip，测试另需 unzip 和 Chrome。Windows 播放端不需要 Node.js。

```sh
npm run build:wallpaper
npm run check:wallpaper -- --loop
```

构建只读牧场场景、城堡、离线贴图及预览图。入口和属性在 `wallpaper/`，通过 Vite 内存构建生成离线 HTML，再将四个文件打入 ZIP。原网站构建、`dist/`、根目录离线 HTML 和浏览器存档均互相独立。修改牧场画面后重新构建壁纸即可。

检查会解压成品、断网加载、模拟属性及暂停回调，验证帧率、音频状态、横竖屏、超宽屏和 WebGL 恢复。加上 `--loop` 会记录 26 秒播放样本，截图位于 `test-results/wallpaper/`。浏览器测试无法确认 Windows 客户端对属性面板的解析、真实桌面暂停策略和实际显卡功耗。
