---
title: Lec.18 通用图形处理器
description: General-Purpose Graphic Processing Units
---

## GPU 概述与架构演进

**图形处理器 (Graphics Processing Unit, GPU)** 最初专为快速三维图形渲染与视频处理而优化，如今几乎存在于所有工作站、笔记本电脑、平板电脑和智能手机中。最小的 GPU 常见于平板、智能手机等嵌入式系统，通常只包含个位数核心，并与若干常规 **中央处理器 (Central Processing Unit, CPU)** 核心组合使用。

### CPU 与 GPU 的基本架构差异

CPU 和 GPU 在芯片面积分配和设计取向上存在本质差异：CPU 的绝大部分芯片面积用于控制逻辑和多级缓存，以尽可能快地执行顺序（串行）代码；GPU 则采用大规模并行的 **SIMD** 架构，将大量晶体管投入算术逻辑单元阵列，主要用于高吞吐量的数学计算。GPU 不需要 CPU 那样复杂的单线程控制逻辑（如乱序执行、分支预测、数据冒险检测等），也不需要大容量片上缓存。

![basic differences between CPU and GPU architectures](lec18.assets/image.png)

### GPU 架构的三个阶段

GPU 架构的演进大致经历了三个阶段：

- **第一阶段（20 世纪 80 年代初至 90 年代末）**：GPU 由固定、不可编程的专用图形处理阶段组成。
- **第二阶段（21 世纪初至中期）**：通过迭代改进，将第一阶段的固定专用硬件流水线演进为完全可编程的图形处理器。
- **第三阶段（2006 年起）**：NVIDIA 推出 **统一计算设备架构 (Compute Unified Device Architecture, CUDA)**，使 GPU 发展为经济高效的高度并行化 SIMD 协处理器，即 **通用图形处理器 (General-Purpose GPU, GPGPU)**。

## CUDA 编程模型

CUDA 是由 NVIDIA 创建并运行于其 GPU 上的并行计算平台和编程模型，CUDA C 是一种基于 C/C++ 的编程语言。

一个 CUDA 程序通常分为三个部分：

- 在 **主机 (Host, CPU)** 上运行的代码；
- 在 **设备 (Device, GPU)** 上运行的代码；
- 负责在主机与设备之间传输数据的代码。

在 GPU 上运行的数据并行代码称为 **核函数 (Kernel)**，核函数在 GPU 上的单个执行实例称为 **线程 (Thread)**。核函数通常只包含极少甚至不包含分支语句，因为核函数中的分支会导致 GPU 硬件上的线程退化为串行执行。

调用核函数时，由程序员指定启动的线程总数；为了充分利用 **CUDA 核心 (CUDA Core)** 并最大化加速比，线程总数通常在数千个以上。线程均匀打包成 **线程块 (Thread Block / Block)**，单次核函数启动包含的所有线程块合称为 **网格 (Grid)**。每个线程块只被分配给某一个 **流式多处理器 (Streaming Multiprocessor, SM)** 执行。

| CUDA 术语 | 定义                              | 对应 GPU 硬件组件 |
| :-------- | :-------------------------------- | :---------------- |
| Kernel    | 以函数形式在 GPU 上执行的并行代码 | 无直接对应        |
| Thread    | 核函数在 GPU 上的单个执行实例     | CUDA 处理器核心   |
| Block     | 分配给特定 SM 执行的一组线程      | 流式多处理器 (SM) |

## 基准 GPU 架构：NVIDIA Fermi

NVIDIA 历经 Tesla、Fermi、Kepler、Maxwell 等多代 GPU 微架构演进，每一代相对于前代在微架构上都有不同程度的改进。以 **Fermi** 架构为例，全芯片共有 16 个 SM，每个 SM 包含 32 个 CUDA 核心，总计 512 个 CUDA 核心。

### 芯片布局

Fermi 芯片的整体布局由主机接口、全局调度器、SM 阵列、中央 L2 缓存以及显存接口构成：

