---
relatlas_schema: 2
relatlas_id: llm-math-continuity
title: 连续性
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

# 连续性

## 概念
在定义域的聚点 $a$（且 $f(a)$ 已定义）处，连续性表示当自变量趋向 $a$ 时，函数值趋向它在该点的值：
$$
\lim_{x\to a}f(x)=f(a).
$$
这要求该点有定义，并且邻域内变化可以被任意精度控制。端点采用定义域内的单侧逼近；孤立点按相对定义自动连续。
## 局部与整体
逐点连续允许邻域尺度依赖所选位置；一致连续要求同一误差下，整个定义域共享一个尺度。闭有界区间上的连续函数有介值、最值和一致连续等性质，定义域条件不可省略。
连续性保证很多极限替换与复合运算合法，也是微积分基本定理的重要前提。连续不要求存在导数，函数也可能连续但处处不可导。
