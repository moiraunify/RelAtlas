---
relatlas_schema: 2
relatlas_id: llm-math-type-I-error
title: 第一类错误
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
    reason: 第一类错误属于统计专题。
---

# 第一类错误

## 定义
当零假设为真却拒绝它，发生第一类错误。对具体 $\theta\in\Theta_0$，错误率是
$$P_\theta(X\in R).$$
复合零假设上这些概率的上确界称为检验的大小；水平为 $\alpha$ 的检验要求其不超过 $\alpha$。例如在已知方差的连续正态上尾均值检验中，以 $Z>z_{1-\alpha}$ 为拒绝域，在边界零假设处可得到精确的错误率 $\alpha$。这是长期重复抽样性质，并非对当前一次拒绝结论贴上“有 $\alpha$ 概率出错”的标签。
