---
relatlas_schema: 2
relatlas_id: llm-math-joint-distribution
title: 联合分布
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
    reason: 联合分布属于概率专题。
  - target: llm-math-marginal-distribution
    type: supports
    reason: 对其他变量积分或求和得到边缘分布。
    status: confirmed
  - target: llm-math-conditional-distribution
    type: supports
    reason: 联合与边缘分布的比值给出相应条件质量函数或密度。
    status: confirmed
  - target: llm-math-maximum-likelihood
    type: supports
    reason: 似然来自观测样本的联合质量函数或密度。
    status: confirmed
---

# 联合分布

## 定义
联合分布同时描述多个随机变量的取值关系。二维分布函数为
$$F_{X,Y}(x,y)=P(X\le x,Y\le y).$$
若存在联合密度，则区域 $A$ 的概率是 $\iint_A f_{X,Y}(x,y)\,dx\,dy$，且全平面积分为 $1$；离散情形对应联合质量函数。联合分布不仅包含各变量的单独分布，也包含依赖结构。例如两个边缘分布都为 Bernoulli$(1/2)$ 的变量可以完全相同，也可以独立，两种联合分布不同。没有独立性条件时不能把联合密度直接写成边缘密度乘积。
