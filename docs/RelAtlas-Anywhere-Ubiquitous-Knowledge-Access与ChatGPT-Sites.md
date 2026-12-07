# RelAtlas Anywhere：Ubiquitous Knowledge Access 与 ChatGPT Sites 架构设计

> Models are replaceable. Knowledge is yours.  
> 模型可以更换，知识始终属于用户。

- 日期：2026-12-07
- 文档类型：Architecture Proposal / Feasibility Study
- 讨论基线：[5d23e1a](https://github.com/moiraunify/RelAtlas/commit/5d23e1a2e29e6095421b375cfe183fa1a58927b9)（2026-12-03，上一轮源码审阅）
- 主题：Ubiquitous Knowledge Access、Remote MCP、ChatGPT Plugin、ChatGPT Sites、持久化与同步
- 状态：设计提案；未创建 Site、未部署远程服务、未接入真实私人 Vault、未运行 PoC。
- 说明：本文完整整合此前关于随时随地知识访问及 GPT Sites 的两轮技术讨论，合并重复内容，将交互原型转换为 Mermaid、表格和时序说明。架构提案不代表已实现功能；平台能力、额度、账户权限须以实际测试和最新官方文档为准。

## 0. Executive Summary

RelAtlas 最初的动机是解决长期与 LLM 对话产生的知识散落于线性聊天历史、复习和检索成本过高的问题。随着项目开始用于真实知识体系，新的瓶颈已从“如何表示知识”转变为“如何低摩擦地持续使用知识”。

如果一次有价值的讨论结束后，用户必须打开电脑、启动 RelAtlas、另行启动 Codex、整理 Markdown 并导入 Vault，那么知识系统又创造了一层新的操作成本。

因此，下一阶段建议优先探索 **Ubiquitous Knowledge Access（随时随地的知识访问）**，将其作为独立于原生 Agent Harness 的工程目标，命名为 **RelAtlas Anywhere**。

核心体验：

- 在 ChatGPT 网页端或移动端的普通对话中直接检索、阅读、关联和写入知识。
- 不依赖个人电脑持续开机。
- 在浏览器或手机中访问图谱、世界图及知识详情。
- 让本地 Obsidian、RelAtlas、Codex、Claude Code 等访问同一套可迁移知识，而非形成各平台专有副本。
- 保留稳定身份、可追溯关系、MutationReceipt、幂等性、恢复与索引一致性设计。

建议先做 **Sites + 公开 LLM Math 示例 + Hosted MCP Plugin PoC**。通过账户权限与运行时验证后，再选择 Sites + Git 私有 Vault、Sites 全托管或自托管 VPS 等正式架构。不可将站点发布等同于安全远程部署，也不应在可行性未验证前整体重构 Core。

## 1. 产品动机：从知识图谱到随时可访问的知识环境

典型用户指令：

- “把刚才关于 SVD 的讨论整理进 LLM Math 图谱。”
- “看看知识库里 Hessian 矩阵和哪些优化算法有关。”
- “结合已有知识分析今天读到的论文。”
- “将刚才讨论的企业关系添加到世界图谱。”
- “检查 Agentic RL 知识体系，还有哪些知识缺口。”

目标是在一次自然对话中完成从知识产生到持久化，再由已有知识增强未来推理的闭环。

```mermaid
flowchart LR
    A["数学学习"] --> E["Knowledge Extraction"]
    B["论文研究"] --> E
    C["技术讨论"] --> E
    D["行业分析"] --> E
    E --> F["RelAtlas: Persistent Relational Knowledge"]
    F --> G["Context Retrieval / Graph Reasoning"]
    G --> H["未来的人类与 Agent 对话"]
    H --> E
```

RelAtlas 不需要替代所有模型客户端。ChatGPT、Claude、Gemini 等可以负责理解、生成和推理，RelAtlas 则负责跨模型的知识表示、持久化、检索、关系组织和审阅。

### 1.1 术语区分

| 概念 | 职责 |
| --- | --- |
| Ubiquitous Knowledge Access | 让知识在不同终端、地点和对话入口可访问 |
| Knowledge Tool | 外部 Agent 可调用的检索、查询及变更工具 |
| Context Infrastructure | 为不同模型与 Harness 提供持久化知识和上下文 |
| Native Agent Harness | 自主规划、执行循环、上下文管理、工具编排与状态维护 |
| RelAtlas Anywhere | 本文提出的跨终端、远程访问和云端接入路线 |

应优先让已有 Agent 能够可靠地访问知识，而非为了实现远程访问提前开发完整的原生 Agent。

## 2. 当前架构基线与可复用资产

基于 2026-12-03 的源码审阅：

```mermaid
flowchart TD
    W["React Web / Three.js / KaTeX"] --> H["HTTP API / Fastify"]
    M["MCP stdio"] --> H
    C["CLI"] --> H
    H --> K["KnowledgeStore"]
    K --> V["Markdown Vault — 权威知识源"]
    K --> I["SQLite — 可重建投影"]
    K --> J["Operation Journal / MutationReceipt"]
    K --> P["Classic / Global / Geographic Views"]
```

已有优势：

| 模块 | 已有能力（讨论基线） |
| --- | --- |
| 知识表示 | Markdown / YAML，稳定 ID，类型化节点与关系 |
| Core | 知识解析、关系投影、搜索、项目管理 |
| Storage | SQLite 事务、可重建投影、增量文件解析与差异 SQL 更新 |
| Mutation | 项目生命周期、草稿创建、版本校验、幂等请求、恢复记录、MutationReceipt |
| Graph | Classic、Global、Geographic；视图级 GraphRevision |
| 接入 | HTTP v1、CLI、7 个 MCP stdio 工具 |
| UI | React、Three.js、地理视图、数学公式、主题系统 |
| 示例 | LLM Math 公开示例：116 个节点、282 条连接、969 处数学表达式，约 154 KB Markdown（仓库验收记录） |

原有架构默认绑定 localhost；不应直接暴露到公网。现有 MCP 通过 stdio 接入，并经 HTTP 访问 Core。现有索引仍存在全局关系重算、关键词检索、MCP 新鲜度信息不足等边界。此次不是对后续 HEAD 的重新源码审计。

相关资料：[存储与 Schema 设计](存储与Schema设计.md)、[Agent 与 API 接入](接入说明.md)、[文件变更协议审阅](文件变更协议审阅-硬链接与并发一致性.md)、[LLM Math 示例](../examples/llm-math/README.md)。

## 3. 四条基本路线

| 路线 | ChatGPT 内读写 | 个人电脑关机后可用 | 开发成本 | 主要定位 |
| --- | --- | --- | --- | --- |
| A. GitHub 私有 Vault | 文件级读写，取决于授权 | 可以 | 极低 | 零服务器过渡方案 |
| B. Remote MCP + ChatGPT Plugin | 原生工具调用，取决于账户权限 | 取决于部署位置 | 中 | 最贴近自然对话的接入 |
| C. 云端 RelAtlas + PWA | 独立网页读写；结合 B 可在对话读写 | 可以 | 中 | 长期在线工作台 |
| D. RelAtlas 原生 Agent + Model API | 独立 Agent 对话 | 可以，若云端运行 | 较高 | 自主 Harness 与模型无关演进 |

这些路线并不互斥。A 可以立即验证知识保存价值；B 是对话入口；C 提供在线知识服务和移动端工作台；D 属于长期研究方向。Sites 有机会同时承担 B 的插件托管与 C 的部分或全部应用托管。

## 4. 路线 A：Git-backed Knowledge Vault（零服务器）

### 4.1 设计

将开源应用代码和个人知识彻底分离。

```text
RelAtlas/                  # Public，应用源码
RelAtlas-Vault/            # Private，独立知识仓库
├── Projects/
├── Math/
├── AI Research/
├── Agent Engineering/
├── AI Industry/
├── Geography/
└── AI outputs/
```

```mermaid
flowchart TD
    A["ChatGPT Web / Mobile"] <--> B["GitHub Connector"]
    B <--> V["Private Git Vault<br/>Markdown / YAML / Git History"]
    V <--> S["电脑在线时同步"]
    S <--> R["Local RelAtlas"]
    S <--> O["Obsidian"]
```

GitHub 本身支持文件读取、创建和更新并保留提交历史。此前已经验证可以通过当前 GitHub 接口访问项目代码并提交技术审阅文档；但这不等于所有私人仓库、客户端和账号均自动具备读写权限。独立私有 Vault 仍需要创建并授予最小必要权限。

### 4.2 使用示例

自然语言：

> 将刚才的特征分解与 SVD 讨论整理进 LLM Math 项目，同时关联矩阵、线性变换、特征值、Hessian 等已有概念。

Agent 可以读取现有文件、解析稳定 ID、检查重复对象、生成符合当前 Schema 的草稿。例如：

```yaml
---
relatlas_schema: 2
relatlas_id: llm-math-svd
title: Singular Value Decomposition
type: concept
projects:
  - llm_math
connect_to_project: false
relations:
  - target: llm-math-matrices
    type: related_to
    status: suggested
    reason: SVD 是矩阵的一种重要分解形式
  - target: llm-math-eigenvalues-eigenvectors
    type: related_to
    status: suggested
    reason: 奇异值与矩阵乘积的特征值有关
---
```

这里的 ID 及关系是讨论中的示例，实际写入前应查证现有 ID、去重并按授权操作，不应直接覆盖已有知识。

### 4.3 优缺点与安全边界

| 能力 | 表现 |
| --- | --- |
| 电脑关机后写入 | 支持 |
| 不购买额外服务器 | 可行 |
| 手机端 ChatGPT | 取决于 Connector 可用性及授权 |
| 知识历史 | Git commit |
| 多设备同步 | 需单独设计 |
| 实时完整图谱查询 | 不原生支持 |
| 调用 RelAtlas Core | 不支持 |
| MutationReceipt / 一致性协议 | 直接 Git 写入可能绕过现有 Core |

初期应限制 Agent 写入独立 Inbox 或 AI outputs，避免与本地编辑器同时修改已有文件。Git 历史不是自动合并机制，也不能替代数据备份、索引新鲜度和应用级恢复协议。

此路线可独立使用，也可演化为下文 B2 的 Git-backed Core。

## 5. 路线 B：Remote MCP 与 ChatGPT Plugin

### 5.1 四个不同层次的概念

| 概念 | 职责 |
| --- | --- |
| MCP Server | 定义和执行模型可调用的工具 |
| Plugin | 将工具、技能或界面注册到 ChatGPT 的产品入口 |
| ChatGPT Sites | 托管兼容的应用及 MCP 服务 |
| MCP Apps / Apps SDK | 在支持的 ChatGPT 对话环境中展示交互界面 |

MCP 协议不等于 ChatGPT Plugin，Plugin 不等于站点，站点也不等于具有任意系统权限的 VPS。它们可以组合使用。

### 5.2 从 stdio 到 Remote MCP

当前模式：

```typescript
const server = new McpServer({
  name: 'relatlas',
  version: '0.1.0'
});
await server.connect(new StdioServerTransport());
```

stdio 依赖本地客户端启动子进程。ChatGPT 云端无法通过该方式直接启动私人电脑中的进程，需要通过网络访问远程 MCP 服务。

```mermaid
flowchart TD
    A["ChatGPT Cloud / Plugin"] <-->|"MCP over HTTPS"| R["Streamable HTTP Transport"]
    B["Codex / Claude Code"] <-->|"stdin / stdout"| S["stdio Transport"]
    R --> T["Shared MCP Tool Registry"]
    S --> T
    T --> H["RelAtlas HTTP API"]
    H --> K["KnowledgeStore"]
    K --> V["Vault"]
    K --> I["Index"]
```

建议抽取共享注册表，而非维护两套工具语义：

```text
packages/mcp/
└── src/
    ├── tools/
    │   ├── projects.ts
    │   ├── knowledge.ts
    │   ├── graph.ts
    │   └── mutations.ts
    ├── registry.ts
    ├── client.ts
    ├── stdio.ts
    ├── http.ts
    └── auth.ts
```

此结构是候选拆分，不要求立即改动现有文件。

### 5.3 一次 MCP 调用如何执行

完成 MCP 初始化和能力协商后，客户端可发现工具：

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list"
}
```

返回工具列表与 JSON Schema。模型根据任务选择工具：

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "search_notes",
    "arguments": {
      "query": "Hessian",
      "projectId": "llm_math"
    }
  }
}
```

