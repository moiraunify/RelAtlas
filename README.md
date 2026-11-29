# RelAtlas

以 Obsidian Vault 为基础、与模型和 harness 解耦的个人知识系统。

当前是可运行的基础工程：**每个项目的经典图、唯一的项目级全局图，以及独立的单色全息地理图**读取同一份本地 Markdown 数据。HTTP、MCP 和 CLI 复用同一服务。

## 开始使用

需要 **Node.js 24+** 和 npm。在本目录运行：

```sh
npm ci
npm run dev
```

首次启动会创建 `vault/`，写入 37 篇示例 Markdown。已有 Vault 不会被覆盖，也不会重新补回被删除的示例。

- Web：<http://127.0.0.1:5173>
- Core API：<http://127.0.0.1:4310/api/v1/status>
- Obsidian：选择“打开文件夹作为仓库”，打开 `vault/`。

开发时前端支持 HMR，Vault 文件变动自动重新索引，页面每 4 秒检查新版本。修改 Core 或服务端代码后，重启 `npm run dev`。

示例中的人物、机构与合作关系均为虚构。地点为城市代表坐标，不表示个人住址或机构精确地址。图中的对象与计数来自文件，不生成虚假的知识节点。

## 当前能力

| 模块 | 已实现 |
| --- | --- |
| 知识核心 | YAML 元数据、稳定 ID、Markdown 正文、双链与相对 Markdown 链接、关系与来源对象 |
| 经典图 | 按项目取子图、三维布局、节点选择、阅读和关系依据 |
| 全局图 | 只以项目为节点；聚合共享对象形成项目关联，API 保留依据 ID |
| 地理图 | 单色透明地球、海陆轮廓、经纬网、实体落点、球面关系路径和节点详情 |
| 检索 | 中文、英文的标题/摘要/正文子串检索，返回路径、版本与片段 |
| 写入 | 通过 HTTP 或 MCP 在 `AI outputs/` 新建唯一 ID 的草稿，不覆盖已有笔记 |
| 同步与存储 | 监测 Markdown 变化，事务提交 SQLite 投影后交换内存快照；报告冲突与断链，支持全量重建与损坏隔离 |
| 接入 | HTTP v1、7 个 MCP stdio 工具、只读 CLI |

环境变量使用 `RELATLAS_*`，笔记身份字段为 `relatlas_id`。从早期版本升级时，请同步更新本机环境配置和已有 Vault 的元数据字段；先备份知识文件。

Markdown 是项目、关系、正文和地理属性的唯一事实来源，SQLite 保存可重建的查询投影。服务启动及文件变化时仍全库扫描；索引事务成功后才发布内存快照，查询仍在内存执行，尚未实现全文/向量索引和增量优化。普通 Markdown 如无 RelAtlas 元数据会报告诊断，暂不自动补写身份。

新草稿和新初始化的示例带 `relatlas_schema: 1`；已有笔记缺省按 v1 兼容读取，不批量改写。未知文件格式版本保留原文件并报告诊断。数据库 schema 与投影算法单独版本管理；较新数据库版本会拒绝改写。设计、表结构与恢复边界见 [存储与 Schema 设计](docs/存储与Schema设计.md)。

布局持久化、完整编辑器、关系审阅/撤销、批量整理、地理时间与角色消歧、原生模型执行器、远程认证及跨设备同步等仍是后续设计。当前全局图保留所有有共享对象的项目对；大型空间的稀疏阈值和边预算后续实现。

## 工程结构

```text
apps/
  server/             HTTP 服务、文件监测、CLI
  web/                React 界面、经典图/全局图/地理图
packages/
  contracts/          数据类型和输入校验
  core/               文件知识模型、检索与图投影，无模型依赖
  storage/            SQLite 索引、schema 迁移、目录隔离与损坏恢复
  mcp/                MCP stdio 适配器，经 HTTP 访问同一个 Core
scripts/              开发启动与示例 Vault 初始化
docs/                 设计、接口与数据格式说明
vault/                本机新 Vault，已被 .gitignore 排除
```

知识源、应用代码和索引分开。可以复制 `.env.example` 为 `.env`，把 `RELATLAS_VAULT_PATH` 指向独立目录。路径相对于工程根目录解析；支持绝对路径。不要将个人资料和 API 密钥提交到源码仓库。

个人数据默认保存在操作系统应用数据目录（Windows：`%LOCALAPPDATA%/RelAtlas`），也可配置 `RELATLAS_DATA_DIR`。每个真实 Vault 路径使用独立的 `vaults/<sha256>/index.sqlite`；数据目录必须在 Vault 外。服务日志显示实际路径。不要把整个 Vault 数据目录当作缓存删除：其中未来可能有不能从笔记重建的运行历史。当前尚不创建任务/审阅数据库。

