---
relatlas_schema: 2
relatlas_id: llm-math-linear-independence
title: 线性相关与无关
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
    reason: 线性相关与无关属于向量专题。
  - target: llm-math-coordinates-basis-change
    type: supports
    status: confirmed
    reason: 坐标依据：基向量的线性无关保证坐标唯一；两组基之间的变换矩阵列独立，因而可逆。
  - target: llm-math-matrix-rank
    type: related_to
    status: confirmed
    reason: 结构联系：秩等于最大线性无关列组或行组的大小，描述独立方向的个数。
---

# 线性相关与无关

## 定义
向量组线性无关，指
$$
\sum_{i=1}^k c_iv_i=0\quad\Longrightarrow\quad c_1=\cdots=c_k=0.
$$
若存在不全为零的系数使组合为零，就称线性相关。
## 等价性质与证明
相关关系中取 $c_j\ne0$，移项得到 $v_j=-\sum_{i\ne j}(c_i/c_j)v_i$，所以某个向量可由其他向量表示。反过来，若能这样表示，移项就得到非平凡的零组合。
如果一个向量有两种不同的组合表示，两式相减得到非平凡零组合；因此无关向量组中组合系数唯一。反之，若相关，可把非平凡零组合加到任一表示中，产生不同系数表示同一向量。
## 边界
包含零向量的非空向量组必相关。是否相关是整组向量的性质；两两不成比例不足以保证三个或更多向量线性无关。