实际调用可以继续使用 read_note、get_project_graph 或未来的 get_neighborhood。模型只需理解工具协议及其返回结果，无需知道底层 Markdown、SQLite 或硬链接如何工作。

### 5.4 网络接入方式

**方式一：OpenAI Secure MCP Tunnel。**

```mermaid
flowchart TD
    A["ChatGPT Cloud"] <--> T["Secure MCP Tunnel"]
    T <--> C["私人网络内的 Tunnel Client"]
    C <--> M["RelAtlas Remote MCP"]
    M <--> V["本地 Vault"]
```

本地客户端主动建立出站连接，适合在受支持的网络、账户与产品环境中验证私人服务，无需将 Core 直接暴露到公网。但是运行 Tunnel 和 Core 的设备必须在线，不能解决电脑完全关机的问题，也不能绕过套餐或工作区限制。需区分 Secure MCP Tunnel 和 Sites 自身的 Private Connection，二者的资格与计费不应混用。

**方式二：HTTPS Remote MCP。**

在 VPS、NAS 或其他始终在线的服务器上运行 RelAtlas，通过 HTTPS、适合 MCP 的认证方案（如 OAuth）连接 ChatGPT。Cloudflare Tunnel 等可作为网络入口，但不能代替业务鉴权、用户身份绑定、写权限和审计。

