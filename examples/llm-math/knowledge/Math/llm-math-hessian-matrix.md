---
relatlas_schema: 2
relatlas_id: llm-math-hessian-matrix
title: Hessian 矩阵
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
  - target: llm-math-taylor
    type: part_of
    reason: Hessian 矩阵进一步展开Taylor 定理的多元二阶形式。
    status: confirmed
  - target: llm-math-gradient
    type: related_to
    reason: Hessian 是梯度的 Jacobian，汇集二阶变化率。
    status: confirmed
  - target: llm-math-multivariable-calculus
    type: related_to
    reason: Hessian 为多元二阶微分和曲率提供矩阵表示。
    status: confirmed
  - target: llm-math-matrices
    type: related_to
    reason: 二阶连续可微标量函数的 Hessian 是实对称矩阵。
    status: confirmed
  - target: llm-math-second-derivative-convexity
    type: related_to
    reason: 沿线段的一元二阶导判据推出多元 Hessian 半正定判据。
    status: confirmed
  - target: llm-math-convexity
    type: related_to
    reason: 开凸域上 C² 函数凸当且仅当各点 Hessian 半正定。
    status: confirmed
  - target: llm-math-eigenvalues-eigenvectors
    type: related_to
    reason: 驻点处 Hessian 特征值符号提供二阶极值判别，零特征值可能需高阶分析。
    status: confirmed
---

# Hessian 矩阵

## 定义与二阶近似
对开集上二阶连续可微的标量函数 $f$，Hessian 矩阵由二阶偏导组成：
$$H_f(x)=\nabla^2f(x),\qquad(H_f)_{ij}=\frac{\partial^2 f}{\partial x_i\partial x_j},\qquad f(x+h)=f(x)+\nabla f(x)^\top h+\tfrac12h^\top H_f(x)h+o(\|h\|^2).$$
在此光滑性条件下混合偏导可交换，Hessian 是实对称矩阵。二次型 $h^\top H_fh$ 描述指定方向的二阶曲率，是一元 Taylor 展开的矩阵推广。
## 极值与凸性
在驻点处，Hessian 正定足以推出严格局部极小；负定足以推出严格局部极大；同时有正负特征值时是鞍点。半正定但有零特征值时，单靠二阶项可能无法判断，例如 $x^4$ 与 $-x^4$ 在原点的二阶导都为零。
在开凸域上，对二阶连续可微函数，
$$f\text{ 为凸函数}\quad\Longleftrightarrow\quad H_f(x)\succeq0\ \text{对域内每个 }x.$$
证明沿线段令 $g(t)=f(x+t(y-x))$，则 $g''(t)=(y-x)^\top H_f(x+t(y-x))(y-x)$，将问题化为一元二阶导判据。半正定指所有方向二次型非负，并非矩阵每个元素非负。
