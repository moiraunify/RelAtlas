---
relatlas_schema: 2
relatlas_id: llm-math-functions
title: 函数
type: concept
projects:
  - llm_math
connect_to_project: true
demo: false
summary: 概念、基本结构与适用边界。
tags:
  - 数学
relations: []
---

# 函数

## 概念
函数是从定义域到陪域的映射，每个定义域元素恰好对应一个输出：
$$
f:D\to Y,\qquad x\mapsto f(x),\qquad f(D)=\{f(x):x\in D\}.
$$
$f(D)$ 是像集，可能只是陪域 $Y$ 的一部分。定义域、陪域和对应规则共同决定所讨论的映射。
## 基本结构
单射表示不同输入对应不同输出，满射表示像集等于陪域，双射同时满足两者。双射存在从陪域到定义域的逆函数。复合函数要求前一映射的输出落在后一映射的定义域内。
## 与分析的联系
极限、连续性、导数和积分研究函数的不同性质；这些性质彼此不能替代。函数不必用单个代数公式表示，也可以分段定义。比如 $x^2$ 在实轴上不是单射，限制到非负实数并选择相应陪域后，才具有通常的平方根逆函数。
