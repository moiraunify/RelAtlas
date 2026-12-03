---
relatlas_schema: 2
relatlas_id: llm-math-covariance-matrix
title: 协方差矩阵
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 跨专题概念、公式、推导与适用条件。
tags:
  - 数学
  - 跨专题
relations:
  - target: llm-math-covariance
    type: part_of
    reason: 协方差矩阵进一步展开协方差。
    status: confirmed
  - target: llm-math-random-vector
    type: related_to
    reason: 有限二阶矩随机向量的协方差矩阵记录分量间共同变化。
    status: confirmed
  - target: llm-math-matrices
    type: related_to
    reason: 协方差矩阵是实对称半正定矩阵，可能退化。
    status: confirmed
  - target: llm-math-variance
    type: related_to
    reason: 对角元素为分量方差，方向二次型为线性投影的方差。
    status: confirmed
  - target: llm-math-eigenvalues-eigenvectors
    type: related_to
    reason: 半正定性保证特征值非负，特征方向描述正交投影的方差结构。
    status: confirmed
  - target: llm-math-matrix-multiplication
    type: related_to
    reason: 确定仿射变换下协方差按 AΣAᵀ 变换。
    status: confirmed
---

# 协方差矩阵

## 定义与形式
设随机向量 $X\in\mathbb R^d$ 的各分量二阶矩有限，均值为 $\mu$。协方差矩阵定义为
$$\Sigma=E[(X-\mu)(X-\mu)^\top],\qquad\Sigma_{ij}=\operatorname{Cov}(X_i,X_j).$$
对角元素是分量方差，非对角元素记录两分量的线性共同变化。二维情形为
$$\Sigma=\begin{pmatrix}\operatorname{Var}(X_1)&\operatorname{Cov}(X_1,X_2)\\\operatorname{Cov}(X_1,X_2)&\operatorname{Var}(X_2)\end{pmatrix}.$$
## 对称性与半正定性
协方差关于两个变量对称，所以 $\Sigma^\top=\Sigma$。对任意确定向量 $a$，
$$a^\top\Sigma a=E[(a^\top(X-\mu))^2]=\operatorname{Var}(a^\top X)\ge0.$$
这证明协方差矩阵半正定，因此其特征值非负。二次型给出每个投影方向的方差，特征向量则对应方差分析的特殊正交方向。
## 退化与变换
若存在非零 $a$ 使 $a^\top X$ 几乎必然为常数，则 $a^\top\Sigma a=0$，矩阵退化而不可逆；不能默认所有协方差矩阵正定。对确定仿射变换有 $\operatorname{Cov}(AX+b)=A\Sigma A^\top$。非对角项为零仅表示不相关，一般不蕴含独立。
