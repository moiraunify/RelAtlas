---
relatlas_schema: 2
relatlas_id: llm-math-convexity
title: 凸性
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

# 凸性

## 概念
凸性描述线段、函数图像与平均操作之间的结构。集合凸，表示任意两点间的线段仍在集合内；函数凸，表示图像位于任意两点连成的弦下方。
$$
f((1-t)x+ty)\le(1-t)f(x)+tf(y),\qquad 0\le t\le1.
$$
函数定义域必须是凸集。严格凸把不同点、内部权重下的不等号加强为严格小于。
## 作用
凸性支撑 Jensen 不等式、支撑线估计与凸优化：可微凸函数的一阶局部信息给出全局下界，严格凸性保证最小点至多一个。二阶导数可在适当光滑条件下判别凸性，但一般凸函数不必处处可导，例如 $|x|$。
