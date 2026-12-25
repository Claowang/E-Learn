/**
 * 内置的每日内容库：没配大模型 API Key、或大模型生成失败时使用。
 * 内容按日期确定性轮换，不落库也能做到同一天稳定、每天变化。
 */

export const FALLBACK_SENTENCES = [
  {
    en: 'The device enters low-power mode when the wake-up pin is asserted low.',
    zh: '当唤醒引脚被拉低（有效）时，器件进入低功耗模式。',
    note: 'asserted low 表示「有效电平为低」；when 引导时间状语从句，主句用一般现在时描述器件行为。',
    keyPhrases: [
      { en: 'low-power mode', zh: '低功耗模式' },
      { en: 'asserted low', zh: '拉低有效' }
    ]
  },
  {
    en: 'Unless otherwise specified, all timing parameters are measured at 25 °C.',
    zh: '除非另有说明，所有时序参数均在 25 °C 下测得。',
    note: 'Unless otherwise specified 是 Datasheet 的高频开头，等于「如果没有特别说明」；被动语态 are measured 是文档常态。',
    keyPhrases: [
      { en: 'unless otherwise specified', zh: '除非另有说明' },
      { en: 'timing parameters', zh: '时序参数' }
    ]
  },
  {
    en: 'The watchdog timer must be refreshed before the timeout period expires, or the system will be reset.',
    zh: '必须在超时周期结束前刷新看门狗定时器，否则系统将被复位。',
    note: 'must be + 过去分词表强制要求；or 在这里表示「否则」。',
    keyPhrases: [
      { en: 'watchdog timer', zh: '看门狗定时器' },
      { en: 'timeout period', zh: '超时周期' }
    ]
  },
  {
    en: 'The errata states that the I2C peripheral may lose the first byte after a clock stretch.',
    zh: '勘误表指出，I2C 外设在时钟延展后可能丢失第一个字节。',
    note: 'errata 是 erratum 的复数，Datasheet 里常指「勘误」；states that 后接宾语从句。',
    keyPhrases: [
      { en: 'clock stretch', zh: '时钟延展' },
      { en: 'errata', zh: '勘误（表）' }
    ]
  },
  {
    en: 'Configure the GPIO pin as an input with the internal pull-up enabled.',
    zh: '将该 GPIO 引脚配置为输入，并使能内部上拉。',
    note: '说明书常用祈使句；with + 名词 + 过去分词（with the pull-up enabled）表示「在……状态下」。',
    keyPhrases: [
      { en: 'pull-up', zh: '上拉' },
      { en: 'configure ... as', zh: '把……配置为……' }
    ]
  },
  {
    en: 'The DMA controller transfers data from the ADC buffer to memory without CPU intervention.',
    zh: 'DMA 控制器把数据从 ADC 缓冲区传输到内存，无需 CPU 干预。',
    note: 'without + 名词表示「无需……」；transfers from ... to ... 描述数据通路。',
    keyPhrases: [
      { en: 'DMA controller', zh: 'DMA 控制器' },
      { en: 'without CPU intervention', zh: '无需 CPU 干预' }
    ]
  },
  {
    en: 'In the event of a bus error, the firmware should retry the transaction up to three times.',
    zh: '发生总线错误时，固件应最多重试该事务三次。',
    note: 'In the event of 等于 if ... happens；up to + 数字表示「最多」。',
    keyPhrases: [
      { en: 'in the event of', zh: '在……发生时' },
      { en: 'up to three times', zh: '最多三次' }
    ]
  },
  {
    en: 'The interrupt latency depends on the number of higher-priority interrupts currently active.',
    zh: '中断延迟取决于当前处于活动状态的更高优先级中断的数量。',
    note: 'depend on 后接名词；the number of + 复数名词表示「……的数量」，谓语用单数。',
    keyPhrases: [
      { en: 'interrupt latency', zh: '中断延迟' },
      { en: 'the number of', zh: '……的数量' }
    ]
  },
  {
    en: 'Ensure that the supply voltage remains within the recommended operating range during power-up.',
    zh: '上电期间确保电源电压保持在推荐的工作范围内。',
    note: 'Ensure that 后接完整从句（主语 + 谓语）；during + 名词表示「在……期间」。',
    keyPhrases: [
      { en: 'supply voltage', zh: '电源电压' },
      { en: 'operating range', zh: '工作范围' }
    ]
  },
  {
    en: 'The register is cleared by writing a one to the corresponding bit.',
    zh: '向对应位写入 1 即可清零该寄存器。',
    note: 'by + 动名词 writing 表方式；这是「写 1 清零」寄存器的标准英文写法。',
    keyPhrases: [
      { en: 'corresponding bit', zh: '对应位' },
      { en: 'by writing a one', zh: '通过写入 1' }
    ]
  },
  {
    en: 'It is recommended to add a 100 nF decoupling capacitor close to each supply pin.',
    zh: '建议在每个电源引脚附近放置一个 100 nF 的去耦电容。',
    note: 'It is recommended to do sth 表示「建议做某事」；close to 表位置「靠近」。',
    keyPhrases: [
      { en: 'decoupling capacitor', zh: '去耦电容' },
      { en: 'it is recommended to', zh: '建议……' }
    ]
  },
  {
    en: 'The measured current exceeded the maximum rating, so the test was aborted.',
    zh: '测得电流超过了最大额定值，因此测试被中止。',
    note: 'exceed 表示「超过（限值）」；so 表结果；was aborted 是被动语态。',
    keyPhrases: [
      { en: 'maximum rating', zh: '最大额定值' },
      { en: 'aborted', zh: '中止' }
    ]
  },
  {
    en: 'Please refer to Section 4.2 for the details of the clock configuration.',
    zh: '时钟配置的详细信息请参见第 4.2 节。',
    note: 'refer to ... for ... 是手册里最常见的交叉引用句型；Section 首字母大写。',
    keyPhrases: [
      { en: 'refer to', zh: '参见' },
      { en: 'clock configuration', zh: '时钟配置' }
    ]
  },
  {
    en: 'The firmware update failed because the bootloader could not verify the signature.',
    zh: '固件更新失败，因为引导程序无法验证签名。',
    note: 'because 引导原因状语从句；could not verify 表示当时做不到。',
    keyPhrases: [
      { en: 'firmware update', zh: '固件更新' },
      { en: 'bootloader', zh: '引导程序' }
    ]
  },
  {
    en: 'A debounce delay of 20 ms is sufficient to filter out the mechanical bounce.',
    zh: '20 ms 的消抖延迟足以滤除机械抖动。',
    note: 'is sufficient to do 表示「足以做某事」；a delay of 20 ms 是「of + 数量」作后置定语。',
    keyPhrases: [
      { en: 'debounce delay', zh: '消抖延迟' },
      { en: 'filter out', zh: '滤除' }
    ]
  },
  {
    en: 'The signal must be stable for at least two clock cycles before it is sampled.',
    zh: '信号在被采样之前必须至少保持两个时钟周期的稳定。',
    note: 'for + 时间段表持续时间；before 引导时间状语从句，从句用一般现在时。',
    keyPhrases: [
      { en: 'clock cycles', zh: '时钟周期' },
      { en: 'at least', zh: '至少' }
    ]
  },
  {
    en: 'This issue occurs only when the UART receiver is enabled while the baud rate is being changed.',
    zh: '只有当 UART 接收器在波特率正在改变时被使能，才会出现该问题。',
    note: 'while 引导时间状语从句；is being changed 是现在进行时的被动语态，强调「正在被修改」。',
    keyPhrases: [
      { en: 'baud rate', zh: '波特率' },
      { en: 'is being changed', zh: '正在被修改' }
    ]
  },
  {
    en: 'The host acknowledges each received packet by sending a response within 50 ms.',
    zh: '主机通过在 50 ms 内发送响应来确认每个收到的数据包。',
    note: 'by + 动名词表方式；within + 时间表示「在……之内」。',
    keyPhrases: [
      { en: 'acknowledge', zh: '确认（应答）' },
      { en: 'within 50 ms', zh: '在 50 毫秒内' }
    ]
  },
  {
    en: 'Do not exceed the absolute maximum ratings listed in Table 3.',
    zh: '不要超过表 3 中列出的绝对最大额定值。',
    note: 'Do not 开头的禁止祈使句；listed in Table 3 是过去分词短语作后置定语，等于 which are listed in Table 3。',
    keyPhrases: [
      { en: 'absolute maximum ratings', zh: '绝对最大额定值' },
      { en: 'listed in', zh: '列于' }
    ]
  },
  {
    en: 'The new driver reduces the power consumption by allowing the radio to sleep between transmissions.',
    zh: '新驱动允许射频在两次传输之间休眠，从而降低功耗。',
    note: 'by + 动名词表示手段；between transmissions 表示「在两次传输之间」。',
    keyPhrases: [
      { en: 'power consumption', zh: '功耗' },
      { en: 'between transmissions', zh: '在两次传输之间' }
    ]
  },
  {
    en: 'When the FIFO is full, further writes are ignored until the status register is read.',
    zh: '当 FIFO 满时，后续写入会被忽略，直到读取状态寄存器为止。',
    note: 'until 引导时间状语从句；further writes 表示「进一步的写入」。',
    keyPhrases: [
      { en: 'FIFO', zh: '先进先出缓冲区' },
      { en: 'status register', zh: '状态寄存器' }
    ]
  },
  {
    en: 'The datasheet specifies a typical propagation delay of 12 ns at room temperature.',
    zh: '数据手册规定，室温下典型传播延迟为 12 ns。',
    note: 'specify 表示「明确规定」；a ... of + 数值是参数描述的常用结构。',
    keyPhrases: [
      { en: 'propagation delay', zh: '传播延迟' },
      { en: 'typical', zh: '典型值' }
    ]
  },
  {
    en: 'The host and the device must agree on the same clock polarity before the transfer starts.',
    zh: '传输开始前，主机与器件必须就时钟极性达成一致。',
    note: 'agree on 表示「就……取得一致」；before 引导时间状语从句。',
    keyPhrases: [
      { en: 'clock polarity', zh: '时钟极性' },
      { en: 'agree on', zh: '就……达成一致' }
    ]
  },
  {
    en: 'Because the pin is shared with the debug interface, it must not be used as a general-purpose output.',
    zh: '由于该引脚与调试接口共用，不得将其用作通用输出。',
    note: 'Because 引导原因状语从句；be shared with 表示「与……共用」；must not 表禁止。',
    keyPhrases: [
      { en: 'shared with', zh: '与……共用' },
      { en: 'general-purpose output', zh: '通用输出' }
    ]
  }
];