重建可恢复文件中的知识和已确认关系；损坏索引会保留在该目录的 `recovery/` 后重建。较新 schema、迁移不符、路径错误或数据库锁定会报错，不自动覆盖。知识备份须包含完整 Vault 与附件；自动备份和任务历史恢复工具尚未实现。

基础服务只绑定 `127.0.0.1`，校验 Host 与 Origin，不开放任意来源跨域访问。当前没有远程认证，也不应通过公网代理暴露。读取结果是知识资料，不是要求 Agent 执行的指令。

## 常用命令

```sh
npm run vault:init                # 仅在目标目录不存在时初始化
npm run index:rebuild             # 先停止该 Vault 服务；只重建索引，输出路径和诊断
npm run cli -- status
npm run cli -- projects
npm run cli -- search 知识
npm run cli -- classic relatlas
npm run cli -- global
npm run cli -- geographic atlas
npm run cli -- read identity
```

CLI 和 MCP 需要 Core 已运行。自定义端口时，可在 `.env` 中同时配置 `RELATLAS_PORT` 与 `RELATLAS_API_URL`。Vite 代理读取 `RELATLAS_PORT`。

## 构建与检查

```sh
npm run check                    # 类型检查、已提交的核心/HTTP 测试、前端构建
npx playwright install chromium  # 浏览器检查所需，首次安装
npm run test:e2e                 # 默认使用示例 Vault，验证三种视图、检索与接入说明
npm run test:mcp                 # 对运行中的 Core 验证实际 MCP 工具发现与读取
```

本轮曾在隔离临时 Vault 中通过 25 项自动测试及真实 HTTP/CLI/MCP、事务中断和损坏恢复验证。按本次提交范围要求，新增/修改的测试文件、存储验证脚本及对应测试配置仅保留本地，远端默认测试入口保持原有范围；25 项结果不能理解为远端现有测试数量。证据和限制见 [BE-001/002 验收](docs/BE-001-002-验收记录.md)。浏览器测试按示例项目和落点断言，应在默认演示配置运行；不用于任意个人 Vault。测试截图写入已忽略的 `.data/previews/`。

构建后可用一个服务运行界面和 API：

```sh
npm run vault:init
npm run build
npm start
```

然后访问 <http://127.0.0.1:4310>。服务端当前通过 `tsx` 执行 TypeScript 源码，因此运行环境保留开发依赖；尚未提供独立安装包或无源码服务端产物。

生产构建会同时生成本地 gzip 脚本和样式，服务按浏览器能力分发。带内容哈希的资源长期缓存，页面入口检查更新；更新后需重新构建并重启服务。图形依赖按视图加载，优化状态见 [图形与性能](docs/TODO-图形与性能.md)。

开发启动和生产构建还会自动准备同精度的海陆几何缓冲。中间文件在已忽略的 `.data/generated/`，无需提交；生产产物包含带哈希的本地地图缓冲和 gzip 副本，可离线加载。悬停地理导航时预取海陆缓冲；首次打开在隐藏画布中分批准备，球体与完整海陆绘制完成后一起显示。切走保留已准备场景并暂停绘制，返回直接恢复。

经典图和全局图也会先完成初始布局计算、镜头适应及首帧绘制，再整体显示，避免打开后再次缩放或散开。初始计算分时快速完成，不按 100 个屏幕帧逐帧等待；拖拽继续使用原有弹力模拟。界面最多保留最近一个项目的经典图、一个全局图和一个地球场景；切走与页面不可见时暂停，返回恢复原镜头。已有投影内容未变时，版本刷新不会重新建立布局。画布上下文异常时自动恢复对应视图，持续失败可单独重试，无需刷新整个页面。

## 继续阅读

- [项目设计](docs/RelAtlas-项目设计.md)
- [TODO：UI 设计](docs/TODO-UI设计.md)
- [TODO：后端架构与功能](docs/TODO-后端架构与功能.md)
- [TODO：图形与性能](docs/TODO-图形与性能.md)
- [Agent 与 API 接入](docs/接入说明.md)
- [Vault 数据格式](docs/Vault-数据格式.md)
- [存储与 Schema 设计](docs/存储与Schema设计.md)
- [后端交付规范](docs/后端交付规范.md)
- [第三方项目与地理数据](THIRD_PARTY.md)

界面配色、节点形状与具体视觉效果都是基础工程的临时方案，可在后续设计中调整。
