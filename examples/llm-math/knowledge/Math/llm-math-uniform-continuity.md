---
relatlas_schema: 2
relatlas_id: llm-math-uniform-continuity
title: 一致连续
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-continuity
    type: part_of
    status: confirmed
    reason: 一致连续属于连续性专题。
  - target: llm-math-fundamental-calculus
    type: supports
    status: confirmed
    reason: 证明前提：闭区间连续函数一致连续，结合上下和判据可证明其 Riemann 可积，为微积分基本定理中的积分存在性提供依据。
---

# 一致连续

## 定义
$f:D\to\mathbb R$ 一致连续，指
$$
\forall\varepsilon>0\ \exists\delta>0\ \forall x,y\in D:\ |x-y|<\delta\Rightarrow|f(x)-f(y)|<\varepsilon.
$$
同一个 $\delta$ 必须对整个定义域有效，而非随点改变。
## 闭区间连续函数一致连续的证明
反设不一致连续，则有 $\varepsilon_0>0$ 及 $x_n,y_n\in[a,b]$，满足 $|x_n-y_n|<1/n$ 而 $|f(x_n)-f(y_n)|\ge\varepsilon_0$。取子列 $x_{n_k}\to c$，由两点距离趋零，亦有 $y_{n_k}\to c$。连续性使两函数值都趋向 $f(c)$，矛盾。
## 反例
$x^2$ 在 $\mathbb R$ 连续但不一致连续：取 $x_n=n$、$y_n=n+1/n$，点距趋零而函数值之差为 $2+1/n^2$，不趋零。