export const FALLBACK_WORDS = [
  {
    word: 'assert',
    phonetic: '/əˈsɜːrt/',
    pos: 'v.',
    meaning: '置位；使有效；断言',
    domainNote: '在嵌入式语境里常说 signal is asserted，指信号处于有效电平（不一定是高电平）；固件里的 assert 则是断言检查。',
    example: 'The reset signal is asserted low for at least 10 ms.',
    exampleZh: '复位信号至少保持低有效 10 毫秒。'
  },
  {
    word: 'configure',
    phonetic: '/kənˈfɪɡjər/',
    pos: 'v.',
    meaning: '配置；设置',
    domainNote: '通过写寄存器选择引脚功能、时钟源或工作模式，文档中常与 as / for / to 搭配。',
    example: 'Configure the timer to generate a 1 kHz interrupt.',
    exampleZh: '把定时器配置为产生 1 kHz 中断。'
  },
  {
    word: 'debounce',
    phonetic: '/diːˈbaʊns/',
    pos: 'v.',
    meaning: '消抖；去除抖动',
    domainNote: '按键或机械触点闭合时会产生抖动，硬件 RC 或软件延时都可以 debounce。',
    example: 'Debounce the key input in software to avoid multiple interrupts.',
    exampleZh: '在软件中对按键输入消抖，避免多次中断。'
  },
  {
    word: 'trigger',
    phonetic: '/ˈtrɪɡər/',
    pos: 'v./n.',
    meaning: '触发；触发源',
    domainNote: '表示某个事件启动一次转换、中断或状态迁移；trigger source 指触发源。',
    example: 'An overflow triggers a transfer-complete interrupt.',
    exampleZh: '溢出会触发一次传输完成中断。'
  },
  {
    word: 'latch',
    phonetic: '/lætʃ/',
    pos: 'v./n.',
    meaning: '锁存；锁存器',
    domainNote: '把某一时刻的数据或状态保持住；latch up 常指 CMOS 闩锁效应。',
    example: 'The ADC result is latched when the conversion completes.',
    exampleZh: '转换完成时，ADC 结果被锁存。'
  },
  {
    word: 'poll',
    phonetic: '/poʊl/',
    pos: 'v.',
    meaning: '轮询；查询',
    domainNote: '反复读取状态寄存器判断设备是否就绪，与中断方式相对。',
    example: 'Instead of polling the status register, use the interrupt-driven API.',
    exampleZh: '不要轮询状态寄存器，改用中断驱动的 API。'
  },
  {
    word: 'initialize',
    phonetic: '/ɪˈnɪʃəlaɪz/',
    pos: 'v.',
    meaning: '初始化',
    domainNote: '上电后把外设和变量设置到确定状态；文档里常写 initialize ... to ...。',
    example: 'Initialize the structure to zero before passing it to the driver.',
    exampleZh: '把结构体传给驱动前先初始化为零。'
  },
  {
    word: 'enable',
    phonetic: '/ɪˈneɪbl/',
    pos: 'v.',
    meaning: '使能；开启',
    domainNote: '在寄存器语境里表示打开某功能或中断；enable 与 disable 成对出现。',
    example: 'Enable the receive interrupt in the control register.',
    exampleZh: '在控制寄存器中使能接收中断。'
  },
  {
    word: 'disable',
    phonetic: '/dɪsˈeɪbl/',
    pos: 'v.',
    meaning: '禁用；关闭',
    domainNote: '关闭功能或中断；disable interrupts 常指临时关中断。',
    example: 'Disable the watchdog before entering debug mode.',
    exampleZh: '进入调试模式前关闭看门狗。'
  },
  {
    word: 'reset',
    phonetic: '/ˌriːˈset/',
    pos: 'v./n.',
    meaning: '复位；重置',
    domainNote: '把器件或状态恢复到初始值；reset value 指寄存器复位值。',
    example: 'A power-on reset clears all registers to their default values.',
    exampleZh: '上电复位会把所有寄存器清为默认值。'
  },
  {
    word: 'interrupt',
    phonetic: '/ˌɪntəˈrʌpt/',
    pos: 'v./n.',
    meaning: '中断；打断',
    domainNote: '硬件或软件触发的事件，会打断当前执行流；interrupt handler 指中断处理函数。',
    example: 'The timer interrupt fires every millisecond.',
    exampleZh: '定时器中断每毫秒触发一次。'
  },
  {
    word: 'sample',
    phonetic: '/ˈsæmpl/',
    pos: 'v./n.',
    meaning: '采样；样本',
    domainNote: '在特定时刻读取模拟信号的值；sample rate 指采样率。',
    example: 'The ADC samples the channel four times and averages the results.',
    exampleZh: 'ADC 对该通道采样四次并对结果取平均。'
  },
  {
    word: 'capture',
    phonetic: '/ˈkæptʃər/',
    pos: 'v./n.',
    meaning: '捕获；采集',
    domainNote: '把输入信号或定时器计数值记录下来的动作；capture/compare 是定时器常见模式。',
    example: 'The input-capture unit records the timer value on each rising edge.',
    exampleZh: '输入捕获单元在每个上升沿记录定时器计数值。'
  },
  {
    word: 'calibrate',
    phonetic: '/ˈkælɪbreɪt/',
    pos: 'v.',
    meaning: '校准',
    domainNote: '通过已知参考值修正测量误差；calibration data 指校准数据。',
    example: 'Calibrate the internal oscillator against an external reference clock.',
    exampleZh: '使用外部参考时钟校准内部振荡器。'
  },
  {
    word: 'monitor',
    phonetic: '/ˈmɑːnɪtər/',
    pos: 'v./n.',
    meaning: '监测；监控',
    domainNote: '持续或周期性地观察某个量；可与 monitor for 搭配表示留意某种事件。',
    example: 'Monitor the brown-out detector flag during low-voltage testing.',
    exampleZh: '低压测试期间监测欠压检测标志。'
  },
  {
    word: 'refresh',
    phonetic: '/rɪˈfreʃ/',
    pos: 'v.',
    meaning: '刷新；重新写入',
    domainNote: '重新向看门狗或 DRAM 写入数据以维持其工作；refresh the watchdog 很常见。',
    example: 'Refresh the watchdog timer from the main loop every 500 ms.',
    exampleZh: '主循环每 500 毫秒刷新一次看门狗定时器。'
  },
  {
    word: 'transmit',
    phonetic: '/trænzˈmɪt/',
    pos: 'v.',
    meaning: '发送；传输',
    domainNote: '把数据或信号发出去；transmit buffer 是发送缓冲区。',
    example: 'The UART can transmit one byte every 87 µs at 115200 baud.',
    exampleZh: '在 115200 波特率下，UART 每 87 微秒可以发送一个字节。'
  },
  {
    word: 'receive',
    phonetic: '/rɪˈsiːv/',
    pos: 'v.',
    meaning: '接收',
    domainNote: '收到数据或信号；receive buffer / receive interrupt 是常见搭配。',
    example: 'The receiver stores each incoming byte in a 16-byte FIFO.',
    exampleZh: '接收器把每个到达的字节存入 16 字节的 FIFO。'
  },
  {
    word: 'acknowledge',
    phonetic: '/əkˈnɑːlɪdʒ/',
    pos: 'v.',
    meaning: '确认；应答',
    domainNote: '在协议中向对方确认已收到报文；ACK 是 acknowledgment 的缩写。',
    example: 'The slave acknowledges the address byte by pulling SDA low.',
    exampleZh: '从机通过拉低 SDA 来应答地址字节。'
  },
  {
    word: 'negotiate',
    phonetic: '/nɪˈɡoʊʃieɪt/',
    pos: 'v.',
    meaning: '协商；协商确定',
    domainNote: '通信双方在正式传输前确定速率、能力等参数；如 link negotiation。',
    example: 'Both ends negotiate the maximum packet size during connection setup.',
    exampleZh: '连接建立期间，两端协商最大报文长度。'
  },
  {
    word: 'enumerate',
    phonetic: '/ɪˈnuːməreɪt/',
    pos: 'v.',
    meaning: '枚举；逐一列出',
    domainNote: 'USB 主机识别设备并分配地址的过程叫 enumeration；文档中也指「列出各项」。',
    example: 'The host enumerates the device after the bus reset.',
    exampleZh: '总线复位后，主机会枚举该设备。'
  },
  {
    word: 'allocate',
    phonetic: '/ˈæləkeɪt/',
    pos: 'v.',
    meaning: '分配；分派',
    domainNote: '为缓冲区、内存或中断向量分配资源。',
    example: 'Allocate a DMA buffer before starting the transfer.',
    exampleZh: '启动传输前分配一块 DMA 缓冲区。'
  },
  {
    word: 'suspend',
    phonetic: '/səˈspend/',
    pos: 'v.',
    meaning: '挂起；暂停',
    domainNote: '让任务、总线或设备暂停工作但保留状态；suspend mode 指挂起模式。',
    example: 'The driver suspends the bus when no transfer has been requested for 10 ms.',
    exampleZh: '无传输请求超过 10 毫秒时，驱动挂起总线。'
  },
  {
    word: 'resume',
    phonetic: '/rɪˈzuːm/',
    pos: 'v.',
    meaning: '恢复；继续',
    domainNote: '从挂起或暂停状态回到运行；与 suspend 成对。',
    example: 'The MCU resumes normal operation after the wake-up event.',
    exampleZh: '唤醒事件后，MCU 恢复正常运行。'
  },
  {
    word: 'clamp',
    phonetic: '/klæmp/',
    pos: 'v./n.',
    meaning: '钳位；限制',
    domainNote: '把电压钳在某个范围内，或把数值限制在上下限内。',
    example: 'A Schottky diode clamps the input to the supply rail.',
    exampleZh: '肖特基二极管把输入钳位到电源轨。'
  },
  {
    word: 'toggle',
    phonetic: '/ˈtɑːɡl/',
    pos: 'v./n.',
    meaning: '翻转；切换',
    domainNote: '在两种状态间切换，如翻转引脚电平；toggle bit 指翻转位。',
    example: 'Writing a one toggles the output level of the pin.',
    exampleZh: '写入 1 会翻转该引脚的输出电平。'
  },
  {
    word: 'strobe',
    phonetic: '/stroʊb/',
    pos: 'v./n.',
    meaning: '选通；选通脉冲',
    domainNote: '用短暂的脉冲信号通知对方数据有效；strobe signal 指选通信号。',
    example: 'The data is valid while the strobe signal is high.',
    exampleZh: '选通信号为高期间数据有效。'
  },
  {
    word: 'multiplex',
    phonetic: '/ˈmʌltɪpleks/',
    pos: 'v.',
    meaning: '复用；多路复用',
    domainNote: '让多个信号共享一条线或一个外设；multiplexer 指多路复用器。',
    example: 'The pin can multiplex several peripheral functions.',
    exampleZh: '该引脚可以复用多种外设功能。'
  },
  {
    word: 'arbitrate',
    phonetic: '/ˈɑːrbɪtreɪt/',
    pos: 'v.',
    meaning: '仲裁',
    domainNote: '多个主设备同时请求总线时决定谁先使用；arbitration 是仲裁过程。',
    example: 'The CAN controller arbitrates between nodes that start transmitting simultaneously.',
    exampleZh: 'CAN 控制器在同时开始发送的节点之间进行仲裁。'
  },
  {
    word: 'terminate',
    phonetic: '/ˈtɜːrmɪneɪt/',
    pos: 'v.',
    meaning: '终止；端接',
    domainNote: '结束传输或进程；在信号完整性语境里还指「端接（匹配阻抗）」。',
    example: 'Terminate the high-speed clock line with a 50 Ω resistor.',
    exampleZh: '用 50 Ω 电阻端接高速时钟线。'
  },
  {
    word: 'propagate',
    phonetic: '/ˈprɑːpəɡeɪt/',
    pos: 'v.',
    meaning: '传播；传递',
    domainNote: '信号经过门电路或线路的传播；propagation delay 指传播延迟。',
    example: 'A glitch can propagate through several logic stages.',
    exampleZh: '毛刺可能经过多级逻辑传播。'
  },
  {
    word: 'synchronize',
    phonetic: '/ˈsɪŋkrənaɪz/',
    pos: 'v.',
    meaning: '同步',
    domainNote: '让两个时钟域或两个进程在时间上对齐；synchronizer 指同步器。',
    example: 'Synchronize the external input to the system clock before using it.',
    exampleZh: '使用外部输入前，先把它同步到系统时钟。'
  },
  {
    word: 'regulate',
    phonetic: '/ˈreɡjuleɪt/',
    pos: 'v.',
    meaning: '调节；稳压',
    domainNote: '保持电压、电流或速度稳定；regulator 指稳压器。',
    example: 'The LDO regulates the output to 3.3 V across the full load range.',
    exampleZh: '该 LDO 在全负载范围内把输出稳定在 3.3 V。'
  },
  {
    word: 'dissipate',
    phonetic: '/ˈdɪsɪpeɪt/',
    pos: 'v.',
    meaning: '耗散；消耗（功率）',
    domainNote: '把电能转化为热量；power dissipation 指功耗。',
    example: 'The transistor dissipates about 0.5 W during switching.',
    exampleZh: '开关过程中该晶体管耗散约 0.5 W 的功率。'
  },
  {
    word: 'tolerate',
    phonetic: '/ˈtɑːləreɪt/',
    pos: 'v.',
    meaning: '容忍；耐受',
    domainNote: '器件在不损坏或性能不下降的前提下承受某种条件；常与容差搭配。',
    example: 'The input tolerates a voltage up to 5 V even when the supply is off.',
    exampleZh: '即使电源关闭，该输入也能承受最高 5 V 的电压。'
  },
  {
    word: 'exceed',
    phonetic: '/ɪkˈsiːd/',
    pos: 'v.',
    meaning: '超过（限值）',
    domainNote: '超过规格或限制；常与 maximum / limit 搭配，是规格书里的高频动词。',
    example: 'Do not let the junction temperature exceed 125 °C.',
    exampleZh: '不要让结温超过 125 °C。'
  },
  {
    word: 'specify',
    phonetic: '/ˈspesɪfaɪ/',
    pos: 'v.',
    meaning: '明确规定；指定',
    domainNote: '数据手册给出参数或要求时的动词；文档中常用被动语态 is specified。',
    example: 'The datasheet specifies a minimum setup time of 5 ns.',
    exampleZh: '数据手册规定最小建立时间为 5 ns。'
  },
  {
    word: 'comply',
    phonetic: '/kəmˈplaɪ/',
    pos: 'v.',
    meaning: '符合；遵从',
    domainNote: '遵守接口标准或规范要求，常与 with 连用。',
    example: 'The transceiver complies with the USB 2.0 electrical specification.',
    exampleZh: '该收发器符合 USB 2.0 电气规范。'
  },
  {
    word: 'retain',
    phonetic: '/rɪˈteɪn/',
    pos: 'v.',
    meaning: '保留；保持',
    domainNote: '掉电或复位后仍保留数据或状态；常与 data / state 搭配。',
    example: 'The backup domain retains the register values while VDD is absent.',
    exampleZh: 'VDD 掉电期间，备份域仍保留寄存器值。'
  },
  {
    word: 'omit',
    phonetic: '/oʊˈmɪt/',
    pos: 'v.',
    meaning: '省略；遗漏',
    domainNote: '文档中表示「省略某器件或步骤」；被动式 is omitted 很常见。',
    example: 'The pull-up resistor can be omitted if the pin has an internal one.',
    exampleZh: '如果引脚已有内部上拉，可以省略外部上拉电阻。'
  },
  {
    word: 'append',
    phonetic: '/əˈpend/',
    pos: 'v.',
    meaning: '追加；附加',
    domainNote: '在数据末尾添加内容，如校验和或帧尾；也可表示给文件追加数据。',
    example: 'The transmitter appends a CRC to every frame.',
    exampleZh: '发送器为每个帧附加一个 CRC。'
  },
  {
    word: 'expire',
    phonetic: '/ɪkˈspaɪər/',
    pos: 'v.',
    meaning: '到期；失效',
    domainNote: '定时器或超时时间到达；常与 timeout / deadline 搭配。',
    example: 'If the response timeout expires, the driver retries the request.',
    exampleZh: '如果响应超时到期，驱动重试该请求。'
  },
  {
    word: 'align',
    phonetic: '/əˈlaɪn/',
    pos: 'v.',
    meaning: '对齐；使一致',
    domainNote: '内存地址对齐、数据位对齐，或让行为与规范一致；alignment 是名词。',
    example: 'Align the buffer to a 4-byte boundary for DMA transfers.',
    exampleZh: '为 DMA 传输把缓冲区按 4 字节边界对齐。'
  },
  {
    word: 'derive',
    phonetic: '/dɪˈraɪv/',
    pos: 'v.',
    meaning: '推导；获得',
    domainNote: '从某个来源计算或得到参数；常与 from 连用。',
    example: 'The baud rate is derived from the peripheral clock divided by 16.',
    exampleZh: '波特率由外设时钟除以 16 得到。'
  },
  {
    word: 'invert',
    phonetic: '/ɪnˈvɜːrt/',
    pos: 'v.',
    meaning: '反相；反转',
    domainNote: '把信号或逻辑取反；inverted 可表示低有效。',
    example: 'The enable signal is inverted before it reaches the gate.',
    exampleZh: '使能信号在到达门电路前先被反相。'
  },
  {
    word: 'bypass',
    phonetic: '/ˈbaɪpæs/',
    pos: 'v./n.',
    meaning: '旁路；绕过',
    domainNote: '跳过某个电路级或软件层，如 bypass capacitor 旁路电容。',
    example: 'Each supply pin needs a bypass capacitor placed close to it.',
    exampleZh: '每个电源引脚都需要一个靠近它放置的旁路电容。'
  },
  {
    word: 'isolate',
    phonetic: '/ˈaɪsəleɪt/',
    pos: 'v.',
    meaning: '隔离',
    domainNote: '用光耦、电容或逻辑把两个电路或域隔开，避免干扰或共享地。',
    example: 'An optocoupler isolates the control circuit from the high-voltage side.',
    exampleZh: '光耦把控制电路与高压侧隔离。'
  },
  {
    word: 'nominal',
    phonetic: '/ˈnɑːmɪnl/',
    pos: 'adj.',
    meaning: '标称的；额定的',
    domainNote: '规格书里的典型或额定值，如 nominal voltage 标称电压。',
    example: 'The nominal supply voltage is 3.3 V, with a tolerance of ±5%.',
    exampleZh: '标称电源电压为 3.3 V，容差为 ±5%。'
  },
  {
    word: 'robust',
    phonetic: '/roʊˈbʌst/',
    pos: 'adj.',
    meaning: '鲁棒的；健壮的',
    domainNote: '在噪声、异常输入或边界条件下仍能可靠工作。',
    example: 'A robust driver checks the error flags before reading the data.',
    exampleZh: '健壮的驱动在读取数据前检查错误标志。'
  },
  {
    word: 'mandatory',
    phonetic: '/ˈmændətɔːri/',
    pos: 'adj.',
    meaning: '强制性的；必选的',
    domainNote: '规范或协议要求必须满足的，与 optional 相对。',
    example: 'The mandatory fields must be filled in before the frame is sent.',
    exampleZh: '发送帧之前必须填写必填字段。'
  },
  {
    word: 'redundant',
    phonetic: '/rɪˈdʌndənt/',
    pos: 'adj.',
    meaning: '冗余的；多余的',
    domainNote: '为可靠性增加备份（冗余设计），或指不必要的重复内容。',
    example: 'The power supply uses two redundant regulators for fault tolerance.',
    exampleZh: '电源使用两个冗余稳压器来提高容错能力。'
  }
];

function positiveMod(value, length) {
  return ((value % length) + length) % length;
}

/** 自 1970-01-01 起的整数天，与服务器时区无关。 */
export function dayIndex(day) {
  const [year, month, date] = String(day).split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, date) / 86400000);
}

export function fallbackSentence(day) {
  return FALLBACK_SENTENCES[positiveMod(dayIndex(day), FALLBACK_SENTENCES.length)];
}

export function pickFallbackWords(day, count = 5, exclude = []) {
  const excluded = new Set((exclude || []).map((word) => String(word).trim().toLowerCase()));
  const picked = [];
  const start = positiveMod(dayIndex(day) * 5, FALLBACK_WORDS.length);
  for (let offset = 0; offset < FALLBACK_WORDS.length && picked.length < count; offset += 1) {
    const word = FALLBACK_WORDS[(start + offset) % FALLBACK_WORDS.length];
    const key = word.word.toLowerCase();
    if (excluded.has(key)) continue;
    excluded.add(key);
    picked.push(word);
  }
  return picked;
}
