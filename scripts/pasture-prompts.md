# 山脊牧场美术素材

2026-12-17，使用内置 imagegen。用户提供了 1340 × 724 的场景参考，保存在本地 `设计资产/山脊牧场/用户提供的构图参考.jpg`，不进入 Git、网站或离线包。以下两次生成均使用此图，并保持不透明背景。

## 雪峰云海

原始生成图保存在本地 `设计资产/山脊牧场/雪峰云海.png`。网页使用 `public/summits.jpg`，离线使用 `assets/standalone/summits.webp`。

```text
Use case: precise-object-edit. Asset type: a far mountain and sky background painting for a Three.js stage, wide 1.85:1 cinematic aspect. Edit target: the attached frame, especially the distant snowy summits. Paint ONLY the very far scenery as a clean background plate. Remove the entire mechanical castle, ALL its smoke, all land in the foreground, grass, shepherd, sheep, fences, farm and buildings. Replace all removed parts naturally with distant crags, sky and luminous cloud banks. No ground anywhere. The lower half should be a soft dense sea of creamy white and very pale blue-grey billowing clouds with subtle volume, all the way down to the bottom edge. No near objects or landmarks except the mountains. Preserve the composition of the existing high peaks and the completely unobstructed blue gaps in the sky. Keep the tallest, craggy limestone, sunlit snow-dusted summit EXACTLY at 58% of the image width and 8% of the image height from the top. Less tall jagged peaks at 12%, 30%, 73%, and 98%, with thin snow patches, clear but hazy edges. A large white cloud reaching into the sky in the top right corner and a smaller one top left, clean luminous azure sky between. Snowy crags occupy the upper 38%, their olive-grey purple stone walls are cut by streaks of warm ivory snow on the right sides. Keep some untreated dark crag visible to 44% height so there is room for live drifting wisps. Densely brushed traditional hand-painted Japanese animated feature background, beautiful fine gouache details and airy pigment texture, softened edges but sharp, full resolution. Strong daylight from the right. Stay extremely close to source palette. No cartoon outlines on mountains. No photographic look, no lens flare, no pink sunset, no text, no borders, no watermarks. Output one continuous wide panoramic painting.
```

## 草地笔触

原始生成图保存在本地 `设计资产/山脊牧场/草地笔触.png`。网页使用 `public/pasture.jpg`，离线使用 `assets/standalone/pasture.webp`。

```text
Use case: illustration-story. Asset type: a full-bleed seamless overhead landscape material for actual 3D meadow geometry, horizontal 2:1 aspect. Image 1 is a reference for brushwork and green colors only. Create one top-down, straight-down, flat orthographic painting of a patch of the reference's alpine pasture, using the same traditional hand-painted countryside animation background technique. Fill every pixel with gently varied yellow-green, fresh meadow-green, spring lime, faint olive and moss-green grass. Soft visible horizontal dry-brushed streaks, groups of small wind-swept grass blades, intricate loose gouache and translucent blue cool accents in the green, subtle strokes of lighter ivory green, tiny groups of sparse wild blue and white flowers like flecks of paint. Brushstrokes much longer horizontally than vertically. A beautifully layered illustration, soft bleeds, feathered marks, not overly busy; across the image the patch would be about 25 metres wide. Neutral even lighting. Edge to edge grass at the same scale and similar brightness, tileable on both axes. No slope or horizon, no paths, no major rocks, no mountains, no clouds, no trees, no sky, no characters, no animals, no man-made objects, buildings or vehicles, no vertical gradients, no letters, no frame. No graphic design shadows or photorealism.
```

两幅网页贴图用 FFmpeg 按原分辨率转为 JPG，雪山和草地的 `-q:v` 分别为 3 和 5。离线贴图的生成方式见 `scripts/offline-textures.mjs`。常规构建直接读取运行资产。
