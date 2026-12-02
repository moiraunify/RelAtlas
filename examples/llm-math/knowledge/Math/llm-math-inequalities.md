---
relatlas_schema: 2
relatlas_id: llm-math-inequalities
title: 不等式
type: concept
projects:
  - llm_math
connect_to_project: true
demo: false
summary: 概念、定义与基本逻辑。
tags:
  - 数学
relations:
  [
    {
        target: llm-math-squeeze,
        type: supports,
        status: confirmed,
        reason: 方法依据：夹逼定理利用同一邻域或足够靠后的项中成立的上下界不等式，并要求两端趋向同一个数。
      }
  ]
---

# 不等式

## 概念
不等式表达数、函数或表达式之间的大小约束。证明不等式，就是在明确变量范围和附加条件后说明某个差非负，或建立等价、蕴含的比较链。
$$
A\le B\iff B-A\ge0.
$$
## 条件与等号
变量是否为正数、权重是否非负、函数是否凸，都会决定命题是否成立。乘以负数须反向；平方比较前须确认符号；取对数要求正值。等号成立条件也是命题的一部分，可帮助判断估计是否精确。
## 结构
凸性把加权平均与函数值联系起来；柯西与 Hölder 比较乘积和及范数；AM–GM 比较算术平均与几何平均；Minkowski 描述范数的三角不等式。
证明中常用归一化、配方、求导、凸性和已有不等式。应用时应先匹配表达式的结构，再核对全部条件。
