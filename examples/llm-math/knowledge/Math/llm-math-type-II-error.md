---
relatlas_schema: 2
relatlas_id: llm-math-type-II-error
title: 第二类错误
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
    reason: 第二类错误属于统计专题。
  - target: llm-math-power
    type: related_to
    reason: 在同一备择参数和检验下，功效等于一减第二类错误率。
    status: confirmed
---

# 第二类错误

## 定义
当参数实际位于备择集合却未拒绝零假设，发生第二类错误。对具体备择参数 $\theta$，
$$\beta(\theta)=P_\theta(X\notin R),\qquad\theta\in\Theta_1.$$
该概率随效应大小、样本量、波动程度和检验规则改变，通常没有脱离具体备择参数的统一数值。不拒绝可能源于样本信息不足，不能解释为零假设已被证实。第一类错误控制确定后，还需要通过功效分析判断检验是否能检出研究关心的差异。
