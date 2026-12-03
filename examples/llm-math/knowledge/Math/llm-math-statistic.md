---
relatlas_schema: 2
relatlas_id: llm-math-statistic
title: 统计量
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
    reason: 统计量属于统计专题。
  - target: llm-math-sampling-distribution
    type: related_to
    reason: 抽样分布描述统计量在固定模型下的重复抽样变化。
    status: confirmed
  - target: llm-math-test-statistic
    type: related_to
    reason: 检验统计量是统计量在假设检验中的具体用途。
    status: confirmed
---

# 统计量

## 定义
统计量是样本的可测函数，其计算规则不含未知参数：
$$T=T(X_1,\ldots,X_n).$$
样本均值、最大值以及样本方差都是统计量。给定一组观测后，它取一个确定值，但重复抽样会产生不同取值，因此统计量自身有分布。统计量可以包含已知常数和事先指定的原假设参数值；例如 $(\bar X-\mu_0)/(\sigma/\sqrt n)$ 在 $\mu_0,\sigma$ 已知时可计算。估计量和检验统计量是统计量在不同推断任务中的用途。
