---
title: Lec.18 图形处理器 (GPU)
description: 通用图形处理器 (GPGPU) 与 CPU 的架构差异、CUDA 编程模型、NVIDIA Fermi 微架构与存储层次，以及 SIMT 并行示例程序。
---

## 概述与架构演进

**图形处理器 (Graphics Processing Unit, GPU)** 最初专为快速三维图形渲染与视频处理而优化，如今广泛集成于工作站、笔记本电脑、平板与智能手机中。在移动与嵌入式设备中，小型 GPU 通常仅包含个位数的核心，并与若干常规 **中央处理器 (Central Processing Unit, CPU)** 核心协同工作。

### CPU 与 GPU 的基本架构差异

![CPU 与 GPU 架构对比](lec18.assets/image.png)

| 对比维度         | CPU                                            | GPU                                              |
| ---------------- | ---------------------------------------------- | ------------------------------------------------ |
| **芯片面积分配** | 控制逻辑与多级缓存占据绝大部分芯片面积         | 大量面积用于高密度算术逻辑单元 (ALU) 阵列        |
| **优化目标**     | 尽可能快地执行顺序（串行）代码，降低单线程延迟 | 通过大规模并行 **SIMD** 架构最大化数值计算吞吐量 |
| **控制逻辑**     | 复杂（乱序执行、分支预测、数据冒险检测等）     | 精简，不需要复杂的单线程控制逻辑                 |
| **缓存容量**     | 配备大容量多级片上缓存以隐藏访存延迟           | 仅需较小容量的片上缓存，依靠海量并发线程隐藏延迟 |

### GPU 架构的三个演进阶段

1. **第一阶段（20 世纪 80 年代初至 90 年代末）**：GPU 由固定、不可编程的专用图形处理流水线组成。
2. **第二阶段（21 世纪初至中期）**：逐步从固定硬件流水线演进为完全可编程的图形处理器（可编程着色器阶段）。
3. **第三阶段（2006 年起）**：NVIDIA 推出 **统一计算设备架构 (Compute Unified Device Architecture, CUDA)** 通用计算平台，使 GPU 从专用图形芯片发展为高性价比的大规模并行 SIMD 协处理器，即 **通用图形处理器 (General-Purpose GPU, GPGPU)**。

## CUDA 编程模型

CUDA 是由 NVIDIA 推出的并行计算平台与编程模型，CUDA C 基于 C/C++ 语言扩展。

### CUDA 程序的三部分结构

一个典型的 CUDA 程序通常划分为三个部分：

1. **主机端代码 (Host Code)**：在 CPU 上运行，负责初始化、内存分配与任务调度。
2. **设备端代码 (Device Code)**：在 GPU 上运行的数据并行计算部分。
3. **数据传输代码 (Host–Device Data Transfer)**：负责在主机内存与设备显存之间拷贝数据。

### 核心概念与硬件映射

- **核函数 (Kernel)**：在 GPU 上执行的数据并行函数。核函数应尽量减少或避免分支语句；分支会导致 GPU 硬件上同一束内的线程退化为串行执行（分支发散）。
- **线程 (Thread)**：核函数在 GPU 上的单个执行实例。调用核函数时，程序员通常会启动数千乃至更多线程，以充分利用 **CUDA 核心 (CUDA Core)** 并最大化加速比。
- **线程块 (Thread Block / Block)**：若干线程均匀打包构成的集合。每个线程块只被分配到 GPU 上的某一个 **流式多处理器 (Streaming Multiprocessor, SM)** 上执行。
- **网格 (Grid)**：单次核函数启动所包含的全部线程块的集合。

| CUDA 术语  | 定义                              | 对应 GPU 硬件组件           |
| ---------- | --------------------------------- | --------------------------- |
| **Kernel** | 以函数形式在 GPU 上执行的并行代码 | 无直接对应                  |
| **Thread** | 核函数在 GPU 上的单个执行实例     | CUDA 处理器核心 (CUDA Core) |
| **Block**  | 分配到特定 SM 上执行的一组线程    | 流式多处理器 (SM)           |

## NVIDIA Fermi 基准 GPU 架构

NVIDIA 历经 Tesla、Fermi、Kepler、Maxwell 等多代微架构演进，每一代在微架构上相对前代均有渐进式改进。本讲以 **Fermi** 架构作为基准示例：

- **总体规模**：共 **16 个 SM**，每个 SM 包含 **32 个 CUDA Core**，全芯片共 **512 个 CUDA Core**。

