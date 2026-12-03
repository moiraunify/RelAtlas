---
relatlas_schema: 2
relatlas_id: llm-math-expectation
title: 期望
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 概率
relations:
  - target: llm-math-probability
    type: part_of
    status: confirmed
    reason: 期望属于概率专题。
  - target: llm-math-variance
    type: supports
    reason: 方差是围绕期望的平方偏差的期望。
    status: confirmed
  - target: llm-math-covariance
    type: supports
    reason: 协方差由中心化乘积的期望定义。
    status: confirmed
  - target: llm-math-integrals
    type: related_to
    reason: 有密度时可积变量的期望是密度加权积分，一般期望使用测度积分。
    status: confirmed
  - target: llm-math-linear-combinations
    type: related_to
    reason: 可积随机变量的有限线性组合满足期望线性性，不要求独立。
    status: confirmed
---

# 期望

## 定义与运算
当 $E|X|<\infty$ 时，离散变量和有密度变量分别满足
$$E[X]=\sum_x xp_X(x),\qquad E[X]=\int_{\mathbb R}xf_X(x)\,dx.$$
期望是按概率加权的平均，不必是实际可能取到的值。可积变量满足 $E[aX+bY]=aE[X]+bE[Y]$，由求和或积分的线性性得到，不需要独立。相反，通常不能写 $E[XY]=E[X]E[Y]$；独立且可积是该等式的一组充分条件。若正负部分都产生无穷积分，不能用形式上的无穷相减定义期望。
