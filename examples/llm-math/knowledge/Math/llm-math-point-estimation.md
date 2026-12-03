---
relatlas_schema: 2
relatlas_id: llm-math-point-estimation
title: 点估计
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
    reason: 点估计属于统计专题。
  - target: llm-math-maximum-likelihood
    type: related_to
    reason: 最大似然是构造点估计的一种方法。
    status: confirmed
---

# 点估计

## 概念与例子
点估计用一个数值或参数向量表示未知目标的估计结果。若总体均值目标为 $\mu$，常用
$$\widehat\mu=\bar X,\qquad \widehat\mu_{\mathrm{obs}}=\bar x.$$
前者是随机估计量，后者是观测后的点估计值。以样本 $1,2,6$ 为例，均值点估计为 $3$。仅报告点值不会说明估计精度：相同点值可能来自数量和波动完全不同的样本。需要标准误、置信区间等工具补充不确定性；点估计也不意味着总体参数被精确确定。
