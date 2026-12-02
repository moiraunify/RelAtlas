---
relatlas_schema: 2
relatlas_id: llm-math-unbiasedness
title: 无偏性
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
    reason: 无偏性属于统计专题。
  - target: llm-math-mean-squared-error
    type: related_to
    reason: 偏差为零时均方误差等于估计量方差。
    status: confirmed
---

# 无偏性

## 定义与例子
估计量 $T$ 对目标 $\tau(\theta)$ 无偏，指对所有允许参数都有
$$E_\theta[T]=\tau(\theta).$$
独立同分布且均值有限时，$E[\bar X]=n^{-1}\sum_iE[X_i]=\mu$，所以样本均值无偏。二阶矩有限时，恒等式 $\sum_i(X_i-\bar X)^2=\sum_i(X_i-\mu)^2-n(\bar X-\mu)^2$ 给出其期望为 $(n-1)\sigma^2$，因此除以 $n-1$ 的样本方差无偏。无偏描述重复抽样的平均表现，不保证某次估计准确，也不自动保证方差小或一致性。
