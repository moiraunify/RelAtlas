---
relatlas_schema: 2
relatlas_id: llm-math-marginal-distribution
title: 边缘分布
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 概率
relations:
  - target: llm-math-probability
    type: part_of
    status: confirmed
    reason: 边缘分布属于概率专题。
---

# 边缘分布

## 定义与计算
从联合分布中只保留某个变量，得到它的边缘分布。若存在联合密度，
$$f_X(x)=\int_{\mathbb R}f_{X,Y}(x,y)\,dy.$$
离散情形用求和：$p_X(x)=\sum_y p_{X,Y}(x,y)$。这相当于把被忽略变量的全部可能性汇总；对非负密度交换积分可验证其归一化。边缘化不要求独立，也不是固定另一个变量取值的条件化。只知道边缘分布通常无法恢复联合分布，因为变量之间的依赖信息已经丢失。
