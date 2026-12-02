---
relatlas_schema: 2
relatlas_id: llm-math-integrals
title: 积分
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

# 积分

## 概念
定积分把局部量累积成整体量。在初等实分析中，Riemann 积分通过分割区间、形成有限加权和，再控制分割误差来定义：
$$
\sum_{i=1}^n f(\xi_i)\Delta x_i\longrightarrow\int_a^b f(x)\,dx.
$$
积分是有符号累积，函数可取负值，不能总把它视为无符号面积。
## 定积分与原函数
原函数满足 $F'=f$；定积分是由函数与区间确定的数。对连续函数，微积分基本定理联系两者：$\int_a^b f=F(b)-F(a)$。这个联系具有条件，并非所有可积函数都能逐点这样求导。
换元与分部积分分别源于链式法则和乘积法则。无穷区间或无界被积函数需要定义为极限，即广义积分；必须先检查收敛，才能使用形式计算。