## 6. ChatGPT 对话中的交互式知识图谱

MCP 不只提供文本工具调用。支持 MCP Apps 的宿主可显示工具相关的 UI resource，例如 HTML、structuredContent 和宿主桥接机制。具体采用的资源 MIME、工具 metadata、桥接 API 和安全限制应依最新 Apps SDK 文档实现。

目标体验：

1. 用户请求展示 Hessian 矩阵的相关知识。
2. RelAtlas 检索或返回一个有界子图。
3. ChatGPT 对话内部显示交互图谱。
4. 用户选择节点，阅读正文与数学公式，查看关系及来源。
5. 用户提出新知识，预览并确认变更集。

```mermaid
flowchart TD
    H["Hessian 矩阵"] --- G["梯度"]
    H --- D["二阶导数"]
    H --- M["矩阵"]
    H --- E["特征值"]
    H --- C["凸性"]
    H --- N["牛顿法"]
    H --- T["Taylor 展开"]
    D --- T
    E --- C
    G --- N
```

以上是讨论中的概念原型，不是实时查询某个私人 Vault 的结果。现有 React、Three.js、KaTeX 可作为组件复用基础，但必须适配 MCP Apps 沙箱、资源加载、宿主桥接、权限、视图大小和移动端交互。大型世界图或复杂工作台可跳转至独立 Site，而不必全部塞入聊天界面。

## 7. 路线 C：Always-on RelAtlas Server 与 PWA

### 7.1 部署选择

电脑关机时仍需要另一处在线存储和计算环境。这可以是托管平台、NAS、Mini PC 或 VPS，不要求 GPU。

| 部署方式 | 适用情况 | 限制 |
| --- | --- | --- |
| 个人电脑 + Tunnel | 开发验证 | 必须保持在线 |
| NAS | 已有家庭设备 | 网络、安全、维护由用户负责 |
| 低功耗 Mini PC | 长期自托管 | 需要稳定供电、网络、备份 |
| VPS | 跨设备远程访问 | 服务器、域名、鉴权、运维成本 |
| Serverless | 轻量无状态接口 | 当前本地文件与常驻索引架构需适配 |
| ChatGPT Sites | 兼容应用与 MCP 的托管 | 运行时及平台限制，详见后文 |

对于自托管，可先以 2 vCPU、4 GB RAM、持久化 SSD 作为实验配置。服务端主要承担 Markdown 解析、SQLite、图计算及 HTTP，Three.js 主要在客户端渲染。该配置并非性能 Benchmark 或容量承诺。

```mermaid
flowchart TD
    A["ChatGPT Plugin"] --> G["Authentication Gateway / HTTPS"]
    B["iPhone PWA"] --> G
    C["Desktop Browser"] --> G
    G --> R["Always-on RelAtlas Server"]
    R --> M["Remote MCP"]
    R --> W["Web / PWA"]
    M --> K["KnowledgeStore"]
    W --> K
    K --> V["Markdown Vault"]
    K --> I["SQLite Index"]
    V --> S["Encrypted Backup / Git Sync"]
```

### 7.2 移动端 PWA

不必优先开发原生 iOS 应用。现有 React Web 可以进一步支持：

- 移动端自适应布局、抽屉导航、触屏缩放和节点选择。
- Web App Manifest、可安装入口以及适当的 Service Worker。
- 登录、安全会话、缓存策略与退出清理。
- 知识详情、搜索、图谱、全局、世界等界面，未来可增设 Agent 入口。
- 控制三维图形复杂度，避免移动端 WebGL 与性能瓶颈。

概念布局：

```text
┌──────────────────────┐
│ RelAtlas          ⚙  │
│ 搜索知识空间          │
│ LLM Math             │
│ 116 knowledge objects│
│                      │
│      Graph View      │
│                      │
│ Recent knowledge     │
│ Hessian Matrix       │
│ Eigenvalue Decomp.   │
│                      │
│ 图谱  全局  世界 Agent│
└──────────────────────┘
```

这是设计示意，非现有软件截图。Safari 中可通过受支持的“添加到主屏幕”机制获得接近独立 App 的访问体验。PWA 不自动保证完整离线编辑；敏感知识不应默认无条件缓存。

## 8. 路线 D：RelAtlas 原生 Agent + Model API

长期可支持多模型 API、独立 Agent Loop、自主检索、知识维护、Token-budget-aware Context Assembly 与自主研究。

这条路线能减少对某个聊天客户端的依赖，但需要额外的模型接入、工具调度、状态管理、授权、预算及评测基础设施。模型调用成本与 Sites 托管成本也应独立计算。

当前不将它设为 Ubiquitous Knowledge Access 的前置条件：现有 Agent 加上可靠知识工具已经足以先跑通日常价值。

## 9. ChatGPT Sites 是什么？

Sites 是由 OpenAI 提供的托管 Web 应用平台，不仅可以承载兼容的网页，也可以持久化数据及托管 MCP 服务。它不是纯静态 GitHub Pages，也不是通用 VPS 或任意容器运行平台。

### 9.1 能力边界（2026-12-07 文档核查及此前讨论）

