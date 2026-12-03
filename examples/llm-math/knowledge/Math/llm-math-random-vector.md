---
relatlas_schema: 2
relatlas_id: llm-math-random-vector
title: 随机向量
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
  - target: llm-math-random-variable
    type: part_of
    reason: 随机向量进一步展开随机变量。
    status: confirmed
  - target: llm-math-vectors
    type: related_to
    reason: 随机向量取值于向量空间，将概率模型与向量运算连接。
    status: confirmed
  - target: llm-math-joint-distribution
    type: related_to
    reason: 随机向量的整体分布是分量的联合分布。
    status: confirmed
  - target: llm-math-marginal-distribution
    type: related_to
    reason: 选取随机向量部分分量得到相应边缘分布。
    status: confirmed
  - target: llm-math-expectation
    type: related_to
    reason: 分量可积时均值向量由各分量期望组成。
    status: confirmed
  - target: llm-math-matrix-multiplication
    type: related_to
    reason: 确定矩阵作用于随机向量形成线性变换，均值随之线性变化。
    status: confirmed
---

# 随机向量

## 定义
随机向量把同一概率空间上的多个实随机变量组成列向量：
$$X=(X_1,\ldots,X_d)^\top:\Omega\to\mathbb R^d.$$
每个分量可测，整个向量的分布由联合分布描述；取出某些分量得到边缘分布。各分量不必独立，也不必同分布。一次观察产生的是数值向量 $x$，与抽样前的随机向量 $X$ 要区分。
## 均值与线性变换
各分量可积时，均值向量按分量定义为 $\mu=E[X]=(E[X_1],\ldots,E[X_d])^\top$。对确定的 $m\times d$ 矩阵 $A$ 和常向量 $b$，
$$E[AX+b]=A\mu+b.$$
证明只需逐行展开有限线性组合，再使用期望线性性，不需要分量独立。若二阶矩有限，记协方差矩阵为 $\Sigma$，则
$$\operatorname{Cov}(AX+b)=A\Sigma A^\top.$$
这是把 $AX+b-E[AX+b]=A(X-\mu)$ 代入协方差定义后，将确定矩阵移出期望得到的。
## 例子与边界
将身高和体重组成二维随机向量，联合分布保留二者的依赖，而两个单独的边缘分布不能恢复这种关系。矩阵 $A$ 可以选择分量、旋转坐标或形成线性组合；变换后分量仍不一定独立。
