# 存储与 Schema 设计（BE-002）

日期：2026-11-29。决策状态：已采用并实现 v1 持久投影；任务、审阅和编辑业务未实现。本文与 [Vault 格式](Vault-数据格式.md)、[接入说明](接入说明.md) 一起维护。


## 当前版本补充：项目生命周期

当前支持项目创建、归档、逻辑删除和恢复，详见 [项目生命周期接口](项目生命周期接口.md)。以下原有章节保留 BE-002 的 v1 基线。Vault 读取兼容 v1/v2、写入 v2，SQL schema v3、投影 v4。本次项目修复不修改已发布迁移。

状态仍以项目 Markdown 的 v2 字段 `project_status` 为唯一权威；旧 v1 文件缺省活跃。归档和逻辑删除不改成员声明。索引保留已删除项目的状态记录，以便恢复和避免成员产生虚假断链，但普通投影排除它。更新失败仍从文件对账，不将数据库改成知识权威。

项目操作将备份、捕获件与操作记录保存在隐藏目录 `.relatlas-project-operations/`，带请求 ID 的草稿在 `.relatlas-draft-operations/` 保存请求指纹和对象预约。这些记录不参与知识索引、不随索引重建清空、须随 Vault 备份。对话历史自 2026-12-22 起单独保存在 `runtime.sqlite`，见第 9 节。较晚写入已捕获旧文件的内容只报告冲突，不进入图谱。

## 1. 本次决策与范围

采用 **Vault 文件作为知识事实的唯一权威，SQLite 作为可重建的结构化索引**。Core 通过 `IndexPersistence` 接口提交快照，SQLite 实现在独立的 `packages/storage`；Core 不依赖 SQLite、模型或界面。

SQLite 适合当前本机、单 Vault 服务进程的事务提交与关系约束，不需要另起数据库服务。使用已有 Node.js 24 运行时的 `node:sqlite`，不新增 native npm 驱动。暂不使用 ORM，以显式 SQL、约束和版本迁移定义持久边界。替代方案的取舍：

| 方案 | 本轮结论 |
| --- | --- |
| 仅内存 | 保留为 Core 的无存储使用方式；不足以形成可检查的持久索引和 schema 迁移 |
| 单个 JSON 快照 | 可导出，但不承担主键、外键、唯一性和后续关系查询索引 |
| SQLite | 采用；事务、约束、本地文件分发适合当前范围 |
| 外部数据库服务 | 当前无远程或多用户服务需求，增加部署与运维负担 |

本轮每次启动仍扫描整个 Vault，重建内存和 SQLite 快照。搜索、图和阅读仍通过内存查询，**没有宣称 SQLite 已带来全文搜索或启动加速**。BE-004 才评估中文全文索引，BE-006 才实现增量解析和事件同步。

## 2. 唯一权威位置

| 数据 | 权威位置 | SQLite 的角色 | 删除索引后 |
| --- | --- | --- | --- |
| 对象身份、标题、类型、摘要、标签、正文 | 对象 `.md` 的 YAML 与正文 | 当前值和正文副本 | 从文件恢复 |
| 项目定义 | `type: project` 的 `.md` | `nodes` 中的项目行 | 从文件恢复 |
| 项目成员 | 成员笔记的 `projects` 数组 | 保留声明；解析有效成员边 | 从文件恢复；不另外维护项目侧成员清单 |
| 显式双链、相对 Markdown 链接 | 正文 | 已解析的边；断链进入诊断 | 重新解析 |
| 额外关系、候选/确认状态与理由 | 起点笔记的 `relations` 数组 | 有效关系的查询投影 | 从文件恢复 |
| 来源资料 | `type: source` 等 `.md` 正文；原始附件仍在 Vault 文件中 | 已纳入对象的正文副本；不索引附件内容 | 从文件恢复；备份仍须包含附件 |
| 当前关系声明来源 | 声明关系的 `.md` | `edge_origins` 记录声明对象和当前文件版本 | 重新解析；不是历史版本备份 |
| 地点坐标与精度 | 地点 `.md` 的 `location` | `locations` | 从文件恢复 |
| 实体与地点的关系 | 实体 `.md` 的 `relations[type=located_in]` | `edges` | 从文件恢复 |
| 共享项目边、地理标记、投影路径 | 没有独立事实存储；根据上述数据计算 | 本轮不重复持久化 | 重新计算 |
| 解析失败、重复 ID、未知项目与断链 | 扫描结果 | 当前诊断快照 | 重新扫描 |
| 本地对话、问题和检索结果卡 | 独立 `runtime.sqlite` | 运行历史的权威存储，任务和审阅尚未实现 | 保留运行库，需独立备份 |
| 镜头、布局与筛选偏好 | 后续独立用户配置/布局存储 | 不写入知识坐标 | 丢失不影响知识事实；尚未实现 |

