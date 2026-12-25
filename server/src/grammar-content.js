/**
 * 内置语法课程：6 类 × 3 课，面向读 Datasheet / 手册 / Issue 的嵌入式工程师。
 * 每课固定字段：id、category、title、summary、intro、points、examples、mistakes、tip。
 */

export const GRAMMAR_CATEGORIES = [
  {
    name: '句子骨架',
    lessons: [
      {
        id: 'basic-sentence-patterns',
        category: '句子骨架',
        title: '五种基本句型：先找主语和谓语',
        summary: '技术句子再长，骨架也只有五种；先定位主语和谓语，再挂修饰成分。',
        intro:
          '读技术文档时，句子长是因为后面挂了从句、介词短语和分词。把它们先拿掉，剩下的就是五种基本句型之一。先找主语和谓语（或系动词），就能判断谁对谁做了什么。',
        points: [
          {
            title: '主谓（SV）与主谓宾（SVO）',
            body: 'The oscillator starts.（主谓）The watchdog resets the MCU.（主谓宾）不及物动词后面不需要宾语；reset 这类及物动词后面通常要接宾语。'
          },
          {
            title: '主系表（SVC）',
            body: 'The output is low. / The flag remains set. be 动词和 remain / become / seem 这类系动词后面接表语（形容词、名词或介词短语），不要误当成被动语态。'
          },
          {
            title: '双宾语（SVOO）与宾语补足语（SVOC）',
            body: 'The host sends the device a command.（SVOO：device 是间接宾语，command 是直接宾语）The driver keeps the bus idle.（SVOC：idle 补充说明 bus 的状态）。常见补语动词还有 make / leave / call / consider。'
          },
          {
            title: '拆长句的顺序',
            body: '第一步划掉介词短语和从句，第二步找谓语，第三步确认谓语的主语和宾语。例如 "The value stored in the register is cleared by writing a one." 的主干是 The value is cleared。'
          }
        ],
        examples: [
          {
            en: 'The oscillator starts when the enable bit is set.',
            zh: '使能位置位时，振荡器启动。',
            note: '主干 The oscillator starts（SV），when 从句说明时间。'
          },
          {
            en: 'The host sends the device a command byte.',
            zh: '主机向器件发送一个命令字节。',
            note: 'SVOO：the device 是间接宾语，a command byte 是直接宾语。'
          },
          {
            en: 'The driver keeps the bus idle until the transfer completes.',
            zh: '驱动让总线保持空闲，直到传输结束。',
            note: 'SVOC：idle 是宾语补足语；until 引导时间状语从句。'
          },
          {
            en: 'The flag remains set after the interrupt is cleared.',
            zh: '中断清零后该标志仍保持置位。',
            note: 'remains 是系动词，set 作表语；after 引导时间状语从句。'
          }
        ],
        mistakes: [
          {
            wrong: 'The device powered on, the LED turns on.',
            right: 'When the device is powered on, the LED turns on.',
            why: '两个完整句子不能只用逗号连接；要么加连词，要么拆成两句。'
          },
          {
            wrong: 'The driver makes the bus to be idle.',
            right: 'The driver keeps the bus idle.',
            why: 'make / keep + 宾语 + 形容词（补语）时不加 to be；keep 更符合“保持”的语义。'
          }
        ],
        tip: '长句先找谓语动词：它前面是主语，后面是宾语或表语，剩下的都是修饰。'
      },
      {
        id: 'nouns-articles',
        category: '句子骨架',
        title: '名词、单复数与冠词：a / an / the 在文档里的分工',
        summary: '可数不可数决定有没有复数；a / an 是“某一个”，the 是“双方都知道的那个”。',
        intro:
          'Datasheet 里 register、pin、bit 都是可数名词，information、firmware、hardware 是不可数名词。冠词用错会直接改变句子的意思：a register 是“某个寄存器”，the register 是“上文说到的或唯一确定的那个寄存器”。',
        points: [
          {
            title: '可数与不可数',
            body: '可数名词有单复数：a pin / two pins / three clock cycles。不可数名词没有复数，也不直接加 a/an：information、firmware、hardware、memory（作“存储”讲时）、power。要计数时用 a piece of information 或量词。'
          },
          {
            title: 'a / an：引入一个不确定的对象',
            body: '第一次提到某物、或表示“任意一个”时用 a/an：a pull-up resistor、an interrupt、an 8-bit timer。判断用 a 还是 an 看后面单词的读音，不是看字母：an hour、a USB port（USB 读作 /juː/）。'
          },
          {
            title: 'the：特指或唯一',
            body: '特指上文出现过、语境唯一或双方都知道的对象用 the：the status register（该芯片唯一的状态寄存器）、the value written to the register。文档里 the device / the host 常指本段讨论的那一个器件或主机。'
          },
          {
            title: '零冠词与复数泛指',
            body: '泛指一类事物时，可数名词用复数不加冠词（Registers are cleared on reset.），不可数名词直接不加冠词（Firmware is stored in flash.）。固定搭配里有零冠词：in low-power mode、at room temperature、by default。'
          }
        ],
        examples: [
          {
            en: 'An 8-bit timer can generate an interrupt every millisecond.',
            zh: '8 位定时器可以每毫秒产生一次中断。',
            note: 'an 用于元音读音开头的 8（eight）；第一次提到 timer 和 interrupt 用不定冠词。'
          },
          {
            en: 'Write the value to the status register.',
            zh: '把该值写入状态寄存器。',
            note: 'the status register 指该外设唯一的状态寄存器，双方都清楚是哪一个。'
          },
          {
            en: 'Registers are cleared to their reset values after a power-on reset.',
            zh: '上电复位后，寄存器被清为复位值。',
            note: '复数泛指所有寄存器；a power-on reset 表示一次上电复位事件。'
          },
          {
            en: 'Firmware is stored in flash and copied to RAM at startup.',
            zh: '固件存放在 Flash 中，启动时被复制到 RAM。',
            note: 'firmware 是不可数名词，不加 a，也没有复数。'
          }
        ],
        mistakes: [
          {
            wrong: 'The driver reads the informations from the sensor.',
            right: 'The driver reads the information from the sensor.',
            why: 'information 是不可数名词，没有复数形式。'
          },
          {
            wrong: 'Configure pin as input.',
            right: 'Configure the pin as an input.',
            why: '特指某个引脚用 the；input 是可数名词，泛指一种模式时用 an input。'
          }
        ],
        tip: '先判断名词可不可数，再判断“泛指还是特指”：泛指用复数或零冠词，特指用 the。'
      },
      {
        id: 'subject-verb-agreement',
        category: '句子骨架',
        title: '主谓一致：真正的主语在哪里',
        summary: '谓语和真正的主语保持单复数一致；介词短语、插入语和 of 结构最容易看错。',
        intro:
          '技术句子常把主语和谓语隔开：The number of interrupts that occur during calibration is ...。谓语跟的是中心词 number，不是离它最近的 interrupts。判断主谓一致时，先把修饰成分拿掉。',
        points: [
          {
            title: '中心词决定单复数',
            body: 'The set of registers is updated.（中心词是 set，单数）The registers in the bank are cleared.（中心词是 registers，复数）。of 短语、with / together with、as well as 等插入成分不改变主语单复数。'
          },
          {
            title: 'the number of 与 a number of',
            body: 'The number of retries is limited to three.（数量，单数谓语）A number of retries were required.（许多次重试，复数谓语）。同理，a series of tests is ...（series 单复数同形，这里看作单数）。'
          },
          {
            title: 'each / every / one of / either / neither',
            body: 'Each pin has a pull-up resistor. / Every register is reset. / One of the pins is shared with the debug interface. 这些词作主语时谓语用单数；但 each of the pins 后面接复数名词，谓语仍用单数。'
          },
          {
            title: 'there be 与并列主语',
            body: 'there be 的 be 动词跟后面的真正主语一致：There is one interrupt source. / There are two interrupt sources. 由 or / nor / either ... or 连接的主语，谓语与最近的主语一致（就近原则）。'
          }
        ],
        examples: [
          {
            en: 'The number of retries is limited to three.',
            zh: '重试次数被限制为三次。',
            note: '中心词 number 单数，所以用 is。'
          },
          {
            en: 'A number of retries were required before the bus recovered.',
            zh: '总线恢复前需要重试多次。',
            note: 'a number of 表示“许多”，主语是复数概念，谓语用 were。'
          },
          {
            en: 'Each channel has an independent conversion result register.',
            zh: '每个通道都有一个独立的转换结果寄存器。',
            note: 'each channel 作主语，谓语用单数 has。'
          },
          {
            en: 'There are two clock sources available on this device.',
            zh: '该器件有两个可用的时钟源。',
            note: 'there be 与后面的 two clock sources 保持一致，用 are。'
          }
        ],
        mistakes: [
          {
            wrong: 'The list of supported commands are shown in Table 5.',
            right: 'The list of supported commands is shown in Table 5.',
            why: '真正的主语是单数的 list，不是 commands；of 短语只是修饰。'
          },
          {
            wrong: 'One of the pins are shared with the debug interface.',
            right: 'One of the pins is shared with the debug interface.',
            why: '主语中心词是 one，谓语用单数。'
          }
        ],
        tip: '划掉 of、with、that 引导的修饰成分，剩下的中心词才决定谓语单复数。'
      }
    ]
  },
  {
    name: '时态与语态',
    lessons: [
      {
        id: 'simple-present',
        category: '时态与语态',
        title: '一般现在时：描述规格、特性和器件行为',
        summary: 'Datasheet 说“器件会怎样”时几乎都用一般现在时；第三人称单数的 -s 别漏。',
        intro:
          '规格书描述的是器件的固定特性，不是正在发生的动作，所以用一般现在时：The device supports ... / The register is cleared when ...。时间或条件状语从句里，主句描述将来行为也用一般现在时。',
        points: [
          {
            title: '描述能力与特性',
            body: 'The device supports three operating modes. / The ADC has a 12-bit resolution. 客观事实、规格参数、引脚功能都用一般现在时；不要用 is supporting 这类进行时。'
          },
          {
            title: '主句描述行为、从句用一般现在时',
            body: 'When the timer overflows, the interrupt flag is set. / If the CRC check fails, the receiver discards the frame. 主句和从句都用一般现在时，表示“每次条件满足都会这样”。'
          },
          {
            title: '第三人称单数',
            body: '主语是 he / she / it 或单数名词时，谓语动词加 -s / -es：The driver checks the flag. / The oscillator runs at 8 MHz. / The pin goes high. 情态动词（can / must）和 be 动词例外。'
          },
          {
            title: '被动语态与系表结构的现在时',
            body: 'is + 过去分词：The register is cleared. / The pin is pulled up. is + 形容词：The output is low. 两者形式相同，要根据过去分词和形容词的含义区分。'
          }
        ],
        examples: [
          {
            en: 'The device supports three operating modes: run, sleep, and deep sleep.',
            zh: '该器件支持三种工作模式：运行、睡眠和深度睡眠。',
            note: '规格特性，用一般现在时 supports，不用 is supporting。'
          },
          {
            en: 'When the FIFO becomes full, the receiver stops accepting data.',
            zh: '当 FIFO 变满时，接收器停止接收数据。',
            note: 'when 从句和主句都用一般现在时，表示每次都会发生。'
          },
          {
            en: 'The watchdog timer resets the MCU if the firmware does not refresh it in time.',
            zh: '如果固件没有及时刷新看门狗，看门狗会复位 MCU。',
            note: 'if 从句用一般现在时 does not refresh，主句用 resets。'
          },
          {
            en: 'The output is low when the enable signal is asserted.',
            zh: '使能信号有效时，输出为低。',
            note: 'is low 是系表结构；is asserted 是被动语态。'
          }
        ],
        mistakes: [
          {
            wrong: 'The device is supporting three communication interfaces.',
            right: 'The device supports three communication interfaces.',
            why: '描述规格特性用一般现在时，不用现在进行时。'
          },
          {
            wrong: 'If the buffer will fill, the driver will send an error code.',
            right: 'If the buffer fills, the driver sends an error code.',
            why: '条件从句用一般现在时表将来，不用 will；主句描述器件固定行为时用一般现在时，描述将来结果时也可以用 will。'
          }
        ],
        tip: '看到 Datasheet 里的“会、能、在……时”，先想一般现在时；单数主语的谓语别忘了 -s。'
      },
      {
        id: 'past-vs-present-perfect',
        category: '时态与语态',
        title: '一般过去时 vs 现在完成时：测试结果与变更记录',
        summary: '说“当时发生了什么”用一般过去时；说“到现在为止已经完成了什么”用现在完成时。',
        intro:
          '测试报告、Issue 和 commit message 里最常混淆的两个时态。一般过去时把动作放在过去某个时间点；现在完成时强调过去的动作对现在的影响或“到目前为止”的完成度。',
        points: [
          {
            title: '一般过去时：过去某时发生',
            body: 'The test failed on the first board. / We changed the clock divider to 8. 句子常带明确时间：yesterday、last week、in revision B、during the first run。动作结束，与现在无关。'
          },
          {
            title: '现在完成时：截至目前已完成',
            body: 'We have fixed the issue in the latest driver. / The test has passed on all five boards. 结构 have/has + 过去分词；常与 so far、already、just、since、for 连用。'
          },
          {
            title: '与一般过去时的区别',
            body: 'I fixed the bug yesterday.（只陈述昨天修了）I have fixed the bug.（现在它是好的，强调结果）。Issue 里写复现步骤用一般过去时；写当前影响或变更结果用现在完成时。'
          },
          {
            title: '常见时间状语',
            body: '一般过去时：ago、last ...、in 2023、when the device booted。现在完成时：since 2.1、for three days、so far、recently、already、yet。注意：表示持续到现在用现在完成时（The test has passed for two days.）；如果动作已经结束、只陈述过去的一段经历，用一般过去时（The test passed for two days before we changed the setup.）。'
          }
        ],
        examples: [
          {
            en: 'The test failed on the first board, but it passed on the second one.',
            zh: '测试在第一块板上失败，但在第二块板上通过了。',
            note: '描述已经完成的测试，用一般过去时。'
          },
          {
            en: 'We have fixed the issue in the latest driver.',
            zh: '我们已经在最新驱动中修复了该问题。',
            note: '强调现在的结果：问题已修复。'
          },
          {
            en: 'The driver has supported this mode since version 2.1.',
            zh: '自 2.1 版本起，该驱动一直支持这一模式。',
            note: 'since + 过去时间点，用现在完成时表示持续到现在。'
          },
          {
            en: 'We reproduced the issue on the target board and captured the trace.',
            zh: '我们在目标板上复现了该问题并抓取了跟踪记录。',
            note: '叙述复现过程的动作，用一般过去时。'
          }
        ],
        mistakes: [
          {
            wrong: 'We have fixed the bug yesterday.',
            right: 'We fixed the bug yesterday.',
            why: '有了明确的过去时间 yesterday，不能用现在完成时。'
          },
          {
            wrong: 'The test passed since two days.',
            right: 'The test has passed for two days.',
            why: '“持续两天”用 for + 时间段；since 后面接时间点（since Monday）。'
          }
        ],
        tip: '看有没有明确的过去时间点：有就用一般过去时；想说“到现在为止/现在好了”就用现在完成时。'
      },
      {
        id: 'passive-voice',
        category: '时态与语态',
        title: '被动语态：Datasheet 为什么总写 is required',
        summary: '文档关心“发生了什么”，不关心“谁做的”，所以大量使用 be + 过去分词。',
        intro:
          'Datasheet 和手册描述的是器件的客观行为或要求，执行者往往是用户或环境，没必要写出来，于是被动语态到处都是：The register must be written before the transfer starts. / The pin is pulled up internally. 读懂 be + 过去分词，是读技术文档的基本功。',
        points: [
          {
            title: '结构与时态',
            body: '被动语态 = be（按需要的时态变化）+ 过去分词：is required / was measured / has been fixed / must be configured / is being changed。情态动词后面用 be + 过去分词：must be set、should be cleared、can be disabled。'
          },
          {
            title: '什么时候用被动',
            body: '动作的执行者不重要或显而易见时：The register is cleared by writing a one. 要求或规范时：The pin must be left floating. 描述测试或过程时：The output was measured at 3.3 V.'
          },
          {
            title: 'by 短语什么时候保留',
            body: '需要说明执行者时用 by：The signal is sampled by the ADC. / The frame was sent by the host. 在 Datasheet 里 by + 动名词（by writing、by setting）更常表示“通过某种方式”，不是执行者。'
          },
          {
            title: '被动 vs 系表结构',
            body: 'is + 过去分词可能是被动（The flag is cleared by software.），也可能是系表（The flag is cleared. 表示状态）。判断依据是：有没有动作发生、有没有 by / 施动者、上下文是否强调动作。'
          }
        ],
        examples: [
          {
            en: 'The register must be written before the transfer starts.',
            zh: '必须在传输开始前写入该寄存器。',
            note: '情态动词 must + be + 过去分词，表要求。'
          },
          {
            en: 'The output voltage was measured at 3.3 V.',
            zh: '输出电压测得为 3.3 V。',
            note: '一般过去时的被动语态，执行者（测试者）被省略。'
          },
          {
            en: 'The interrupt flag is cleared by writing one to the status register.',
            zh: '通过向状态寄存器写入 1 来清除中断标志。',
            note: 'by + 动名词说明方式，不是施动者。'
          },
          {
            en: 'The new driver has been tested on three different boards.',
            zh: '新驱动已在三块不同的板上测试过。',
            note: '现在完成时的被动语态：has been + 过去分词。'
          }
        ],
        mistakes: [
          {
            wrong: 'The interrupt flag is clear by software.',
            right: 'The interrupt flag is cleared by software.',
            why: '被动语态需要过去分词 cleared；clear 是形容词或动词原形。'
          },
          {
            wrong: 'The device must be configure before use.',
            right: 'The device must be configured before use.',
            why: 'be 后面要用过去分词 configured。'
          }
        ],
        tip: '看到 be 动词，先看后面是不是过去分词：是就按“被……”理解；同时注意情态动词后面必须是 be + 过去分词。'
      }
    ]
  },
  {
    name: '情态与虚拟',
    lessons: [
      {
        id: 'modals-spec',
        category: '情态与虚拟',
        title: 'must / shall / should / may：规范里的力度',
        summary: '这四个词决定一句话是“必须”“应当”“建议”还是“可以”，读规范时必须分清。',
        intro:
          '在 RFC、协议标准和 Datasheet 里，must / shall / should / may 有明确的规范性含义。把 should 读成 must 会误解要求，把 may 读成 must 会给自己加不必要的工作。',
        points: [
          {
            title: 'must / shall：强制要求',
            body: 'must 表示绝对要求；shall 在正式规范里同样表示强制要求（常用于条款：The device shall respond within 10 ms.）。否定 must not / shall not 表示禁止。'
          },
          {
            title: 'should：推荐但不强制',
            body: 'should 表示“建议、推荐”，不满足通常不算错误，但可能需要说明理由。Datasheet 里的 It is recommended that ... 和 should 语气接近。'
          },
          {
            title: 'may：可选或可能',
            body: 'may 表示“允许”或“可能”：The device may enter sleep mode automatically. 在要求列表里，may 表示可选项，不是必须实现的功能。'
          },
          {
            title: 'can：能力或可能性',
            body: 'can 表示“能够”或“可能”，通常不是规范要求：The pin can be used as an input. 不要用 can 表达“必须”。'
          }
        ],
        examples: [
          {
            en: 'The host shall send the command within 10 ms after receiving the request.',
            zh: '主机应在收到请求后 10 毫秒内发送命令。',
            note: 'shall 在规范里是强制要求，等同于 must。'
          },
          {
            en: 'The device must not drive the bus while the reset signal is asserted.',
            zh: '复位信号有效期间，器件不得驱动总线。',
            note: 'must not 表示禁止。'
          },
          {
            en: 'The firmware should clear the flag before enabling the interrupt.',
            zh: '建议固件在使能中断前清除标志。',
            note: 'should 是推荐做法，不是硬性要求。'
          },
          {
            en: 'The device may enter sleep mode when the bus becomes idle.',
            zh: '总线空闲时，器件可能进入睡眠模式。',
            note: 'may 表示可能发生的动作，也可能是可选行为。'
          }
        ],
        mistakes: [
          {
            wrong: 'The device should respond within 10 ms.（协议要求必须响应时）',
            right: 'The device shall respond within 10 ms.',
            why: '协议里强制要求用 shall / must；should 只表示建议，会弱化要求。'
          },
          {
            wrong: '把 The device can support I2C. 当作“必须支持”',
            right: 'The device must support I2C.',
            why: 'can 表示能力，不表示规范要求；读规范时要按 must / shall 找强制项。'
          }
        ],
        tip: '读规范时给四个词排个强度：must / shall（必须）> should（建议）> may（可以）> can（能够）。'
      },
      {
        id: 'conditionals',
        category: '情态与虚拟',
        title: 'if / when / unless / provided that：条件与前提',
        summary: 'unless 等于 if not；provided that 是“只有在……条件下”；条件从句用一般现在时表将来。',
        intro:
          '技术文档的行为描述几乎都带条件。分清 if（如果）、when（当……时）、unless（除非）、provided that（前提是），才能知道什么情况下会发生什么。',
        points: [
          {
            title: 'if 与 when',
            body: 'if 强调不确定的条件：If the CRC check fails, the frame is discarded. when 强调每次条件满足都会发生：When the FIFO is empty, the transmitter stops. 在行为描述里两者都用一般现在时。'
          },
          {
            title: 'unless = if not',
            body: 'The device enters sleep mode unless the wake-up pin is high. = 如果唤醒引脚不是高电平，器件就进入睡眠模式。unless 从句本身已经是否定含义，不要再加 not。'
          },
          {
            title: 'provided that / as long as',
            body: 'provided that 表示“只有满足……前提才”：The register keeps its value provided that the backup supply is present. as long as 更口语化，意思接近。'
          },
          {
            title: '时间/条件从句用一般现在时表将来',
            body: 'If the timeout expires, the driver retries the transfer. 不要写成 If the timeout will expire。主句表将来结果时可以用 will：If the check fails, the host will request a retransmission.'
          }
        ],
        examples: [
          {
            en: 'If the CRC check fails, the receiver discards the frame.',
            zh: '如果 CRC 校验失败，接收器会丢弃该帧。',
            note: 'if 条件 + 一般现在时，主句描述固定行为。'
          },
          {
            en: 'The transmitter waits until the FIFO has space available.',
            zh: '发送器会等待，直到 FIFO 有可用空间。',
            note: 'until 引导时间状语从句，表示“直到……为止”。'
          },
          {
            en: 'The device stays in sleep mode unless the wake-up pin is asserted.',
            zh: '除非唤醒引脚有效，否则器件保持睡眠模式。',
            note: 'unless = if not，从句用一般现在时。'
          },
          {
            en: 'The operation completes provided that the supply voltage stays above 3.0 V.',
            zh: '只有在电源电压保持在 3.0 V 以上的前提下，操作才会完成。',
            note: 'provided that 表示必要前提。'
          }
        ],
        mistakes: [
          {
            wrong: 'Unless the pin is not high, the device stays in reset.',
            right: 'Unless the pin is high, the device stays in reset.',
            why: 'unless 本身含否定，再加 not 会变成双重否定。'
          },
          {
            wrong: 'If the buffer will fill, the driver will stop the transfer.',
            right: 'If the buffer fills, the driver stops the transfer.',
            why: '条件从句里用一般现在时表将来，不用 will。'
          }
        ],
        tip: '把 unless 换成 if not 检查语义；条件从句里先找“一般现在时”，看到 will 就要警惕。'
      },
      {
        id: 'subjunctive-requirements',
        category: '情态与虚拟',
        title: 'It is required that… 与虚拟语气：要求句里的动词原形',
        summary: 'require / recommend / suggest 等动词后的 that 从句常用“should + 动词原形”，正式写法省略 should，只留动词原形。',
        intro:
          '“It is required that the value be written before the transfer.” 这里的 be 不是错，而是虚拟语气：that 从句用动词原形（或 should + 动词原形），不管主语是单数还是复数。这类句式在安全手册和协议规范里很常见。',
        points: [
          {
            title: '虚拟语气的标志',
            body: 'It is required / recommended / necessary / important that ... + (should) + 动词原形：It is required that the pin be left floating. / It is recommended that the firmware not modify the register. 正式技术文档常省略 should，只留原形。'
          },
          {
            title: 'ensure / make sure that 的从句',
            body: 'Ensure that the register is written before the transfer starts. / Make sure that the flag is cleared. ensure 和 make sure 都不是虚拟语气的触发词，从句按正常陈述语气（is written / is cleared）使用，不要为了模仿虚拟语气写成 Ensure that the flag be cleared。'
          },
          {
            title: '否定与被动',
            body: '否定直接在动词原形前加 not：It is required that the device not drive the bus during reset. 需要用被动时，虚拟语气里同样是 be + 过去分词：It is required that the flag be cleared before the interrupt is enabled.'
          },
          {
            title: '与“要求某人做某事”区分',
            body: 'The host requires the device to respond within 10 ms. 这是 require sb. to do sth.，不用虚拟语气。The specification requires that the device respond within 10 ms. 这里 that 从句用动词原形 respond（或 should respond）。'
          }
        ],
        examples: [
          {
            en: 'It is required that the register be written before the transfer starts.',
            zh: '要求在传输开始前写入该寄存器。',
            note: 'that 从句用动词原形 be，是虚拟语气。'
          },
          {
            en: 'It is recommended that the firmware not enable the interrupt in the handler.',
            zh: '建议固件不要在中断处理函数里使能中断。',
            note: '否定虚拟语气：not + 动词原形 enable。'
          },
          {
            en: 'The specification requires that the device acknowledge each command within 50 ms.',
            zh: '规范要求器件在 50 毫秒内应答每条命令。',
            note: 'requires that + 动词原形 acknowledge。'
          },
          {
            en: 'Ensure that the flag is cleared before the interrupt is enabled.',
            zh: '确保在使能中断前清除该标志。',
            note: 'ensure that 后用正常陈述语气 is cleared。'
          }
        ],
        mistakes: [
          {
            wrong: 'It is required that the pin is left floating.',
            right: 'It is required that the pin be left floating.',
            why: 'require that 从句用虚拟语气（should be / be），不是陈述语气 is。'
          },
          {
            wrong: 'The specification requires that the device to respond within 10 ms.',
            right: 'The specification requires that the device respond within 10 ms.',
            why: 'that 从句里不需要 to；require sb. to do 和 require that sb. do 是两种结构。'
          }
        ],
        tip: '看到 It is required / recommended that，后面找动词原形：be、respond、not enable，都是虚拟语气。'
      }
    ]
  },
  {
    name: '从句',
    lessons: [
      {
        id: 'relative-clauses',
        category: '从句',
        title: '定语从句：which / that / whose 到底修饰谁',
        summary: '定语从句跟在名词后面修饰它；先找被修饰的名词（先行词），再看关系词在从句里充当什么成分。',
        intro:
          '技术句子里的长定语经常由 which / that / whose / where 引导：the register that stores the configuration、the flag whose value is latched。读的时候先找到先行词，再把从句拆出来单独理解。',
        points: [
          {
            title: '限制性与非限制性',
            body: '限制性定语从句不用逗号，限定先行词的范围：The register that controls the clock is read-only. 非限制性定语从句用逗号隔开，补充信息，可译为“而/这”：The device resets after 100 ms, which gives the host time to retry. 非限制性从句不能用 that。'
          },
          {
            title: '关系词的选择',
            body: '先行词是人用 who / whom；物用 which / that；表示所属用 whose：the pin whose function is selected by the register. 当代替 which / that 作宾语时，关系词可以省略：the value (that) the host writes。'
          },
          {
            title: '关系副词与介词 + which',
            body: 'where 表示地点/位置：the register where the configuration is stored；when 表示时间；why 表示原因。更正式的技术文档常用“介词 + which”：the pin to which the signal is routed. 注意介词不能丢。'
          },
          {
            title: 'which 指代整个句子',
            body: '逗号后的 which 可以指代前面整句话：The FIFO is disabled, which prevents further writes. 这时 which 不修饰某一个名词，翻译成“这/从而”。'
          }
        ],
        examples: [
          {
            en: 'The register that controls the clock source is read-only.',
            zh: '控制时钟源的那个寄存器是只读的。',
            note: '限制性定语从句修饰 register；关系词 that 作主语。'
          },
          {
            en: 'The device resets after 100 ms, which gives the host time to retry.',
            zh: '器件在 100 毫秒后复位，这给了主机重试的时间。',
            note: '逗号后的 which 指代整句话，不能用 that。'
          },
          {
            en: 'Any pin whose function is not used should be tied to ground.',
            zh: '任何功能未使用的引脚都应接地。',
            note: 'whose 在从句里作定语，修饰 function。'
          },
          {
            en: 'This is the register from which the calibration value is read.',
            zh: '这就是读取校准值的那个寄存器。',
            note: '介词 from + which，介词提前时不能换成 that。'
          }
        ],
        mistakes: [
          {
            wrong: 'The register which controls the clock source is read-only, is 32 bits wide.',
            right: 'The register that controls the clock source is read-only and is 32 bits wide.',
            why: '两个谓语不能靠逗号并排；要么用连词，要么拆句，别让读者以为第二个 which 从句修饰 register。'
          },
          {
            wrong: 'The device resets after 100 ms, that gives the host time to retry.',
            right: 'The device resets after 100 ms, which gives the host time to retry.',
            why: '非限制性定语从句（有逗号）不能用 that。'
          }
        ],
        tip: '见到 which / that，先往前找先行词；逗号 + which 往往指整句话。'
      },
      {
        id: 'adverbial-clauses',
        category: '从句',
        title: '状语从句：时间、原因、目的、结果、让步',
        summary: '状语从句说明主句的时间、原因、条件或让步；注意不能和 but 重复使用连词。',
        intro:
          '技术说明里大量使用 because、when、until、so that、although 等连接词。认出从句类型，就能判断两部分之间的逻辑关系；读长句时也可以先把状语从句整块拿掉，看主干。',
        points: [
          {
            title: '时间与条件',
            body: 'when / while / before / after / until / as soon as / once；if / unless / provided that。从句用一般现在时表将来：After the reset completes, the init routine runs. / Wait until the busy flag is cleared.'
          },
          {
            title: '原因与结果',
            body: 'because / since / as 引导原因；so / therefore 引导结果（so 是连词，therefore 是副词）。The transfer was aborted because the CRC check failed. / The flag is set, so the driver clears it in the handler.'
          },
          {
            title: '目的与让步',
            body: 'so that / in order that 引导目的：The buffer is flushed so that the next frame starts cleanly. although / though / even though 引导让步：Although the pin is configured as an input, it can still be read. 不能再加 but。'
          },
          {
            title: '连词不重复',
            body: 'because 和 so 不同时出现；although / though 和 but 不同时出现。中文里“因为……所以……”“虽然……但是……”可以连用，英文只能二选一。'
          }
        ],
        examples: [
          {
            en: 'Wait until the busy flag is cleared before starting the next conversion.',
            zh: '等待忙标志清零后再开始下一次转换。',
            note: 'until 引导时间状语从句；before + 动名词作时间状语。'
          },
          {
            en: 'The transfer was aborted because the CRC check failed.',
            zh: '由于 CRC 校验失败，传输被中止。',
            note: 'because 引导原因状语从句。'
          },
          {
            en: 'The buffer is flushed so that the next frame starts cleanly.',
            zh: '缓冲区被清空，以便下一帧干净地开始。',
            note: 'so that 引导目的状语从句。'
          },
          {
            en: 'Although the pin is configured as an input, it can still be read.',
            zh: '尽管该引脚被配置为输入，它仍然可以被读取。',
            note: 'although 引导让步状语从句，主句前不再加 but。'
          }
        ],
        mistakes: [
          {
            wrong: 'Because the CRC check failed, so the transfer was aborted.',
            right: 'Because the CRC check failed, the transfer was aborted.',
            why: 'because 和 so 不能同时连接同一个主从关系，中文习惯不能直译。'
          },
          {
            wrong: 'Although the pin is an input, but it can still be read.',
            right: 'Although the pin is an input, it can still be read.',
            why: 'although 和 but 只能保留一个。'
          }
        ],
        tip: '英文一个主从关系只用一个连词：because 不配 so，although 不配 but。'
      },
      {
        id: 'noun-clauses',
        category: '从句',
        title: '名词性从句：that / what / whether 怎么接',
        summary: '名词性从句在句子里当主语、宾语、表语或同位语；that 不充当成分，what 充当成分。',
        intro:
          '技术文档里常见的宾语从句有：The datasheet states that ... / Check whether the flag is set. 主语从句有：What the device sends depends on the mode. 分清 that 与 what、if 与 whether 是关键。',
        points: [
          {
            title: 'that：陈述事实，从句成分完整',
            body: 'The datasheet states that the pin is 5 V tolerant. that 只起连接作用，在从句里不充当任何成分，常可省略（宾语从句中）。但主语从句和同位语从句里的 that 通常不省：That the pin is 5 V tolerant is stated in Section 3.'
          },
          {
            title: 'what：相当于 the thing(s) that',
            body: 'What the driver sends is a command byte. = The thing that the driver sends is ... what 在从句里作宾语或主语，不能省略；不要用 that 代替。'
          },
          {
            title: 'whether / if：是否',
            body: 'Check whether the flag is set. 宾语从句里 whether 和 if 都可以；但介词后、主语位置、与 or not 连用只能用 whether：It depends on whether the flag is set. / Whether the transfer succeeds depends on the CRC.'
          },
          {
            title: '同位语从句',
            body: 'The fact that the FIFO overflowed indicates a timing problem. 从句解释前面的名词 fact / idea / requirement / assumption 的内容；that 不充当成分，不能换成 which。'
          }
        ],
        examples: [
          {
            en: 'The datasheet states that the input is 5 V tolerant.',
            zh: '数据手册指出该输入可耐受 5 V。',
            note: 'that 引导宾语从句，从句成分完整，that 可省略。'
          },
          {
            en: 'What the device sends depends on the selected mode.',
            zh: '器件发送什么取决于所选的模式。',
            note: 'what 引导主语从句，并在从句中作 sends 的宾语。'
          },
          {
            en: 'The driver checks whether the CRC matches the received frame.',
            zh: '驱动检查 CRC 是否与收到的帧匹配。',
            note: 'whether 引导宾语从句，表示“是否”。'
          },
          {
            en: 'The fact that the FIFO overflowed indicates a timing problem.',
            zh: 'FIFO 溢出这一事实说明存在时序问题。',
            note: 'that 引导同位语从句，解释 fact 的内容。'
          }
        ],
        mistakes: [
          {
            wrong: 'The driver reads what the status register contains the error flag.',
            right: 'The driver checks whether the status register contains the error flag.',
            why: 'what 在从句里必须充当成分；这里从句成分完整，应该用 whether / that。'
          },
          {
            wrong: 'It depends on if the flag is set.',
            right: 'It depends on whether the flag is set.',
            why: '介词后面只能用 whether，不能用 if。'
          }
        ],
        tip: '看从句缺不缺成分：缺成分用 what；不缺成分、只陈述事实用 that；表示“是否”优先 whether。'
      }
    ]
  },
  {
    name: '非谓语与修饰',
    lessons: [
      {
        id: 'infinitives',
        category: '非谓语与修饰',
        title: '不定式：to do 表目的与后置修饰',
        summary: 'to + 动词原形可以表目的、修饰名词，也常接在某些动词和形容词后面。',
        intro:
          '“The device needs to be configured before use.” 里的 to be configured 是不定式的被动式；“To reduce power, the firmware disables the radio.” 里的 to reduce 表目的。不定式在技术文档里主要有三种作用：目的、后置定语、动词/形容词的补足语。',
        points: [
          {
            title: '表目的',
            body: 'To reduce power consumption, the driver disables the unused peripherals. = In order to reduce ... 目的不定式可以放句首或句末；句首更正式，也更容易读。技术写作里也可以说 by doing sth，但 by 侧重方式。'
          },
          {
            title: '后置修饰名词',
            body: 'the first device to respond（第一个响应的设备）；the data to be transmitted（待发送的数据）；the time needed to complete the conversion。被修饰名词与不定式之间常是“将要/需要”的关系；被动意义用 to be + 过去分词。'
          },
          {
            title: '接在动词/形容词后',
            body: 'The host needs to send the command. / The driver is able to detect the error. / The device is designed to operate at 3.3 V. 常见搭配：need to、have to、be able to、be required to、be designed to、fail to。'
          },
          {
            title: '不定式的时态与否定',
            body: '完成式 to have done 表示动作在谓语之前：The device is reported to have passed the test. 否定把 not 放在 to 前面：The driver decided not to retry. 不要写成 to not retry（正式写作中）。'
          }
        ],
        examples: [
          {
            en: 'To reduce power consumption, the driver disables the unused peripherals.',
            zh: '为降低功耗，驱动关闭未使用的外设。',
            note: 'To + 动词原形放句首表目的，相当于 In order to。'
          },
          {
            en: 'The first device to respond becomes the bus master.',
            zh: '第一个作出响应的器件成为总线主机。',
            note: 'to respond 作后置定语，修饰 the first device。'
          },
          {
            en: 'The data to be transmitted is stored in the FIFO.',
            zh: '待发送的数据存放在 FIFO 中。',
            note: 'to be transmitted 是不定式的被动式，修饰 data。'
          },
          {
            en: 'The firmware failed to initialize the peripheral.',
            zh: '固件初始化外设失败。',
            note: 'fail to do sth 表示“未能做某事”。'
          }
        ],
        mistakes: [
          {
            wrong: 'To reduce the noise, the capacitor is placed close to the pin.',
            right: 'The capacitor is placed close to the pin to reduce the noise.',
            why: '句首不定式的逻辑主语应与主句主语一致；如果主句主语是 capacitor，读者会以为 capacitor 是“为了降低噪声而主动做某事”。放句末更清楚。'
          },
          {
            wrong: 'The driver decided to not retry the transfer.',
            right: 'The driver decided not to retry the transfer.',
            why: '正式写作中否定词 not 放在不定式符号 to 前面。'
          }
        ],
        tip: '看到 to + 动词原形：句首多是目的，名词后多是修饰，动词/形容词后是固定搭配。'
      },
      {
        id: 'gerunds',
        category: '非谓语与修饰',
        title: '动名词：介词后面的动词要加 -ing',
        summary: '介词（before / after / by / without / on）后面的动词必须用 -ing；动名词也可以作主语。',
        intro:
          '“by writing a one”“before enabling the interrupt”“without waiting for the ACK”都是介词 + 动名词。这是技术英语里最高频的结构之一。中文说“通过写 1”“在使能中断之前”，英文不能直接用动词原形。',
        points: [
          {
            title: '介词 + 动名词',
            body: 'by writing / before enabling / after receiving / without waiting / instead of polling / on detecting the error。介词后面出现动词，一律变成 -ing 形式；这是语法硬规则。'
          },
          {
            title: '动名词作主语',
            body: 'Configuring the pin as an input requires two register writes. / Polling the status register wastes CPU time. 动名词短语作主语时，谓语用单数；也可以改用 To configure ... 表达目的，但语义略有不同。'
          },
          {
            title: '常见动词 + 动名词',
            body: 'avoid、consider、finish、keep、postpone、suggest 等动词后接动名词：The driver avoids blocking the interrupt handler. / The firmware keeps polling the flag. start / begin / continue 后面可接不定式或动名词，技术文档中不定式更常见。'
          },
          {
            title: '动名词的被动与完成式',
            body: '被动：The register needs being written 说法不自然，常用 needs to be written 或 requires writing。完成式：After having written the register, ... 技术文档里一般直接用 After writing the register, ... 更简洁。'
          }
        ],
        examples: [
          {
            en: 'The flag is cleared by writing a one to the status register.',
            zh: '通过向状态寄存器写入 1 来清除标志。',
            note: 'by + 动名词 writing 表方式。'
          },
          {
            en: 'Wait for the ACK without blocking the interrupt handler.',
            zh: '等待 ACK，同时不阻塞中断处理函数。',
            note: 'without + 动名词 blocking。'
          },
          {
            en: 'Configuring the pin as an input requires two register writes.',
            zh: '把引脚配置为输入需要写两个寄存器。',
            note: '动名词短语 Configuring ... 作主语，谓语用单数 requires。'
          },
          {
            en: 'The driver avoids polling the status register in a tight loop.',
            zh: '驱动避免在紧凑循环里轮询状态寄存器。',
            note: 'avoid 后面接动名词 polling。'
          }
        ],
        mistakes: [
          {
            wrong: 'The flag is cleared by write one to the status register.',
            right: 'The flag is cleared by writing one to the status register.',
            why: '介词 by 后面的动词必须用 -ing 形式。'
          },
          {
            wrong: 'Before enable the interrupt, clear the pending flag.',
            right: 'Before enabling the interrupt, clear the pending flag.',
            why: 'before 在这里是介词，后面接动名词 enabling。'
          }
        ],
        tip: '看到介词就先准备好动名词：by doing、before doing、without doing、instead of doing。'
      },
      {
        id: 'participles',
        category: '非谓语与修饰',
        title: '分词：-ing 与 -ed 作定语和状语的区别',
        summary: '现在分词 -ing 表主动或进行，过去分词 -ed 表被动或完成；作后置定语时尤其要注意。',
        intro:
          '“the data stored in the buffer”（被存储的数据）、“the device connected to the bus”（连接到总线的器件）、“the rising edge”（上升沿）都是分词作定语。把 -ing 和 -ed 搞反，会把“被……”和“正在……”完全颠倒。',
        points: [
          {
            title: '现在分词 vs 过去分词',
            body: '-ing：主动或正在进行，如 a rising edge（正在上升的沿）、the running task（正在运行的任务）、the device requiring calibration（需要校准的器件）。-ed：被动或已完成，如 the stored data（被存储的数据）、the configured register（已配置的寄存器）、the failed test（失败的测试）。'
          },
          {
            title: '后置定语',
            body: 'the data stored in the FIFO = the data that is stored in the FIFO；the device connected to the I2C bus = the device that is connected to the I2C bus；the tasks running on the MCU = the tasks that are running on the MCU。长后置定语在 Datasheet 里比定语从句更常见。'
          },
          {
            title: '分词短语作状语',
            body: 'When compared with the previous version, the new driver uses less memory. 或 Compared with the previous version, the new driver uses less memory. 分词短语的逻辑主语要与主句主语一致；否则会变成“悬垂分词”。'
          },
          {
            title: '分词作形容词的区别',
            body: 'confusing（令人困惑的）vs confused（感到困惑的）；interesting vs interested。技术写作里更常见的对比：a blocking call（会阻塞的调用）vs a blocked task（被阻塞的任务），意思完全不同。'
          }
        ],
        examples: [
          {
            en: 'The data stored in the buffer is sent by DMA.',
            zh: '缓冲区中存储的数据由 DMA 发送。',
            note: 'stored in the buffer 是过去分词短语作后置定语，表被动。'
          },
          {
            en: 'The device connected to the I2C bus must be configured first.',
            zh: '连接到 I2C 总线的器件必须先配置。',
            note: 'connected to the I2C bus 是过去分词短语，修饰 device。'
          },
          {
            en: 'The rising edge of the clock latches the input data.',
            zh: '时钟的上升沿锁存输入数据。',
            note: 'rising 是现在分词作定语，表示正在上升的沿。'
          },
          {
            en: 'Compared with the previous version, the new driver uses less memory.',
            zh: '与上一版本相比，新驱动占用更少内存。',
            note: 'Compared with ... 是过去分词短语作状语，逻辑主语是 the new driver。'
          }
        ],
        mistakes: [
          {
            wrong: 'The data storing in the buffer is sent by DMA.',
            right: 'The data stored in the buffer is sent by DMA.',
            why: '数据是“被存储”的，用过去分词 stored，不是现在分词 storing。'
          },
          {
            wrong: 'The register configuring by the host is read-only.',
            right: 'The register configured by the host is read-only.',
            why: '寄存器是“被配置”的，用过去分词 configured；by the host 说明动作执行者。'
          }
        ],
        tip: '名词后面的 -ing 常表主动/进行，-ed 常表被动/完成；不确定时把它还原成定语从句（that is ... / that does ...）检查。'
      }
    ]
  },
  {
    name: '技术文档高频结构',
    lessons: [
      {
        id: 'imperative-manual',
        category: '技术文档高频结构',
        title: '祈使句与说明书用语：Refer to / See / Ensure that',
        summary: '手册里的操作说明常用祈使句，省略主语 you；语气从“请参阅”到“必须确保”各有固定说法。',
        intro:
          'Datasheet 和用户手册的步骤说明大量使用祈使句：Configure、Write、Set、Wait、Do not ...。它直接对读者下指令，没有主语。配套的常用句还有 Refer to Section X / See Figure Y / Ensure that ... / Note that ...。',
        points: [
          {
            title: '基本祈使句',
            body: 'Configure the pin as an input. / Write 0x55 to the control register. / Wait for the busy flag to clear. 动词原形开头，主语 you 被省略；否定用 Do not + 动词原形：Do not exceed the maximum rating.'
          },
          {
            title: 'Refer to / See / Note that',
            body: 'Refer to Section 4.2 for details. / See Figure 3 for the timing diagram. / Note that the register is cleared on reset. Refer to 更正式，See 更简洁；Note that 用来提醒注意事项，后面接完整从句。'
          },
          {
            title: 'Ensure that / Make sure that',
            body: 'Ensure that the supply voltage is stable before releasing reset. / Make sure that the interrupt flag is cleared. 两者意思接近；Ensure that 后接完整从句，不是 ensure to do sth（除非是“确保做某事”的语义）。'
          },
          {
            title: 'Please 与语气',
            body: 'Please refer to ... 更客气，常用于邮件和注释；命令式的技术步骤通常不加 Please。Never / Do not 表示禁止；avoid + 动名词也可以表建议：Avoid writing to the register while the transfer is in progress.'
          }
        ],
        examples: [
          {
            en: 'Refer to Section 4.2 for the clock configuration details.',
            zh: '时钟配置的详细信息请参见第 4.2 节。',
            note: '祈使句 + Refer to ... for ... 是交叉引用的固定句型。'
          },
          {
            en: 'Ensure that the busy flag is cleared before writing the next byte.',
            zh: '写入下一个字节前，确保忙标志已清零。',
            note: 'Ensure that 后接完整从句。'
          },
          {
            en: 'Do not write to the configuration register while the transfer is in progress.',
            zh: '传输进行期间不要写配置寄存器。',
            note: 'Do not + 动词原形表示禁止。'
          },
          {
            en: 'Avoid enabling the interrupt before the handler is installed.',
            zh: '在安装处理函数之前避免使能中断。',
            note: 'Avoid + 动名词 enabling；主句省略主语 you。'
          }
        ],
        mistakes: [
          {
            wrong: 'Refer to Section 4.2 for the clock configuration details are given.',
            right: 'Refer to Section 4.2 for the clock configuration details.',
            why: 'Refer to 是祈使句，后面不能再接一个没有连接的谓语 are given。'
          },
          {
            wrong: 'Ensure to clear the flag before enabling the interrupt.',
            right: 'Ensure that the flag is cleared before enabling the interrupt.',
            why: 'ensure 后面不直接接 to do；常用 ensure that + 从句，或 ensure + 名词。'
          }
        ],
        tip: '说明书里先看句首动词：是原形就是祈使句，动作主语就是“你/操作者”。'
      },
      {
        id: 'comparisons-quantities',
        category: '技术文档高频结构',
        title: '比较与数量：no more than / at least / not ... until',
        summary: '规格书里的数量表达都很精确：最多、至少、不超过、直到……才；注意 less / fewer 与比较对象。',
        intro:
          '读参数表时，一个“最多”和一个“至少”会改变设计余量。常见结构有 no more than（不超过）、at least（至少）、up to（最多可达）、as ... as（和……一样）、not ... until（直到……才）。',
        points: [
          {
            title: '上限与下限',
            body: 'no more than / at most = 不超过；at least / no less than = 至少；up to = 最多可达（语气比 no more than 宽泛）；more than / less than。The current must not exceed 50 mA. / The delay is at least two clock cycles.'
          },
          {
            title: 'as ... as 与比较级',
            body: 'Keep the trace as short as possible. / The new driver is faster than the old one. 比较级前可以加 much / slightly / significantly 表示程度：The new version uses significantly less memory than the previous one.'
          },
          {
            title: 'less 与 fewer',
            body: 'less 修饰不可数名词：less power、less memory（memory 作“存储量”讲时不可数）。fewer 修饰可数名词复数：fewer interrupts、fewer clock cycles。技术写作里 less than 10 ms 是时间/数值，不算可数名词，仍用 less than。'
          },
          {
            title: 'not ... until 与 range from ... to ...',
            body: 'The device does not leave reset until the supply voltage reaches 3.0 V. = 直到电压到 3.0 V 才退出复位。The operating temperature ranges from −40 °C to 85 °C. / The timeout can be set anywhere from 1 ms to 10 s.'
          }
        ],
        examples: [
          {
            en: 'The current must not exceed 50 mA in any operating mode.',
            zh: '在任何工作模式下，电流都不得超过 50 mA。',
            note: 'not exceed = 不超过；must not 表禁止。'
          },
          {
            en: 'The signal must be stable for at least two clock cycles before it is sampled.',
            zh: '信号在被采样前必须至少稳定两个时钟周期。',
            note: 'at least + 数量表示下限；for + 时间段。'
          },
          {
            en: 'The device does not leave reset until the supply voltage reaches 3.0 V.',
            zh: '直到电源电压达到 3.0 V，器件才退出复位。',
            note: 'not ... until 表示“直到……才”。'
          },
          {
            en: 'The new driver uses less memory and generates fewer interrupts.',
            zh: '新驱动占用更少内存，产生的中断也更少。',
            note: 'less 修饰不可数 memory；fewer 修饰可数 interrupts。'
          }
        ],
        mistakes: [
          {
            wrong: 'The current must not exceed than 50 mA.',
            right: 'The current must not exceed 50 mA.',
            why: 'exceed 是及物动词，后面直接接数值，不需要 than。'
          },
          {
            wrong: 'The device leaves reset until the supply voltage reaches 3.0 V.',
            right: 'The device does not leave reset until the supply voltage reaches 3.0 V.',
            why: 'leave reset 是瞬间动作，不能直接接 until 表示“持续到某时”；要表达“直到电压达到 3.0 V 才退出复位”，用 not ... until，或改成 The device stays in reset until the supply voltage reaches 3.0 V。'
          }
        ],
        tip: '把 no more than 读成 ≤，at least 读成 ≥；not ... until 读成“直到……才”。'
      },
      {
        id: 'fixed-expressions-prepositions',
        category: '技术文档高频结构',
        title: '固定表达与介词搭配：prior to / in the event of / unless otherwise specified',
        summary: '技术文档里有一批词典不解释、但天天出现的固定表达；整块记住比逐词翻译快。',
        intro:
          '这类短语在 Datasheet、协议和 Issue 里出现频率极高：prior to、in the event of、with respect to、unless otherwise specified、subject to、provided that。它们通常可以整体替换成一个更简单的词，先学会替换，再学会使用。',
        points: [
          {
            title: '时间与条件',
            body: 'prior to = before：Prior to power-up, all I/O pins are high-impedance. in the event of = if ... happens：In the event of a bus error, the driver retries. unless otherwise specified = 除非另有说明：Unless otherwise specified, all voltages are referenced to GND. provided that = 只要/前提是。'
          },
          {
            title: '关于与范围',
            body: 'with respect to = about / regarding：No change is required with respect to the timing. in terms of = 在……方面：The two modes are identical in terms of power consumption. subject to = 受……约束/可能发生变化：Specifications are subject to change without notice. as of = 自……起：As of firmware 2.1, the driver supports this mode.'
          },
          {
            title: '方式与例外',
            body: 'according to = 根据（来源）：According to the datasheet, the pin is 5 V tolerant. via = 通过（途径）：The command is sent via the debug interface. except for = 除了：All pins are 3.3 V tolerant except for the VBAT pin.'
          },
          {
            title: '介词搭配不能按中文直译',
            body: 'depend on（取决于）、result in（导致）、result from（由……造成）、comply with（符合）、refer to（参见）、consist of（由……组成）、substitute A for B（用 A 代替 B）。记住整个搭配，不要只记动词。'
          }
        ],
        examples: [
          {
            en: 'Prior to power-up, all I/O pins are in a high-impedance state.',
            zh: '上电之前，所有 I/O 引脚都处于高阻态。',
            note: 'prior to = before，比 before 更正式。'
          },
          {
            en: 'In the event of a bus error, the driver retries the transaction.',
            zh: '发生总线错误时，驱动会重试该事务。',
            note: 'in the event of = if ... happens，后面接名词。'
          },
          {
            en: 'Unless otherwise specified, all voltages are referenced to GND.',
            zh: '除非另有说明，所有电压均以 GND 为参考。',
            note: 'Datasheet 高频开头；are referenced to 表示“以……为参考”。'
          },
          {
            en: 'All pins are 3.3 V tolerant except for the VBAT pin.',
            zh: '除 VBAT 引脚外，所有引脚都可耐受 3.3 V。',
            note: 'except for 表示“除了……之外”。'
          }
        ],
        mistakes: [
          {
            wrong: 'According to the error flag is set, the transfer failed.',
            right: 'The error flag is set, so the transfer failed.',
            why: 'according to 后面接名词（来源），不能接一个完整句子。'
          },
          {
            wrong: 'The driver complies to the USB specification.',
            right: 'The driver complies with the USB specification.',
            why: 'comply with 是固定搭配，不是 to。'
          }
        ],
        tip: '把这些短语当作“词组单词”整体背：prior to = before，in the event of = if，with respect to = about，provided that = only if。'
      }
    ]
  }
];
