---
relatlas_schema: 2
relatlas_id: llm-math-matrix-multiplication
title: 矩阵乘法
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
    reason: 矩阵乘法属于矩阵专题。
  - target: llm-math-linear-systems
    type: related_to
    status: confirmed
    reason: 表达联系：线性方程组 Ax=b 使用矩阵乘法表达未知坐标到输出的映射，解的存在性对应列空间包含关系。
---

# 矩阵乘法

## 形式
设 $A\in\mathbb R^{m\times n}$、$B\in\mathbb R^{n\times p}$，定义
$$
(AB)_{ij}=\sum_{k=1}^n A_{ik}B_{kj},\qquad AB\in\mathbb R^{m\times p}.
$$
内侧维数必须匹配；它与逐元素乘法不同。
## 映射复合的证明
对 $x\in\mathbb R^p$，展开有限求和：
$$
(A(Bx))_i=\sum_k A_{ik}\sum_j B_{kj}x_j=\sum_j\left(\sum_k A_{ik}B_{kj}\right)x_j=((AB)x)_i.
$$
因此矩阵乘法表达先作用 $B$、再作用 $A$ 的复合，也由此理解结合律。$AB$ 的第 $j$ 列是 $A$ 作用于 $B$ 第 $j$ 列的结果。
## 边界
通常 $AB\ne BA$，甚至其中一个乘积没有定义。即使乘积是零矩阵，也不能推出某个因子必为零；约去矩阵因子需要额外的可逆或单射条件。
