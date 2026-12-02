---
relatlas_schema: 2
relatlas_id: llm-math-geometric
title: 几何级数
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-series
    type: part_of
    status: confirmed
    reason: 几何级数是级数专题下的具体内容。
  - target: llm-math-alternating-harmonic
    type: supports
    status: confirmed
    reason: 证明工具：交错调和级数的现有证明使用有限几何和恒等式，积分后估计余项；不依赖先交换无穷求和与积分。
---

# 几何级数

## 形式
对实数 $r$，考虑 $\sum_{n=0}^{\infty}r^n$。
## 推导
令 $S_N=1+r+\cdots+r^N$。当 $r\ne1$ 时，有限和相减得到
$$
(1-r)S_N=1-r^{N+1},\qquad S_N=\frac{1-r^{N+1}}{1-r}.
$$
若 $|r|<1$，则 $r^{N+1}\to0$，从而
$$
\sum_{n=0}^{\infty}r^n=\frac1{1-r}.
$$
若 $|r|\ge1$，通项 $r^n$ 不趋于零，因此发散；其中 $r=1$ 的部分和为 $N+1$。
## 误差
对 $|r|<1$，截断误差的绝对值为 $|r|^{N+1}/|1-r|$。求和公式与误差公式都依赖收敛条件。
