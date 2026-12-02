---
relatlas_schema: 2
relatlas_id: llm-math-logarithmic-functions
title: 对数函数
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、定义域、性质与推导，注明分类条件及关联。
tags:
  - 数学
  - 函数
relations:
  - target: llm-math-functions
    type: part_of
    status: confirmed
    reason: 对数函数是函数专题中的类别节点；类别可能存在包含、重叠或条件区别。
  - target: llm-math-am-gm
    type: supports
    status: confirmed
    reason: 证明工具：自然对数的严格凹性与凹函数版 Jensen 合用，可证明正数的 AM–GM，含零项另行处理。
  - target: llm-math-jensen
    type: related_to
    status: confirmed
    reason: 应用联系：自然对数是应用凹函数版 Jensen 的典型对象，其他底数的曲率须依底数范围判断。
  - target: llm-math-e-limit
    type: supports
    status: confirmed
    reason: 证明依据：已有指数重要极限的证明使用自然对数的积分表达式，估计其与自变量之比。
  - target: llm-math-information-theory
    type: related_to
    status: confirmed
    reason: 应用联系：熵、交叉熵与 KL 使用对数；选用不同对数底数会改变单位。
  - target: llm-math-transcendental-functions
    type: related_to
    status: confirmed
    reason: 类别关系：合法正底且不等于一的对数函数是经典超越函数。
  - target: llm-math-fundamental-calculus
    type: related_to
    status: confirmed
    reason: 定义与求导联系：自然对数可定义为一除以自变量的定积分，再由微积分基本定理求得导数。
---

# 对数函数

## 形式与定义域
对 $a>0$、$a\ne1$，
$$
\log_a x=\frac{\ln x}{\ln a},\qquad x>0.
$$
它是同底指数函数的逆。自然对数可通过实积分定义为 $\ln x=\int_1^x dt/t$。[对数定义](https://dlmf.nist.gov/4.2)、[指数与对数的逆关系](https://dlmf.nist.gov/4.3)
## 导数与曲率
由微积分基本定理，$\ln'(x)=1/x$，于是
$$
(\log_a x)'=\frac1{x\ln a},\qquad(\log_a x)''=-\frac1{x^2\ln a}.
$$
$a>1$ 时递增且严格凹，$0<a<1$ 时递减且严格凸；不能对所有底数统一宣称对数凹。
## 用途与边界
自然对数的凹性与 Jensen 共同证明 AM–GM；对数的积分表达式用于重要极限 $(1+x)^{1/x}$。信息论中的熵、交叉熵与 KL 也使用对数，底数决定单位。
实对数不允许非正输入；$\ln(x+y)$ 一般不等于 $\ln x+\ln y$。
