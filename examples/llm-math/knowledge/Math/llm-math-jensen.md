---
relatlas_schema: 2
relatlas_id: llm-math-jensen
title: Jensen 不等式
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-inequalities
    type: part_of
    status: confirmed
    reason: Jensen 不等式是不等式专题下的具体内容。
  - target: llm-math-convexity
    type: part_of
    status: confirmed
    reason: Jensen 不等式由凸函数的两点定义推广为有限加权平均不等式，属于凸性专题。
  - target: llm-math-am-gm
    type: supports
    status: confirmed
    reason: 证明依赖：对正数应用自然对数的凹函数版 Jensen 不等式，再取指数得到 AM–GM；含零项另行处理。
---

# Jensen 不等式

## 条件与形式
设 $f$ 在区间 $I$ 上凸，$x_i\in I$，$\lambda_i\ge0$ 且 $\sum_{i=1}^n\lambda_i=1$。则
$$
f\!\left(\sum_{i=1}^n\lambda_ix_i\right)\le\sum_{i=1}^n\lambda_if(x_i).
$$
## 证明
两点情形正是凸函数定义。对点数归纳：去掉零权重；若最后一项权重为 $1$ 则等式成立，否则令
$$
\mu=1-\lambda_n>0,\qquad y=\sum_{i<n}\frac{\lambda_i}{\mu}x_i.
$$
两点凸性给出 $f(\mu y+\lambda_nx_n)\le\mu f(y)+\lambda_nf(x_n)$。对 $f(y)$ 应用归纳假设，代入即得结论。
## 等号与方向
若 $f$ 严格凸，等号成立当且仅当所有正权重点相同；仅凸时可能有更多等号情形。凹函数不等号反向。
