---
relatlas_schema: 2
relatlas_id: llm-math-rolle
title: Rolle 定理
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
    reason: Rolle 定理属于导数专题。
  - target: llm-math-mean-value
    type: supports
    status: confirmed
    reason: 证明依赖：减去端点割线后构造辅助函数，对其应用 Rolle 定理，得到 Lagrange 中值定理。
  - target: llm-math-taylor
    type: supports
    status: confirmed
    reason: 证明依赖：Taylor 余项的现有证明构造辅助函数，并反复使用 Rolle 定理。
---

# Rolle 定理

## 条件与结论
设 $a<b$，$f$ 在 $[a,b]$ 连续、在 $(a,b)$ 可导，且 $f(a)=f(b)$。则存在 $\xi\in(a,b)$，使
$$
f'(\xi)=0.
$$
## 证明
由闭区间最值定理，$f$ 取得最大与最小值。若二者相等，函数为常数，任取内点即可。否则至少一个极值不同于端点共同值，必在内点 $\xi$ 取得。
以内点极大值为例，小的正 $h$ 的差商不大于零，小的负 $h$ 的差商不小于零；两侧趋于同一导数，只能有 $f'(\xi)=0$。极小值同理。
## 条件必要性
$f(x)=|x|$ 在 $[-1,1]$ 两端相等，却在唯一极小点不可导，其余点导数不为零，说明不能省略区间内部的可导条件。
