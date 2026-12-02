---
relatlas_schema: 2
relatlas_id: llm-math-hypothesis-test
title: 假设检验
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
    reason: 假设检验属于统计专题。
---

# 假设检验

## 结构
统计检验根据样本，在零假设 $H_0:\theta\in\Theta_0$ 与备择假设之间作出拒绝或不拒绝的决定。设拒绝域为 $R$，显著性水平为 $\alpha$，要求
$$\sup_{\theta\in\Theta_0}P_\theta(X\in R)\le\alpha.$$
先明确假设、统计量及其零假设分布，再确定拒绝规则并计算结果。不拒绝并不等于证明零假设正确；拒绝也不自动说明效应在实践中足够大。规则应与抽样模型、单侧或双侧选择和多重检验设计一致，不能观察结果后任意改变检验方向而保留原来的校准解释。
