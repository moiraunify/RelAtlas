---
relatlas_schema: 2
relatlas_id: llm-math-exponential-series
title: 指数函数幂级数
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
    reason: 指数函数幂级数是级数专题下的具体内容。
---

# 指数函数幂级数

## 形式
对任意实数 $x$，
$$
e^x=\sum_{n=0}^{\infty}\frac{x^n}{n!}.
$$
## 收敛与证明
当 $x\ne0$，绝对值相邻项比值为 $|x|/(n+1)\to0$，故绝对收敛；$x=0$ 显然成立。
为证明其和是 $e^x$，使用实变微积分的有限阶 Taylor 定理。由 $(e^x)^{(n)}=e^x$，存在介于 $0$ 与 $x$ 之间的 $\xi_N$，使
$$
e^x=\sum_{n=0}^{N}\frac{x^n}{n!}+\frac{e^{\xi_N}x^{N+1}}{(N+1)!}.
$$
余项绝对值至多为 $e^{|x|}|x|^{N+1}/(N+1)!$，它趋零，因为相邻项比值最终小于固定常数 $q<1$。因此得到展开式。
## 说明
此证明以指数函数的微分性质及 Taylor 定理为基础。截断误差由上述余项界控制。
