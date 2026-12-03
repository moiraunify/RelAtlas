---
relatlas_schema: 2
relatlas_id: llm-math-algebraic-functions
title: 代数函数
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
    reason: 代数函数是函数专题中的类别节点；类别可能存在包含、重叠或条件区别。
  - target: llm-math-transcendental-functions
    type: related_to
    status: confirmed
    reason: 分类对照：在约定的函数区间与有理函数域下，是否满足非零多项式关系是区分代数与超越函数的标准，不是单个函数值的数论属性。
---

# 代数函数

## 定义
在所讨论区间内，若函数满足一个关于自变量和函数值的多项式方程，则称其为代数函数：
$$
P(x,f(x))=0,\qquad P\in\mathbb R[X,Y]\setminus\{0\},
$$
其中多项式关于 $Y$ 非恒常。这里是相对于有理函数域的代数性，不是仅指输出值为代数数。
## 示例与说明
多项式满足 $y-P_0(x)=0$；有理函数满足 $Q(x)y-P_0(x)=0$；平方根满足 $y^2-x=0$。因而代数函数的范围大于多项式和有理函数。
在 $x\ge0$ 上，$y^2=x$ 通常有正负两个根，必须指定分支才得到单值函数。例如选 $y\ge0$ 得到 $f(x)=\sqrt x$，在正半轴可导，而零点没有有限右导数。
## 边界
多项式方程本身可能容许多种选支；任意切换分支不自动保持连续。实有理指数幂在适当区间内是代数函数，但不能据此断言任意实指数的幂函数都是代数函数。
