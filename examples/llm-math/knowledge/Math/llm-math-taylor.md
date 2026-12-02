---
relatlas_schema: 2
relatlas_id: llm-math-taylor
title: Taylor 定理
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-derivatives
    type: part_of
    status: confirmed
    reason: Taylor 定理属于导数专题。
  - target: llm-math-exponential-series
    type: supports
    status: confirmed
    reason: 证明依赖：对指数函数使用有限阶 Taylor 展开，证明余项趋零，得到其幂级数展开。
---

# Taylor 定理

## 形式
设 $f$ 在包含 $a,x$ 的区间上属于 $C^{n+1}$。当 $x\ne a$，存在二者之间的 $\xi$，使
$$
f(x)=T_n(x)+\frac{f^{(n+1)}(\xi)}{(n+1)!}(x-a)^{n+1},\qquad T_n(t)=\sum_{k=0}^n\frac{f^{(k)}(a)}{k!}(t-a)^k.
$$
## 证明
令 $C=(f(x)-T_n(x))/(x-a)^{n+1}$，构造 $F(t)=f(t)-T_n(t)-C(t-a)^{n+1}$。于是 $F(x)=0$，且 $F(a)=F'(a)=\cdots=F^{(n)}(a)=0$。
第一次在 $a,x$ 之间用 Rolle 得到一个 $F'$ 的零点；再结合 $F'(a)=0$，重复使用，共 $n+1$ 次，得到某个 $F^{(n+1)}(\xi)=0$。因此 $C=f^{(n+1)}(\xi)/(n+1)!$，代回得结论。
## 误差
若该区间 $|f^{(n+1)}|\le M$，则余项绝对值不超过 $M|x-a|^{n+1}/(n+1)!$。只有证明余项趋零，才能进一步得到无穷级数展开。
