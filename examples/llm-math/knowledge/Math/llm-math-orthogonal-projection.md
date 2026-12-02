---
relatlas_schema: 2
relatlas_id: llm-math-orthogonal-projection
title: 正交投影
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
    reason: 正交投影属于向量专题。
  - target: llm-math-matrix-multiplication
    type: related_to
    status: confirmed
    reason: 矩阵表示：欧氏空间中直线正交投影由对称幂等矩阵表示，投影向量是该矩阵与原向量的乘积。
  - target: llm-math-linear-combinations
    type: related_to
    status: confirmed
    reason: 几何联系：投影结果落在目标向量组的张成空间；在线性表示可达的范围内，正交投影给出最近点。
---

# 正交投影

## 形式
在实欧氏空间中，对非零向量 $u$，$x$ 在直线 $\operatorname{span}(u)$ 上的正交投影为
$$
p=\frac{u^\top x}{u^\top u}u,\qquad u^\top(x-p)=0.
$$
## 最小距离性质的证明
对任意实数 $c$，分解 $x-cu=(x-p)+(p-cu)$。两项正交，因此
$$
\|x-cu\|_2^2=\|x-p\|_2^2+\|p-cu\|_2^2\ge\|x-p\|_2^2.
$$
等号要求 $cu=p$，因此投影是直线上唯一的最近点。
## 矩阵形式与边界
对应矩阵 $P=uu^\top/(u^\top u)$ 满足 $P^\top=P$、$P^2=P$，可直接相乘验证。更一般的满列秩矩阵 $A$ 给出其列空间投影 $P=A(A^\top A)^{-1}A^\top$。
这种正交投影具有特定几何与代数条件。机器学习中的一般线性“投影”不一定对称或幂等，不能直接等同于正交投影。
