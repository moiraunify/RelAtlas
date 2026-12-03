---
relatlas_schema: 2
relatlas_id: llm-math-matrix-rank
title: 秩与行列空间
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
    reason: 秩与行列空间属于矩阵专题。
  - target: llm-math-linear-systems
    type: supports
    status: confirmed
    reason: 判别依据：方程组有解当且仅当增广矩阵与系数矩阵秩相同；有解时，满列秩等价于解唯一。
  - target: llm-math-inverse-matrix
    type: supports
    status: confirmed
    reason: 可逆判据：n 阶方阵可逆当且仅当秩为 n；矩阵非方时不能把满秩直接等同于存在双侧逆。
---

# 秩与行列空间

## 概念
矩阵的列空间由各列张成，行空间由各行张成。二者维数相等，共同值称为秩。对 $A\in\mathbb R^{m\times n}$，
$$
\operatorname{rank}A\le\min(m,n),\qquad\dim\ker A=n-\operatorname{rank}A.
$$
## 为什么行秩等于列秩
初等行变换相当于左乘可逆矩阵，既保持行空间，也保持列向量间全部线性关系。把矩阵化为行最简阶梯形，设有 $r$ 个主元：非零行显然独立；主元列在非零行部分构成标准基，其他列均由它们线性组合得到。因此行、列空间的维数都是 $r$，原矩阵也一样。
## 零空间的维数
齐次方程组在消元后有 $r$ 个主元变量和 $n-r$ 个自由变量；解可由自由变量唯一参数化，得到上述维数公式。
秩只刻画独立方向的个数，不衡量矩阵元素大小，也不能单独决定数值计算是否稳定。
