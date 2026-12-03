# LLM Math 示例图谱

当前快照包含 **116 个节点（含项目中心）和 282 条连接**，共 116 个 Markdown 文件，约 154 KB。涵盖函数、极限、级数、微积分、凸性、线性代数、概率与统计，并通过随机向量、协方差矩阵、梯度、Hessian 矩阵和最小二乘法建立跨专题联系。

`knowledge/` 是可独立读取的 RelAtlas Vault：`Projects/` 保存项目，`Math/` 保存概念。公式使用 `$…$`、`$$…$$`；关系保存在各笔记的 YAML `relations` 中。一级概念默认连接中心，其他节点通过 `connect_to_project: false` 和显式关系形成分支与交叉连接。

## 使用

从仓库根目录将 `knowledge/` 复制到一个新的本地目录（不要覆盖已有 Vault），再通过 `.env` 的 `RELATLAS_VAULT_PATH` 指向副本。例如 PowerShell：

```powershell
Copy-Item -LiteralPath examples/llm-math/knowledge -Destination .data/llm-math-demo -Recurse
```

目标目录应事先不存在。配置 `.env`：

```dotenv
RELATLAS_VAULT_PATH=./.data/llm-math-demo
```

重启 RelAtlas，在项目列表选择 **LLM Math**。已有服务切换 Vault 前先停止；应用数据目录须位于 Vault 外。示例不会自动加入默认初始化的 37 篇笔记，也不需要复制索引或数据库。

这是 2026-12-03 的图谱快照，与本地私人 Vault 独立；之后编辑本地原图谱不会自动更新本示例。若把本示例并入已有 Vault，需先核对 `llm_math` 与 `llm-math-*` 稳定 ID 是否冲突。

发布前已用独立 Core 从这些文件重建，确认 116 个节点、282 条连接、无诊断，与本地快照内容和关系一致；969 处数学表达式通过 KaTeX 语法检查。本目录仅提供示例数据，不改变产品代码或 Vault 格式。
