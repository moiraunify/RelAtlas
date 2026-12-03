---
relatlas_schema: 2
relatlas_id: llm-math-transcendental-functions
title: 超越函数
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
    reason: 超越函数是函数专题中的类别节点；类别可能存在包含、重叠或条件区别。
---

# 超越函数

## 定义
相对于有理函数域，若函数在所讨论区间内不满足任何非零多项式关系 $P(x,f(x))=0$，则称为超越函数。典型例子包括 $e^x$、$\ln x$ 以及正弦等函数，须采用各自合法的定义域。
## 指数函数的判别证明
若存在多项式关系，可按函数值的次数整理为
$$
\sum_{k=0}^{m}p_k(x)e^{kx}=0,\qquad p_m\not\equiv0.
$$
对在整个实轴成立的关系除以 $e^{mx}$，令 $x\to+\infty$，所有低阶项中的多项式乘衰减指数都趋零，于是 $p_m(x)\to0$，与非零多项式不可能在正无穷趋零矛盾。若关系仅在非空开区间成立，由实解析函数的恒等性质可延拓为全实轴上的关系，仍得矛盾。
## 分类边界
有理指数幂与无理指数幂不能混为一谈。在正半轴，若指数 $\alpha$ 无理，将 $P(x,x^\alpha)$ 展开后得到不同实指数的有限幂和；按最高指数除开并令 $x\to\infty$，最高项的非零系数无法被其余项抵消，故没有多项式关系。
函数超越与单个数超越是不同概念；不能仅凭几个函数值判定，也不能把“有无初等闭式”当作判据。
