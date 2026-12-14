---
title: Lec.14 处理器结构与功能
description: Processor Structure and Function
---

> 这是什么，我在看数电吗？

## 处理器组织

处理器执行指令必须完成五项基本任务：

- **取指 (Fetch Instruction)**：从存储器（寄存器、缓存或主存）读取指令。
- **译码 (Interpret Instruction)**：解析指令以确定需要执行的操作。
- **取数据 (Fetch Data)**：按指令需要从内存或 I/O 模块读取数据。
- **处理数据 (Process Data)**：对数据执行算术或逻辑运算。
- **写数据 (Write Data)**：将执行结果写回内存或 I/O 模块。

从外部看，处理器由 **算术逻辑单元 (Arithmetic and Logic Unit, ALU)**、**寄存器 (Registers)** 和 **控制单元 (Control Unit)** 组成，并通过控制总线、数据总线和地址总线接入系统总线：

![simplified view of a processor](lec14.assets/image.png)

进一步展开 CPU 内部结构，ALU 内部包含算术与布尔逻辑电路、移位器、补码器及状态标志，寄存器组与 ALU 通过 **内部 CPU 总线 (Internal CPU Bus)** 互连，控制单元则沿控制通路协调各部件工作：

![internal structure of the CPU](lec14.assets/image-1.png)

## 寄存器组织

处理器内部的寄存器位于存储层次结构的最高层（高于缓存和主存），主要承担两类角色：**用户可见寄存器 (User-Visible Registers)** 与 **控制和状态寄存器 (Control and Status Registers)**。

### 用户可见寄存器

**用户可见寄存器 (User-Visible Registers)** 可由机器语言或汇编语言直接引用，用于减少对主存的访问，通常分为四类：

- **通用寄存器 (General-Purpose Registers)**：可由程序员灵活分配用于多种用途。
- **数据寄存器 (Data Registers)**：仅用于存放数据，不能参与操作数地址计算。
- **地址寄存器 (Address Registers)**：既可较通用地使用，也可专用于特定寻址方式，例如段指针、索引寄存器和栈指针。
- **条件码 (Condition Codes / Flags)**：至少部分对用户可见，由处理器硬件根据运算结果自动置位。

采用条件码的权衡如下：

- **优点**：减少显式 `COMPARE` 和 `TEST` 指令的数量；简化条件分支等指令；子程序调用时可随其他寄存器一同压栈保存。
- **缺点**：增加硬件与软件复杂度；需要额外的硬件连线；在流水线实现中需要专门的同步机制以避免冲突。

### 控制和状态寄存器

**控制和状态寄存器 (Control and Status Registers)** 供控制单元控制处理器运行，以及供特权操作系统程序控制程序执行。其中有四个寄存器对指令执行至关重要：

- **程序计数器 (Program Counter, PC)**：存放下一条待取指令的地址。
- **指令寄存器 (Instruction Register, IR)**：存放最近取出的指令。
- **内存地址寄存器 (Memory Address Register, MAR)**：存放待访问的内存地址。
- **内存缓冲寄存器 (Memory Buffer Register, MBR)**：存放准备写入内存或刚从内存读出的数据字。

多数处理器还包含 **程序状态字 (Program Status Word, PSW)**，用于保存条件码及其他状态信息，常见标志位包括：

- **符号位 (Sign)**：记录上一次算术运算结果的符号位。
- **零标志 (Zero)**：结果为 0 时置位。
- **进位标志 (Carry)**：加法产生高位进位或减法产生高位借位时置位。
- **相等标志 (Equal)**：逻辑比较结果为相等时置位。
- **溢出标志 (Overflow)**：指示有符号算术溢出。
- **中断使能/禁用 (Interrupt Enable/Disable)**：控制是否允许响应中断。
- **管态/用户态 (Supervisor)**：指示处理器当前处于管态还是用户态；某些特权指令和内存区域仅在管态下允许访问。

### 典型微处理器寄存器组织

- **MC68000**：将 32 位寄存器划分为 8 个数据寄存器 (`D0–D7`，既用于数据运算也可用作索引寄存器) 与 9 个地址寄存器 (`A0–A6` 及两个 `A7` 栈指针)，按操作码支持 8、16 和 32 位数据操作。

