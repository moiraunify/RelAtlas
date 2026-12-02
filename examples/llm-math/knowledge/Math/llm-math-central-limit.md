---
relatlas_schema: 2
relatlas_id: llm-math-central-limit
title: 中心极限定理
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
    reason: 中心极限定理属于概率专题。
  - target: llm-math-confidence-interval
    type: supports
    reason: 满足条件时中心极限定理支持均值的渐近正态置信区间。
    status: confirmed
---

# 中心极限定理

## 独立同分布版本
若样本独立同分布，$E[X_i]=\mu$ 且 $0<\operatorname{Var}(X_i)=\sigma^2<\infty$，则
$$\frac{\sqrt n(\bar X_n-\mu)}{\sigma}\xrightarrow{d}N(0,1).$$
它描述均值偏差在 $n^{-1/2}$ 尺度上的渐近分布，而非原始观测值变成正态。
## 证明路线
令 $Z=(X-\mu)/\sigma$。有限二阶矩给出特征函数展开 $\varphi_Z(t)=1-t^2/2+o(t^2)$。独立性使标准化和的特征函数为 $[\varphi_Z(t/\sqrt n)]^n\to e^{-t^2/2}$，再由 Lévy 连续性定理得到结论。这是借助特征函数定理的证明概要；有限样本的正态近似误差还取决于分布，不能只凭样本量套用固定经验阈值。
