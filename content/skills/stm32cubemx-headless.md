---
title: STM32CubeMX Headless
description: 虽然说是 headless，但是跑脚本的过程中其实 GUI 还是会冒出来……很微妙呢，headless 环境真的能用吗？
# sidebar:
#   order: 3
---

STM32CubeMX 的 headless 模式实际上是有正式记载在 [官方文档](https://dev.st.com/stm32cube-docs/stm32cubemx/6.18.1/en/docs/markup/CubeMX_CLI.html) 里的，里面介绍了 `Interactive`, `Script` 和 `Quiet script` 三种模式。官方文档里还提到了一些参数的使用方法。对外实际上只有引脚参数配置之类的是稳定 api，好在我们其实也只用得到那些。

这个模式可以让 Agent 不用 Computer Use，仅仅通过命令行接口就能操作 Cube MX 生成代码和修改项目，太好了，终于不用手动忍受了，对吧。

唯一的缺点是似乎跑 script 的时候 GUI 会顺带弹出来然后又自己消失，不过感觉影响不大。

> 不过到 STM32CubeMX2 开始就分成了 electron 架构的 desktop 和 cube cli 了，正式对外发布了。不过按照你格的情况倒闭都不一定用上 STM32C5 吧，当不存在就行了。
