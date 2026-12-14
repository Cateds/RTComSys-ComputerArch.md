---
title: Tutorial 3
description: UESTC4019 Tutorial 3 题目与参考解答：指令集设计、寻址方式、指令格式与流水线。
---

> 题源：Moodle 课程页的 Tutorial 3 Questions / Solutions。
>
> 答案来自 Moodle，由模型整理并修正；仅供复习参考。
>
> 说明：
> - 官方 Solutions PDF 的渲染页面公式正常，但文本层会丢失上标/下标（例如 Q15 的 $2^6$ 抽取为 `26`、Q11 的 $620_{10}$ 抽取为 `62010`）；正文公式以渲染页面为准。
> - Q11 题面未明确编址粒度；官方解答按字编址、取指后 PC 加 1 得到偏移 −91。若按字节编址且该指令长 2 字节，则偏移为 −92。

## 题目与参考解答

### Q1 机器指令的典型要素

**题目**：What are the typical elements of a machine instruction?（一条机器指令通常包含哪些要素？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

- **操作码 (Opcode)**：指定要执行的操作（加、减、传送、分支……）。
- **源操作数引用 (Source Operand Reference)**：给出一个或多个输入操作数的位置。
- **结果操作数引用 (Result Operand Reference)**：给出运算结果存放的位置。
- **下一条指令引用 (Next Instruction Reference)**：指出当前指令执行完后从哪里取下一条指令；绝大多数情况下该引用是**隐含**的，由程序计数器 (PC) 给出。

> 补充：若操作数本身直接嵌在指令中，则为立即数 (Immediate)；若操作数在寄存器或 I/O 设备中，则相应字段给出寄存器号或设备号。

</details>