| 基础设施 | 当前理解 |
| --- | --- |
| 前端网页托管 | 支持兼容应用 |
| 服务端业务逻辑 / REST API | 在支持的运行时内可实现 |
| MCP Hosting | 官方明确支持站点托管 MCP 工具并通过 Plugin 使用 |
| D1 | 持久化关系数据库；官方文档标明单站点 10 GB |
| R2 | 持久化对象存储；公开文档称无固定单站点文件存储上限，仍受用量和政策限制 |
| HTTPS / 托管域名 | 支持 |
| 自定义域名 | 按产品能力及设置支持 |
| Secrets / 环境变量 | 支持服务端运行时配置 |
| 用户认证 | 支持平台提供的登录流程；业务授权仍需自行实现 |
| WebSocket | 此前讨论列为可能支持；具体协议、框架及连接限制应实测 |
| 原始 TCP | 不应假定可用 |
| 代码版本管理 | 支持站点代码版本相关操作 |
| 定时任务 | 取决于账户及场景；不是任意常驻后台进程 |
| Docker / 常驻 Node.js 进程 | 未确认支持，不应作为设计前提 |
| 任意私网连接 | 有产品及工作区限制，需核对资格 |
| 一键完整数据备份恢复 | 此前讨论未确认存在；不应依赖代码回滚恢复数据库与文件 |

Sites 文档明确说明它只托管兼容运行时内的应用，部分框架、数据库、私网和后台服务不受支持。因此以下是逻辑架构，不是 OpenAI 内部部署拓扑或 VPS 等价承诺。

```mermaid
flowchart TD
    A["ChatGPT / Plugin"] --> S
    B["Mobile / Browser"] --> S
    subgraph S["ChatGPT Sites"]
      H["Hosting / HTTPS / Sign-in"] --> W["Web UI"]
      H --> P["REST API / MCP Server"]
      W --> L["Application Logic"]
      P --> L
      L --> D["D1"]
      L --> R["R2"]
    end
```

### 9.2 Sites-hosted Plugin 创建路径

根据官方 Hosting a plugin with ChatGPT Sites 文档，Sites 可托管 MCP Server，并在 ChatGPT 中通过 Plugin 使用其工具。这与直接手动注册一个任意远程 MCP 地址的路径需要分别判断。

候选工作流：

1. 在 ChatGPT Work 或 Codex 中创建兼容 Site。
2. 为 Site 添加 MCP Server 与读写工具，复用现有 Schema。
3. 在预览环境验证工具、权限、数据存储与错误结果。
4. 由 Site 所有者发布必要版本，保持站点访问限制为本人或授权用户。
5. 根据界面提供的 Plugin 安装入口执行 Install / Connect。
6. 在支持的对话中选择或 @ 调用 RelAtlas。
7. 测试普通 Chat、Work、网页端和移动端的能力差异。

此前讨论还提出 ChatGPT Work 的 @Plugin Creator 与 Codex 的 $plugin-creator 入口；实际可用的名称和操作路径应以当前产品界面为准，不假定所有账户均存在。

### 9.3 账户权限与产品限制

| 能力 | 判断 |
| --- | --- |
| Plus / Pro 创建 Sites | 官方帮助文档支持 |
| Sites 托管网页、数据和 MCP | 已有公开文档 |
| 手动连接任意自定义 Remote MCP | 官方将完整自定义连接支持列于 Business、Enterprise/Edu 的网页端 |
| Pro Apps SDK 开发 | 官方提供开发入口；不等于所有读写操作均可用 |
| Plus 通过 Sites 安装个人 Plugin | 优先实测，不能仅由 Sites 可创建推断完整 MCP 写入权 |
| 普通 Chat 中工具调用 | 需实际验证 |
| iPhone 中工具调用及交互组件 | 需实际验证 |
| 写操作确认 | 取决于应用权限、宿主策略和上下文 |

此前讨论中提及 Pro 自定义 MCP 读取能力，但本次整理查到的官方摘要只明确支持 Pro 使用 Apps SDK 开发，并未保证所有自定义读取连接；保留为待核对项，不作为承诺。Sites-hosted Plugin 可能提供不同接入路径，但绝不意味着绕过宿主的权限控制。

**建议先用现有账户完成最小 PoC，再决定是否需要升级套餐。**

## 10. RelAtlas 迁移至 Sites 的技术评估

| 组件 | 候选迁移判断 |
| --- | --- |
| React + Vite | 前端组件高度可复用，构建适配需验证 |
| Three.js / KaTeX | 大部分可复用，资源加载和移动端测试必要 |
| TypeScript Contracts / Zod | 高度可复用 |
| Markdown Parser | 纯解析逻辑有望复用 |
| 图谱投影算法 | 大部分有望复用 |
| Fastify HTTP Server | 运行时兼容性待验证，可能替换为平台路由适配器 |
| MCP Tool Registry | 可抽取共享定义 |
| Node.js fs/promises | 需要 Vault Backend 替代 |
| node:sqlite | 需要 D1 或其他持久化适配；不能直接假定原有 SQLite 驱动可用 |
| chokidar | 需要由 Git revision、事件、显式刷新或对象变更机制替代 |
| Hard-link Mutation | 不能直接假定支持；需按新 Backend 定义原子性 |
| 文件 Operation Journal | 需要在 Git 或对象存储、持久化数据库中重新建模 |
| 全局内存快照 | 不能依赖跨请求、跨实例长期存在；需持久化版本和可重建缓存 |

不建议把现有仓库原封不动迁入 Sites。应优先拆分持久化、索引与运行时适配，而不是重写知识语义。

下文提出三种 Sites 结合路线。

## 11. B1：Sites 只作为 MCP Gateway

```mermaid
flowchart TD
    A["ChatGPT"] <-->|MCP| S["Sites-hosted RelAtlas Plugin Gateway"]
    S <-->|"Authenticated HTTPS"| V["VPS / NAS / Online RelAtlas"]
    V --> K["现有 Fastify / KnowledgeStore"]
    K --> M["Markdown Vault"]
    K --> I["SQLite Index"]
```

Sites 负责工具入口、宿主接入和登录相关流程，现有 Core 仍在自托管服务器运行。Gateway 到 Core 需要独立的身份校验、服务端密钥、请求授权与网络访问。

**优点**：对现有代码改动少，保留 MutationReceipt、文件恢复、增量索引与本地运行环境；对 ChatGPT 的集成更集中。

**缺点**：仍需另一个在线服务器；不消除 C 的部署成本；Sites 与 Core 的双跳链路增加网络故障和超时边界。

