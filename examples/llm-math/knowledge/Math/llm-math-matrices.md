---
relatlas_schema: 2
relatlas_id: llm-math-matrices
title: 矩阵
type: concept
projects:
  - llm_math
connect_to_project: true
demo: false
summary: 概念、基本结构与适用边界。
tags:
  - 数学
relations: []
---

# 矩阵

## 概念
矩阵是按行列组织的数表。实矩阵 $A\in\mathbb R^{m\times n}$ 可表示从 $n$ 维坐标到 $m$ 维坐标的线性映射：
$$
y=Ax,\qquad y_i=\sum_{j=1}^n A_{ij}x_j.
$$
## 基本运算
矩阵乘法对应线性映射的复合，必须满足内侧维数匹配，通常 $AB\ne BA$。转置交换行列；秩衡量像空间的维数；方阵的逆、行列式和迹分别涉及可逆性、体积缩放与对角元素之和。
## 应用与边界
神经网络的线性层、注意力计算及批处理都使用矩阵运算。矩阵表示依赖输入输出的基；同一线性映射可以有不同矩阵表示。非方阵没有通常意义的双侧逆，不能直接照搬数的除法。