**考点**：[Lec.11 机器指令的组成要素](../lectures/lec11.md#机器指令的组成要素)

### Q2 指令集设计的五个问题

**题目**：List and briefly explain five important instruction set design issues.（列举并简要解释五个重要的指令集设计问题。）

<details>
<summary>展示参考答案</summary>

**参考解答**：

1. **操作指令集 (Operation Repertoire)**：提供多少种、哪些操作，以及单条操作应有多复杂。
2. **数据类型 (Data Types)**：指令所操作的数据类型集合（整数、浮点、压缩十进制、字符、逻辑数据等）。
3. **指令格式 (Instruction Format)**：指令长度（位数）、地址数量、各字段位宽等。
4. **寄存器 (Registers)**：可被指令引用的 CPU 寄存器数量及其用途（通用 / 专用）。
5. **寻址方式 (Addressing)**：用何种方式指定操作数地址（立即、直接、间接、寄存器、偏移、堆栈等）。

</details>

**考点**：[Lec.11 指令集设计要素](../lectures/lec11.md#指令集设计要素)

### Q3 IRA 字符码与压缩十进制的关系

**题目**：What is the relationship between the IRA character code and the packed decimal representation?（IRA 字符编码与压缩十进制表示之间是什么关系？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

- **IRA（国际参考字母表，即 ASCII）** 用 7 位编码字符。数字 `0`–`9` 的编码形如 $011XXXX_2$，即 $0110000_2$–$0111001_2$（十六进制 `30`–`39`）。
- 其**最低 4 位** $XXXX$ 依次为 $0000_2$–$1001_2$，与 **压缩十进制 (Packed Decimal)** 中一个十进制数字的 4 位编码**完全相同**。
- 因此二者只在"高位"上不同：IRA 为每个数字额外带一个 $011$ 前缀（占 1 字节，高半字节为 `3`）；压缩十进制把两个数字共 4+4 位压进 1 字节。
- 相互转换只需处理/添加高 3 位，数字位无需重新编码。

例：十进制 `246` 的压缩十进制为 `0010 0100 0110`（按双字节补零为 `0000 0010 0100 0110`）；IRA 中则为 `0011 0010`、`0011 0100`、`0011 0110` 三个字节。

</details>

**考点**：[Lec.11 字符](../lectures/lec11.md#字符)、[Lec.11 数值](../lectures/lec11.md#数值)

### Q4 算术移位与逻辑移位

**题目**：What is the difference between an arithmetic shift and a logical shift?（算术移位与逻辑移位的区别是什么？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

- **逻辑移位 (Logical Shift)**：把整字的所有位一起左移或右移；一端移出的位**丢弃**，另一端补 `0`。它把数据看作一串纯比特，不区分符号。
- **算术移位 (Arithmetic Shift)**：把数据看作**有符号整数**，**不移动符号位**：
  - **算术右移**：符号位保持不变，并被复制（replicate）到其右侧新空出的高位，因此负数右移后仍为负数（相当于除以 $2^n$ 并向负无穷取整）。
  - **算术左移**：符号位保留、不参与左移，其余位按逻辑左移处理，最低位补 `0`，移出的位丢弃。

以 8 位数 $10100110_2$ 右移 3 位为例：逻辑右移得 `00010100`，算术右移得 `11110100`（符号位为 1，高位补 1）。

</details>

**考点**：[Lec.12 逻辑与移位操作](../lectures/lec12.md#逻辑与移位操作)

### Q5 为什么需要控制转移指令

**题目**：Why are transfer of control instructions needed?（为什么需要控制转移指令？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

1. **重复执行（循环）**：实际程序必须能把同一条指令执行成百上千次。若每条指令都要单独写出，程序将冗长得无法想象；处理表格或列表时，需要一段指令序列被反复执行，这正是**程序循环 (Program Loop)** 的由来。
2. **决策（条件判断）**：几乎所有程序都含判断逻辑——条件成立时做一件事，否则做另一件事。这需要条件分支 (Conditional Branch) 来改变执行流。
3. **模块化（过程/子程序）**：编写大型甚至中型程序极其困难，需要把任务拆成可独立完成的小块；过程调用 (Call) 与返回 (Return) 使同一段代码可被多处复用（经济性 + 模块化）。

此外，无条件分支还可用于跳过 (Skip)、循环回边等控制结构。

</details>

**考点**：[Lec.12 控制转移](../lectures/lec12.md#控制转移)

### Q6 大端与小端

**题目**：What is the difference between big endian and little endian?（大端与小端有什么区别？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

- **大端 (Big-Endian)**：多字节数值的**最高有效字节 (MSB)** 存放在**最低**的地址上，最低有效字节放在最高地址。
- **小端 (Little-Endian)**：多字节数值的**最低有效字节 (LSB)** 存放在**最低**的地址上，最高有效字节放在最高地址。

例：32 位数 `0x12345678` 存于地址 `100` 起：

| 地址 | 大端 | 小端 |
| :--- | :--- | :--- |
| 100 | `12` | `78` |
| 101 | `34` | `56` |
| 102 | `56` | `34` |
| 103 | `78` | `12` |

两种方式的字节内位序相同，只是**字节顺序**相反；网络传输通常规定使用大端（网络字节序），ARM 则由程序状态寄存器中的 `E` 位选择（`E=0` 小端，`E=1` 大端）。

</details>

**考点**：[Lec.12 字节序支持](../lectures/lec12.md#字节序支持)

### Q7 前索引与后索引

**题目**：What is the difference between postindexing and preindexing?（后索引与前索引有什么区别？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

按官方定义，前索引与后索引都是**索引（偏移）与间接寻址的结合**，区别在于**索引加法发生在按地址取内容（间址）之前还是之后**。记 $(Y)$ 为存储单元 $Y$ 的内容、$A$ 为地址字段内容、$X$ 为索引值：

- **前索引 (Preindexing)**：**先**把索引值加到地址字段给出的地址上，**再**按所得地址访存取内容（间址），即 $\text{EA}=(A+X)$。
- **后索引 (Postindexing)**：**先**按地址字段给出的地址访存取内容（间址），**再**加上索引值得到有效地址，即 $\text{EA}=(A)+X$。

在 ARM 的单寄存器加载/存储中（Lec.13），前索引/后索引则指**基址寄存器何时被写回**：

- 偏移量模式：`STRB r0, [r1, #12]`——只用 $r_1+12$ 作地址，$r_1$ 不变。
- **前索引**：`STRB r0, [r1, #12]!`——先算 $r_1+12$ 作地址访问，再把新地址**写回** $r_1$。
- **后索引**：`STRB r0, [r1], #12`——先用 $r_1$ 的当前值访问，再把 $r_1 \leftarrow r_1+12$。

注意：ARM 的“前/后索引”属于基址加偏移的加载/存储寻址（区别在写回时机），与官方用语的组合间址公式侧重点不同。

</details>

**考点**：[Lec.13 加载/存储寻址](../lectures/lec13.md#加载存储寻址)、[Lec.13 偏移寻址](../lectures/lec13.md#偏移寻址)

### Q8 决定寻址位分配的因素

**题目**：What facts go into determining the use of the addressing bits of an instruction?（哪些因素决定指令中寻址位的使用？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

1. **寻址方式数量 (Number of Addressing Modes)**：有些方式可隐含（如立即、寄存器），其余必须显式给出方式位，可能需要 1 位或多位。
2. **操作数数量 (Number of Operands)**：典型指令有 2 个操作数；每个操作数地址可能各需一套方式指示位，也可只对其中一个地址字段使用方式位。
3. **寄存器与内存的选择 (Register versus Memory)**：可用于操作数引用的寄存器越多，所需的地址位越少。
4. **寄存器组数量 (Number of Register Sets)**：在寄存器总数固定时，按功能划分寄存器组（如数据组/地址组）可以用更少的位选中一个寄存器。
5. **地址范围 (Address Range)**：访存地址可覆盖的范围与地址位数直接相关；该限制很严厉，故直接寻址很少单独使用，而用偏移寻址把范围扩展到地址寄存器的长度。
6. **地址粒度 (Address Granularity)**：16/32 位字的系统中，地址可按字或按字节引用；字节寻址便于字符处理，但在同样内存容量下需要更多地址位。

</details>

**考点**：[Lec.13 指令长度与位分配](../lectures/lec13.md#指令长度与位分配)

### Q9 可变长指令格式的优缺点

**题目**：What are the advantages and disadvantages of using a variable-length instruction format?（采用可变长指令格式有何优缺点？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

**优点**：

- 容易提供**庞大的操作码集合 (large repertoire of opcodes)**：不同指令可采用不同长度的操作码字段，短指令给常用操作、长指令给复杂/少用操作。
- 寻址更灵活：可自由组合寄存器引用、内存引用与各种寻址方式，而不受固定字段划分的限制。
- 代码密度高：常用指令更短，节省程序存储空间与取指带宽（PDP-11、VAX 是典型代表）。

**缺点**：

- **CPU 复杂度上升**：译码器必须动态识别指令边界与长度，控制逻辑更复杂。
- 取指困难：处理器无法预先知道下一条指令的长度，必须逐段译码，或一次预取覆盖最长指令的字节数。
- 指令难以并行取指/对齐，流水线前端代价更高；编译器与汇编器也更复杂。

</details>

**考点**：[Lec.13 指令格式](../lectures/lec13.md#指令格式)、[Lec.13 指令长度与位分配](../lectures/lec13.md#指令长度与位分配)

### Q10 地址字段为 14 时的操作数位置

**题目**：An address field in an instruction contains decimal value 14. Where is the corresponding operand located for: a) immediate addressing? b) direct addressing? c) indirect addressing? d) register addressing? e) register indirect addressing?（指令地址字段为十进制 14，各寻址方式下操作数位于何处？）

<details>
<summary>展示参考答案</summary>

**参考解答**：记地址字段内容 $A = 14$（二进制 $1110_2$；题面未给字段位宽，故不补前导 0），$(\cdot)$ 表示"取内容/取寄存器内容"。

| 小问 | 寻址方式 | 操作数位置 | 依据 |
| :--- | :--- | :--- | :--- |
| a) | 立即寻址 (Immediate) | 操作数就是地址字段本身，值为 14 | $\text{Operand} = A$ |
| b) | 直接寻址 (Direct) | 主存 14 号单元的内容 | $\text{EA} = A = 14$ |
| c) | 间接寻址 (Indirect) | 主存 14 号单元中存放的地址所指向的存储单元的内容 | $\text{EA} = (A) = (14)$ |
| d) | 寄存器直接寻址 (Register) | 寄存器 R14 的内容 | $\text{EA} = R = 14$ |
| e) | 寄存器间接寻址 (Register Indirect) | 寄存器 R14 中存放的地址所指向的存储单元的内容 | $\text{EA} = (R) = (R14)$ |

