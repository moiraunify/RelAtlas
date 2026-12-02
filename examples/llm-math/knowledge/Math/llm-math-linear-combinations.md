---
relatlas_schema: 2
relatlas_id: llm-math-linear-combinations
title: 线性组合与张成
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
  - target: llm-math-vectors
    type: part_of
    status: confirmed
    reason: 线性组合与张成属于向量专题。
  - target: llm-math-linear-independence
    type: related_to
    status: confirmed
    reason: 表示关系：张成说明哪些向量可表示；线性无关保证组合系数唯一，两者共同刻画基。
  - target: llm-math-matrix-multiplication
    type: related_to
    status: confirmed
    reason: 运算解释：矩阵乘坐标列等于矩阵各列以对应坐标为系数的线性组合，矩阵乘法对每列应用同一规则。
---

# 线性组合与张成

## 定义
给定 $v_1,\ldots,v_k\in\mathbb R^n$，它们的线性组合与张成集合为
$$
\sum_{i=1}^k c_iv_i,\qquad\operatorname{span}(v_1,\ldots,v_k)=\left\{\sum_i c_iv_i:c_i\in\mathbb R\right\}.
$$
张成集合描述这组向量能够表示的全部结果。
## 张成空间的性质与证明
系数全为零时得到零向量。两个线性组合相加，相应系数相加；线性组合乘常数，相应系数同时乘常数。因此张成集合对加法和数乘封闭，是子空间。任何包含全部 $v_i$ 的子空间都必须包含它们的全部线性组合，所以它也是包含这些向量的最小子空间。
## 矩阵联系
令 $A=[v_1\ \cdots\ v_k]$，则 $Ac=\sum_i c_iv_i$。这把“能否用已有向量表示目标”转化为线性方程组问题。可表示不保证表示唯一，唯一性取决于生成向量是否线性无关。
