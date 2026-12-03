---
relatlas_schema: 2
relatlas_id: llm-math-variance
title: 方差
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
    reason: 方差属于概率专题。
  - target: llm-math-law-large-numbers
    type: supports
    reason: 有限方差版本通过样本均值方差及概率界证明。
    status: confirmed
  - target: llm-math-central-limit
    type: supports
    reason: 有限且正的方差确定该中心极限定理的标准化尺度。
    status: confirmed
  - target: llm-math-mean-squared-error
    type: related_to
    reason: 均方误差分解为方差与偏差平方之和。
    status: confirmed
  - target: llm-math-convexity
    type: related_to
    reason: 平方函数的 Jensen 不等式给出有限二阶矩下 E[X²]≥E[X]²，与方差非负一致。
    status: confirmed
---

# 方差

## 定义与推导
对二阶矩有限的变量，令 $\mu=E[X]$，则
$$\operatorname{Var}(X)=E[(X-\mu)^2]=E[X^2]-\mu^2.$$
展开平方并利用期望线性性即得后一式。方差描述围绕均值的平方离散程度，非负，且 $\operatorname{Var}(aX+b)=a^2\operatorname{Var}(X)$。独立变量的和满足 $\operatorname{Var}(X+Y)=\operatorname{Var}(X)+\operatorname{Var}(Y)$；依赖时还要加上两倍协方差。方差有原变量单位的平方，标准差才与原变量同单位。
