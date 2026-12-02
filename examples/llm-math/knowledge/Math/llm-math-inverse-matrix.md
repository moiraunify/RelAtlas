---
relatlas_schema: 2
relatlas_id: llm-math-inverse-matrix
title: 逆矩阵与可逆性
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
    reason: 逆矩阵与可逆性属于矩阵专题。
  - target: llm-math-linear-systems
    type: supports
    status: confirmed
    reason: 方阵解法：可逆方阵对任意右端向量都有唯一解 A 的逆乘 b；非方阵不能直接套用双侧逆公式。
  - target: llm-math-coordinates-basis-change
    type: related_to
    status: confirmed
    reason: 可逆性联系：同一有限维空间的两组基之间坐标变换是双射，因此换基矩阵可逆。
---

# 逆矩阵与可逆性

## 定义
对实方阵 $A\in\mathbb R^{n\times n}$，若存在矩阵 $B$ 使
$$
AB=BA=I_n,
$$
则称 $A$ 可逆，记 $B=A^{-1}$。
## 唯一性与可逆条件
若 $B,C$ 都是逆，则 $B=B(AC)=(BA)C=C$，所以逆唯一。可逆必有零空间仅含零，因为 $Ax=0$ 左乘逆可得 $x=0$。
反过来，方阵零空间为零意味着秩为 $n$。用可逆的初等行变换可把 $A$ 化为单位矩阵；相应变换组合给出 $EA=I$。满秩方阵是双射，因而 $AE=I$ 也成立，$E$ 就是逆矩阵。
## 作用与边界
此时 $Ax=b$ 的唯一解为 $A^{-1}b$，基变换也通过可逆矩阵实现。乘积求逆次序反转：$(AB)^{-1}=B^{-1}A^{-1}$，两边相乘即可验证。非方阵可能有左逆或右逆，但不是这里的双侧逆。
