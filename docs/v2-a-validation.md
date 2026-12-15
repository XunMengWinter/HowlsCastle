# V2-A · 风车村至石桥

2026-12-14，基线 `3312678`。按 [V2 需求第 7 节](PRD-open-world-exploration-v2.md#7-分阶段开发与验收) 完成首段开发和本机自动化验证。首版默认巡航保持向东。未部署，未进行真人盲测、真机测试或 15 分钟长测。

> 本记录保留换模前的样段对照。2026-12-15 已用 Tripo 模型替换风车、房屋和石桥，当前画面、桥栏尺寸与修复过程见[村庄模型说明](village-models.md)。

## 体验与通行

在离线页点击「开始探索」，保持默认巡航，无需打开地图。Chrome 断网脚本用时 25.41 秒发现风车村，27.39 秒按 B 领取首枚邮票。测试计时从点击入口开始，未包含玩家阅读和判断时间。

- 地标坐标仍为 (67, −14)，代表村口。白塔北移至 (68, −39)，将整圈风帆让出道路。木箱仍在 (58, −8)，开启距离仍为 12 米。站在 (52, 0) 可以开箱、降落和再起飞。
- 读取网页 GLB 的蒙皮顶点，采样 15 FPS 前进和转弯、展翼以及带侧倾的振翅。地面最远外沿约 10.62 米，脚爪约 8.59 米，展翼约 14.08 米，飞行最高点相对城堡参考点约 18.77 米。采样没有穷举全部斜坡和姿态。
- 行走和展翼分别按 11.4 和 15.6 米转身半径保护。塔、风帆扫掠区、墙、屋檐、桥栏、灯柱按不同高度限制通行。石桥灯柱间最窄净宽 23.2 米，中线两侧各余 0.2 米。桥上可原地转向，起降请到桥外。圆形边界会比某些直行姿态更早减速。
- 起降检查用速度绝对值的四分之一预留制动路径，覆盖制动期间的转向。低飞从屋顶上方下降时按世界高度限制最低位置。水域继续沿用岸线保护。
- 旧档中被建筑占用的落脚点在点击继续后按 1 米间隔向外寻找同区空地，最多 48 米，找不到才回出生点。保留朝向、地标、导航和邮票。本阶段沿用存档格式 2，明信片和版本 3 留待 V2-C。

![塔身、风帆、桥栏、木箱和起降点的俯视图](../screenshots/v2-a/plan.svg)

## 六组同机对照

960 × 600、DPR 1，关闭自适应降分辨率。出生点固定跟随镜头，木箱和桥头固定自由镜头。每张用相同模拟时刻和环境设置拍摄，随机雨丝和烟雾可能有差别。所有新增材质、车辙、石拱、灯具与补帆均由项目代码绘制，随网页脚本和单文件打包，无新增第三方资产。

| 位置与环境 | 改前 | 改后 |
| --- | --- | --- |
| 出生点 · 午后晴天 | ![改前](../screenshots/v2-a/before/start-day.jpg) | ![改后](../screenshots/v2-a/after/start-day.jpg) |
| 出生点 · 星夜细雨 | ![改前](../screenshots/v2-a/before/start-night.jpg) | ![改后](../screenshots/v2-a/after/start-night.jpg) |
| 风铃箱旁 · 午后晴天 | ![改前](../screenshots/v2-a/before/chest-day.jpg) | ![改后](../screenshots/v2-a/after/chest-day.jpg) |
| 风铃箱旁 · 星夜细雨 | ![改前](../screenshots/v2-a/before/chest-night.jpg) | ![改后](../screenshots/v2-a/after/chest-night.jpg) |
| 石桥西端 · 午后晴天 | ![改前](../screenshots/v2-a/before/bridge-day.jpg) | ![改后](../screenshots/v2-a/after/bridge-day.jpg) |
| 石桥西端 · 星夜细雨 | ![改前](../screenshots/v2-a/before/bridge-night.jpg) | ![改后](../screenshots/v2-a/after/bridge-night.jpg) |

剩余遮挡和可读性问题包括出生点的区域提示短暂压到帆尖，雨夜远处木箱对比度偏低，接近时可凭风铃、金色粒子和文字辨认。斜向擦墙时跟随视角的城堡会遮住部分墙脚。自由镜头能从侧面检查，不改变碰撞与收集判定。

## 连续驾驶

使用同一浏览器会话的摇杆输入、加速键、B、Esc 和空格，以 15 FPS 固定模拟步长从新档出发。全程未重置位置。擦墙时步速约为直行的 58%，随后倒车约 4.8 米。过桥中段坐标约 (128.44, 0.01)，在东侧 (151.12, 0.01) 起飞，最终悬停在离地 12 米处。[逐段坐标和速度](../screenshots/v2-a/drive/route.json) 中的 ticks 为累计模拟帧数。

| 巡航出发 | 靠近木箱 | 收下邮票 |
| --- | --- | --- |
| ![巡航出发](../screenshots/v2-a/drive/01-start.jpg) | ![靠近木箱](../screenshots/v2-a/drive/02-chest.jpg) | ![收下邮票](../screenshots/v2-a/drive/03-stamp.jpg) |

| 转向石屋 | 沿墙减速 | 倒车脱困 |
| --- | --- | --- |
| ![转向石屋](../screenshots/v2-a/drive/04-village.jpg) | ![沿墙减速](../screenshots/v2-a/drive/05-slide.jpg) | ![倒车脱困](../screenshots/v2-a/drive/06-reverse.jpg) |

| 转向回路 | 驶向桥头 | 西端入桥 |
| --- | --- | --- |
| ![转向回路](../screenshots/v2-a/drive/07-turn.jpg) | ![驶向桥头](../screenshots/v2-a/drive/08-approach.jpg) | ![西端入桥](../screenshots/v2-a/drive/09-west.jpg) |

| 沿中线过溪 | 抵达东岸 | 展翼悬停 |
| --- | --- | --- |
| ![沿中线过溪](../screenshots/v2-a/drive/10-cross.jpg) | ![抵达东岸](../screenshots/v2-a/drive/11-east.jpg) | ![展翼悬停](../screenshots/v2-a/drive/12-flight.jpg) |

## 性能

Apple M3、Chrome 158.0.8127.109、ANGLE Metal。相同阴影、抗锯齿、960 × 600、DPR 1、关闭动态降分辨率。每场景预热 2 秒，采样 8 秒。表内为 [三轮原始采样](../screenshots/v2-a/perf.json) 各列中位数。均在建议预算内。短测波动较大，基线第三轮和截图采集有时间重叠，不能将数值提高归因于场景改造。

| 场景 | 改前 FPS | 改后 FPS | 改前 P95 | 改后 P95 |
| --- | ---: | ---: | ---: | ---: |
| 风车村 | 48.64 | 59.87 | 30.3 ms | 18.6 ms |
| 高空 | 51.45 | 59.38 | 29.2 ms | 19.4 ms |
| 密林 | 51.30 | 55.50 | 27.9 ms | 26.6 ms |
| 湖岸 | 48.88 | 55.88 | 31.2 ms | 25.1 ms |

## 检查和复跑

- `npm test` 通过。15、30、60、120 FPS 覆盖正撞、持续输入、巡航单次提示、斜擦、倒退、转向、桥面双向通行、低飞悬停、屋顶下降、拒绝起降、重试、加速飞越及地图外村庄。旧位置被占用后连续重载两次。原四区步行和反向飞行在 15、60 FPS 均得到 8 地标、4 邮票。
- `npm run build` 通过。离线 HTML 约 8.51 MiB。Vite 主脚本约 700 KB，仍有超过 500 KB 的分包提示。
- `npm run check:village` 通过。读取 GLB 生成俯视图，固定机位和连续驾驶结果输出到 `test-results/v2-a/`。复拍基线可在 `3312678` 的源代码副本中使用本轮的 `browser-lab.mjs` 和 `village-check.mjs`，执行 `node scripts/village-check.mjs test-results/v2-a/before`。
- `npm run check -- offline --local` 通过，单文件断网运行，首箱、续玩、地图、视角、天气和起降检查无 HTTP(S) 请求。
- `npm run check:touch` 和 `npm run check:release` 通过。Chrome 模拟 11 种触屏尺寸、双指缩放、摇杆和升降组合，检查地图暂停、WebGL 恢复、隐藏界面、空中重载、存储禁用和重复领奖。
- 本机 Vite 预览执行 `scripts/web-check.mjs` 通过。首屏加载 4K，近景加载一次 8K，拉远再拉近没有重复请求。
- `npm run check:perf` 在基线和本版各运行三次，加入风车村场景。正式发布前须重新独立采样并运行 `npm run check:soak`。

下一阶段 V2-B 将碰撞与美术扩展到湖岸、古树、林口、麦田，复测各箱步行和起降位置。本轮未验收其他区域新增障碍、四时发现、明信片或全时段天气组合。