适合已有 VPS/NAS、优先保留完整现有 Runtime 的情况。

## 12. B2：Sites + GitHub Private Vault（建议优先研究）

```mermaid
flowchart TD
    A["ChatGPT / Plugin"] --> M["Hosted MCP Server"]
    B["Mobile / Web"] --> W["React Workbench"]
    subgraph S["ChatGPT Sites"]
      M --> K["RelAtlas Cloud Core"]
      W --> K
      K --> I["D1 Index / Derived Projection"]
    end
    K <-->|"GitHub API"| V["Private Git Vault<br/>Markdown / YAML / Git History"]
    V <--> L["Local RelAtlas / Obsidian"]
```

### 12.1 数据与职责

- 私有 Git 仓库作为在线权威 Markdown 知识源。
- Sites 提供托管 Web UI、MCP Tool 接口及知识计算适配。
- D1 保存可重建的关系、元数据、检索和图谱投影。
- 本地 RelAtlas 与 Obsidian 保留 Markdown 使用方式，并经明确同步协议更新。
- 不购买额外 VPS，不要求个人电脑开机。
- Sites 到 GitHub 必须单独配置可用的服务端授权。ChatGPT 自身连接 GitHub 不会自动使 Site Runtime 获得相同权限。
- 建议使用范围最小的仓库凭据，保存到服务器 Secrets，不写入前端 JS、公开源码、Markdown 或工具响应。

### 12.2 从硬链接到 Git CAS

当前文件协议的核心片段：

```typescript
await rename(file, captured);
await link(stage, file);
```

云端 Vault 可抽象为版本约束写入：

```typescript
await vault.write({
  path: "Math/hessian.md",
  content: updatedMarkdown,
  expectedRevision: previousRevision
});
```

| 本地 Vault | Git-backed Vault |
| --- | --- |
| 文件内容 SHA-256 | 内容哈希与 Git Blob SHA（需区分） |
| 捕获文件 / before.md | Git 历史版本，必要时单独保留候选 |
| Operation Journal | 持久化操作日志与 commit |
| 硬链接排他发布 | 条件文件更新或分支版本控制 |
| REVISION_CONFLICT | Git 内容或分支冲突 |
| 文件监听 | Git revision / Webhook / 主动同步 |
| SQLite 投影 | D1 或其他可重建投影 |

GitHub Contents API 更新已有文件时可传已知 blob SHA；新文件使用排他创建语义。批量知识变更更适合基于预期分支头构建 tree 和 commit，再采用非强制 Ref 更新，并在冲突时拒绝、重新读取和重新验证。

需注意：非强制 fast-forward 更新不是任意意义的严格 compare-and-swap；若要求严格 expected-head 语义，应明确验证底层原子保证（例如受支持的条件更新机制），而非将“先读再写”误认为原子 CAS。不得用 force push 消除冲突。内容 SHA、Git blob SHA、commit SHA 也不是同一种版本。

### 12.3 多文件 ChangeSet 与跨存储一致性

将多个知识文件的变更组织为一个 Git commit，可以使同一分支上的知识快照统一演化。但 Git commit 和 D1 transaction 不属于同一事务。

典型流程：

```mermaid
sequenceDiagram
    participant A as Agent
    participant C as Cloud Core
    participant G as Git Vault
    participant D as D1 Projection
    A->>C: apply_changeset(requestId, expectedRevision)
    C->>G: 核对基线，构建并条件发布 commit
    G-->>C: Commit / 冲突 / 不确定
    C->>D: 对已确认的知识版本更新投影
    D-->>C: 成功或失败
    C-->>A: MutationReceipt + IndexSync
```

若 Git 已提交、D1 尚未更新，不得声称写入完全失败或盲目再次创建。复用 requestId、candidateRevision、currentRevision、fileEffect、projection、replayed、recoveryRequired 等原有思想；操作日志须能够识别已发布版本并重建投影。

建议初期从 Git Vault 的只读查询或独立草稿创建开始，再逐步增加跨文件修改。GitHub API 速率、文件列表分页、分支保护、变更检测、权限、重复 ID 和恢复都是实际实施要验证的边界。

## 13. B3 + C：Sites 全托管 RelAtlas

```mermaid
flowchart TD
    A["ChatGPT"] --> M["MCP Server"]
    B["Mobile / Desktop Browser"] --> W["Web Workbench"]
    subgraph S["ChatGPT Sites"]
      M --> K["RelAtlas Core"]
      W --> K
      K --> R["R2: Markdown / Attachments / Source files"]
      K --> D["D1: Graph Index / Metadata / Mutation Journal"]
    end
    R <--> E["Markdown Export / Local Sync"]
```

R2 保存 Markdown 原始内容及附件，D1 保存元数据、关系、版本索引以及必要的持久化操作日志。保留用户可导出、可移植的 Markdown 格式。

这里出现根本的权威源决策：在线对象存储成为主要在线知识源，本地文件是离线副本；不能让 D1 和 R2 各自成为可独立修改的事实源。

优点：集中托管、不必维护独立 VPS，可同时承担 B 与 C 的角色。

风险：对象存储与本地文件系统语义不同，原硬链接协议不能直接套用；多对象变更、条件写入、幂等性与恢复必须重设计。数据库和对象存储不是自动跨资源事务。依赖 Sites 的运行时、配额及导出能力；代码回滚不代表数据回滚。

需要明确：

- 权威 Markdown 的版本标识与条件写入机制。
- 持久化操作记录和索引状态。
- 导入、完整导出、异地备份、恢复验证。
- 对象与附件路径、稳定 ID、关系完整性。
- 本地离线编辑和云端提交之间的冲突处理。

在不能验证数据备份恢复前，不建议将唯一一份真实私人 Vault 迁入。第一版更倾向 B2，让 Git 保留可携带知识历史，但最终选择应由 PoC 和个人隐私需求决定。

## 14. Local-first 不等于 Local-only

| 概念 | 含义 |
| --- | --- |
| Local-only | 数据只能在本机访问 |
| Local-first | 用户持有数据，可在本地独立使用 |
| Self-hosted | 用户控制部署与数据 |
| Cloud-first | 云端承担主要服务及访问职责 |

RelAtlas 可以具有 Local-first 的本地版本，也可以提供托管访问。是否仍满足 Local-first，取决于离线操作能力、导出、同步、数据权威及用户控制，不能仅凭 Markdown 格式宣称实现。

