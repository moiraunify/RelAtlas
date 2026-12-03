---
relatlas_schema: 2
relatlas_id: llm-math-p-value
title: p 值
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 统计
relations:
  - target: llm-math-statistics
    type: part_of
    status: confirmed
    reason: p 值属于统计专题。
  - target: llm-math-significance-level
    type: related_to
    reason: 有效 p 值与预设水平比较形成拒绝规则。
    status: confirmed
---

# p 值

## 定义与解释
在简单零假设下，对事先指定的“大值更极端”的统计量 $T$，上尾 p 值为
$$p=P_{\theta_0}(T(X)\ge T(x_{\mathrm{obs}})).$$
它是在零假设模型内，得到至少同样极端结果的概率。双侧检验要按事先确定的极端程度计算；复合零假设还涉及干扰参数与有效校准。有效 p 值满足零假设下 $P_\theta(p\le\alpha)\le\alpha$，连续精确情形常取等号。p 值不是零假设为真的概率，也不是效应大小或结果可重复性的直接度量；离散检验可能保守。
