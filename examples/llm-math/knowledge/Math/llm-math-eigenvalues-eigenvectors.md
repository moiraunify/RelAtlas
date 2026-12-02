---
relatlas_schema: 2
relatlas_id: llm-math-eigenvalues-eigenvectors
title: 特征值与特征向量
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
    reason: 特征值与特征向量属于矩阵专题。
  - target: llm-math-linear-systems
    type: related_to
    status: confirmed
    reason: 计算联系：特征向量是 A 减特征值乘单位矩阵所对应齐次方程组的非零解。
  - target: llm-math-inverse-matrix
    type: related_to
    status: confirmed
    reason: 等价条件：零是方阵的特征值，当且仅当其零空间非平凡，也当且仅当方阵不可逆。
---

# 特征值与特征向量

## 定义与计算
对方阵 $A$，若非零向量 $v$ 满足
$$
Av=\lambda v,
$$
则 $\lambda$ 为特征值，$v$ 为对应特征向量。计算等价于寻找使齐次方程 $(A-\lambda I)v=0$ 有非零解的 $\lambda$。
## 不同特征值的向量为何无关
若存在相关关系，取所含向量数最少的非平凡关系 $\sum_{i=1}^k c_i v_i=0$，其中系数均非零。单个非零向量不可能构成这种关系，所以 $k\ge2$。施加 $A-\lambda_k I$，得到
$$
\sum_{i<k}c_i(\lambda_i-\lambda_k)v_i=0.
$$
特征值互异使这些系数均非零，产生更短的非平凡关系，与最少性矛盾。
## 边界
零是特征值当且仅当矩阵不可逆。实方阵可能没有实特征值，例如平面九十度旋转；允许复数后才能完整讨论一般谱。重复特征值也不保证足够多的独立特征向量，不能据此自动断言可对角化。
