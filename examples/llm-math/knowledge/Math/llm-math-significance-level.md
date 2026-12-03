---
relatlas_schema: 2
relatlas_id: llm-math-significance-level
title: 显著性水平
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
    reason: 显著性水平属于统计专题。
  - target: llm-math-type-I-error
    type: supports
    reason: 显著性水平对零假设下第一类错误概率提供上界。
    status: confirmed
---

# 显著性水平

## 定义
显著性水平 $\alpha$ 是设计检验时给第一类错误概率设置的上界：
$$\sup_{\theta\in\Theta_0}P_\theta(\text{拒绝 }H_0)\le\alpha.$$
采用有效 p 值时，规则 $p\le\alpha$ 拒绝零假设提供这种控制。实际错误率可以严格小于 $\alpha$，尤其在离散或保守检验中。较小的阈值通常使拒绝更困难，但在固定样本量与同一检验族下也可能降低功效。$\alpha$ 是方法的预设错误控制指标，不是当前零假设为真的后验概率，也不能替代对效应和不确定性的报告。
