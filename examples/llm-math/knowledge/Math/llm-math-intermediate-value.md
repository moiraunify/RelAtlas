---
relatlas_schema: 2
relatlas_id: llm-math-intermediate-value
title: 介值定理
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
    reason: 介值定理属于连续性专题。
---

# 介值定理

## 条件与结论
若 $f$ 在 $[a,b]$ 连续，$y$ 介于 $f(a)$ 和 $f(b)$ 之间，则存在 $c\in[a,b]$，使 $f(c)=y$。
## 证明
端点等号情形显然。调整符号并令 $g=f-y$，只需证明 $g(a)<0<g(b)$ 时存在零点。设
$$
S=\{x\in[a,b]:g(x)\le0\},\qquad c=\sup S.
$$
集合非空且有上界。由端点的连续性，可知 $a<c<b$。若 $g(c)<0$，连续性保证 $c$ 右侧仍有 $g<0$ 的点，与上确界矛盾；若 $g(c)>0$，连续性保证 $c$ 左侧一个邻域内没有 $S$ 中的点，也与上确界性质矛盾。因此 $g(c)=0$。
## 说明
该定理保证存在，不保证唯一。它依赖实数的完备性及区间上的连续性，跳跃函数一般不具有此性质。