- **主机接口 (Host Interface)** 通过 PCIe 总线连接 GPU 与 CPU。
- **GigaThread 全局调度器** 负责将线程块分发至各个 SM 的线程束调度器。
- 16 个 SM 分为上下两排（上方 8 个、下方 8 个），L2 缓存位于芯片中央，为全部 SM 共享。
- 芯片两侧共有 6 个 64 位 DRAM I/O 接口，合并构成 384 位宽的显存接口。

![chip layout of Fermi GPU architecture](lec18.assets/image-1.png)

### 流式多处理器结构

每个 SM 内部集成指令缓存、双线程束调度器与分派单元、$32\text{K} \times 32\text{-bit}$ 寄存器文件、32 个 CUDA 处理器核心、16 个加载/存储单元 (Ld/St)、4 个特殊函数单元 (SFU)、互连网络、64 KB 共享内存/L1 缓存以及统一缓存。

![streaming multiprocessor architecture details](lec18.assets/image-2.png)

#### 双线程束调度器

GigaThread 全局调度器将线程块分发给各个 SM 后，SM 内的 **双线程束调度器 (Dual Warp Scheduler)** 会将正在处理的每个线程块拆分为若干 **线程束 (Warp)**，每个 Warp 包含 32 个线程。

编程时，线程块大小应当大于单个 SM 内的 CUDA 核心总数（32），同时不超过硬件允许的单块最大线程数，以便 SM 有足够的活跃线程束隐藏执行和访存延迟。

#### CUDA 核心

Fermi 中每个 SM 配备 32 个专用 CUDA 核心，核心内部包含分派端口、操作数收集器、整数 (INT) 流水线、浮点 (FP) 流水线与结果队列：

- 在单个时钟周期内，整数流水线和浮点流水线两条数据通路只能使用其中一条。
- 整数单元支持 32 位、64 位及扩展精度的整数算术与逻辑/位运算。
- 浮点单元单核心可执行单精度浮点运算；双精度浮点运算需要两个 CUDA 核心协同完成，因此双精度浮点线程的执行时间约为单精度浮点线程的两倍。

![CUDA core architecture](lec18.assets/image-3.png)

#### 特殊函数单元与加载/存储单元

- **特殊函数单元 (Special Function Unit, SFU)** 在单个时钟周期内执行正弦、余弦、倒数、平方根等超越运算。由于每个 SM 只有 4 个 SFU，而一个 Warp 包含 32 个并行线程，因此执行一条需要 SFU 的 Warp 指令需要 $32 / 4 = 8$ 个时钟周期。
- **加载/存储单元 (Load/Store Unit)**：每个 SM 包含 16 个加载/存储单元，每个单元每时钟周期可为一个线程计算读写缓存或 DRAM 所需的源地址和目的地址。

### 寄存器、共享内存与 L1 缓存

每个 SM 拥有专用的片上寄存器文件和共享内存/L1 缓存块。Fermi 架构每 SM 提供 $32\text{K} \times 32\text{-bit}$（128 KB）寄存器文件；受限于每 SM 最大活跃 Warp 数与总寄存器数，在 CUDA Compute Capability 2.x 中，每个线程最多可分配 $64 \times 32\text{-bit}$ 寄存器。

在片上存储组织上，每个 SM 的 64 KB 片上存储可配置为 $x\text{ KB}$ 共享内存与 $(64 - x)\text{ KB}$ L1 数据缓存，并配有独立的 64 KB L1 指令缓存；全部 16 个 SM 共享 768 KB 的片上 L2 缓存，其下连接片外 DRAM。

![Fermi memory hierarchy](lec18.assets/image-4.png)

CUDA 提供的六种存储器类型在访问速度、权限、作用域和数据生命周期上各有不同：

