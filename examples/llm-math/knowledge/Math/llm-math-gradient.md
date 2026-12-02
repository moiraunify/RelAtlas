---
relatlas_schema: 2
relatlas_id: llm-math-gradient
title: 梯度
type: concept
projects:
  - llm_math
connect_to_project: false
demo: false
summary: 跨专题概念、公式、推导与适用条件。
tags:
  - 数学
  - 跨专题
relations:
  - target: llm-math-derivative-definition
    type: part_of
    reason: 梯度进一步展开导数的局部线性近似。
    status: confirmed
  - target: llm-math-multivariable-calculus
    type: related_to
    reason: 梯度是标量函数全微分在欧氏内积下的向量表示。
    status: confirmed
  - target: llm-math-vectors
    type: related_to
    reason: 梯度将各分量的一阶变化率组织为向量。
    status: confirmed
  - target: llm-math-inner-products-norms
    type: related_to
    reason: 方向导数等于梯度与方向的欧氏内积，最陡方向依赖范数。
    status: confirmed
  - target: llm-math-cauchy-schwarz
    type: related_to
    reason: 柯西–施瓦茨不等式证明欧氏单位方向中的最陡上升性质。
    status: confirmed
  - target: llm-math-optimization
    type: related_to
    reason: 开域内部可微无约束极值满足梯度为零，驻点不保证最优。
    status: confirmed
---

# 梯度

## 定义与一阶近似
对开集上可微的标量函数 $f:\mathbb R^d\to\mathbb R$，欧氏坐标下梯度为
$$\nabla f(x)=\left(\frac{\partial f}{\partial x_1},\ldots,\frac{\partial f}{\partial x_d}\right)^\top,\qquad f(x+h)=f(x)+\nabla f(x)^\top h+o(\|h\|).$$
它用向量表示全微分对应的线性泛函，是一元导数的多元推广。所有偏导数存在本身不足以保证可微；邻域内一阶偏导连续是一组常用充分条件。
## 方向导数与最陡方向
对单位方向 $u$，可微性给出 $D_uf(x)=\nabla f(x)^\top u$。柯西–施瓦茨不等式说明
$$D_uf(x)\le\|\nabla f(x)\|,$$
当梯度非零时，在 $u=\nabla f(x)/\|\nabla f(x)\|$ 处取等号，所以梯度给出欧氏单位方向中的最陡上升方向，负梯度给出最陡下降方向。这里方向与范数约定有关。
## 优化中的作用
可微函数在开域内部取得局部极值，必有 $\nabla f(x)=0$；这是必要条件，不是充分条件。例如 $f(x,y)=x^2-y^2$ 在原点梯度为零，但沿不同方向分别上升和下降，是鞍点。边界最值或受约束最优点不能直接套用无约束驻点条件。