**复核**：

- a) 官方答 "the address field" 应理解为"地址字段的值 14 本身即为操作数"，而非"地址字段所在的存储位置"。
- b) 与 d) 都不需要额外访存取地址，区别是 b) 的操作数在内存、d) 的操作数在寄存器。
- c) 与 e) 都多一层间接，区别仅在**指针放在内存 14 号单元**（c）还是**放在 R14**（e）。
- 取内容层级由浅到深为：a) 14 → b)/d) 一层 → c)/e) 两层。

</details>

**考点**：[Lec.13 基本寻址方式](../lectures/lec13.md#基本寻址方式)

### Q11 PC 相对分支的 10 位偏移

**题目**：A PC-relative mode branch instruction is stored in memory at address 620 (decimal). The branch is made to location 530 (decimal). The address field in the instruction is 10 bits long. What is the binary value in the instruction?（PC 相对分支指令位于地址 620，跳转到 530，地址字段 10 位，求指令中的二进制值。）

<details>
<summary>展示参考答案</summary>

**参考解答**：

PC 相对寻址中，有效地址由**已更新的 PC**（即下一条指令地址）与偏移量相加得到：

$$
\text{EA} = (\text{PC} + \Delta) + \text{Relative Address}
$$

1. 按官方约定，存储器按字编址且每条指令占 1 个字；取指后 PC 已递增，故 $\text{PC}_{\text{new}} = 620 + 1 = 621$。
2. 求偏移：$\text{Relative} = 530 - 621 = -91$。
3. 校验范围：10 位补码可表示 $-512 \sim +511$，$-91$ 在范围内。
4. 转补码：$-91 \equiv 2^{10} - 91 = 1024 - 91 = 933$，即

$$
933_{10} = 1110100101_2
$$

**结果**：指令地址字段（10 位）为 `1110100101`。

**复核**：反向验算 $621 + (-91) = 530$ ✓；`1110100101` 取反加一得 `0001011011` $= 91$ ✓。

> 注：答案依赖"按字编址、分支指令占 1 个字（PC 增量为 1）"这一约定，与官方解答的 $(PC+1)$ 一致。若机器**按字节编址**且指令长 2 字节，则 $\text{PC}_{\text{new}} = 622$，偏移变为 $-92 = \texttt{1110100100}_2$，此时应以题面给定的编址方式为准。

</details>

**考点**：[Lec.13 偏移寻址](../lectures/lec13.md#偏移寻址)、[Lec.2 补码](../lectures/lec2.md#补码)

### Q12 间接寻址指令的访存次数

**题目**：How many times does the processor need to refer to memory when it fetches and executes an indirect-address-mode instruction if the instruction is: a) a computation requiring a single operand; b) a branch?（间接寻址指令取指与执行共需访问内存多少次？a) 单操作数运算指令；b) 分支指令。）

