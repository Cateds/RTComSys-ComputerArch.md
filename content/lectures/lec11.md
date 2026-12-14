---
title: Lec.11 指令集特征与功能 - I
description: Instruction Set Characteristics and Function (Part 1)
---

> 我重生了，重生到了学习 [嵌入式处理器 Lec.3](https://dt5edu.github.io/EP_Lecture_Notes/Lecture3.html) 的那一天。这一世……还要坐牢一次大三是吗。

## 机器指令与指令集

处理器的运行由其执行的指令决定，这类指令称为 **机器指令 (Machine Instruction)** 或计算机指令。处理器能够执行的所有不同指令的集合称为该处理器的 **指令集 (Instruction Set)**。程序员通常使用助记符编写 **汇编语言 (Assembly Language)** 程序，再经由 **汇编器 (Assembler)** 和 **链接器 (Linker)** 转换为处理器可直接执行的二进制 **机器语言 (Machine Language)**。

![assembly language vs machine language](lec11.assets/image.png)

从硬件角度看，一条指令本质上是一组控制位。以下图中的简单运算电路为例，控制字段 `SRC1`、`SRC2` 选择进入算术单元的两个输入端，`OP` 选择加法器、减法器或乘法器输出，`DEST` 选择将结果送往哪个输出端口：

![simple hardware instruction encoding example](lec11.assets/image-1.png)

- 红色控制字 `SRC1 = 00`、`SRC2 = 11`、`OP = 00`、`DEST = 10` 表示计算 $In_0 + In_3$ 并送往 $Out_2$。
- 绿色控制字 `SRC1 = 01`、`SRC2 = 10`、`OP = 01`、`DEST = 11` 表示计算 $In_1 - In_2$ 并送往 $Out_3$。

### 机器指令的组成要素

每条机器指令都必须向处理器提供执行所需的全部信息，通常包含四个基本要素：

- **操作码 (Operation Code, Opcode)**：用二进制编码指定要执行的操作。
- **源操作数引用 (Source Operand Reference)**：提供参与运算的一个或多个输入操作数。
- **结果操作数引用 (Result Operand Reference)**：指定运算结果存放的位置。
- **下一条指令引用 (Next Instruction Reference)**：告知处理器当前指令执行完毕后应从何处取下一条指令；大多数情况下该地址隐含由程序计数器 `PC` 给出。

指令执行的完整状态流转见 [Lec.5 指令周期状态图](lec5.md#指令周期状态图)。与简单单操作数指令不同的是，在一般指令集中，指令可能包含多个操作数或产生多个结果（例如字符串或向量操作），因此取操作数、计算和写回结果等状态会多次重复执行。

### 操作数的位置

源操作数和结果操作数可以位于以下四个区域之一：

- **主存或虚拟内存 (Main or Virtual Memory)**：与下一条指令引用类似，指令必须给出操作数所在的主存或虚拟内存地址。
- **处理器寄存器 (Processor Register)**：处理器内部包含一个或多个可由机器指令直接引用的寄存器；存在多个寄存器时，每个寄存器分配唯一编号或名称，指令中需指明寄存器号。
- **立即数 (Immediate)**：操作数的值直接嵌在当前执行的指令字段中。
- **I/O 设备 (I/O Device)**：指令必须指定参与操作的 I/O 模块及具体设备。

### 指令表示

在计算机内部，每条指令由一串比特表示。下图给出一个 16 位指令的简单格式示例：高 4 位为操作码，后接两个各 6 位的操作数引用字段；实际指令集通常会同时采用多种格式。

![a simple instruction format](lec11.assets/image-2.png)

为了便于阅读与编写，操作码通常用缩写表示，称为 **助记符 (Mnemonics)**，常见例子包括：

- `ADD`：加 (Add)
- `SUB`：减 (Subtract)
- `MUL`：乘 (Multiply)
- `DIV`：除 (Divide)
- `LOAD`：从内存加载数据 (Load data from memory)
- `STOR`：将数据存回内存 (Store data to memory)

操作数同样可以用符号表示，每个符号操作数对应固定的二进制编码，程序员在编写汇编代码时指定各个符号操作数的位置。

## 指令类型

高级语言以简洁的代数形式使用变量表达运算，而机器语言则以数据在寄存器与内存之间移动及基本运算的形式表达操作。任何高级语言程序都必须翻译成机器语言才能执行，因此机器指令集必须足以表达高级语言中的各类操作。

以高级语言语句 `X = X + Y`（假设 `X`、`Y` 分别位于内存地址 `513` 和 `514`）为例，单条高级语言语句通常需要三条机器指令完成：

1. 将内存地址 `513` 的内容加载到寄存器。
2. 将内存地址 `514` 的内容加到该寄存器。
3. 将寄存器的内容存回内存地址 `513`。

据此，机器指令通常分为四类：

- **数据处理 (Data Processing)**：算术和逻辑运算指令。
- **数据存储 (Data Storage)**：数据在寄存器与内存位置之间的读写移动指令。
- **数据移动 (Data Movement)**：I/O 指令。
- **控制 (Control)**：测试和分支跳转指令。

## 地址数量

在算术和逻辑指令中，最多可能需要给出两个源操作数地址、一个目的操作数地址，以及下一条指令地址（共 4 个地址）。在绝大多数体系结构中，下一条指令的地址隐含由程序计数器 `PC` 提供，因此指令通常只显式包含 1、2 或 3 个操作数地址（堆栈架构还可采用 0 地址指令）。

以计算表达式

$$
Y = \frac{A - B}{C + (D \times E)}
$$

为例，对比三地址、二地址与一地址指令序列（假设 `T` 为临时存储单元，`AC` 为累加器）：

**三地址指令 (Three-Address Instructions)**：每个指令显式指定两个源操作数与一个目的操作数。

| 指令          | 说明                      |
| :------------ | :------------------------ |
| `SUB Y, A, B` | $Y \leftarrow A - B$      |
| `MPY T, D, E` | $T \leftarrow D \times E$ |
| `ADD T, T, C` | $T \leftarrow T + C$      |
| `DIV Y, Y, T` | $Y \leftarrow Y \div T$   |

**二地址指令 (Two-Address Instructions)**：其中一个地址同时充当源操作数和目的操作数，需要额外的数据移动指令避免覆盖原始变量。

| 指令        | 说明                      |
| :---------- | :------------------------ |
| `MOVE Y, A` | $Y \leftarrow A$          |
| `SUB Y, B`  | $Y \leftarrow Y - B$      |
| `MOVE T, D` | $T \leftarrow D$          |
| `MPY T, E`  | $T \leftarrow T \times E$ |
| `ADD T, C`  | $T \leftarrow T + C$      |
| `DIV Y, T`  | $Y \leftarrow Y \div T$   |

**一地址指令 (One-Address Instructions)**：隐含使用 **累加器 (Accumulator, AC)** 作为一个源操作数和结果寄存器，代码更短但指令条数更多。

| 指令     | 说明                                      |
| :------- | :---------------------------------------- |
| `LOAD D` | $\text{AC} \leftarrow D$                  |
| `MPY E`  | $\text{AC} \leftarrow \text{AC} \times E$ |
| `ADD C`  | $\text{AC} \leftarrow \text{AC} + C$      |
| `STOR Y` | $Y \leftarrow \text{AC}$                  |
| `LOAD A` | $\text{AC} \leftarrow A$                  |
| `SUB B`  | $\text{AC} \leftarrow \text{AC} - B$      |
| `DIV Y`  | $\text{AC} \leftarrow \text{AC} \div Y$   |
| `STOR Y` | $Y \leftarrow \text{AC}$                  |

非分支指令中不同地址数量的使用方式总结如下（其中 `T` 为栈顶元素，`T - 1` 为次栈顶元素，`A`、`B`、`C` 为内存或寄存器位置）：

| 地址数量 | 符号表示     | 语义解释                                                 |
| :------- | :----------- | :------------------------------------------------------- |
| 3        | `OP A, B, C` | $A \leftarrow B \mathbin{\mathrm{OP}} C$                 |
| 2        | `OP A, B`    | $A \leftarrow A \mathbin{\mathrm{OP}} B$                 |
| 1        | `OP A`       | $\text{AC} \leftarrow \text{AC} \mathbin{\mathrm{OP}} A$ |
| 0        | `OP`         | $T \leftarrow (T - 1) \mathbin{\mathrm{OP}} T$           |

## 指令集设计要素

指令集设计之所以复杂，是因为它同时影响计算机系统的多个层面：它定义了处理器需要实现的大量功能，直接决定硬件实现复杂度；同时也是程序员控制处理器的唯一接口，必须兼顾编程需求。

最核心的基本设计问题包括五项：

- **操作指令集 (Operation Repertoire)**：提供多少种操作、具体包含哪些操作，以及单条指令应有多复杂。
- **数据类型 (Data Types)**：指令所操作的数据类型集合。
- **指令格式 (Instruction Format)**：指令长度（位数）、地址数量以及各字段的位宽划分。
- **寄存器 (Registers)**：指令可引用的处理器寄存器数量及其专用或通用分工。
- **寻址方式 (Addressing)**：指令指定操作数地址的模式。

## 操作数类型

机器指令对数据执行操作，最主要的通用数据类别包括四类：**地址 (Addresses)**、**数值 (Numbers)**、**字符 (Characters)** 和 **逻辑数据 (Logical Data)**。

### 数值

所有机器语言都包含数值数据类型。与数学中的抽象数不同，计算机中存储的数值受到硬件字长约束，存在两项固有局限：可表示数值的大小范围有限；对于浮点数，其精度也有限。

计算机中常见的数值数据有三类：

- **二进制整数或二进制定点数 (Binary Integer / Fixed Point)**
- **二进制浮点数 (Binary Floating Point)**
- **十进制数 (Decimal)**

对于相对简单的商业或十进制计算，以十进制形式直接存储与运算往往更合适，最常用的编码方式是 **压缩十进制 (Packed Decimal)**：每个十进制数字用 4 位二进制编码表示（`0 = 0000`、`1 = 0001`、……、`8 = 1000`、`9 = 1001`）。例如，十进制数 `246`（按双字节 4 位十进制编码，高位补零）表示为 `0000 0010 0100 0110`。许多处理器提供直接针对压缩十进制数的算术指令，从而省去二进制与十进制之间的反复转换开销。

### 字符

文本与字符串也是常见的数据形式。由于数据处理和通信系统针对二进制数据设计，字符必须经过编码才能存储与传输。

最常用的字符编码是 **国际参考字母表 (International Reference Alphabet, IRA)**，在美国被称为 **美国信息交换标准代码 (American Standard Code for Information Interchange, ASCII)**。该编码使用唯一的 7 位二进制模式表示每个字符，共可表示 128 个不同字符。

### 逻辑数据

通常情况下，处理器按字、字节或半字等可寻址单元整体处理数据；但有时把一个 $n$ 位单元视为 $n$ 个独立的 1 位数据项（每项取值为 `0` 或 `1`）更加有效。按这种方式看待的数据称为 **逻辑数据 (Logical Data)**。

采用面向比特的视角具有两个优势：

- 能够最紧凑地存储布尔值或二值数据数组（每个元素仅取 `1` 为真、`0` 为假），提高内存利用率。
- 便于直接对数据中的特定比特进行操作，例如在用软件实现浮点运算时，需要直接对有效数字位执行移位等位级操作。
