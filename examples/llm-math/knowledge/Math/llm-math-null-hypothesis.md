---
relatlas_schema: 2
relatlas_id: llm-math-null-hypothesis
title: 零假设
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 定义、形式与推导证明，注明适用条件。
tags:
  - 数学
  - 统计
relations:
  - target: llm-math-statistics
    type: part_of
    status: confirmed
    reason: 零假设属于统计专题。
  - target: llm-math-hypothesis-test
    type: related_to
    reason: 检验控制错误拒绝零假设的概率。
    status: confirmed
  - target: llm-math-p-value
    type: supports
    reason: p 值必须在明确的零假设模型下计算并校准。
    status: confirmed
  - target: llm-math-type-I-error
    type: related_to
    reason: 第一类错误发生在零假设为真却被拒绝时。
    status: confirmed
---

# 零假设

## 定义
零假设是检验中被作为错误拒绝控制对象的参数集合，记为
$$H_0:\theta\in\Theta_0.$$
例如 $H_0:\mu=\mu_0$ 指定均值，但若方差未知，完整模型仍可能包含未知干扰参数。只有完整参数被唯一确定时才是简单假设；包含多个完整参数值时是复合假设。零假设不是默认为真的事实，也不是研究者一定希望证明的结论。检验统计量的参考分布和 p 值校准都必须基于明确的零假设模型。
