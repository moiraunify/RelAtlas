---
relatlas_schema: 2
relatlas_id: llm-math-probability-space
title: 概率空间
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
    reason: 概率空间属于概率专题。
  - target: llm-math-events
    type: supports
    reason: 事件是概率空间中可赋予概率的可测集合。
    status: confirmed
  - target: llm-math-random-variable
    type: supports
    reason: 随机变量是定义在概率空间上的可测函数。
    status: confirmed
---

# 概率空间

## 定义
概率空间 $(\Omega,\mathcal F,P)$ 由样本空间、事件集合和概率测度组成。$\mathcal F$ 是包含 $\Omega$、对补集和可数并封闭的 σ 代数；$P$ 满足非负性、$P(\Omega)=1$，以及两两不交事件的可数可加性：
$$P\left(\bigcup_{i=1}^{\infty}A_i\right)=\sum_{i=1}^{\infty}P(A_i).$$
这些条件把“可能发生什么”与“如何赋予概率”分开。掷公平骰子可取 $\Omega=\{1,\ldots,6\}$、所有子集作为事件，并令单点概率为 $1/6$。由互不相交分解 $\Omega=A\cup A^c$，可推出 $P(A^c)=1-P(A)$。
