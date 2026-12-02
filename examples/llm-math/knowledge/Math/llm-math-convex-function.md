---
relatlas_schema: 2
relatlas_id: llm-math-convex-function
title: 凸函数与割线性质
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
    reason: 凸函数与割线性质属于凸性专题。
  - target: llm-math-jensen
    type: supports
    status: confirmed
    reason: 证明依赖：从凸函数的两点定义出发，对点数归纳，得到有限非负权重且权重和为一的 Jensen 不等式。
---

# 凸函数与割线性质

## 定义
函数 $f:I\to\mathbb R$ 在区间 $I$ 上凸，指任意 $x,y\in I$、$t\in[0,1]$ 满足
$$
f((1-t)x+ty)\le(1-t)f(x)+tf(y).
$$
## 等价割线形式与证明
对 $x<z<y$，令 $t=(z-x)/(y-x)$，代入定义并整理可得
$$
\frac{f(z)-f(x)}{z-x}\le\frac{f(y)-f(x)}{y-x}\le\frac{f(y)-f(z)}{y-z}.
$$
反之，第一个割线不等式乘以 $z-x$ 并移项，就恢复 $z=(1-t)x+ty$ 处的凸性式；端点权重是等式。因此二者等价。
## 示例
$f(x)=x^2$ 满足 $(1-t)x^2+ty^2-((1-t)x+ty)^2=t(1-t)(x-y)^2\ge0$，因此凸。它也说明“图像在弦下方”的准确含义。