当前 YAML 中已存在的 `suggested` 关系仍是一条文件声明。未来尚未应用到知识文件的建议与待审变更属于运行状态。确认操作须最终持久化到知识文件，不能只修改运行库中的“已确认”标志。

本轮不引入第二套 JSON 关系清单，不把项目、证据或地理属性搬入数据库作为唯一副本。新增关系证据和地点角色时，沿用相同的文件权威原则，并在对应阶段扩展文件契约。

## 3. 三种版本分别管理

| 版本 | 入口 | v1 行为 |
| --- | --- | --- |
| Vault 文件格式 | YAML `relatlas_schema`；`contracts.vaultSchemaVersion` | 缺省视为 `1`；新草稿和新初始化的示例写入 `1`；其他值报告诊断且不索引，不改写原文件 |
| SQLite 结构 | `PRAGMA user_version` 和 `schema_migrations` | 当前 `1`；仅执行连续向前迁移；较新版本拒绝打开 |
| 投影算法 | Core `indexProjectionVersion` 和 `index_meta.projection_version` | 当前 `1`；算法版本不同时，离线缓存读取拒绝，服务必须从文件重建后才能提供结果 |

文件格式决定“字段是什么意思”，SQL 版本决定“如何存储投影”，投影版本决定“如何解析和计算”。三者独立演进。SQL 迁移不自动改写 Vault，重建不升级笔记格式。

`node.revision` 仍是原始文件（含 YAML）UTF-8 内容的 SHA-256。快照 `revision` 是投影版本、对象 ID/文件路径/内容版本、解析后关系与诊断的摘要。仅重命名文件或改变诊断也会改变快照版本。消费者只能把快照版本当作不透明变更标识，不能依赖其旧算法。

## 4. 个人数据目录与 Vault 隔离

`RELATLAS_DATA_DIR` 指定数据根目录；相对路径按工程根目录解析。未配置时：

| 平台 | 默认根目录 |
| --- | --- |
| Windows | `%LOCALAPPDATA%/RelAtlas`；缺失时使用用户主目录下 `AppData/Local/RelAtlas` |
| macOS | `~/Library/Application Support/RelAtlas` |
| Linux | `$XDG_DATA_HOME/relatlas`；变量缺失或不是绝对路径时为 `~/.local/share/relatlas` |

目录布局：

```text
<data-root>/
  vaults/
    <vault-key>/
      index.sqlite               # 当前实现：可重建索引
      index.sqlite-journal       # SQLite 按需创建的回滚日志
      recovery/<time>-<uuid>/     # 损坏索引及其日志；保留供诊断
      runtime.sqlite             # 首次访问会话接口时创建，独立于索引
```

`vault-key = SHA256(realpath(Vault))`，Windows 下先将真实路径转为小写。路径别名/目录链接落到同一真实 Vault 时使用相同目录；不同 Vault 相互隔离。`index_meta` 再检查绑定键，防止误放的另一份索引被覆盖。

这个键是**本机目录绑定键**，不是知识对象身份、可移植 Vault UUID 或同步标识。移动 Vault 后会产生新索引目录，原目录保留。切换目录或数据根后不会自动搬迁或合并历史，需要显式导入备份（见第 9 节）。

数据目录不得放入 Vault；会解析已有祖先的真实路径并拒绝绕过边界的链接。固定索引文件及日志不得是链接或目录；恢复目录也不能被链接到外部。文件监测只监测 Vault，不会因 SQLite 写入产生重索引循环。应用代码、个人知识、运行数据保持分离。

## 5. SQLite schema v1

可执行 DDL 是 [`packages/storage/src/schema.ts`](../packages/storage/src/schema.ts) 中的 migration 1；下表说明设计意图。所有表使用 `STRICT`，连接开启外键。迁移日志只在迁移时追加，投影数据只由完整快照事务替换。

