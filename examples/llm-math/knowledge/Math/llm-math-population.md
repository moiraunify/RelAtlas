---
relatlas_schema: 2
relatlas_id: llm-math-population
title: 总体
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
    reason: 总体属于统计专题。
  - target: llm-math-sample
    type: related_to
    reason: 样本通过明确的抽样机制从目标总体获得。
    status: confirmed
---

# 总体

## 概念
总体是统计研究所针对的完整对象集合，或描述这些对象生成机制的概率分布。有限总体可以是某批全部产品；概率模型中通常记为 $P_\theta$，其中 $\theta$ 是未知参数。
$$X\sim P_\theta,\qquad \theta\in\Theta.$$
总体均值 $\mu=E_\theta[X]$ 是分布的特征，样本均值则由实际抽样计算。研究开始时需要明确目标总体、观测单位和抽样机制；样本量再大，也不能自动消除抽样范围与目标总体不一致带来的偏差。
