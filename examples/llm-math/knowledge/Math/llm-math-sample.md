---
relatlas_schema: 2
relatlas_id: llm-math-sample
title: 样本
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
    reason: 样本属于统计专题。
  - target: llm-math-statistic
    type: supports
    reason: 统计量是样本的可测函数。
    status: confirmed
  - target: llm-math-estimator
    type: related_to
    reason: 估计量利用样本推断未知目标。
    status: confirmed
  - target: llm-math-sampling-distribution
    type: related_to
    reason: 样本量与抽样机制影响统计量的抽样分布。
    status: confirmed
---

# 样本

## 概念与模型
样本是从总体或数据生成机制获得的一组观测。抽样前用随机变量 $X_1,\ldots,X_n$ 表示，观测后记为 $x_1,\ldots,x_n$。
$$\bar X_n=\frac1n\sum_{i=1}^nX_i,\qquad \bar x_n=\frac1n\sum_{i=1}^nx_i.$$
独立同分布是一种常用抽样假设，并非“样本”的定义。时间序列可能存在依赖，有限总体不放回抽样通常也不独立。统计推断的有效性取决于抽样与模型假设，而不只是数据条数；实际记录需区分随机样本、便利样本和选择机制。
