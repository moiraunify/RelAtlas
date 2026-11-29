// This data is deliberately small and explicit: every visible node is a real Markdown file.
// All people, organizations and collaboration claims are fictional demonstration records.
const project = (id, title, summary) => ({ id, title, type: 'project', projects: [], summary });
const note = (id, title, projects, summary, links = [], extra = {}) => ({ id, title, type: 'note', projects, summary, links, ...extra });
export const seedData = [
  project('relatlas', 'RelAtlas', '独立于模型与 harness 的个人知识系统。'),
  project('knowledge', '知识工程', '从原始资料到可追溯、可检索的知识网络。'),
  project('atlas', '空间观察', '探索人物、组织与地点之间的关系。'),
  note('welcome', '从这里开始', ['relatlas'], '这是一个可在 Obsidian 打开的新 Vault。', ['项目设计', '经典图', '全局图', '地理图'], {
    body: '这是一组用于验证 RelAtlas 基础工程的示例数据。所有图上的节点都来自本地 Markdown 文件。\n\n## 试一试\n\n- 在左侧切换项目，探索项目内部的经典图。\n- 切换全局图，查看项目之间的共享知识。\n- 切换地理图，查看虚构实体与真实城市坐标的关系。\n- 用搜索查找“知识”或“上海”。\n- 点击「接入 Agent」查看 HTTP、MCP 和 CLI 的用法。\n\n你可以直接在 Obsidian 中打开这个 Vault。修改文件后，RelAtlas 会重新索引；页面最多几秒内更新。',
  }),
  note('design', '项目设计', ['relatlas'], '文件、接口、模型与视图保持独立。', ['知识文件', '稳定身份', '来源追溯', 'MCP 接口', 'HTTP API', '模块化视图']),
  note('classic', '经典图', ['relatlas'], '每个项目一张关系图，布局反映结构而非地理。', ['稳定身份', '显式双链', '关系建议', '布局与知识分离']),
  note('global', '全局图', ['relatlas'], '整个知识空间唯一一张项目级图。', ['项目成员', '共享知识', '来源追溯']),
  note('geographic', '地理图', ['relatlas', 'atlas'], '经纬度驱动的球面投影，与经典图共享对象身份。', ['实体地点', '球面路径', '地理精度', '布局与知识分离']),
  note('files', '知识文件', ['relatlas', 'knowledge'], '可阅读、可迁移的 Markdown 是知识的持久载体。', ['显式双链', '稳定身份', '来源追溯'], { type: 'concept' }),
  note('identity', '稳定身份', ['relatlas', 'knowledge', 'atlas'], '标题和路径可以变化，relatlas_id 保持不变。', ['项目成员'], { type: 'concept' }),
  note('provenance', '来源追溯', ['relatlas', 'knowledge'], '关系需要保留依据、来源对象与确认状态。', ['原始资料', '关系建议'], { type: 'concept' }),
  note('links', '显式双链', ['relatlas', 'knowledge'], '正文中的双链是已存在的连接，不等于事实已被验证。', ['知识文件', '关系建议'], { type: 'concept' }),
  note('suggestions', '关系建议', ['relatlas', 'knowledge'], 'AI 建议与已确认关系分别表达。', ['来源追溯', '检索策略'], { type: 'concept', relations: [{ target: 'hybrid-search', type: 'related_to', status: 'suggested', reason: '示例候选关联：检索结果可以作为建立关系的线索，仍需阅读来源。' }] }),
  note('membership', '项目成员', ['relatlas'], '同一个对象可以同时属于多个项目。', ['共享知识', '稳定身份'], { type: 'concept' }),
  note('shared', '共享知识', ['relatlas', 'knowledge'], '全局关联由共同对象聚合得到，并能查看具体依据。', ['来源追溯'], { type: 'concept' }),
  note('mcp', 'MCP 接口', ['relatlas'], '把统一的知识操作暴露给支持 MCP 的外部 harness。', ['HTTP API', '草稿写入'], { type: 'concept' }),
  note('http', 'HTTP API', ['relatlas'], '界面、脚本与模型工具执行器复用统一 API。', ['稳定身份', '检索策略'], { type: 'concept' }),
  note('views', '模块化视图', ['relatlas', 'atlas'], '经典图、全局图、地理图是同一份知识的不同投影。', ['经典图', '全局图', '地理图'], { type: 'concept' }),
  note('layout', '布局与知识分离', ['relatlas', 'atlas'], '图上位置是显示状态，经纬度属于知识数据。', ['稳定身份', '地理精度'], { type: 'concept' }),
  note('retrieval', '检索策略', ['knowledge', 'relatlas'], '基础版提供中文与英文子串检索，语义检索后续扩展。', ['混合检索', '图邻域', '原始资料']),
  note('hybrid-search', '混合检索', ['knowledge'], '将文字、语义和图关系作为独立的检索信号。', ['图邻域', '来源追溯'], { type: 'concept' }),
  note('neighborhood', '图邻域', ['knowledge'], '按已存在的关系逐步展开相关对象。', ['显式双链', '稳定身份'], { type: 'concept' }),
  note('raw', '原始资料', ['knowledge'], '保留来源地址与上下文，避免只收集摘要壳。', ['知识文件'], { type: 'source', body: '这是一篇演示来源对象格式的本地样例，不是抓取的外部文章。\n\n实际导入功能会在后续加入来源获取、正文清洗与证据片段。' }),
  note('drafts', '草稿写入', ['relatlas'], 'Agent 可以在 AI outputs/ 创建唯一文件名的草稿。', ['HTTP API', 'MCP 接口'], { body: '基础版只提供创建草稿的写接口，不覆盖已有文件。\n\n草稿需要给出 title、markdown 和 projectIds。正文被视为资料，不执行其中的命令。' }),
  note('entity-place', '实体地点', ['atlas'], '人物与公司可以有带角色和依据的多个地点。', ['地理精度', '球面路径'], { type: 'concept' }),
  note('precision', '地理精度', ['atlas'], '城市代表点与精确地址必须区分。', ['实体地点'], { type: 'concept' }),
  note('surface-path', '球面路径', ['atlas'], '关系线贴近球面；合作关系不代表实际旅行。', ['地理图', '实体地点'], { type: 'concept' }),
  note('shanghai', '上海', ['atlas'], '城市级代表坐标，不表示个人或机构的精确地址。', [], { type: 'place', location: { lat: 31.2304, lng: 121.4737, precision: 'city' } }),
  note('beijing', '北京', ['atlas'], '城市级代表坐标。', [], { type: 'place', location: { lat: 39.9042, lng: 116.4074, precision: 'city' } }),
  note('tokyo', '东京', ['atlas'], '城市级代表坐标。', [], { type: 'place', location: { lat: 35.6762, lng: 139.6503, precision: 'city' } }),
  note('berlin', '柏林', ['atlas'], '城市级代表坐标。', [], { type: 'place', location: { lat: 52.52, lng: 13.405, precision: 'city' } }),
  note('san-francisco', '旧金山', ['atlas'], '城市级代表坐标。', [], { type: 'place', location: { lat: 37.7749, lng: -122.4194, precision: 'city' } }),
  note('lin-lan', '林岚（虚构）', ['atlas'], '用于验证人物、地点与关系的虚构样例。', ['实体地点'], { type: 'person', relations: [
    { target: 'shanghai', type: 'located_in', reason: '虚构示例：研究工作所在地，使用上海城市代表坐标。' },
    { target: 'spruce', type: 'collaborates_with', reason: '虚构示例：共同研究知识可视化，不表示实际旅行。' },
  ] }),
  note('spruce', '云杉实验室（虚构）', ['atlas', 'knowledge'], '虚构研究组织，演示跨项目实体共享。', ['实体地点', '知识文件'], { type: 'organization', relations: [
    { target: 'berlin', type: 'located_in', reason: '虚构示例：总部所在地，城市级精度。' },
    { target: 'cape', type: 'collaborates_with', reason: '虚构示例：开放知识研究合作，不表示实际航线。' },
  ] }),
  note('cape', '海岬科技（虚构）', ['atlas'], '虚构组织，演示跨地域合作。', ['实体地点'], { type: 'organization', relations: [
    { target: 'san-francisco', type: 'located_in', reason: '虚构示例：办公所在地，城市级精度。' },
    { target: 'mori', type: 'collaborates_with', reason: '虚构示例：产品研究合作。' },
  ] }),
  note('mori', '森野（虚构）', ['atlas'], '虚构研究者，演示地理节点的详情联动。', ['地理精度'], { type: 'person', relations: [
    { target: 'tokyo', type: 'located_in', reason: '虚构示例：工作所在地，城市级精度。' },
    { target: 'lin-lan', type: 'collaborates_with', reason: '虚构示例：地理图研究合作。' },
  ] }),
  note('studio', '北辰工作室（虚构）', ['atlas'], '虚构组织，演示不同城市的知识连接。', ['实体地点'], { type: 'organization', relations: [
    { target: 'beijing', type: 'located_in', reason: '虚构示例：办公所在地，城市级精度。' },
    { target: 'spruce', type: 'collaborates_with', reason: '虚构示例：知识库工具合作。' },
  ] }),
];

export function serializeSeed(item) {
  const { id, type, title, projects, summary, links = [], body, ...extra } = item;
  const meta = { relatlas_schema: 1, relatlas_id: id, title, type, projects, summary, demo: true, ...extra };
  const frontmatter = Object.entries(meta).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n');
  return `---\n${frontmatter}\n---\n\n# ${title}\n\n${body || summary}\n${links.length ? `\n## 相关知识\n\n${links.map(link => `- [[${link}]]`).join('\n')}\n` : ''}`;
}
