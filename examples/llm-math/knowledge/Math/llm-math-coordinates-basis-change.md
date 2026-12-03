---
relatlas_schema: 2
relatlas_id: llm-math-coordinates-basis-change
title: 坐标与基变换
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
    reason: 坐标与基变换属于向量专题。
  - target: llm-math-matrix-multiplication
    type: related_to
    status: confirmed
    reason: 表示联系：换基使用矩阵乘法转换坐标；同一空间上线性映射的同基换基给出相似变换。
---

# 坐标与基变换

## 定义与公式
设 $B=(b_1,\ldots,b_n)$ 和 $C=(c_1,\ldots,c_n)$ 是同一实向量空间的两组有序基，$[v]_B$ 表示向量 $v$ 的坐标列。令
$$
S=\bigl[\, [c_1]_B\ \cdots\ [c_n]_B\,\bigr],\qquad[v]_B=S[v]_C,\qquad[v]_C=S^{-1}[v]_B.
$$
## 推导
把 $v$ 写成 $C$ 中基向量的线性组合，再把各 $c_j$ 写成 $B$ 中的线性组合，合并系数即得到乘法公式。因两组都是基，坐标表示唯一，$S$ 的列线性无关，所以可逆。
## 线性映射的表示
若 $T$ 是同一空间上的线性映射，输入输出都从 $B$ 换为 $C$，则
$$
[T]_C=S^{-1}[T]_B S.
$$
这是同一映射的不同坐标表示，不是改变向量或映射本身。输入、输出空间不同或换基不同，必须分别使用相应变换矩阵，不能直接套用相似变换公式。