| 表 | 主要列 | 键、约束与用途 |
| --- | --- | --- |
| `schema_migrations` | `version, name, checksum, applied_at` | 版本正整数主键；SQL 的 SHA-256 校验和、UTC 时间；历史不可改写 |
| `index_meta` | `singleton, vault_key, vault_path, projection_version, snapshot_revision, built_at` | 固定单行 `singleton=1`；目录绑定键唯一；快照版本与构建时间同时为空或同时存在 |
| `nodes` | `id, file_path, content_revision, title, kind, summary, markdown, demo` | 稳定 ID 主键；相对文件路径唯一；文件版本长度 64；类型枚举、非空标题、布尔约束；`(id,content_revision)` 唯一供版本引用 |
| `node_projects` | `node_id, ordinal, project_id` | `(node_id,ordinal)` 主键；对象外键级联；保留数组顺序、重复及未知项目声明 |
| `node_tags` | `node_id, ordinal, tag` | `(node_id,ordinal)` 主键；对象外键级联；保留数组顺序与重复值 |
| `locations` | `node_id, lat, lng, precision` | 对象外键兼主键；经纬度范围及精度枚举；当前单个位置属性，不表示多地点角色模型已完成 |
| `edges` | `id, source_id, target_id, type, status, reason` | 边 ID 主键；端点外键；禁止自环；起点/类型/终点唯一；类型与状态组合校验 |
| `edge_origins` | `edge_id, ordinal, node_id, content_revision` | `(edge_id,ordinal)` 主键；边外键级联；对象+版本复合外键，防止来源版本与本次快照错配 |
| `diagnostics` | `ordinal, file_path, message` | 扫描顺序主键；文件路径不要求对象外键，才能记录未索引、重复或无身份文件 |

索引：`nodes(kind)`、`node_projects(project_id,node_id)`、`edges(target_id,type)`；边的唯一约束已为出边提供索引。主键和路径唯一约束由 SQLite 建立对应索引。FTS/向量表不提前创建。

```mermaid
erDiagram
    nodes ||--o{ node_projects : declarations
    nodes ||--o{ node_tags : tags
    nodes ||--o| locations : coordinate
    nodes ||--o{ edges : source_or_target
    edges ||--o{ edge_origins : declared_by
    nodes ||--o{ edge_origins : current_revision
```

几个容易误设计的地方：

- **成员声明不等于有效成员边**。未知 `project_id` 应能保留并报告诊断，因此 `node_projects.project_id` 不做指向项目行的外键；Core 检查对象类型后才生成 `member_of`。项目本身也是知识对象，不另建一份可编辑项目表。
- **来源是声明，不是历史证据库**。`edge_origins` 当前记录关系声明对象及其当前版本，不保存独立引用、旧全文、片段或审阅结论。后续不能拿它的当前哈希冒充“当时确认的证据版本”。
- **边 ID 仍兼容现有投影**：源 ID、类型、目标 ID 的 SHA-256 前 20 位；共享项目边是查询时派生值。该边 ID 不是将来人工关系记录的永久身份。BE-005 引入独立关系 ID、同端点多条声明及多份证据时，应显式迁移格式和投影，而不是依靠数组位置持久标识。
- **原始文件不可被缓存替代**。未知 YAML 字段、原始格式、未索引笔记、附件不保证保存在数据库中，不能从 SQL 导出完整 Vault。备份必须以知识文件为单位。
- **地理坐标不是布局坐标**。`locations` 当前镜像文件的一个坐标属性；人物/公司多地点依赖多条 `located_in` 关系。角色、时间、坐标来源在 BE-007 扩展，不放一个不透明 JSON 列假装已经支持。

## 6. 迁移与兼容策略

1. 打开固定索引文件，执行 `quick_check`；检查私有 `application_id=0x524c4158`、`user_version` 和迁移日志。仅允许空库初始化或本程序的索引。
2. 比当前支持版本更高、迁移日志校验和不一致、绑定其他 Vault 或结构缺失时，失败并保留文件，不自动降级、删除或以“损坏”处理。
3. 迁移编号从 1 连续递增。已交付 SQL 不原地修改；修改 schema 追加 migration，更新本文和相应契约。
4. 所有待执行 DDL、迁移日志及 `user_version` 在同一个 `BEGIN IMMEDIATE` 事务中提交；失败回滚。重复启动不会重复执行已完成迁移。
5. 索引发生不兼容结构变更时，可设计显式保留旧文件后重建的迁移；不能把这项策略套到运行历史库。当前实现没有自动跳过未知 schema 的通道。

现有 Vault 不需要批量改写，缺少 `relatlas_schema` 的笔记兼容 v1。已有索引无需从旧数据库升级：此前没有数据库，首次启动执行 0→1 初始化。服务、MCP、CLI 原有业务接口保持可用；`GET /status` 只增加 `index` 元数据。

## 7. 全量重建与发布次序

