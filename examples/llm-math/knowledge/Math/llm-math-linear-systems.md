---
relatlas_schema: 2
relatlas_id: llm-math-linear-systems
title: 线性方程组
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 线性代数
relations:
  - target: llm-math-matrices
    type: part_of
    status: confirmed
    reason: 线性方程组属于矩阵专题。
---

# 线性方程组

## 形式与存在性
考虑 $A\in\mathbb R^{m\times n}$ 与 $b\in\mathbb R^m$，求解 $Ax=b$。因为 $Ax$ 是列向量的线性组合，
$$
Ax=b\text{ 有解}\iff b\in\operatorname{Col}(A)\iff\operatorname{rank}[A\mid b]=\operatorname{rank}A.
$$
最后一个等价关系表示增添 $b$ 没有产生新的独立列方向。
## 通解结构的证明
若 $x_0$ 是一个特解，则
$$
\{x:Ax=b\}=x_0+\ker A.
$$
因为任意两个解相减属于零空间，而特解加上任一零空间向量仍是解。故有解时，唯一性等价于 $\ker A=\{0\}$，即满列秩；否则在实数范围内有无穷多解。
## 方阵与边界
方阵可逆时，每个 $b$ 都有唯一解。非方阵不能直接使用通常的逆矩阵公式，应分别判断一致性与自由度。实际计算一般采用消元或矩阵分解，不必显式计算逆矩阵。