### 芯片级布局

![Fermi GPU 芯片布局](lec18.assets/image-1.png)

- **主机接口 (Host Interface)**：通过 **PCIe** 总线实现 GPU 与 CPU 之间的互联。
- **GigaThread 全局调度器 (GigaThread Global Scheduler)**：负责将线程块分发至各个 SM 的线程束调度器。
- **L2 缓存**：位于芯片中央，为全部 16 个 SM 共享（Fermi 中为 768 KB）。
- **SM 阵列**：16 个 SM 上下对称排布（上方 8 个、下方 8 个）。
- **DRAM 接口**：共 6 个 64-bit 显存 I/O 接口，合计 **384-bit** 显存位宽。

### 流式多处理器 (SM) 内部结构

![Streaming Multiprocessor 架构详图](lec18.assets/image-2.png)

每个 SM 内部集成以下核心部件：

- **指令缓存 (Instruction Cache)** 与 **双线程束调度器 / 分派单元 (Dual Warp Scheduler & Dispatch Unit)**
- **寄存器文件 (Register File)**：$32\text{K} \times 32\text{-bit}$（即 128 KB）
- **32 个 CUDA 核心 (CUDA Cores)**
- **16 个加载/存储单元 (Load/Store Units, Ld/St)**
- **4 个特殊函数单元 (Special Function Units, SFU)**
- **互连网络 (Interconnect Network)**、**64 KB 共享内存 / L1 缓存** 与 **统一缓存 (Uniform Cache)**

#### 双线程束调度器 (Dual Warp Scheduler)

- GigaThread 全局调度器将线程块分发到各个 SM 后，SM 内的双线程束调度器会将每个线程块进一步拆分为 **线程束 (Warp)**，每个 Warp 固定包含 **32 个线程**。
- 编程时，线程块大小应大于单个 SM 内的 CUDA 核心总数（32），同时不超过硬件允许的单块最大线程数，以便调度器有足够多的活跃 Warp 来隐藏流水线与访存延迟。

#### CUDA 核心 (CUDA Cores)

![CUDA Core 内部结构](lec18.assets/image-3.png)

每个 SM 配备 32 个专用 CUDA 核心，核心内部包含分派端口 (Dispatch Port)、操作数收集器 (Operand Collector)、**整数流水线 (INT Unit)**、**浮点流水线 (FP Unit)** 与结果队列 (Result Queue)：

- 每个时钟周期内，单个核心只能使用 INT 或 FP 两条数据通路中的一条。
- **INT 单元**：支持 32-bit、64-bit 及扩展精度的整数算术与逻辑/位运算。
- **FP 单元**：单个核心可执行单精度浮点运算；双精度浮点运算需要联合使用两个 CUDA 核心，因此双精度浮点线程的执行耗时约为单精度的两倍。

#### 特殊函数单元 (SFU) 与加载/存储单元 (Ld/St)

- **特殊函数单元 (Special Function Unit, SFU)**：可在单时钟周期内完成正弦、余弦、倒数、平方根等超越函数运算。由于每个 SM 仅有 **4 个 SFU**，而一个 Warp 包含 **32 个并行线程**，执行一条需要 SFU 的 Warp 指令共需 $32 / 4 = 8$ 个时钟周期。
- **加载/存储单元 (Load/Store Unit)**：每个 SM 包含 **16 个 Ld/St 单元**，每个单元每时钟周期可为单个线程计算读/写缓存或 DRAM 所需的源地址与目的地址。

## GPU 存储层次与编程要点

每个 SM 拥有专用的片上寄存器文件与共享内存/L1 缓存模块。在 CUDA Compute Capability 2.x（Fermi）中，尽管每个 SM 拥有 $32\text{K} \times 32\text{-bit}$ 寄存器，受限于每个 SM 的最大活跃 Warp 数与寄存器总量，**每个线程最多可分配 $64 \times 32\text{-bit}$ 寄存器**。

![Fermi 片上与片外存储层次结构](lec18.assets/image-4.png)

如图所示，每个 SM 内部的 64 KB 片上存储可按需划分为 $x\text{ KB}$ 共享内存与 $(64 - x)\text{ KB}$ L1 数据缓存，并配有独立的 64 KB L1 指令缓存；16 个 SM 共享 768 KB 片上 L2 缓存，其下连接片外 DRAM。

### CUDA 存储器类型对比