```text
扫描知识文件 → 解析/隔离冲突 → 解析有效关系与诊断 → 计算快照版本
→ BEGIN IMMEDIATE
→ 替换对象、成员声明、标签、坐标、关系、来源、诊断
→ 更新 index_meta 的版本与时间 → COMMIT
→ 同步交换 Core 内存快照 → 接口可见
```

采用回滚日志 `journal_mode=DELETE`、`synchronous=FULL` 和连接锁等待；当前没有并发 SQL 查询负载，不为 WAL 引入额外活动文件维护。SQLite 负责正常事务中断恢复。索引事务失败则内存不发布新版本；下一次 `reload()` 可重试。离线读取多个表时也使用读事务，避免读到跨快照的组合。

重建**只读 Vault、只写 index.sqlite 及其日志**。启动完成重建后才监听 HTTP，不直接把上次缓存当成最新资料。可独立运行 Core 而不配置 `IndexPersistence`，此时状态为 `index.engine=memory`；标准服务使用 SQLite。

离线维护命令（先停止同一 Vault 的服务）：

```sh
npm run index:rebuild
```

读取 `.env` 的 Vault 和数据目录配置，输出对象数量、诊断、schema/投影版本、快照版本和实际索引文件路径。若知识文件不合法，命令可以完成索引并带诊断；“索引事务成功”不等于“所有文件合法”。此命令不初始化示例、不改正文、不清理运行库。

同一 Vault 仍应只运行一个写入服务，离线维护时停服。带键新建通过 Vault 操作记录的排他预约，可以阻止独立实例重复建档，但不代表支持通用多实例写入或共享活跃索引。全库扫描不是跨文件事务，不扩大通用覆盖和删除接口。

## 8. 损坏、失败与恢复

| 情况 | 行为 |
| --- | --- |
| 索引不存在 | 创建 schema；从文件全量重建 |
| 索引物理损坏/非 SQLite 内容 | 关闭连接，仅将 `index.sqlite` 及存在的 `-journal/-wal/-shm` 移入同 Vault 数据目录的唯一 `recovery/`；创建新索引，从文件重建 |
| 索引锁定、只读、权限/IO 错误 | 失败，不隔离/删除；修复运行环境后重试 |
| 新版 schema、其他应用数据库、错误 Vault 绑定、迁移日志不符 | 拒绝改写；升级程序或检查配置，不自动重建掩盖问题 |
| 非法笔记/重复 ID/未知文件格式 | 保留原文件；诊断，冲突对象不进入索引 |
| 致命扫描错误或 SQL 提交失败 | 不发布新内存快照；原 SQL 事务保持或回滚；启动时不对外提供旧缓存 |
| 文件新建成功，但随后重索引失败 | Markdown 仍在 Vault，回执区分已发布和投影待更新。运行服务自动重试投影，重启时按当前 Vault 对账，不再次写文件。不是跨文件和数据库原子事务 |

服务日志报告自动隔离；`GET /api/v1/status.index.recovery` 在本进程中给出原因和相对恢复目录，下次正常启动该字段恢复为 `null`。隔离文件不会自动清理，也不是知识备份。运行中发生索引损坏时不会在请求中搬移活动数据库；停服后重启/离线维护。

手工恢复流程：停止服务 → 备份完整 Vault 和需要保留的运行数据 → 排查错误（特别是版本/绑定）→ 仅在确认需要重建索引时，将该 Vault 的 `index.sqlite` 文件族保留到独立位置 → 运行 `npm run index:rebuild` → 检查诊断、数量、关系与地理来源 → 启动服务。不要把整个 `<vault-key>` 目录当缓存删除。

## 9. 对话历史与运行状态

### 已实现的本地对话 v1（BE-008，2026-12-22）

[SqliteThreads](../packages/storage/src/threads.ts) 单独维护 `runtime.sqlite`。首次访问按 Vault 绑定，使用独立的 `application_id=0x524c5254`（RLRT）、`user_version=1`、`schema_migrations` 校验和以及 `runtime_meta.vault_key`。现有文件格式、版本、完整性或绑定不符时拒绝打开，保留原文件。创建表、迁移记录和绑定使用同一事务，失败回滚，不从知识索引重建。历史损坏不阻止阅读知识或重建索引。

