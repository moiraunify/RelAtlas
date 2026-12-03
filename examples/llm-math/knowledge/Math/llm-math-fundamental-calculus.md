---
relatlas_schema: 2
relatlas_id: llm-math-fundamental-calculus
title: 微积分基本定理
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
    reason: 微积分基本定理属于积分专题。
  - target: llm-math-integration-substitution
    type: supports
    status: confirmed
    reason: 证明依赖：连续被积函数存在原函数，并可将复合原函数的导数积分化为端点差，得到换元积分公式。
  - target: llm-math-integration-by-parts
    type: supports
    status: confirmed
    reason: 证明依赖：用微积分基本定理将乘积的导数积分化为端点乘积差，从而推出分部积分公式。
---

# 微积分基本定理

## 条件与形式
若 $f$ 在 $[a,b]$ 连续，令 $F(x)=\int_a^x f(t)\,dt$，则内点有 $F'(x)=f(x)$。若另有原函数 $G'=f$，则
$$
\int_a^b f(x)\,dx=G(b)-G(a).
$$
## 证明
对小的非零 $h$，
$$
\frac{F(x+h)-F(x)}h-f(x)=\frac1h\int_x^{x+h}(f(t)-f(x))\,dt.
$$
其绝对值至多为 $x$ 与 $x+h$ 之间 $|f(t)-f(x)|$ 的上确界，由连续性趋零，故 $F'=f$。连续函数可积可由一致连续性与上下和判据得到。
对于第二部分，$(G-F)'=0$，由中值定理知 $G-F$ 为常数；利用 $F(a)=0$ 即得端点公式。
