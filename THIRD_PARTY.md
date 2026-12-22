# 第三方项目与数据

基础工程通过 npm 使用下列项目。完整版本与依赖树记录于 `package-lock.json`，原始许可保留在各依赖目录。

- [Noto Sans SC、HK、JP、KR](https://github.com/notofonts/noto-cjk) 和 [Noto Sans Thai](https://github.com/notofonts/thai) 通过 Fontsource 分发，采用 SIL Open Font License 1.1。离线 WOFF2 字体分片及各自许可随应用放在 `web/fonts/` 中。
- [React](https://github.com/facebook/react)：界面，MIT。
- [Vite](https://github.com/vitejs/vite)：开发与构建，MIT。
- [Fastify](https://github.com/fastify/fastify)：HTTP 服务，MIT。
- [Model Context Protocol TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)：MCP 适配，MIT。
- [react-force-graph](https://github.com/vasturiano/react-force-graph)、[3d-force-graph](https://github.com/vasturiano/3d-force-graph)：三维节点图，MIT。
- [react-globe.gl](https://github.com/vasturiano/react-globe.gl)、[globe.gl](https://github.com/vasturiano/globe.gl)、[three-globe](https://github.com/vasturiano/three-globe)：地理图，MIT。
- [Three.js](https://github.com/mrdoob/three.js)：三维渲染，MIT。
- [Lucide](https://github.com/lucide-icons/lucide)：图标，ISC。
- [world-atlas](https://github.com/topojson/world-atlas)：Natural Earth 地理数据的 TopoJSON 分发，ISC。
- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)：低精度地理轮廓数据，公有领域。

地理轮廓从安装的 `world-atlas@2.0.2/land-110m.json` 本地打包，运行时不请求地图服务、卫星贴图或远程字体。该数据用于地理展示原型，不是实时行政区划服务。

## World Atlas 许可

```text
Copyright 2013-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

## 图形依赖兼容记录

当前相机适应与地球定位使用即时切换，避免 `three-render-objects@1.46.0` 在搭配 Tween 23 时取消重叠相机动画产生 `Tween.remove` 错误。拖动、缩放与自动旋转可用。平滑飞行效果待图形依赖兼容验证后恢复，不修改 `node_modules` 中的上游源码。

## 预生成海陆几何

构建脚本使用 `three-conic-polygon-geometry@2.1.5` 和 `three-geojson-geometry@2.1.2`，按原有半径 100、曲率分辨率 5° 生成同一份 Natural Earth 轮廓的 GPU 缓冲，不简化或量化坐标。几何在本地生成并随构建打包。

`apps/web/src/land/scene.ts` 中侧面材质的地下裁剪 shader 片段改自 `three-globe@2.45.6`，用于保持原版透明地球的深度与遮挡行为。上述三个库采用以下 MIT 许可：

```text
MIT License

Copyright (c) 2019 Vasco Asturiano

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- [Inter](https://github.com/rsms/inter) 通过 @fontsource-variable/inter 本地打包，SIL Open Font License 1.1，桌面安装目录 resources/Inter-LICENSE.txt 附带许可。