- `threads` 保存客户端 UUID、首问标题、状态、版本及创建和更新时间。空标题由界面按语言显示为新对话。
- `turns` 按插入顺序保存问题和检索结果卡快照（节点 ID、标题、类型、项目、版本、相对路径、摘要），不保存整篇正文。原文改名、删除或重建索引不会刷新旧卡片。快照可能含私人资料，保护级别应与 Vault 一致。
- 归档保留记录。确认删除在同一事务内级联删除轮次，`deleted_threads` 仅保留 UUID，阻止迟到的新建请求复活对话。用户已有的离线备份不会同步清除。

**备份与移动**　完全退出桌面端和使用同一目录的服务，正常关闭后复制运行库及可能存在的日志文件。不要将活跃数据库当普通文件热复制。移动 Vault 前先保留旧库，并记下 `/api/v1/status` 的 `vaultKey` 以定位数据目录。恢复或迁移时，在源码目录运行以下命令，使用目标运行环境的数据根。桌面版使用平台默认数据根。

```sh
npm run chat:import -- "/backup/runtime.sqlite" "/path/to/moved-vault"
```

目标 Vault 目录需已存在。仅从用户明确指定的 v1 备份只读导入，保留目标目录的绑定，要求目标没有历史或删除记录。复制在一个目标事务内完成，失败回滚，不合并历史。请核对目标路径并在启动后检查最近和已归档列表。损坏的目标运行库需要先停服并单独保留其文件族。没有自动迁移、备份或跨设备同步。

### 尚未实现的任务和审阅

本轮不创建空任务/审阅表来宣称业务已实现。运行库单独拥有 `application_id`、`user_version`、迁移日志和备份流程；任何索引 API 均不能打开它。未来最低实体与约束如下，具体 DDL 随 BE-005/008 的业务实现提交：

| 实体 | 必须保留的字段/关系 | 约束 |
| --- | --- | --- |
| 任务 | 任务 ID、接入方、项目/目录范围、状态、创建/更新时间、进度、错误、取消意图 | 幂等键按接入方+操作范围唯一；重试追加 attempt，不能覆盖历史 |
| 变更集与项 | 变更集 ID、操作类型、目标稳定 ID、文件路径、预期文件版本、差异/新内容、授权范围 | 状态包括建议、已授权、应用中、已应用、冲突、失败；每项版本校验，不能只存最终正文 |
| 审阅决定 | 决定 ID、关联变更/候选 ID、审阅者、时间、所审版本、决定 | 追加记录；知识是否已应用仍以文件事实和执行结果为准 |
| 操作/恢复日志 | 操作 ID、变更项、执行来源、开始/完成、预期前后版本、备份引用、结果 | 文件写入前记录意图；启动对账可区分未执行、已写文件未提交结果、已完成 |
| 证据引用快照 | 引用 ID、来源对象 ID、来源文件版本、选择器/片段及必要副本 | 需要长期追溯时保存不可变内容或可验证副本；不能只引用可被清空的索引行 |

运行库不能建立跨库指向 `index.nodes` 的外键，更不能随索引对象删除而级联删除历史。历史引用使用稳定 ID + 当时文件版本 + 路径/必要快照，对已删除对象保留可解释引用。已确认知识的证据引用须写入知识文件；操作日志只是执行追踪，不能成为那份知识的唯一载体。

## 10. 备份与验证范围

- **知识恢复**：备份完整 Vault（Markdown、附件和后续约定的知识结构文件）。索引可省略；恢复后重建。当前已验证项目、关系、地理及正文恢复。
- **任务/审阅恢复**：未来备份独立运行库及其关联恢复文件；不能靠复制 Vault 补回。自动备份、运行库备份/恢复工具仍未实现。
- **数据库复制**：SQLite 的活动文件不能随意按单文件热复制；将来使用备份 API 或停服后一致复制文件族，并校验 schema 与真实恢复。索引隔离不等于运行状态备份。
- **未覆盖能力**：FTS/向量索引、增量更新、多进程知识修改协调、证据片段失效复核、历史版本回滚、完整导出、自动备份和跨设备同步。

验证场景、执行日期与限制见 [BE-001-002 验收记录](BE-001-002-验收记录.md)。

## 11. 技术依据

实现以安装环境 Node.js 24 的 `node:sqlite` API/类型和实际测试为准。官方参考：[Node SQLite](https://nodejs.org/api/sqlite.html)、[SQLite 事务](https://www.sqlite.org/lang_transaction.html)、[PRAGMA](https://www.sqlite.org/pragma.html)、[STRICT 表](https://www.sqlite.org/stricttables.html)、[备份 API](https://www.sqlite.org/backup.html)。采用显式事务和约束；本设计没有把选用 SQLite 等同于已完成检索、任务或恢复产品能力。