![MC68000 register organization](lec14.assets/image-2.png)

- **Intel 8086**：包含 14 个 16 位寄存器，分为四组：通用寄存器（`AX/BX/CX/DX`，可按字节或 16 位寻址）、指针与索引寄存器（`SP/BP/SI/DI`）、段寄存器（`CS/DS/SS/ES`，同一时刻支持四个段）以及标志寄存器与指令指针。

![Intel 8086 register organization](lec14.assets/image-3.png)

- **Intel 80386 – Pentium 4**：作为 8086 的 32 位扩展，为了保持对旧程序的向上兼容，将原有 16 位寄存器直接嵌入 32 位通用寄存器（`EAX–EDI`）的低半部，但也因此限制了 32 位架构在寄存器设计上的自由度。

![Intel 80386 to Pentium 4 register organization](lec14.assets/image-4.png)

## 指令周期与数据流

完整的指令周期包含四个子周期：**取指 (Fetch)**、**间接 (Indirect)**（采用间接寻址时需额外访存获取有效地址）、**执行 (Execute)** 和 **中断 (Interrupt)**（若中断使能且有中断到达，保存现场并转入中断服务）。加入间接寻址和中断检查后的状态图如下：

![instruction cycle state diagram](lec14.assets/image-5.png)

### 取指周期数据流

1. 控制单元将 `PC` 中的下一条指令地址送入 `MAR`，经地址总线送上主存。
2. 控制单元通过控制总线发出读信号，主存将指令经数据总线送回 `MBR`。
3. 指令从 `MBR` 传送到 `IR`，同时控制单元递增 `PC` 指向下一条指令。

![data flow fetch cycle](lec14.assets/image-6.png)

### 间接周期数据流

若指令采用间接寻址，将 `MBR` 中的地址字段送回 `MAR` 并再次发起内存读操作，主存返回的真实操作数地址覆盖存入 `MBR` 供执行阶段使用。

![data flow indirect cycle](lec14.assets/image-7.png)

### 中断周期数据流

检测到中断时，`PC` 当前值（返回地址）送入 `MBR`，控制单元将栈指针或保存位置地址装入 `MAR` 并向内存发出写命令将返回地址写入内存，同时将中断服务例程入口地址装入 `PC`。

![data flow interrupt cycle](lec14.assets/image-8.png)

## 指令流水线

### 流水线策略

**指令流水线 (Instruction Pipelining)** 类似工厂装配线，允许在上一条指令尚未完成时便开始处理后续指令，使多条指令处于不同的执行阶段并重叠运行。

最简单的两级流水线将指令处理拆分为 **取指 (Fetch)** 和 **执行 (Execute)** 两级：利用执行阶段不访问主存的空隙预先读取并缓冲下一条指令，称为 **指令预取 (Instruction Prefetch)** 或取指重叠。

![two-stage instruction pipeline](lec14.assets/image-9.png)

为获得更高加速比，可将指令执行进一步细分为六个阶段：

1. **取指 (Fetch Instruction, FI)**：将下一条预期指令读入缓冲区。
2. **指令译码 (Decode Instruction, DI)**：解析操作码和操作数说明符。
3. **计算操作数地址 (Calculate Operands, CO)**：计算各源操作数的有效地址（如偏移、寄存器间接或间接寻址）。
4. **取操作数 (Fetch Operands, FO)**：从内存读取操作数（位于寄存器中的操作数无需访存）。
5. **执行指令 (Execute Instruction, EI)**：执行指定运算并将结果写入目标寄存器或准备写回。
6. **写操作数 (Write Operand, WO)**：将结果存回内存。

假设六个阶段耗时相等，采用六级流水线可将执行 9 条指令的时间从串行的 54 个时间单位缩短到 14 个时间单位：

![timing diagram for six-stage pipeline](lec14.assets/image-10.png)

但实际性能提升会受到多方面因素制约：各阶段耗时不等会引入等待；**条件分支 (Conditional Branch)** 可能使已经预取进入流水线的多条后续指令作废；**中断 (Interrupt)** 同样具有不可预测性。

例如，假设指令 3 是一条跳转到指令 15 的条件分支，在指令 3 执行完毕前无法确定跳转目标，结果导致指令 4 至 7 被冲刷作废，时间单位 8 至 12 期间没有任何指令完成，形成 **分支惩罚 (Branch Penalty)**：

