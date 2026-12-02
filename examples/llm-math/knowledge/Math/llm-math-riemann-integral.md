---
relatlas_schema: 2
relatlas_id: llm-math-riemann-integral
title: Riemann 积分
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-integrals
    type: part_of
    status: confirmed
    reason: Riemann 积分属于积分专题。
---

# Riemann 积分

## 定义
设 $f$ 在 $[a,b]$ 有界。对分割 $P:a=x_0<\cdots<x_n=b$，定义下和与上和
$$
L(P)=\sum_i\inf_{[x_{i-1},x_i]}f\,\Delta x_i,\qquad U(P)=\sum_i\sup_{[x_{i-1},x_i]}f\,\Delta x_i.
$$
若 $\sup_P L(P)=\inf_P U(P)$，共同值就是 Riemann 积分。
## 可积判据及证明
可积等价于：任意 $\varepsilon>0$ 都有分割 $P$ 使 $U(P)-L(P)<\varepsilon$。
若该条件成立，上积分减下积分被任意正数控制，只能为零。反之，若共同值为 $I$，可选下和大于 $I-\varepsilon/2$、上和小于 $I+\varepsilon/2$ 的两个分割；取共同加细分割，下和不减、上和不增，故差小于 $\varepsilon$。
## 示例
常函数 $f=c$ 的上下和均为 $c(b-a)$，因此积分即为该值。
