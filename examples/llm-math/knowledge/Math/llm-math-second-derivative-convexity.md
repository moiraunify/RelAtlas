---
relatlas_schema: 2
relatlas_id: llm-math-second-derivative-convexity
title: 二阶导数判别凸性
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
    reason: 二阶导数判别凸性属于凸性专题。
---

# 二阶导数判别凸性

## 条件与结论
若 $f\in C^2(I)$，其中 $I$ 是开区间，则
$$
f\text{ 凸}\iff f''(x)\ge0\quad(\forall x\in I).
$$
## 充分性
由中值定理，$f''\ge0$ 使 $f'$ 单调不减。对 $x<z<y$，分别在两小区间用中值定理，存在 $\xi_1\in(x,z)$、$\xi_2\in(z,y)$，使
$$
\frac{f(z)-f(x)}{z-x}=f'(\xi_1)\le f'(\xi_2)=\frac{f(y)-f(z)}{y-z}.
$$
整理得 $f(z)$ 不超过端点弦值，即凸性。
## 必要性
凸性给出 $f(x+h)+f(x-h)-2f(x)\ge0$。除以 $h^2$，由二阶 Taylor 展开，其极限为 $f''(x)$，故非负。非光滑凸函数如 $|x|$ 不能直接套用此判别。
