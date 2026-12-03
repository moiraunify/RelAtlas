---
relatlas_schema: 2
relatlas_id: llm-math-multivariable-calculus
title: 多元微积分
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

# 多元微积分

## 概念
多元微积分研究多维输入输出的变化和累积。若 $f:\mathbb R^n\to\mathbb R^m$ 在 $a$ 可微，则存在一个线性映射作为其一阶近似：
$$
f(a+h)=f(a)+J_f(a)h+r(h),\qquad\frac{\|r(h)\|}{\|h\|}\to0.
$$
其中 $J_f$ 是 Jacobian 矩阵；对标量输出，梯度汇集一阶偏导数。Hessian 汇集二阶偏导数，描述局部曲率。
## 基本联系
方向导数研究沿指定方向的变化；全微分要求对所有小方向统一控制余项。链式法则推广为 Jacobian 的矩阵乘法；多元 Taylor 展开和 Hessian 可连接凸性与优化。
## 边界
所有偏导数存在不一定意味着函数可微。连续一阶偏导数是常用充分条件。讨论二阶偏导互换或 Hessian 判别时，也须明确相应光滑性条件。
