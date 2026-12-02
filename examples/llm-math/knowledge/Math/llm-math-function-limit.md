---
relatlas_schema: 2
relatlas_id: llm-math-function-limit
title: 函数极限
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 形式、适用条件及推导证明。
tags:
  - 数学
relations:
  - target: llm-math-limits
    type: part_of
    status: confirmed
    reason: 函数极限是极限专题下的具体内容。
  - target: llm-math-derivative-definition
    type: supports
    status: confirmed
    reason: 定义依赖：导数是差商在增量趋零时的函数极限，局部线性近似中的余项除以增量趋零也是极限条件。
---

# 函数极限

## 定义
设 $a$ 是定义域的聚点。有限极限的严格定义为
$$
\lim_{x\to a}f(x)=L\iff\forall\varepsilon>0\ \exists\delta>0:\ 0<|x-a|<\delta\Rightarrow|f(x)-L|<\varepsilon,
$$
其中 $x$ 限于函数定义域，且不要求 $f(a)$ 有定义。
## 示例证明
证明 $\lim_{x\to2}x^2=4$。令 $\delta=\min\{1,\varepsilon/5\}$。若 $0<|x-2|<\delta$，则 $1<x<3$，所以
$$
|x^2-4|=|x-2||x+2|<5\delta\le\varepsilon.
$$
## 思路
先把随 $x$ 变化的因子控制在固定界内，再让剩余误差小于 $\varepsilon$。先选邻域 $|x-2|<1$ 不是多余条件，而是保证 $|x+2|<5$ 的依据。
