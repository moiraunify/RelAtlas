---
relatlas_schema: 2
relatlas_id: llm-math-series
title: 级数
type: concept
projects:
  - llm_math
connect_to_project: true
demo: false
summary: 概念、定义与基本逻辑。
tags:
  - 数学
relations: []
---

# 级数

## 概念
级数研究无穷多个数相加的意义。给定实数列 $(a_n)$，先定义有限的部分和，再讨论其极限：
$$
S_N=\sum_{n=1}^{N}a_n,\qquad \sum_{n=1}^{\infty}a_n=S\iff\lim_{N\to\infty}S_N=S\in\mathbb R.
$$
部分和没有有限极限时，级数发散；不能把无穷和直接当成有限和任意操作。
## 关键区别
收敛必有 $a_n=S_n-S_{n-1}\to0$，反之不成立，调和级数就是反例。正项级数的部分和单调递增，因此收敛等价于部分和有上界。
若 $\sum |a_n|$ 收敛，称绝对收敛；原级数收敛而绝对值级数发散，称条件收敛。条件收敛级数重排可能改变结果。
## 判断思路
先检验通项是否趋零，再根据正项、交错或幂级数结构选择比较、积分、比值等判别方法。幂级数须先确定收敛范围，再讨论逐项运算。
