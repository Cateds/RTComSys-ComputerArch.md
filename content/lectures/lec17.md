---
title: Lec.17 多核计算机
description: Multicore Computers
---

## 多核架构演进与性能规律

### 从 ILP 到多核

**多核处理器 (Multicore Processor)**（又称片上多处理器 Chip Multiprocessor）在单片硅片（Die）上集成两个或更多独立处理器核心。每个核心通常包含完整的寄存器、ALU、流水线与控制单元以及私有 L1 指令/数据缓存；芯片上通常还集成 L2 缓存甚至 L3 缓存。高度集成的 **片上系统 (System on Chip, SoC)** 还会进一步整合内存控制器与外设控制器。

为在每个时钟周期完成更多工作，处理器组织架构沿着挖掘指令级并行 (ILP) 的路径依次演进：

1. **流水线 (Pipelining)**
2. **超标量 (Superscalar)**
3. **同时多线程 (Simultaneous Multithreading, SMT)**：多个线程共享同一核心的流水线与执行单元资源。
4. **多核 (Multicore)**：在片上复制多个超标量或 SMT 核心。

![alternative chip organizations](lec17.assets/image.png)

### 功耗墙与 Pollack 法则

晶体管特征尺寸持续缩小带来了急剧上升的逻辑与存储功耗密度；与此同时，单核复杂度提升面临 **Pollack 法则 (Pollack's Rule)** 的收益递减制约：处理器性能提升大致与核心复杂度（逻辑规模）增幅的平方根成正比——例如将单核逻辑规模翻倍，往往只能换来约 40% 的性能提升。

![power density vs feature size](lec17.assets/image-1.png)

因此，仅靠超标量与 SMT 难以继续推高单核性能；转向多核架构有望在功耗可控的前提下获得接近线性的吞吐提升，前提是软件针对并行处理进行了优化。

### Amdahl 定律与多核加速比

假设程序中可并行部分的比例为 $f$，必须串行执行部分的比例为 $1 - f$，则使用 $N$ 个并行处理器所能达到的最大理论加速比由 **Amdahl 定律 (Amdahl's Law)** 给出：

$$
\text{Speedup} = \frac{1}{(1 - f) + \frac{f}{N}}
$$

![Amdahl's law speedup curves](lec17.assets/image-2.png)

例如，若程序仅有 $10\%$ 的代码固有串行（$f = 0.9$），在 $N = 8$ 核处理器上运行时的最大加速比为：

$$
\text{Speedup} = \frac{1}{0.1 + \frac{0.9}{8}} = 4.70
$$

在实际系统中，多核软件还会引入线程通信、任务分发、缓存一致性以及操作系统协调等额外开销。随着核心数增加，这些开销会导致实际加速比在达到峰值后反而出现下降：

![speedup with overheads](lec17.assets/image-3.png)

尽管如此，通过着力压缩串行比例，多类工作负载已在多核硬件上展现出接近理想的扩展性，包括数据库管理系统、多线程原生应用（线程级并行）、多进程应用（进程级并行）、Java 应用以及多实例应用（应用级并行）：

![scaling of database workloads](lec17.assets/image-4.png)

## 多核组织方式

顶层设计多核芯片时，核心变量包括：片上核心数量、缓存层数、缓存共享方式、是否启用 SMT 以及核心类型（同构或异构）。按缓存层次与共享方式，常见的同构多核组织有四种：

- **私有 L1 缓存 (Dedicated L1 Cache)**：各核心独享 L1-I / L1-D，片外共享 L2 与主存，如 ARM11 MPCore。

![dedicated L1 cache multicore](lec17.assets/image-5.png)

- **私有 L2 缓存 (Dedicated L2 Cache)**：各核心均拥有私有的 L1 与 L2 缓存，直接通过互连访问主存，如 AMD Opteron。

![dedicated L2 cache multicore](lec17.assets/image-6.png)

- **共享 L2 缓存 (Shared L2 Cache)**：各核心拥有私有 L1，片上共享统一 L2 缓存，如 Intel Core Duo。

![shared L2 cache multicore](lec17.assets/image-7.png)

- **共享 L3 缓存 (Shared L3 Cache)**：各核心拥有私有 L1 与 L2，片上共享大容量 L3 缓存，如 Intel Xeon E5-2600。

![shared L3 cache multicore](lec17.assets/image-8.png)

## 异构多核架构

**异构多核 (Heterogeneous Multicore)** 指在同一芯片上集成多种不同类型的计算核心，以匹配不同任务的架构特征：

- **标量处理 (CPU)**：擅长复杂控制逻辑、决策与顺序执行。
- **向量处理 (GPU / DSP)**：支持数千级并行线程，擅长高吞吐的向量/矩阵运算、卷积及图像视频处理。
- **自适应硬件 (FPGA)**：提供灵活并行计算、低延迟定制流水线、快速片上存储及可编程 I/O，擅长延迟敏感任务、传感器融合与不规则数据处理。

![types of compute architecture](lec17.assets/image-9.png)

典型异构多核芯片通过 **片上互连网络 (On-Chip Interconnection Network)** 将 CPU、GPU、FPGA、末级缓存和 DRAM 控制器集成在同一片上：

![heterogeneous multicore chip elements](lec17.assets/image-10.png)

### 异构系统架构 (HSA)

为解决 CPU、GPU 与 FPGA 混合编程中的协同与一致性难题，**异构系统架构 (Heterogeneous System Architecture, HSA)** 提出了以下关键特性：

- CPU 与 GPU 共享完整的统一虚拟内存空间，虚存系统按需将页面调入物理主存。
- 采用一致性内存策略，确保 CPU 与 GPU 缓存始终看到一致的最新数据视图。
- 提供统一编程接口，使开发者能够在同一程序中协同发挥 CPU 的串行能力、GPU 的大规模并行能力以及 FPGA 的专用硬件加速能力。

工业界典型代表包括：NVIDIA 的 CPU–GPU 异构 SoC（如集成多组 Cortex-A78、GPU、DLA 与视频编解码引擎）、Texas Instruments 的 CPU–DSP 异构 SoC（Cortex-A15 与多核 DSP 协同），以及 AMD Xilinx 的 Zynq / Zynq UltraScale+ MPSoC / RFSoC / Versal 自适应 SoC 平台（结合 Arm 处理器系统、可编程逻辑、DSP/AI 引擎及高速外设）。

## 硬件可编程性：FPGA

**现场可编程门阵列 (Field-Programmable Gate Array, FPGA)** 是基于可配置逻辑块矩阵与可编程互连构成的半导体器件，能够灵活实现任意可综合数字逻辑、任意内部互连以及多种引脚 I/O 标准，非常适合数字系统原型验证、小批量/短周期专用芯片实现及硬件架构研究。

FPGA 实现计算与存储依赖三类核心构建块：

- **查找表与逻辑片 (LUT & Slice)**：现代 FPGA 常见 6 输入 LUT（由两个 32×1 位存储块构成），通过存储真值表可实现任意 1 个 6 输入逻辑函数或 2 个 5 输入逻辑函数（输入接地址线、输出由数据线读出）；每个 Slice 内集成多个 LUT、宽功能多路复用器（可组合实现 7 输入及以上逻辑）及可选触发器输出。

![FPGA slice and LUT](lec17.assets/image-11.png)

- **高速 DSP 模块 (DSP Block)**：专用于数字信号处理，硬件内置预加器 (Pre-adder) 与乘累加 (MAC) 流水线，高效映射滤波器等算术结构。

![FPGA DSP block MAC with pre-adder](lec17.assets/image-12.png)

- **块 RAM (Block RAM, BRAM)**：片上专用存储模块，支持 **单端口 RAM (Single Port RAM)**、**真双端口 RAM (True Dual Port RAM)** 与 **简单双端口 RAM (Simple Dual Port RAM)** 等配置。
