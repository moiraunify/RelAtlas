---
relatlas_schema: 2
relatlas_id: llm-math-maximum-likelihood
title: 最大似然估计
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
    reason: 最大似然估计属于统计专题。
  - target: llm-math-optimization
    type: related_to
    reason: 最大似然在参数空间中最大化似然，极值存在性与唯一性依赖模型。
    status: confirmed
  - target: llm-math-derivatives
    type: related_to
    reason: 可微对数似然的内部极值满足一阶驻点条件，驻点不保证最大值。
    status: confirmed
---

# 最大似然估计

## 形式
把观测数据固定，将联合质量函数或密度视作参数函数 $L(\theta;x)$，最大似然估计选择使其最大的参数。
$$\widehat\theta\in\operatorname*{arg\,max}_{\theta\in\Theta}L(\theta;x).$$
独立样本的似然可以分解为各观测项乘积。若 $X_i$ 独立服从 $N(\mu,\sigma^2)$ 且方差已知，对数似然除常数外是 $-\sum_i(x_i-\mu)^2/(2\sigma^2)$。由 $\sum_i(x_i-\mu)^2=\sum_i(x_i-\bar x)^2+n(\bar x-\mu)^2$，得到 $\widehat\mu=\bar x$。似然不是参数的概率分布；极值是否存在、是否唯一及渐近性质都依赖模型条件。
