# Vault 数据格式（兼容 v1 / 当前 v2）

当前格式是最小可工作的实现，不冻结未来的知识模型。所有知识对象都是 `.md` 文件，frontmatter 使用 YAML，正文是常规 Markdown。

## 最小笔记

```markdown
---
relatlas_schema: 1
relatlas_id: note-example
title: 一条笔记
type: note
projects:
  - relatlas
summary: 简短说明
tags:
  - 设计
---

# 一条笔记

这里可以使用 [[稳定身份]]、[[稳定身份|别名]]，或 [相对链接](../Notes/稳定身份.md)。
```

- `relatlas_schema` 可选：支持整数 `1`、`2`；旧文件缺省按 v1 读取。新草稿与新初始化示例写入 v2，生命周期操作只将被操作项目升级到 v2；其余已有文件不自动改写。其他版本报告诊断并暂不索引，不猜测新字段含义。
- `relatlas_id` 必填：1–128 个英文字母、数字、下划线或连字符，以字母或数字开头。重命名文件时保持不变。
- `title` 必填。`type` 默认为 `note`。
- `projects` 是项目稳定 ID 列表，默认空列表。可以同时属于多个项目。
- 类型支持 `project`、`note`、`source`、`concept`、`person`、`organization`、`place`、`event`。
- `summary`、`tags`、`demo` 可选。`demo: true` 表示演示数据。
- 未知属性保留在原始文件中，目前不参与核心查询。

`project` 文件定义项目，建议自身 `projects: []`。经典图包含项目定义和其所有成员。全局图只把项目定义作为节点，共有对象形成的边带有依据对象 ID。

项目生命周期使用 v2 专用字段 `project_status: active | archived | deleted`，仅允许用于 `type: project`。缺省状态为 active；归档从默认目录隐藏，deleted 为保留文件与成员的逻辑删除。已删除项目不进入普通读取/图/搜索，归档项目仍可按 ID 阅读。状态查询、恢复与操作备份见 [项目生命周期接口](项目生命周期接口.md)。旧 v1 程序会拒绝操作后 v2 文件，防止将其状态误读成活跃；不要通过移除版本字段强制降级。

## 链接解析

正文支持 wiki 链接和指向 `.md` 的相对 Markdown 链接。优先匹配相对路径，再匹配文件路径、标题和文件名；也支持直接以稳定 ID 为 wiki 目标。代码块和行内代码中的示例不建立链接。

同名歧义和未解析目标写入诊断，不随意选择对象。重复稳定 ID 的冲突记录均暂不索引。不符合 RelAtlas 元数据格式的文件保留原样并报告诊断，不自动改写。

基础版尚未实现 Obsidian 全部别名、附件、标题块嵌入和链接解析语义。链接支持范围以测试和此处说明为准。

## 额外关系

```yaml
relations:
  - target: another-id
    type: related_to
    status: suggested
    reason: 两篇笔记讨论同一个设计约束，建议一起阅读。
```

`target` 为稳定 ID。`type` 支持 `related_to`、`supports`、`part_of`、`located_in`、`collaborates_with`。`reason` 必填。状态为 `confirmed` 或 `suggested`，省略时默认为 `confirmed`。

当前 `confirmed` 表示文件作者如此声明，尚未提供审阅身份验证。依据对象为声明关系的文件；索引记录其当前文件版本。它不是历史证据备份，文件更新后不能凭旧哈希恢复当时正文。相同起点、类型与终点会合并为一条边，尚未支持同一关系的多份独立证据、来源片段和失效复核。

## 地理对象

地点：

```yaml
relatlas_id: shanghai
title: 上海
type: place
projects: [atlas]
location:
  lat: 31.2304
  lng: 121.4737
  precision: city
```

实体：

```yaml
relatlas_id: example-person
title: 示例人物
type: person
projects: [atlas]
relations:
  - target: shanghai
    type: located_in
    reason: 示例工作所在地，城市级坐标。
```

纬度范围为 -90–90，经度范围为 -180–180。精度为 `city`、`region`、`country` 或 `exact`。缺少坐标时不编造落点。

当前地理图从非候选 `located_in` 关系生成实体落点，从 `collaborates_with` 关系生成球面连线。合作双方只有各一个当前落点时才生成路径；多地点情况下暂不选择任意落点。角色和时间结构化筛选后续实现。

球面连线表示关系投影，不表示真实旅行。显示坐标与知识坐标分开，布局不能覆盖经纬度。

## 权威数据与格式兼容

项目定义在项目 `.md`，成员在各对象的 `projects`，关系和状态在起点的 `relations`，坐标在地点的 `location`，原始资料和附件保留于 Vault。它们不会因为启用 SQLite 而迁到数据库成为唯一副本；没有第二份可编辑 JSON 项目/关系清单。来源证据的当前能力是声明对象与版本，多份证据的文件格式在 BE-005 扩展。

SQLite 仅持久化可重建的解析投影，不保证保存未知 YAML 字段、附件或非法笔记。不要用索引替代 Vault 备份。重建不改写知识文件、不升级格式，也不处理任务和审阅历史；详见 [存储与 Schema 设计](存储与Schema设计.md)。

2026-11-29 BE-001/002 兼容变化：保留旧文件缺省 v1 的读取方式；新增保留字段 `relatlas_schema`。随后项目生命周期交付新增文件 v2 的 `project_status`、SQL migration 2 与投影算法 v2；原 ID 和关系字段继续兼容，无需批量改写旧笔记。完整迁移与恢复说明见 [项目生命周期接口](项目生命周期接口.md)。