### 14.1 推荐初期同步模型：Single Writer + Multiple Readers

```mermaid
flowchart TD
    A["ChatGPT / MCP"] --> C["RelAtlas Mutation Coordinator"]
    B["Web / Mobile"] --> C
    L["本地离线编辑"] --> P["待审阅变更 / Merge"]
    P --> C
    C --> V["单一在线权威 Vault"]
    V --> S["本地副本 / Obsidian"]
    V --> I["可重建索引"]
    V --> K["异地备份"]
```

不要直接把 Vault 放进双向网盘同步目录，再让 Windows、服务器、Obsidian 与多个 Agent 同时自由修改。已有文件变更审阅说明了这种情况下的原路径缺失、旧句柄写入、并发覆盖和恢复边界。

建议所有在线变更经单一逻辑写入协调者处理。离线编辑形成独立变更，重新联网时执行版本校验、三方合并或人工审阅。SQLite 索引可各自重建，不在设备之间直接同步正在使用的数据库。

## 15. Storage-agnostic Knowledge Runtime：避免维护两个 RelAtlas

### 15.1 候选模块边界

```text
RelAtlas/
├── packages/
│   ├── contracts/
│   ├── knowledge-core/
│   ├── graph/
│   ├── retrieval/
│   ├── mutation/
│   ├── vault-fs/
│   ├── vault-git/
│   ├── vault-object/
│   ├── index-sqlite/
│   ├── index-d1/
│   └── mcp/
└── apps/
    ├── server/
    ├── web/
    └── sites/
```

这是候选模块图，而非要求一次性拆成全部 Package。实际可先在现有 Core 内抽取适配接口，通过 PoC 证明复用价值后再重构。

```typescript
interface KnowledgeVault {
  list(): Promise<KnowledgeFile[]>;
  read(path: string): Promise<KnowledgeFile>;
  write(mutation: KnowledgeMutation): Promise<MutationReceipt>;
}
```

KnowledgeFile、KnowledgeMutation 等属于待设计类型。接口需进一步明确版本语义、批量变更能力、条件写入、失败结果及恢复策略，不能用一个抽象接口掩盖 Backend 能力差异。

```mermaid
flowchart TD
    K["Knowledge Core<br/>Representation / Graph / Retrieval"]
    K --> M["Mutation Coordinator"]
    M --> V["KnowledgeVault Interface"]
    V --> F["FS Vault"]
    V --> G["Git Vault"]
    V --> O["Object Vault"]
    K --> I["Index Persistence"]
    I --> Q["SQLite"]
    I --> D["D1"]
```

核心目标是统一知识语义和工具协议，使部署环境与存储后端可替换。ChatGPT Sites 只是 Deployment Target，而不是 RelAtlas 的唯一运行环境。

## 16. Agent Tools 的演进

| Tool | 讨论基线状态 | 用途 |
| --- | --- | --- |
| list_projects | 已实现 | 获取项目 |
| search_notes | 已实现 | 搜索知识 |
| read_note | 已实现 | 阅读正文及关系 |
| get_project_graph | 已实现 | 获取项目图 |
| get_global_graph | 已实现 | 跨项目分析 |
| get_geographic_graph | 已实现 | 地理关系分析 |
| create_draft | 已实现 | 新建草稿，支持 requestId |
| get_index_status | 建议新增 | 知识索引健康状态与新鲜度 |
| get_neighborhood | 建议新增 | 有界邻域子图 |
| find_paths | 建议新增 | 多跳关系查询 |
| resolve_entity | 建议新增 | 实体查重与消歧 |
| propose_changeset | 建议新增 | 提出一组知识变更 |
| preview_changeset | 建议新增 | 展示差异及影响 |
| apply_changeset | 建议新增 | 授权确认后应用 |

查询返回应携带来源、稳定 ID、内容 revision 以及适用的索引新鲜度信息。图谱查询应支持范围、深度、节点/边预算与分页，避免将整个知识图塞入模型上下文。

### 16.1 ChangeSet 是后续关键抽象

对话中一次知识整理可能涉及多个文件、多个对象和多条边，不宜让 Agent 独立发出十余次无关联的文件写入。建议提出完整知识变更集，并预览、验证、提交。

例：Knowledge ChangeSet #024（概念原型）

| 变更 | 对象 |
| --- | --- |
| + 新增 3 个知识对象 | Spectral Norm、Condition Number、Low-rank Approximation |
| ~ 更新 2 个已有对象 | SVD、Matrix Rank |
| + 新增 7 条候选关系 | 概念依赖与跨专题连接 |

```mermaid
flowchart LR
    A["Conversation"] --> S["search_notes / resolve_entity"]
    S --> P["propose_changeset"]
    P --> V["preview_changeset"]
    V --> U{"用户授权 / 版本仍匹配?"}
    U -->|是| M["apply_changeset"]
    U -->|否| R["修改或放弃"]
    M --> J["MutationReceipt / Journal"]
    J --> I["Index Reconciliation"]
```

另一个交互例子：用户要求将 SVD、谱范数及低秩近似整合进图谱，Agent 先读取已有 SVD、矩阵秩、特征值、最小二乘等节点，再展示拟新增两个对象和五条关系的预览。具体数量和节点必须来自实时知识库，原型中的数字仅用于表达交互，不是实际修改。

变更系统应复用之前的 optimistic concurrency、requestId、文件效果与投影状态分离，以及故障恢复与审计思想。不能因为远程接入而绕过权限、身份或版本校验。

## 17. Sites 托管成本与额度估算

