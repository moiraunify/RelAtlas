---
relatlas_schema: 2
relatlas_id: llm-math-continuity-definition
title: 连续的严格定义
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、适用条件与推导证明。
tags:
  - 数学
relations:
  - target: llm-math-continuity
    type: part_of
    status: confirmed
    reason: 连续的严格定义属于连续性专题。
---

# 连续的严格定义

## 形式
设 $a\in D$，函数 $f:D\to\mathbb R$ 在 $a$ 连续，指
$$
\forall\varepsilon>0\ \exists\delta>0\ \forall x\in D:\ |x-a|<\delta\Rightarrow|f(x)-f(a)|<\varepsilon.
$$
与函数极限不同，这里比较的是实际值 $f(a)$，并不排除 $x=a$。
## 示例证明
证明 $f(x)=x^2$ 在任意 $a$ 连续。取 $\delta=\min\{1,\varepsilon/(2|a|+1)\}$。若 $|x-a|<\delta$，则
$$
|x^2-a^2|=|x-a||x+a|\le |x-a|(|x-a|+2|a|)<\varepsilon.
$$
## 反例
令 $f(0)=1$、$f(x)=0$（$x\ne0$）。取误差 $\varepsilon=1/2$，任意零点邻域均含非零数，其函数值与 $f(0)$ 相差 $1$，所以在零点不连续。