<details>
<summary>展示参考答案</summary>

**参考解答**：

间接寻址的关键是"地址字段指向的存储字中存的是**操作数的地址**"，因此要多一次访存取地址。

**a) 单操作数运算指令：3 次**

1. **取指令**：按 PC 从内存读出指令本身（1 次）。
2. **取操作数地址**：按地址字段读出该字，得到操作数的有效地址（第 2 次，即"间接周期"）。
3. **取操作数**：按有效地址读出操作数（第 3 次）。

**b) 分支指令：2 次**

1. **取指令**：读出分支指令（1 次）。
2. **取转移地址**：读出地址字段所指的字，其中即为转移目标地址，直接装入 PC（第 2 次）。

分支指令不需要"再按目标地址取操作数"——目标地址本身就是结果，装入 PC 后从那里取指，故比普通运算指令少一次访存。

**复核**：若把 b) 之后目标指令的取指也算进来，会误得 3 次；题问的是"取指并执行**该条**间接寻址指令"的访存次数，故为 2 次。若 a) 为 store 型（结果写回），次数同样为 3 次（取指令、取地址、写操作数）。

| 情形 | 取指令 | 取地址字 | 取/写操作数 | 合计 |
| :--- | :---: | :---: | :---: | :---: |
| a) 单操作数运算 | 1 | 1 | 1 | **3** |
| b) 分支 | 1 | 1 | 0（地址直接入 PC） | **2** |

