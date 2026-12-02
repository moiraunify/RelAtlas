---
relatlas_schema: 2
relatlas_id: llm-math-statistics
title: 统计
type: concept
projects:
  - llm_math
connect_to_project: true
demo: false
summary: 概念、基本结构与适用边界。
tags:
  - 数学
relations: []
---

# 统计

## 概念
统计研究如何用有限样本理解总体、估计未知参数并量化不确定性。给定观测 $X_1,\ldots,X_n$，统计量是由样本计算、且不含未知参数的函数，例如样本均值：
$$
\overline X_n=\frac1n\sum_{i=1}^nX_i.
$$
## 估计与误差
参数属于所研究的分布，估计量是样本的函数，估计值是实际数据代入后的数值。最大似然选择使观测数据似然较大的参数；偏差和方差描述不同来源的估计误差。
## 与现有知识的联系
大数定律研究样本平均的收敛，中心极限定理研究适当标准化后的分布极限；各自需要采样与矩条件。它们不能被解释为有限样本必然精确。训练误差、总体误差及泛化表现也应区分，相关性本身不保证因果结论。