| 存储器类型              | 相对访问速度与位置                                              | 访问权限 | 作用域 (Scope)       | 数据生命周期     |
| ----------------------- | --------------------------------------------------------------- | -------- | -------------------- | ---------------- |
| **寄存器 (Registers)**  | 最快，片上 (On-chip)                                            | R/W      | 单个线程             | 线程生命周期     |
| **共享内存 (Shared)**   | 很快，片上 (On-chip)                                            | R/W      | 同一线程块内所有线程 | 线程块生命周期   |
| **局部内存 (Local)**    | 比共享内存/寄存器慢 $100\times \sim 150\times$，片外 (Off-chip) | R/W      | 单个线程             | 线程生命周期     |
| **全局内存 (Global)**   | 比共享内存/寄存器慢 $100\times \sim 150\times$，片外 (Off-chip) | R/W      | 所有线程与主机       | 应用程序生命周期 |
| **常量内存 (Constant)** | 比共享内存/寄存器慢 $100\times \sim 150\times$，片外 (Off-chip) | R        | 所有线程与主机       | 应用程序生命周期 |
| **纹理内存 (Texture)**  | 比共享内存/寄存器慢 $100\times \sim 150\times$，片外 (Off-chip) | R        | 所有线程与主机       | 应用程序生命周期 |

### 面向存储层次的编程原则

- 分配给 CUDA 核心的每个线程拥有独立的寄存器集，**任何线程都无法直接访问其他线程的寄存器**（即使处于同一个 SM 内）。
- 同一 SM 内的线程之间若需通过数据共享进行协作，**唯一的片上途径是共享内存 (Shared Memory)**——通常由程序员显式指定某些线程将数据写入共享内存的特定位置，供同块内其他线程读取。

## CUDA 示例程序：向量加法

![顺序执行与 SIMT 并行向量加法对比](lec18.assets/image-5.png)

> 图中右侧 SIMT 示意图最后一行应为 `A[3] + B[3] = C[3]`。

在经典串行模型中，向量加法逐元素顺序执行；而在 GPU 的 **单指令多线程 (Single Instruction, Multiple Threads, SIMT)** 模型下，每个线程负责计算单个元素 $C[\text{tid}] = A[\text{tid}] + B[\text{tid}]$。

### 设备端核函数 (Device)

```cpp
__global__ void vectorAdd(int* a, int* b, int* c, int n) {
    // 计算当前线程的全局索引
    int tid = (blockIdx.x * blockDim.x) + threadIdx.x;
    // 边界保护，防止总线程数超过向量长度
    if (tid < n) {
        c[tid] = a[tid] + b[tid];
    }
}
```

### 主机端分配、数据传输与核函数启动 (Host & Transfer)

```cpp
int main() {
    int n = 1 << 16;                // 向量长度 65536
    size_t bytes = sizeof(int) * n;

    // 1. 主机端分配内存并初始化输入向量
    int *h_a = (int*)malloc(bytes);
    int *h_b = (int*)malloc(bytes);
    int *h_c = (int*)malloc(bytes);
    matrix_init(h_a, n);
    matrix_init(h_b, n);

    // 2. 设备端分配显存，并将输入数据从主机拷贝至设备
    int *d_a, *d_b, *d_c;
    cudaMalloc(&d_a, bytes);
    cudaMalloc(&d_b, bytes);
    cudaMalloc(&d_c, bytes);
    cudaMemcpy(d_a, h_a, bytes, cudaMemcpyHostToDevice);
    cudaMemcpy(d_b, h_b, bytes, cudaMemcpyHostToDevice);

    // 3. 配置线程块与网格尺寸并启动核函数
    int NUM_THREADS = 256;
    int NUM_BLOCKS = (int)ceil((float)n / NUM_THREADS);
    vectorAdd<<<NUM_BLOCKS, NUM_THREADS>>>(d_a, d_b, d_c, n);

    // 4. 将计算结果从设备拷回主机
    cudaMemcpy(h_c, d_c, bytes, cudaMemcpyDeviceToHost);
}
```

> 很意义不明。我是指，期末又不会考怎么写 CUDA
>
> 应该不会考吧？

## 何时使用 GPU 作为协处理器

当应用程序满足以下特征时，适合引入 GPU 作为协处理器加速：

- 程序包含高度可并行化的计算段落，能够复制为数千个 **轻量级线程 (Lightweight Threads)** 并发处理大规模数据集；
- 每个轻量级线程对应一段相对精简、几乎不包含复杂分支控制的代码片段，从而避免分支发散并最大化硬件利用率。
