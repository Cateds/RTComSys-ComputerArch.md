---
title: STM32 CMake + OpenOCD
description: 我如果说 “是时候放弃 CubeIDE 啦！” 然后让你去学 cmake + arm-none-eabi-gcc + ninja + openocd 会不会很像精神病？不过平均 rustacean 差不多就是这样的。
# sidebar:
#   order: 2
---

简单来说：我受够 Windows Only 了。尤其是那个 MDK-ARM，到底是什么人在喜欢用 Keil uVision 啊？连个 git 集成都没有。于是之前折腾了一下走 CMake 的工作流，成效显著。

虽然这门课用的是跨平台的 STM32CubeIDE 就是了，但是 Eclipse 系的我也不喜欢，我是 VSCode 信徒。

---

简单来说，STM32CubeMX 可以生成适用于 CMake 的工程文件（似乎 CubeIDE 工程也是 cmake 类似物，没确认过），然后 CPP 主流风格的 CMake + 交叉编译器 arm-none-eabi-gcc + 构建器 ninja 或者 make + 烧录器/调试器 OpenOCD 工作流非常经典，应该是个 Agent 就会用。唯一需要手动根据板子写的 openocd.cfg 文件，首先 VSCode 插件可以自动生成，并且因为都是一样的，我还在 skill 里放了一份。

当然对于人类的话推荐用VSCode 的 CMake 扩展和 openocd-tools 生成和烧录就好了，但是现在真的还有人在古法吗？估计喜欢古法的也有自己的喜好了。

串口调试可以用 tio 或者 screen，不过这种应该是个 Agent 都会了。

> 顺带一提，如果你跟我一样疑似精神病，其实 probe-rs 也能用。
