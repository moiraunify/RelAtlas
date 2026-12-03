---
relatlas_schema: 2
relatlas_id: llm-math-least-squares
title: 最小二乘法
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 跨专题概念、公式、推导与适用条件。
tags:
  - 数学
  - 跨专题
relations:
  - target: llm-math-point-estimation
    type: part_of
    reason: 最小二乘法进一步展开点估计中的线性拟合方法。
    status: confirmed
  - target: llm-math-linear-systems
    type: related_to
    reason: 正规方程 XᵀXβ=Xᵀy 把最小二乘化为线性方程组。
    status: confirmed
  - target: llm-math-orthogonal-projection
    type: related_to
    reason: 拟合向量是响应到设计矩阵列空间的正交投影。
    status: confirmed
  - target: llm-math-matrix-multiplication
    type: related_to
    reason: 设计矩阵乘系数向量给出线性拟合，正规方程使用矩阵乘法。
    status: confirmed
  - target: llm-math-matrix-rank
    type: related_to
    reason: 设计矩阵列满秩保证系数解唯一，秩亏时拟合向量仍唯一。
    status: confirmed
  - target: llm-math-gradient
    type: related_to
    reason: 平方残差目标求梯度为零得到正规方程。
    status: confirmed
  - target: llm-math-hessian-matrix
    type: related_to
    reason: 目标 Hessian 为 2XᵀX，半正定保证凸性。
    status: confirmed
  - target: llm-math-optimization
    type: related_to
    reason: 最小二乘是具有凸二次目标的优化问题。
    status: confirmed
  - target: llm-math-maximum-likelihood
    type: related_to
    reason: 固定设计且独立同方差正态误差、已知正方差时，最小二乘等价于回归系数最大似然。
    status: confirmed
---

# 最小二乘法

## 目标
给定设计矩阵 $X\in\mathbb R^{n\times p}$ 与响应向量 $y\in\mathbb R^n$，最小二乘选择
$$\widehat\beta\in\operatorname*{arg\,min}_{\beta\in\mathbb R^p}\|y-X\beta\|_2^2.$$
这是确定性优化问题；把它解释为参数估计时，还需要指定数据生成与误差模型。
## 求导与正规方程
展开目标 $L(\beta)=y^\top y-2\beta^\top X^\top y+\beta^\top X^\top X\beta$，得到
$$\nabla L=2X^\top(X\beta-y),\qquad\nabla^2L=2X^\top X\succeq0.$$
因此目标凸，任一正规方程解 $X^\top X\widehat\beta=X^\top y$ 都是全局最小点。若 $X$ 列满秩，$X^\top X$ 正定，解唯一且为 $(X^\top X)^{-1}X^\top y$。秩亏时系数解可能不唯一，但拟合向量 $X\widehat\beta$ 仍唯一。
## 投影解释
正规方程等价于 $X^\top(y-X\widehat\beta)=0$，即残差正交于 $X$ 的列空间。于是拟合向量是 $y$ 到该列空间的正交投影；投影定理也说明最小值总能达到。
## 与最大似然的联系
在模型 $y=X\beta+\varepsilon$ 中，固定 $X$，若误差独立服从 $N(0,\sigma^2)$ 且 $\sigma^2>0$ 已知，对数似然除常数外等于 $-L(\beta)/(2\sigma^2)$，故最小二乘解也是 $\beta$ 的最大似然估计。这个等价依赖误差模型，不能对任意分布直接成立。