</details>

**考点**：[Lec.14 指令周期与数据流](../lectures/lec14.md#指令周期与数据流)、[Lec.13 间接寻址](../lectures/lec13.md#间接寻址)

### Q13 IBM 370 无间接寻址时如何访问"地址存于内存"的操作数

**题目**：The IBM 370 does not provide indirect addressing. Assume that the address of an operand is in main memory. How would you access the operand?（IBM 370 无间接寻址，若操作数地址存放在主存中，如何访问该操作数？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

1. 先用一条 **Load** 指令把主存中存放的那个**地址值**读入一个通用寄存器（例如 `L R1, ADDR_LOC`，此时 $R1$ 中是操作数的地址）。
2. 再用**偏移寻址（基址寄存器 + 位移量）**访问操作数，**位移量取 0**：`L R2, 0(R1)`，即 $\text{EA} = 0 + (R1)$。

这样用"寄存器间接 + 位移 0"就等价地实现了间接寻址，代价是多一条 Load 指令（多一次访存与一次寄存器占用）。这一技巧也正是 RISC（如 ARM 的 `LDR r2, [r1]`）实现指针访问的标准做法。

</details>

**考点**：[Lec.13 偏移寻址](../lectures/lec13.md#偏移寻址)、[Lec.13 寄存器间接寻址](../lectures/lec13.md#寄存器间接寻址)

### Q14 32 位指令为何"远不到"16 位指令的两倍有用

**题目**：Justify the assertion that a 32-bit instruction is probably much less than twice as useful as a 16-bit instruction.（论证：32 位指令的"有用程度"很可能远不到 16 位指令的两倍。）

<details>
<summary>展示参考答案</summary>

**参考解答**：

- 指令长度加倍带来的编码空间是**指数增长**（$2^{32}$ 对 $2^{16}$），但真正有价值的操作与寻址方式组合增长是**递减**的：16 位已经足以容纳最常用的一批操作（数据传送、加减、逻辑、移位、比较、分支）与常用寻址方式。
- 新增编码空间大多用于**罕见操作、罕见寻址组合或更大的立即数/地址字段**，边际收益很低——即 "incremental improvements"，而非正比翻倍。
- 代价却是实打实的：
  - 每条指令占 2 倍存储空间，取指带宽与缓存压力翻倍，对**代码密度**不利；
  - 立即数/地址字段变宽会挤占操作码位，需重新权衡格式规整性与译码复杂度；
  - 更大地址范围通常已由**偏移寻址/基址寄存器**用少量位解决，不必靠加长指令。
- 因此"指令位数翻倍"不等于"可用操作翻倍"，32 位相对 16 位的**有用性提升远小于 2 倍**。

</details>

**考点**：[Lec.13 指令长度与位分配](../lectures/lec13.md#指令长度与位分配)、[Lec.11 指令集设计要素](../lectures/lec11.md#指令集设计要素)

### Q15 固定 16 位指令格式下的操作码扩展计数

**题目**：Assume an instruction set that uses a fixed 16-bit instruction length. Operand specifiers are 6 bits in length. There are K two-operand instructions and L zero-operand instructions. What is the maximum number of one-operand instructions that can be supported?（固定 16 位指令、操作数字段 6 位，有 K 条二操作数指令和 L 条零操作数指令，最多还能支持多少条一操作数指令？）

<details>
<summary>展示参考答案</summary>

**参考解答**：这是典型的**操作码扩展 (opcode expansion)** 计数。16 位指令的全编码空间为 $2^{16} = 65536$ 个码点，按操作数个数分层占用：

| 指令类型 | 格式 | 每条占用的码点数 |
| :--- | :--- | :--- |
| 零操作数 | 16 位全为操作码 | $1$ |
| 一操作数 | 10 位操作码 + 6 位操作数 | $2^6 = 64$ |
| 二操作数 | 4 位操作码 + 6 位 + 6 位操作数 | $2^6 \times 2^6 = 2^{12} = 4096$ |

令一操作数指令数为 $X$，则各层码点必须互不重叠且不超过总空间：

$$
K \times 2^6 \times 2^6 + X \times 2^6 + L \le 2^{16}
$$

即

$$
4096K + 64X + L \le 65536
$$

因此 $X$ 的最大整数解为

$$
\boxed{X_{\max} = \left\lfloor \frac{2^{16} - K \cdot 2^{12} - L}{2^6} \right\rfloor = 1024 - 64K - \left\lceil \frac{L}{64} \right\rceil}
$$

官方解答把它写成等式 $(K \times 2^6 \times 2^6)+(X \times 2^6)+L=2^{16}$ 并解出 $X$；由于 $X$ 必须为整数，取最大值时应向下取整（等价于上式中的 $\lceil L/64 \rceil$）。

**校验**：

- $K = L = 0$：$X = 2^{16}/2^6 = 2^{10} = 1024$，正是"10 位操作码 + 6 位地址"时的数量 ✓（官方解答文本层把上标抽取成平排字符 `210`，渲染页正常显示为 $2^{10}$）。
- $K = 1, L = 0$：4 位操作码共 16 个取值，1 个被二操作数指令占满，余 15 个可扩展为 10 位操作码，$X = 15 \times 64 = 960 = 1024 - 64$ ✓。
- $K = 0, L = 1$：$X = \lfloor 65535/64 \rfloor = 1023$——零操作数指令只占 1 个码点，可放在某个 10 位操作码分支之下（该分支余下 63 个码点空置），故只少 1 条而非少 64 条。
- 可行性约束：$K \le 16$，且 $4096K + L \le 65536$（即 $L \le 64(16-K)$）；$L$ 不必是 64 的倍数。

</details>

**考点**：[Lec.13 指令长度与位分配](../lectures/lec13.md#指令长度与位分配)、[Lec.11 地址数量](../lectures/lec11.md#地址数量)

### Q16 处理器寄存器的一般角色

**题目**：What general roles are performed by processor registers?（处理器寄存器承担哪些一般性角色？）

<details>
<summary>展示参考答案</summary>

**参考解答**：寄存器位于存储层次顶端（高于 Cache 与主存），按角色分两大类：

1. **用户可见寄存器 (User-Visible Registers)**：可被机器语言/汇编语言直接引用，用于**减少访存次数**，使程序员能优化寄存器的使用。包括：
   - **通用寄存器 (General-Purpose)**：可灵活分配给多种用途；
   - **数据寄存器 (Data Registers)**：只存数据，不能用于地址计算；
   - **地址寄存器 (Address Registers)**：段指针、索引寄存器、栈指针等，或较通用的地址用途；
   - **条件码 (Condition Codes / Flags)**：至少部分对用户可见。
2. **控制与状态寄存器 (Control and Status Registers)**：供控制单元控制 CPU 运行，并供特权操作系统程序控制程序执行。关键的有 **PC**（下一条指令地址）、**IR**（当前指令）、**MAR**（访存地址）、**MBR**（读/写数据字），以及保存条件码与状态信息的 **PSW**（含符号、零、进位、相等、溢出、中断使能、管态/用户态等标志）。

</details>

**考点**：[Lec.14 寄存器组织](../lectures/lec14.md#寄存器组织)、[Lec.14 控制和状态寄存器](../lectures/lec14.md#控制和状态寄存器)

### Q17 条件码的作用

**题目**：What is the function of condition codes?（条件码的作用是什么？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

- 条件码是 CPU 硬件在运算后**自动置位**的一组位（如 ARM 的 `N/Z/C/V`，或 PSW 中的符号、零、进位、相等、溢出标志）。
- 它记录上一次运算结果的"性质"（正/负/零/溢出/进位），而**结果本身**仍写入寄存器或内存。
- 后续指令可**测试**条件码，从而实现条件分支 (Conditional Branch) 与条件执行 (Conditional Execution)，例如 `BEQ`、`BNE`。
- 优点：减少显式 `COMPARE`/`TEST` 指令，简化条件分支写法，子程序调用时可随其他寄存器一并保存；
- 缺点：增加硬件与软件复杂度，流水线中需要额外的同步/相关性处理（条件码成为隐式共享资源）。

</details>

**考点**：[Lec.14 用户可见寄存器](../lectures/lec14.md#用户可见寄存器)、[Lec.12 ARM 条件码](../lectures/lec12.md#arm-条件码)

### Q18 两级流水线为何难以把指令周期减半

**题目**：Why is a two-stage instruction pipeline unlikely to cut the instruction cycle time in half, compared with the use of no pipeline?（为什么两级指令流水线不太可能把指令周期时间减半？）

<details>
<summary>展示参考答案</summary>

**参考解答**：理想情况下两级流水线（取指 FI / 执行 EI）每级各占一半时间，吞吐率应翻倍；但实际上：

1. **执行时间通常长于取指时间**：执行阶段要读操作数、做运算、写回结果，而取指阶段只需一次内存读。无流水线时一条指令约需 $t_{FI}+t_{EI}$；两级流水线的吞吐周期由**较慢的执行级**决定，为 $\max(t_{FI}, t_{EI})$，故理想加速比也只有

   $$
   \frac{t_{FI}+t_{EI}}{\max(t_{FI}, t_{EI})} \lt 2
   $$

   取指级提前把指令放入缓冲后必须**等待**，缓冲填满后无法继续贡献吞吐。
2. **条件分支使下一指令地址未知**：分支目标要等执行阶段算出，取指级只能**停顿等待**执行级送回地址，随后又要在取指期间让执行级空等——分支越多，气泡/冲刷越多。此外中断（不可预测）与资源冲突也会引入额外等待。

因此实际加速比明显小于 2；要接近线性加速需把各级时间**均衡细分**（如六级流水线）并处理分支惩罚 (Branch Penalty)。

</details>

**考点**：[Lec.14 流水线策略](../lectures/lec14.md#流水线策略)、[Lec.14 控制冒险与分支处理](../lectures/lec14.md#控制冒险与分支处理)

### Q19 指令流水线处理条件分支的方法

**题目**：List and briefly explain various ways in which an instruction pipeline can deal with conditional branch instructions.（列举并解释流水线处理条件分支的若干方法。）

<details>
<summary>展示参考答案</summary>

**参考解答**：

1. **多流 (Multiple Streams)**：暴力复制流水线前端，同时沿分支的两条路径取指，维护两个指令流；分支解决后丢弃错误的一路。代价是资源翻倍，且多分支时呈指数膨胀。
2. **预取分支目标 (Prefetch Branch Target)**：识别出条件分支后，除继续取顺序下一条指令外，**同时预取分支目标**处的指令并暂存；若分支成立，目标已在手，无需等待。
3. **循环缓冲器 (Loop Buffer)**：取指级维护一个很小的超高速存储器，保存最近取出的 $n$ 条**连续**指令；遇到分支先检查目标是否在缓冲器内，若在则直接从缓冲器取指，省去访存与地址计算。
4. **分支预测 (Branch Prediction)**：对"是否跳转"做出预测（静态或动态），按预测方向继续取指；预测正确则零惩罚，错误则冲刷并重取。可进一步配合**分支目标缓冲 (BTB)** 预测目标地址。
5. **延迟分支 (Delayed Branch)**：由编译器（或硬件）自动重排指令，把分支**之前**一条与分支无关的指令移到分支指令**之后**的延迟槽中执行；这样无论是否跳转，延迟槽指令都有效，从而隐藏分支延迟。

</details>

**考点**：[Lec.14 控制冒险与分支处理](../lectures/lec14.md#控制冒险与分支处理)、[Lec.15 分支预测](../lectures/lec15.md#分支预测)

### Q20 5 GHz 处理器的时钟周期

**题目**：A microprocessor is clocked at a rate of 5 GHz. a) How long is a clock cycle? b) What is the duration of a particular type of machine instruction consisting of three clock cycles?（5 GHz 处理器：a) 时钟周期多长？b) 由 3 个时钟周期组成的指令耗时多久？）

<details>
<summary>展示参考答案</summary>

**参考解答**：

时钟周期时间是时钟频率的倒数：

$$
T = \frac{1}{f} = \frac{1}{5 \times 10^{9}\ \text{Hz}} = 0.2 \times 10^{-9}\ \text{s}
$$

**a)** $T = 0.2\ \text{ns} = 200\ \text{ps}$。

**b)** 该指令耗时 $3T = 3 \times 0.2\ \text{ns} = 0.6\ \text{ns} = 600\ \text{ps}$。

**复核**：$0.6\ \text{ns} \times 5 \times 10^{9}\ \text{Hz} = 3$ 个周期 ✓。注意 $\text{GHz} = 10^{9}\ \text{Hz}$，不要把 5 GHz 误算成 $5 \times 10^{6}$。

</details>

**考点**：[Lec.3 时钟](../lectures/lec3.md#时钟)

## 考点索引

| 题号 | 考点 | 对应讲义 | 类型 |
| --- | --- | --- | --- |
| Q1 | 机器指令要素 | [Lec.11](../lectures/lec11.md#机器指令的组成要素) | 概念 |
| Q2 | 指令集设计五问题 | [Lec.11](../lectures/lec11.md#指令集设计要素) | 概念 |
| Q3 | IRA 与压缩十进制 | [Lec.11](../lectures/lec11.md#字符) | 概念 |
| Q4 | 算术/逻辑移位 | [Lec.12](../lectures/lec12.md#逻辑与移位操作) | 概念 |
| Q5 | 控制转移的必要性 | [Lec.12](../lectures/lec12.md#控制转移) | 概念 |
| Q6 | 大端/小端 | [Lec.12](../lectures/lec12.md#字节序支持) | 概念 |
| Q7 | 前索引/后索引 | [Lec.13](../lectures/lec13.md#加载存储寻址) | 概念 |
| Q8 | 寻址位分配因素 | [Lec.13](../lectures/lec13.md#指令长度与位分配) | 概念 |
| Q9 | 可变长指令格式 | [Lec.13](../lectures/lec13.md#指令格式) | 简答 |
| Q10 | 五种基本寻址方式 | [Lec.13](../lectures/lec13.md#基本寻址方式) | 计算/辨析 |
| Q11 | PC 相对寻址偏移编码 | [Lec.13](../lectures/lec13.md#偏移寻址) | 计算 |
| Q12 | 间接寻址访存次数 | [Lec.14](../lectures/lec14.md#指令周期与数据流) | 计算 |
| Q13 | 用偏移寻址代替间接寻址 | [Lec.13](../lectures/lec13.md#偏移寻址) | 方法 |
| Q14 | 指令长度与有用性 | [Lec.13](../lectures/lec13.md#指令长度与位分配) | 论证 |
| Q15 | 操作码扩展组合计数 | [Lec.13](../lectures/lec13.md#指令长度与位分配) | 计算 |
| Q16 | 寄存器角色分类 | [Lec.14](../lectures/lec14.md#寄存器组织) | 概念 |
| Q17 | 条件码功能 | [Lec.14](../lectures/lec14.md#用户可见寄存器) | 概念 |
| Q18 | 两级流水线加速比受限 | [Lec.14](../lectures/lec14.md#流水线策略) | 简答 |
| Q19 | 条件分支处理技术 | [Lec.14](../lectures/lec14.md#控制冒险与分支处理) | 简答 |
| Q20 | 时钟周期计算 | [Lec.3](../lectures/lec3.md#时钟) | 计算 |
