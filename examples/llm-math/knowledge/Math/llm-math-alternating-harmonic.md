---
relatlas_schema: 2
relatlas_id: llm-math-alternating-harmonic
title: 交错调和级数
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-series
    type: part_of
    status: confirmed
    reason: 交错调和级数是级数专题下的具体内容。
---

# 交错调和级数

## 形式与结论
$$
\sum_{n=1}^{\infty}\frac{(-1)^{n-1}}n=\log2.
$$
这里 $\log$ 为自然对数。该级数条件收敛，因为绝对值级数是发散的调和级数。
## 有限恒等式证明
对 $0\le x\le1$，有限几何恒等式给出
$$
\frac1{1+x}=\sum_{k=0}^{N-1}(-x)^k+\frac{(-x)^N}{1+x}.
$$
在 $[0,1]$ 上积分得到
$$
\log2=\sum_{k=0}^{N-1}\frac{(-1)^k}{k+1}+R_N,\qquad |R_N|\le\int_0^1x^N\,dx=\frac1{N+1}\to0.
$$
因此部分和收敛至 $\log2$。整个推导只对有限和积分，再估计余项，无须预先交换无穷求和与积分。
