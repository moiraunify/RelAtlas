---
relatlas_schema: 2
relatlas_id: llm-math-derivative-rules
title: 求导法则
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
    reason: 求导法则属于导数专题。
  - target: llm-math-integration-substitution
    type: supports
    status: confirmed
    reason: 证明依赖：链式求导法则给出复合原函数的导数，再结合微积分基本定理推出换元积分公式。
  - target: llm-math-integration-by-parts
    type: supports
    status: confirmed
    reason: 证明依赖：对乘积求导法则两侧积分，并使用端点公式，得到分部积分法。
---

# 求导法则

## 条件与公式
在可导点上，常数 $c$ 满足
$$
(f+g)'=f'+g',\quad(cf)'=cf',\quad(fg)'=f'g+fg',\quad(f/g)'=\frac{f'g-fg'}{g^2}\ (g\ne0).
$$
若 $g$ 在 $a$ 可导且 $f$ 在 $g(a)$ 可导，则 $(f\circ g)'(a)=f'(g(a))g'(a)$。
## 推导
和与常数法则直接由差商线性得到。乘积增量写为
$$
\Delta(fg)=g\Delta f+f\Delta g+\Delta f\Delta g.
$$
除以 $h$，利用可导导致 $\Delta f=O(h)$、$\Delta g=O(h)$，最后一项趋零，得到乘积法则。倒数差商为 $-\Delta g/(h\,g(a+h)g(a))$；由连续性及 $g(a)\ne0$ 得倒数导数，再用乘积法则得商法则。
链式法则使用 $\Delta g=g'(a)h+o(h)$，代入 $\Delta f=f'(g(a))\Delta g+o(\Delta g)$，余项仍为 $o(h)$，即得结论；无需假设 $\Delta g$ 总非零。