| 存储器类型 | 相对访问速度与位置                                    | 访问权限 | 作用域           | 数据生命周期 |
| :--------- | :---------------------------------------------------- | :------- | :--------------- | :----------- |
| Registers  | 最快，片上 (On-chip)                                  | R/W      | 单个线程         | 线程         |
| Shared     | 快，片上 (On-chip)                                    | R/W      | 同一块内所有线程 | 线程块       |
| Local      | 比共享内存和寄存器慢 $100\times \sim 150\times$，片外 | R/W      | 单个线程         | 线程         |
| Global     | 比共享内存和寄存器慢 $100\times \sim 150\times$，片外 | R/W      | 所有线程与主机   | 应用程序     |
| Constant   | 比共享内存和寄存器慢 $100\times \sim 150\times$，片外 | R        | 所有线程与主机   | 应用程序     |
| Texture    | 比共享内存和寄存器慢 $100\times \sim 150\times$，片外 | R        | 所有线程与主机   | 应用程序     |

理解并针对存储器类型编程至关重要：分配到 CUDA 核心的每个线程都拥有自己独立的寄存器集，一个线程无法访问另一个线程的寄存器（即便它们位于同一个 SM 内）。同一 SM 内的线程之间若需共享数据进行协作，唯一途径是通过共享内存——通常由程序员显式安排特定线程将数据写入共享内存的指定位置。

## CUDA 示例程序：向量加法

经典串行执行模型按顺序逐个计算向量的每个分量；而在 GPU 的 **单指令多线程 (Single Instruction, Multiple Threads, SIMT)** 模型下，多个线程并行执行同一条加法指令，每个线程负责计算单个元素 $C[\text{tid}] = A[\text{tid}] + B[\text{tid}]$。

![sequential vs SIMT parallel vector addition](lec18.assets/image-5.png)

> 图中右侧 SIMT 示意图最后一行应为 `A[3]`、`B[3]` 对应 `C[3]`。

下面的 CUDA C 向量加法程序完整体现了主机端代码、设备端核函数以及主机–设备数据传输三部分结构：

```cpp
#include <cuda_runtime.h>
#include <device_launch_parameters.h>
#include <stdlib.h>
#include <stdio.h>
#include <math.h>
#include <assert.h>

// 设备端核函数：每个线程计算一个元素的加法
__global__ void vectorAdd(int* a, int* b, int* c, int n) {
    int tid = (blockIdx.x * blockDim.x) + threadIdx.x;
    if (tid < n) {
        c[tid] = a[tid] + b[tid];
    }
}

// 主机端辅助函数：将长度为 n 的向量初始化为 0~99 的随机整数
void matrix_init(int* a, int n) {
    for (int i = 0; i < n; i++) {
        a[i] = rand() % 100;
    }
}

int main() {
    int n = 1 << 16; // 65536 个元素
    int *h_a, *h_b, *h_c;
    int *d_a, *d_b, *d_c;
    size_t bytes = sizeof(int) * n;

    // 主机端分配内存并初始化输入向量
    h_a = (int*)malloc(bytes);
    h_b = (int*)malloc(bytes);
    h_c = (int*)malloc(bytes);
    matrix_init(h_a, n);
    matrix_init(h_b, n);

    // 设备端分配显存并将数据从主机拷贝到设备
    cudaMalloc(&d_a, bytes);
    cudaMalloc(&d_b, bytes);
    cudaMalloc(&d_c, bytes);
    cudaMemcpy(d_a, h_a, bytes, cudaMemcpyHostToDevice);
    cudaMemcpy(d_b, h_b, bytes, cudaMemcpyHostToDevice);

    // 配置线程块大小与网格大小，启动核函数
    int NUM_THREADS = 256;
    int NUM_BLOCKS = (int)ceil((float)n / NUM_THREADS);
    vectorAdd<<<NUM_BLOCKS, NUM_THREADS>>>(d_a, d_b, d_c, n);

    // 将结果从设备拷回主机
    cudaMemcpy(h_c, d_c, bytes, cudaMemcpyDeviceToHost);
}
```

## 何时使用 GPU 作为协处理器

当程序包含高度可并行化的代码段，并且能够复制为数千个 **轻量级线程 (Lightweight Thread)** 在大数据集上并发运算时，适合使用 GPU 作为协处理器。这里的轻量级线程指一段规模相对较小、高度可并行化、且没有或几乎没有分支控制的代码片段的执行实例。
