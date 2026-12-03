---
relatlas_schema: 2
relatlas_id: llm-math-cdf
title: 分布函数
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
    reason: 分布函数属于概率专题。
  - target: llm-math-pdf
    type: related_to
    reason: 有密度时分布函数是其积分；密度连续点处可求导恢复。
    status: confirmed
  - target: llm-math-derivatives
    type: related_to
    reason: 绝对连续分布的分布函数几乎处处可导，导数几乎处处等于密度。
    status: confirmed
---

# 分布函数

## 定义与性质
实随机变量的分布函数为
$$F_X(t)=P(X\le t),\qquad P(a<X\le b)=F_X(b)-F_X(a).$$
它单调不减、右连续，并在负无穷和正无穷处分别趋于 $0,1$。区间概率公式来自事件 $\{X\le b\}$ 的不交分解。跳跃量等于单点概率：$P(X=t)=F_X(t)-F_X(t^-)$。因此离散和连续情形可以统一表示。若分布具有密度，则 $F_X(t)=\int_{-\infty}^t f_X(u)\,du$；仅有分布函数连续不足以保证存在密度。
