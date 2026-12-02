---
relatlas_schema: 2
relatlas_id: llm-math-mean-value
title: Lagrange 中值定理
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-derivatives
    type: part_of
    status: confirmed
    reason: Lagrange 中值定理属于导数专题。
  - target: llm-math-second-derivative-convexity
    type: supports
    status: confirmed
    reason: 证明依赖：由中值定理将二阶导数非负转化为一阶导数单调，再比较两段割线斜率得到凸性。
---

# Lagrange 中值定理

## 条件与结论
设 $a<b$，$f$ 在闭区间连续、开区间可导，则存在 $\xi\in(a,b)$，使
$$
f(b)-f(a)=f'(\xi)(b-a).
$$
## 证明
减去端点割线，构造
$$
g(x)=f(x)-f(a)-\frac{f(b)-f(a)}{b-a}(x-a).
$$
它满足 Rolle 定理的条件且 $g(a)=g(b)=0$，故某点 $g'(\xi)=0$，整理即得公式。
## 推论
若一个区间内处处 $f'=0$，任意两点函数值相等，故函数为常数。若处处 $f'\ge0$，则函数单调不减；若 $|f'|\le M$，则 $|f(y)-f(x)|\le M|y-x|$。这些都是从导数局部信息推出整体变化的结论。
