---
relatlas_schema: 2
relatlas_id: llm-math-derivatives
title: 导数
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

# 导数

## 概念
导数刻画函数在一点附近的一阶变化率。对内点 $a$，若下列有限极限存在，就称函数在该点可导：
$$
f'(a)=\lim_{h\to0}\frac{f(a+h)-f(a)}h.
$$
等价地，$f(a+h)=f(a)+f'(a)h+o(h)$，其中 $o(h)/h\to0$。导数因此给出局部线性近似，几何上对应切线斜率。
## 核心联系
可导必连续，连续未必可导；尖点函数 $|x|$ 在零点连续但不可导。高阶导数描述更高阶局部变化，Taylor 定理把这些信息组织成近似与误差。
导数符号可以判断单调性，二阶导数与凸性有关。结论须结合定义域、端点与可导条件，不能只由某点导数为零就断定极值。
