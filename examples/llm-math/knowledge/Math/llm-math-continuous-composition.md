---
relatlas_schema: 2
relatlas_id: llm-math-continuous-composition
title: 复合函数连续性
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
    reason: 复合函数连续性属于连续性专题。
---

# 复合函数连续性

## 条件与形式
若 $g$ 在 $a$ 连续，$f$ 在 $g(a)$ 连续，且复合函数在相应邻域内有定义，则
$$
\lim_{x\to a}f(g(x))=f(g(a)).
$$
## 证明
给定 $\varepsilon>0$，由 $f$ 在 $g(a)$ 连续，存在 $\eta>0$，使 $|u-g(a)|<\eta$ 时有 $|f(u)-f(g(a))|<\varepsilon$。
再由 $g$ 在 $a$ 连续，存在 $\delta>0$，使 $|x-a|<\delta$ 时有 $|g(x)-g(a)|<\eta$。令 $u=g(x)$，两步蕴含连起来即得结论。
## 应用
多项式、指数函数等连续函数可连续复合。对于 $\log(g(x))$，还须检查 $g(x)>0$；只有代数表达式形式合法，才能使用连续性替换。
