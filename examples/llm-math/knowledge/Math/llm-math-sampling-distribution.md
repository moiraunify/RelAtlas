---
relatlas_schema: 2
relatlas_id: llm-math-sampling-distribution
title: 抽样分布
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
    reason: 抽样分布属于统计专题。
  - target: llm-math-confidence-interval
    type: supports
    reason: 统计量抽样分布为置信区间的覆盖率校准提供依据。
    status: confirmed
  - target: llm-math-hypothesis-test
    type: supports
    reason: 零假设下的抽样分布用于校准拒绝域。
    status: confirmed
---

# 抽样分布

## 定义与例子
固定总体参数和抽样方案，统计量在重复抽样中的概率分布称为抽样分布。若 $X_i$ 独立且服从 Bernoulli$(p)$，则
$$S=\sum_{i=1}^nX_i\sim\operatorname{Binomial}(n,p),\qquad E[\bar X]=p,\quad\operatorname{Var}(\bar X)=\frac{p(1-p)}n.$$
计数 $S$ 的概率由选择成功位置及独立试验概率相乘得到。这是统计量的理论分布，不是某一份样本中原始数值的经验频率分布。置信区间和检验需要抽样分布的精确形式或有条件保证的近似形式。
