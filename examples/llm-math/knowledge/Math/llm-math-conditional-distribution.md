---
relatlas_schema: 2
relatlas_id: llm-math-conditional-distribution
title: 条件分布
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
    reason: 条件分布属于概率专题。
  - target: llm-math-conditional-probability
    type: related_to
    reason: 离散条件分布应用条件概率；连续条件化需更一般定义。
    status: confirmed
---

# 条件分布

## 形式
离散情形在 $p_Y(y)>0$ 时，$p_{X\mid Y}(x\mid y)=p_{X,Y}(x,y)/p_Y(y)$。存在联合密度时，在 $f_Y(y)>0$ 的位置可取
$$f_{X\mid Y}(x\mid y)=\frac{f_{X,Y}(x,y)}{f_Y(y)}.$$
固定这样的 $y$ 后，对 $x$ 积分为 $1$，因为分子的积分就是边缘密度。连续情形通常 $P(Y=y)=0$，上述密度公式不能解释为对单点事件套用初等概率比值；它给出条件分布的一种版本，并在几乎处处意义下确定。条件分布描述观察另一变量后，当前变量的不确定性如何改变。