![effect of conditional branch on pipeline](lec14.assets/image-11.png)

按时间纵向展开流水线各阶段的状态，可以更直观地对比无分支与存在条件分支时的流水线冲刷过程：

![alternative pipeline view with and without branch](lec14.assets/image-12.png)

在硬件控制逻辑上，六级流水线需要在 `CO` 后处理无条件分支、在 `WO` 后检查条件分支或中断，一旦发生跳转或中断便更新 `PC` 并清空流水线：

![six-stage pipeline logic with branches and interrupts](lec14.assets/image-13.png)

### 流水线冒险

当流水线或其部分阶段因条件不满足而必须停顿等待时，称为 **流水线冒险 (Pipeline Hazard)**，产生的停顿周期也称 **流水线气泡 (Pipeline Bubble)**。冒险分为三类：资源冒险、数据冒险和控制冒险。

#### 资源冒险

**资源冒险 (Resource Hazard)**（又称 **结构冒险 (Structural Hazard)**）发生在两条或多条已在流水线中的指令同时竞争同一硬件资源（如单端口内存、缓存或功能单元）时，迫使部分阶段退化为串行执行。下图展示了 `I1` 的源操作数在内存中导致与 `I3` 取指争用内存从而插入空闲周期的例子：

![example of resource hazard](lec14.assets/image-14.png)

#### 数据冒险

**数据冒险 (Data Hazard)** 发生在相邻指令访问同一寄存器或内存单元产生顺序冲突时。下图展示 `SUB ECX, EAX` 必须等待 `ADD EAX, EBX` 写回 `EAX` 后才能读取操作数而停顿的情形：

![example of data hazard](lec14.assets/image-15.png)

数据冒险分为三种类型：

- **写后读 (Read After Write, RAW)**，又称 **真数据相关 (True Dependency)**：前一条指令修改某寄存器或内存位置，后续指令读取该位置；若读发生在写完成之前则出错。
- **读后写 (Write After Read, WAR)**，又称 **反相关 (Antidependency)**：前一条指令读取某位置，后续指令写入该位置；若写先于读完成则破坏原值。
- **写后写 (Write After Write, WAW)**，又称 **输出相关 (Output Dependency)**：两条指令写入同一位置；若写入顺序与程序顺序相反则留下错误结果。

#### 控制冒险与分支处理

**控制冒险 (Control Hazard)**（又称 **分支冒险 (Branch Hazard)**）发生在流水线对条件分支做出错误预测、取入错误路径指令并不得不将其丢弃时。常见的分支处理策略包括五种：

- **多流 (Multiple Streams)**：复制流水线前端，同时沿分支两条路径取指。
- **预取分支目标 (Prefetch Branch Target)**：识别出条件分支后，在继续顺序取指的同时预取分支目标处的指令。
- **循环缓冲器 (Loop Buffer)**：由取指阶段维护的小型高速缓存，保存最近取出的 $n$ 条连续指令；若分支目标位于缓冲器内，直接从中取指。
- **延迟分支 (Delayed Branch)**：由编译器或硬件自动重排指令顺序，将分支前一条不依赖分支结果的指令移至分支之后执行，以填充延迟槽。
- **分支预测 (Branch Prediction)**：使用静态或动态预测技术提前猜测分支是否跳转。

## 中断与异常（x86 分类）

在 x86 处理器中，打断正常控制流的事件分为两类：

- **中断 (Interrupts)**：由外部硬件信号触发。
  - **可屏蔽中断 (Maskable Interrupts)**：可由 CPU 通过标志位控制或暂时忽略，如键盘输入、磁盘 I/O 请求。
  - **不可屏蔽中断 (Nonmaskable Interrupts, NMI)**：始终具有最高优先级，CPU 无法忽略或屏蔽，如硬件故障、电源异常。
- **异常 (Exceptions)**：由软件执行过程触发。
  - **处理器检测到的异常 (Processor-Detected Exceptions)**：CPU 在执行指令时检测到的严重错误，如除零错误、非法操作码。
  - **程序化异常 (Programmed Exceptions)**：由特定指令显式触发的异常，如 x86 中用于系统调用的 `INT` 指令。
