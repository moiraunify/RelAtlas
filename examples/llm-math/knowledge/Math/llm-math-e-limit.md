---
relatlas_schema: 2
relatlas_id: llm-math-e-limit
title: 重要极限：$(1+x)^{1/x}$
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-limits
    type: part_of
    status: confirmed
    reason: 重要极限：(1+x)^(1/x)是极限专题下的具体内容。
---

# 重要极限：$(1+x)^{1/x}$

## 形式
在实数范围且 $1+x>0$ 时，
$$
\lim_{x\to0}(1+x)^{1/x}=e.
$$
## 对数积分证明
取自然对数，采用 $\log u=\int_1^u dt/t$ 的定义。对 $x\ne0$ 作代换 $t=1+sx$，有
$$
\frac{\log(1+x)}x=\int_0^1\frac{ds}{1+sx}.
$$
当 $|x|<1/2$ 时，
$$
\left|\frac{\log(1+x)}x-1\right|\le\int_0^1\frac{s|x|}{1-|x|}\,ds\le |x|\to0.
$$
因此取指数并使用指数函数连续性，得到极限为 $\exp(1)=e$。
## 数列版本
代入 $x=1/n$ 即得 $\lim_{n\to\infty}(1+1/n)^n=e$。这里采用对数积分与反函数定义的指数体系，避免将待证极限同时作为证明前提。
