---
relatlas_schema: 2
relatlas_id: llm-math-limits
title: 极限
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
        target: llm-math-derivatives,
        type: supports,
        status: confirmed,
        reason: 基础联系：导数由差商的有限极限定义，极限提供导数存在性与计算的基础。
      },
    {
        target: llm-math-series,
        type: supports,
        status: confirmed,
        reason: 基础联系：级数收敛指部分和数列存在有限极限；不能直接把无穷和当作有限和运算。
      },
    {
        target: llm-math-inequalities,
        type: related_to,
        status: confirmed,
        reason: 方法联系：不等式控制误差、建立上下界以证明极限。两个收敛数列逐项满足非严格不等式时，极限保留非严格不等式；严格不等号一般不保留，例如零小于一除以
          n，但两侧极限相等。
      },
    {
        target: llm-math-improper-integral,
        type: supports,
        status: confirmed,
        reason: 定义依赖：无穷区间与奇异端点的广义积分由截断后的定积分之极限定义；多个异常端点必须分别收敛。
      },
    {
        target: llm-math-taylor,
        type: related_to,
        status: confirmed,
        reason: 有限展开到无穷展开的条件：有限阶 Taylor 公式本身不等于幂级数表示；当阶数趋于无穷时，必须证明余项趋零，才能以 Taylor
          级数表示原函数。这是展开的极限环节，不将余项趋零写成有限阶定理的额外前提。
      }
  ]
---

# 极限

## 概念
极限描述变量不断逼近某种状态时，函数值或数列值能否任意接近一个确定数。这里的“接近”必须能满足任意给定的正误差，而不只是观察若干数值似乎稳定。
$$
a_n\to L\iff \forall\varepsilon>0\ \exists N\ \forall n\ge N:\ |a_n-L|<\varepsilon.
$$
## 两种逼近方式
数列极限让整数指标趋向无穷；函数极限让自变量在定义域内趋向某点或无穷。函数在该点的取值可以与极限不同，甚至不必有定义。双侧极限存在要求左右极限存在且相等。
## 基本逻辑
有限极限具有唯一性。数列有限项、函数在单点的修改不影响相应极限。极限运算法则有前提，商的分母极限须非零；$0/0$ 等形式需要进一步分析。
极限支撑连续性、导数、积分与级数。常用方法包括定义估计、夹逼、单调有界及已知基本极限；使用定理时须避免循环论证。
