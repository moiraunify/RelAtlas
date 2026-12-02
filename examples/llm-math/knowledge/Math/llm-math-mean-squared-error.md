---
relatlas_schema: 2
relatlas_id: llm-math-mean-squared-error
title: 均方误差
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
    reason: 均方误差属于统计专题。
  - target: llm-math-consistency
    type: supports
    reason: 均方误差趋于零是依概率一致的充分条件。
    status: confirmed
---

# 均方误差

## 定义与分解
对目标 $\tau$ 和二阶矩有限的估计量 $T$，
$$\operatorname{MSE}_\theta(T)=E_\theta[(T-\tau)^2]=\operatorname{Var}_\theta(T)+(E_\theta[T]-\tau)^2.$$
将 $T-\tau$ 分成 $T-E[T]$ 与 $E[T]-\tau$，展开平方；交叉项因 $E[T-E[T]]=0$ 消失，即得偏差与方差分解。均方误差同时衡量系统偏离和抽样波动，因此有偏估计量也可能优于无偏估计量。比较必须针对相同目标与模型，并明确比较哪些参数取值；不能仅凭无偏性排序所有估计方法。
