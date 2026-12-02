---
relatlas_schema: 2
relatlas_id: llm-math-strict-convexity
title: 严格凸性与最小点唯一性
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-convexity
    type: part_of
    status: confirmed
    reason: 严格凸性与最小点唯一性属于凸性专题。
---

# 严格凸性与最小点唯一性

## 定义
当 $x\ne y$ 且 $0<t<1$ 时，若
$$
f((1-t)x+ty)<(1-t)f(x)+tf(y),
$$
则称函数严格凸。
## 最小点至多一个的证明
假设不同的 $x,y$ 都取得全局最小值 $m$。取 $t=1/2$，严格凸性给出
$$
f((x+y)/2)<(f(x)+f(y))/2=m,
$$
与最小值定义矛盾。因此只要最小点存在，它就是唯一的。
## 区别
严格凸性不保证最小点存在，例如 $e^x$ 在整个实轴严格凸，但下确界 $0$ 不被取得。$f''>0$ 是光滑情形的充分条件，并非必要条件；$x^4$ 严格凸，但在零点二阶导数为零，可由严格递增的导数 $4x^3$ 与割线性质验证其严格凸性。
