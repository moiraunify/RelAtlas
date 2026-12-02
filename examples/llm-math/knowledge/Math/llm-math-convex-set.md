---
relatlas_schema: 2
relatlas_id: llm-math-convex-set
title: 凸集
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
    reason: 凸集属于凸性专题。
---

# 凸集

## 定义
集合 $C\subseteq\mathbb R^d$ 凸，指
$$
x,y\in C,\quad0\le t\le1\ \Longrightarrow\ (1-t)x+ty\in C.
$$
凸集是凸函数、凸优化中定义域和可行域的基础。
## 交集保持凸性的证明
若每个 $C_j$ 都凸，且 $x,y\in\bigcap_j C_j$，则二者属于每个 $C_j$，其凸组合也属于每个 $C_j$，所以属于交集。这个证明对任意多个集合都成立。
## 示例
半空间 $C=\{x:a^\top x\le b\}$ 是凸的，因为
$$
a^\top((1-t)x+ty)=(1-t)a^\top x+ta^\top y\le b.
$$
因此有限个线性不等式的共同解集是凸集。圆周一般不凸：两个对径点的中点不在圆周上；闭圆盘则由范数三角不等式可证凸。