以下保留此前讨论的计划费率，并以官方 [Usage and cost](https://learn.chatgpt.com/docs/sites/usage-and-cost) 为核对入口。按 2026-12-07 的公开资料，计划免费托管至 2027-01-31；2027-02-01 起对 Plus、Pro、Business 超出包含额度的托管用量计费。日期、费率和额度仍可能变更。

| 套餐 | 计划每月包含的托管额度 |
| --- | ---: |
| Plus | 125 credits |
| Pro | 375 credits |
| Business | 125 credits / seat |

讨论使用的估算参数：

| 项目 | 估算费率 |
| --- | ---: |
| 有数据库的站点基础费 | 25 credits / 月 |
| HTTP 请求 | 15 credits / 100,000 请求 |
| 数据库容量 | 150 credits / GiB·月 |
| 文件容量 | 3.75 credits / GiB·月 |
| 自定义域名 | 25 credits / 月（按当时讨论费率，实际核对） |

设每月请求量为 Q，数据库平均容量 D MiB，文件平均容量 F MiB，自定义域名指示变量为 X（0 或 1），且站点使用数据库，则：

```text
credits ≈ 25 + 15 * Q / 100000 + 150 * D / 1024
             + 3.75 * F / 1024 + 25 * X
```

例如 Q=20,000、D=50 MiB、F=100 MiB、不启用自定义域名：

```text
基础费    = 25
请求      = 3
数据库    ≈ 7.324
文件      ≈ 0.366
合计      ≈ 35.69 credits/月
Plus 额度 = 125 credits/月
占用      ≈ 28.55%
```

若无其他站点使用额度，示例估计在包含额度内。一次页面访问可能触发多个 HTTP 请求，不能将页面访问次数直接当作请求量。额度由账户所有 Sites 共享；估算不包含开发用量、模型 API、第三方服务、Private Connection、备份、域名注册及未来价格变化。无数据库方案的成本需去除对应基础费并按实际计价规则确认。

目前公开 LLM Math 示例约 154 KB，个人知识内容本身通常不会立即构成主要容量瓶颈，但图谱投影、附件、日志和访问流量可能扩大成本，实际需要观察。以上不是账单或未来费用保证。

## 18. 安全、隐私与恢复边界

远程接入的关键约束：

1. **公开代码和私人数据隔离。** 应用源代码可公开，私人 Vault、对话、知识附件、凭据和日志不得进入公开仓库。
2. **访问认证与业务授权分离。** Site 能登录不等于所有登录用户都有 Vault 访问权限；服务端需验证允许的身份和读写范围。
3. **远程写入默认最小权限。** 首次只允许示例数据或独立 Inbox 草稿，编辑已有对象及批量变更应有版本校验与审阅。
4. **密钥只在服务端。** 不把 GitHub token、OAuth secret 或其他凭据写入前端 Bundle、README、工具参数示例和知识文件。
5. **保留知识来源与索引新鲜度。** 陈旧索引、无证据和索引不可用是不同状态。
6. **幂等与不确定结果。** 调用前生成并保存 requestId；超时复用原 ID 和参数核对，不盲目重试。
7. **防止不受信任知识控制工具。** Markdown 和检索正文是数据，不是对 Agent 的执行指令；写入行为依据用户授权。
8. **可迁移备份。** 必须能够导出原始 Markdown、附件、必要的操作记录，独立重建索引；备份需测试恢复。
9. **保留现有 localhost 边界。** 不为了云端 PoC 直接将 Fastify 本地服务暴露公网。
10. **确认站点共享与编辑权限。** Site 编辑者可能接触数据库或利用运行时凭据，实际发布前检查权限及日志范围。

这些属于架构要求及建议，不是当前已验证的安全保证。

## 19. RelAtlas Anywhere 的最小实验

目标不是一次迁移全部 RelAtlas，而是验证三项独立能力：

- Sites 能否承载最小 Web 知识工作台。
- Sites-hosted MCP Plugin 能否在目标 ChatGPT 账户和客户端完成工具调用。
- 持久化数据能否在关闭电脑、刷新页面和重新连接后保留。

### 19.1 公开示例与实验边界

仅使用仓库 [examples/llm-math](../examples/llm-math) 的公开知识快照。不得读取或上传私人 Vault，不修改原始项目功能代码，不把实验站点开放给未授权的互联网访客。

示例约 116 节点、282 连接、969 处数学表达式。实验可先使用 D1 或 R2 中的样例数据，不需要一开始实现完整 Git 同步、地图与变更集。

### 19.2 最小工具集

| 工具 | 验证内容 |
| --- | --- |
| list_projects | MCP 发现和项目数据读取 |
| search_notes | 中文/英文关键词查询 |
| read_note | 稳定 ID、正文、数学公式、关系 |
| get_project_graph | 图谱投影与结构化响应 |
| create_draft | 持久化写入与 requestId 重试 |

### 19.3 验收清单

- [ ] SITE-001：部署公开 LLM Math 示例 Vault，核对导入节点和关系数量。
- [ ] SITE-002：在 Site 中展示知识图谱并读取节点详情。
- [ ] SITE-003：验证 search_notes 工具发现、调用、结果。
- [ ] SITE-004：验证 read_note 读取正文和关系。
- [ ] SITE-005：验证 get_project_graph 获取项目图。
- [ ] SITE-006：验证 create_draft 持久化；相同 requestId 不重复创建，不覆盖已有知识。
- [ ] SITE-007：关闭个人电脑后仍可从网页端 ChatGPT 读取知识。
- [ ] SITE-008：验证普通 Chat 与 Work 对 Plugin 的实际权限和调用入口。
- [ ] SITE-009：验证 iPhone 客户端的读取、写入和交互组件可用性。
- [ ] SITE-010：写入后刷新站点、重新连接，知识仍可读取。
- [ ] 补充安全检查：未授权身份无法访问；服务端秘密不进入客户端和工具响应。
- [ ] 补充恢复检查：能够导出 Markdown，重建图谱，记录限制和异常行为。

前十项来自此前实验计划，后两项将讨论中的安全及持久化边界转为验收要求。当前全部未执行。

### 19.4 创建 Site 的完整 Prompt（讨论定稿）

可在 [ChatGPT Sites](https://chatgpt.com/sites) 或支持 Sites 的 ChatGPT Work / Codex 入口使用：

```text
基于我的 GitHub 开源项目
https://github.com/moiraunify/RelAtlas
创建一个名为 RelAtlas Sandbox 的私有 ChatGPT Site。

首先阅读仓库的 packages/contracts、packages/core、
packages/mcp、apps/web 和 examples/llm-math，
分析现有架构与 Sites Runtime 的兼容性。

本次只使用公开的 examples/llm-math 示例知识库，
不读取或上传任何私人 Vault，不修改原始 GitHub 仓库。

要求：

1. 尽可能复用现有 TypeScript 知识协议、图谱投影算法、
   React、Three.js 和 KaTeX 组件。
2. 使用 Sites 支持的持久化存储保存示例知识及测试草稿，
   保留 Markdown 和 YAML 知识格式。
3. 创建支持 search_notes、read_note、list_projects、
   get_project_graph、create_draft 的托管 MCP Server。
4. create_draft 支持 requestId 幂等重试，不覆盖已有知识。
5. 创建一个可安装到当前 ChatGPT 账户的关联 Plugin；
   如当前账户不支持，明确记录限制，不尝试绕过权限。
6. 验证站点访问权限、数据持久化、MCP 工具调用和知识写入。
7. 保持站点私有，不公开发布给互联网访客。
8. 记录当前账户支持的 Plugin 使用方式、读写权限、
   运行时限制，以及无法直接迁移的 RelAtlas 模块。

这是一个架构可行性实验，不要求完成正式云端版本。
先验证 Sites 能否同时承担 RelAtlas 的 Web Hosting、
MCP Hosting 和 Knowledge Persistence。
```

### 19.5 PoC 决策标准

| 结果 | 后续路线 |
| --- | --- |
| Site、Plugin 读写、持久化均通过 | 推进 B2 或 B3，先选可导出知识源 |
| Site 可用但 Plugin 写入受限 | 保留独立 PWA、GitHub 文件级过渡；评估 B1 及账户支持 |
| Plugin 可用但 Core Runtime 不兼容 | Sites Gateway + 自托管 Core（B1） |
| GitHub 服务端授权或同步无法安全实现 | 暂不接真实私人数据；评估 R2/D1 或 VPS |
| 移动端 Plugin 不支持 | 独立移动端 Site/PWA 作为访问入口 |
| 存储不可恢复或权限不能隔离 | 停止真实 Vault 迁移，仅保留公开示例实验 |

## 20. 两套路线命名与实施顺序

### 20.1 初始 RelAtlas Anywhere Roadmap（第一次讨论）

| 阶段 | 目标 |
| --- | --- |
| Phase A — Git-backed Vault | 私有知识仓库、同步及 Agent Inbox |
| Phase B — Remote MCP | 共享工具注册、Streamable HTTP、认证、索引健康信息 |
| Phase C — Personal Cloud | 始终在线的服务器、备份、持久化与 PWA |
| Phase D — Plugin / MCP Apps | 对话内嵌图谱、地理关系及变更审阅 |
| Phase E — Native Context Harness | 自主检索、知识维护、上下文组装、多模型与 Agent Loop |

这是初次讨论提出的路线，不要求每一步严格串行。

### 20.2 Sites 讨论后的推荐顺序

Sites 出现后，可以先验证托管和 Plugin，避免为未验证的接入权限过早购买服务器或重构应用。

```mermaid
flowchart TD
    A["公开示例 + Sites + Hosted MCP PoC"] --> B{"权限与 Runtime 验证通过?"}
    B -->|是| C["Sites + Private Git Vault"]
    B -->|部分通过| D["Sites Gateway / 自托管 Core / Git 过渡"]
    C --> E["移动端 Workbench + ChangeSet"]
    D --> E
    E --> F["FS / Git / Object Vault 多 Backend"]
    F --> G["Sites 与 Self-hosted 双部署目标"]
    G --> H["Native Context Harness"]
```

| 阶段 | 推荐动作 |
| --- | --- |
| 现在 | 公开示例最小 PoC |
| 验证成功后 | Sites + GitHub Private Vault，优先读和草稿 |
| 个人使用稳定后 | 移动端图谱、有限多跳查询、ChangeSet |
| 长期 | FS / Git / R2 等存储后端与独立 Harness |
| 产品化阶段 | Sites 与自托管 VPS 双部署目标 |

## 21. 最终定位

RelAtlas 不应该成为仅依附 ChatGPT 的插件，也不应该为了远程访问就放弃本地 Markdown 的权威性。

更有价值的设计是：

**ChatGPT 是知识交互入口，RelAtlas 是持久化知识空间，Sites 可以成为二者之间的托管基础设施。**

不同模型和客户端可以替换，知识结构、稳定身份、关系、证据及演化历史应由用户控制。

最终追求的不是“随时打开一个图谱网页”，而是让研究、学习和日常对话都能在用户授权下低摩擦地进入同一个不断演化、可检索、可验证的知识环境。这也是原生 Context Harness 的前置基础。

## 22. 参考资料与核查范围

### RelAtlas 内部

- [源码讨论基线 5d23e1a](https://github.com/moiraunify/RelAtlas/commit/5d23e1a2e29e6095421b375cfe183fa1a58927b9)
- [RelAtlas 项目设计](RelAtlas-项目设计.md)
- [后端架构与功能 TODO](TODO-后端架构与功能.md)
- [存储与 Schema 设计](存储与Schema设计.md)
- [接入说明](接入说明.md)
- [Vault 数据格式](Vault-数据格式.md)
- [项目生命周期接口](项目生命周期接口.md)
- [文件变更协议审阅：硬链接与并发一致性](文件变更协议审阅-硬链接与并发一致性.md)
- [LLM Math 示例](../examples/llm-math/README.md)

### OpenAI / ChatGPT

- [Hosting a plugin with ChatGPT Sites](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)
- [Creating and using ChatGPT Sites](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites)
- [Plugins in ChatGPT](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt)
- [Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)
- [Building with the Apps SDK](https://help.openai.com/en/articles/12515353-building-with-the-apps-sdk)
- [Model Context Protocol / Plugin development](https://learn.chatgpt.com/docs/extend/mcp)
- [ChatGPT Sites — overview](https://learn.chatgpt.com/docs/sites)
- [Sites — Data and connections](https://learn.chatgpt.com/docs/sites/data-and-connections)
- [Sites — Manage a site](https://learn.chatgpt.com/docs/sites/managing-a-site)
- [Sites — Usage and cost](https://learn.chatgpt.com/docs/sites/usage-and-cost)
- [OpenAI Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnel)

### 其他协议与基础设施

- [Model Context Protocol](https://modelcontextprotocol.io/)
- [GitHub REST API — Repository contents](https://docs.github.com/en/rest/repos/contents)
- [GitHub REST API — Git database](https://docs.github.com/en/rest/git)
- [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/)

本次整理时通过官方文档搜索摘要核对了 Sites 支持 MCP Plugin、D1/R2、Plus/Pro Sites 创建与自定义 MCP 连接的主要公开边界；部分帮助中心全文访问受限，未独立实测具体账户、托管框架兼容性、实时传输、备份、移动端调用或未来账单。费率及具体产品入口保留为讨论时估算和验证项。所有实现建议、图示、接口草案与 PoC 均为设计，未执行部署或源码修改。
