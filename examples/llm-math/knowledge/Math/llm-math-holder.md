---
relatlas_schema: 2
relatlas_id: llm-math-holder
title: Hölder 不等式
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
    reason: Hölder 不等式是不等式专题下的具体内容。
  - target: llm-math-minkowski
    type: supports
    status: confirmed
    reason: 证明依赖：Minkowski 不等式在指数大于一时，使用共轭指数的 Hölder 不等式估计乘积和；指数等于一单独处理。
---

# Hölder 不等式

## 条件与形式
设 $p,q>1$，$1/p+1/q=1$，$a_i,b_i$ 为实数。则
$$
\sum_i|a_ib_i|\le\left(\sum_i|a_i|^p\right)^{1/p}\left(\sum_i|b_i|^q\right)^{1/q}.
$$
## 推导证明
先证明 Young 不等式：对 $u,v\ge0$，固定 $v$，函数 $u^p/p-uv+v^q/q$ 在 $u=v^{1/(p-1)}$ 处取得最小值零，因此 $uv\le u^p/p+v^q/q$。
记右侧两范数为 $A,B$；有一个为零则原式成立。否则令 $u_i=|a_i|/A$、$v_i=|b_i|/B$，逐项应用 Young 后求和：
$$
\sum_i u_iv_i\le\frac1p\sum_i u_i^p+\frac1q\sum_i v_i^q=\frac1p+\frac1q=1.
$$
乘回 $AB$ 即得结论。非零情形等号要求所有 $i$ 满足 $u_i^p=v_i^q$；$p=q=2$ 给出柯西不等式的绝对值形式。
