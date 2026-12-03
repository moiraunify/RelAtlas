---
relatlas_schema: 2
relatlas_id: llm-math-alternative-hypothesis
title: 备择假设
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
    reason: 备择假设属于统计专题。
  - target: llm-math-hypothesis-test
    type: related_to
    reason: 备择指定检验需要识别的参数方向或范围。
    status: confirmed
  - target: llm-math-type-II-error
    type: related_to
    reason: 第二类错误是在具体备择成立时未拒绝零假设。
    status: confirmed
---

# 备择假设

## 定义与方向
备择假设是与零假设不相交的另一组参数可能性：
$$H_1:\theta\in\Theta_1,\qquad\Theta_0\cap\Theta_1=\varnothing.$$
均值检验可选双侧 $H_1:\mu\ne\mu_0$，或单侧 $H_1:\mu>\mu_0$。方向决定哪些观察结果算更极端，并影响拒绝域与功效。它通常依据研究问题事先确定，不能因样本均值的符号而临时挑选最有利方向。备择是一个参数集合时，检验功效会随其中具体参数而变化，而不是单个固定数值。
