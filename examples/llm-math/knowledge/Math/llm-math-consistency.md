---
relatlas_schema: 2
relatlas_id: llm-math-consistency
title: 一致性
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
    reason: 一致性属于统计专题。
  - target: llm-math-limits
    type: related_to
    reason: 一致性采用依概率收敛，需与数值收敛和分布收敛区分。
    status: confirmed
---

# 一致性

## 定义与判据
估计量序列 $T_n$ 一致，指对每个允许参数及任意 $\varepsilon>0$，
$$P_\theta(|T_n-\tau(\theta)|>\varepsilon)\longrightarrow0.$$
大数定律给出独立同分布样本均值的一致性。一条充分条件是均方误差趋于零，因为偏差超过 $\varepsilon$ 的概率至多为 $E_\theta[(T_n-\tau)^2]/\varepsilon^2$。无偏不蕴含一致：对独立正态样本始终只用 $X_1$ 估计均值，虽然无偏，但误差分布不会随样本量收缩。一致性是渐近性质，本身不说明有限样本误差大小。
