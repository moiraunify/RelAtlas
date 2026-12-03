---
relatlas_schema: 2
relatlas_id: llm-math-covariance
title: 协方差
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 概率
relations:
  - target: llm-math-probability
    type: part_of
    status: confirmed
    reason: 协方差属于概率专题。
  - target: llm-math-inner-products-norms
    type: related_to
    reason: 平方可积中心化随机变量按几乎处处相等取等价类后，E[XY] 是内积，标准差为其范数。
    status: confirmed
---

# 协方差

## 定义与边界
对二阶矩有限的 $X,Y$，
$$\operatorname{Cov}(X,Y)=E[(X-E[X])(Y-E[Y])]=E[XY]-E[X]E[Y].$$
展开乘积并取期望即可得到第二式，且 $\operatorname{Var}(X+Y)=\operatorname{Var}(X)+\operatorname{Var}(Y)+2\operatorname{Cov}(X,Y)$。独立蕴含协方差为零，逆命题一般不成立：若 $X$ 在 $[-1,1]$ 均匀分布、$Y=X^2$，由对称性 $E[X]=E[X^3]=0$，所以协方差为零，但 $Y$ 完全由 $X$ 决定。协方差主要反映线性共同变化，不能穷尽依赖关系。
