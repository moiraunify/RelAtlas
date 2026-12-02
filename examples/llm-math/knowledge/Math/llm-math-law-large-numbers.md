---
relatlas_schema: 2
relatlas_id: llm-math-law-large-numbers
title: 大数定律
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
    reason: 大数定律属于概率专题。
  - target: llm-math-consistency
    type: supports
    reason: 样本均值依概率收敛给出均值估计的一致性。
    status: confirmed
---

# 大数定律

## 一个弱大数定律
若 $X_1,X_2,\ldots$ 独立同分布，均值为 $\mu$、方差为有限的 $\sigma^2$，则样本均值 $\bar X_n$ 依概率收敛到 $\mu$：
$$P(|\bar X_n-\mu|\ge\varepsilon)\le\frac{\sigma^2}{n\varepsilon^2}\longrightarrow0\quad(\varepsilon>0).$$
证明：独立性给出 $E[(\bar X_n-\mu)^2]=\sigma^2/n$；偏差至少为 $\varepsilon$ 时，其平方至少为 $\varepsilon^2$，因此期望不小于该事件概率乘 $\varepsilon^2$，移项即得。这里证明的是有限方差下的弱版本；更一般的大数定律可以放宽条件，强大数定律则讨论几乎处处收敛。
