---
relatlas_schema: 2
relatlas_id: llm-math-integration-substitution
title: 换元积分法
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
    reason: 换元积分法属于积分专题。
---

# 换元积分法

## 条件与公式
设 $f$ 在区间 $I$ 连续，$\phi\in C^1([\alpha,\beta])$ 且像包含于 $I$，则
$$
\int_\alpha^\beta f(\phi(t))\phi'(t)\,dt=\int_{\phi(\alpha)}^{\phi(\beta)}f(x)\,dx.
$$
此定积分公式不要求 $\phi$ 单调，积分采用有向端点约定。
## 证明
由微积分基本定理，$f$ 有原函数 $F$。链式法则给出 $(F\circ\phi)'=f(\phi)\phi'$，再用端点公式，左侧等于 $F(\phi(\beta))-F(\phi(\alpha))$，正是右侧。
## 示例
取 $\phi(t)=t^2$、$f(x)=e^x$，得到 $\int_0^1 2t e^{t^2}\,dt=\int_0^1e^x\,dx=e-1$。换元时须同时替换微分因子与积分上下限。
