import type { Deck, Flashcard } from '../types/flashcard';

export function createSampleDecksAndCards(now: Date = new Date()): {
  decks: Deck[];
  cards: Flashcard[];
} {
  const isoNow = now.toISOString();
  const oneDayAgo = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
  const twoDaysLater = new Date(now.getTime() + 2 * 24 * 3600 * 1000).toISOString();
  const fiveDaysLater = new Date(now.getTime() + 5 * 24 * 3600 * 1000).toISOString();

  const decks: Deck[] = [
    {
      id: 'sample-deck-vocab',
      name: '考研英语核心词根',
      description: '高频学术词根与语境记忆，适合每日 10 分钟间隔重复巩固',
      createdAt: isoNow,
    },
    {
      id: 'sample-deck-network',
      name: '计算机网络高频考点',
      description: 'TCP/HTTP/DNS 核心原理与经典问答/挖空卡组合',
      createdAt: isoNow,
    },
    {
      id: 'sample-deck-memory',
      name: '科学记忆与学习法',
      description: 'FSRS 间隔重复与主动回忆核心概念速记',
      createdAt: isoNow,
    },
  ];

  const cards: Flashcard[] = [
    {
      id: 'sample-card-1',
      deckId: 'sample-deck-vocab',
      type: 'cloze',
      front: '词根 {{c1::spect::看}} 表示“看”，由此派生出 prospect（前景）、retrospect（回顾）与 {{c2::introspect}}（内省）。',
      back: '词根 spect = 看；intro-（向内）+ spect = 内省、自我审视。',
      tags: ['词根', '高频'],
      state: 'new',
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      due: isoNow,
      lastReview: null,
      createdAt: isoNow,
    },
    {
      id: 'sample-card-2',
      deckId: 'sample-deck-vocab',
      type: 'qa',
      front: 'ubiquitous 是什么意思？请给出一个常见搭配。',
      back: 'adj. 无处不在的、普遍存在的（词根 ubiqu- = 到处）。常见搭配：ubiquitous computing（普适计算）、ubiquitous presence。',
      tags: ['核心词汇'],
      state: 'review',
      stability: 3.17,
      difficulty: 5.2,
      elapsedDays: 1,
      scheduledDays: 3,
      reps: 2,
      lapses: 0,
      due: isoNow,
      lastReview: oneDayAgo,
      createdAt: oneDayAgo,
    },
    {
      id: 'sample-card-3',
      deckId: 'sample-deck-vocab',
      type: 'cloze',
      front: '动词 {{c1::mitigate}} 表示“减轻、缓和（风险或痛苦）”，常与 risk / impact 搭配使用。',
      back: 'mitigate v. 缓解、减轻；名词形式为 mitigation。',
      tags: ['高频动词'],
      state: 'review',
      stability: 8.4,
      difficulty: 4.5,
      elapsedDays: 2,
      scheduledDays: 8,
      reps: 3,
      lapses: 0,
      due: twoDaysLater,
      lastReview: oneDayAgo,
      createdAt: oneDayAgo,
    },
    {
      id: 'sample-card-4',
      deckId: 'sample-deck-network',
      type: 'qa',
      front: 'TCP 建立连接为什么需要三次握手，而不是两次？',
      back: '核心原因有二：1) 防止已失效的旧连接请求报文突然传到服务端，导致服务端误开连接浪费资源；2) 确保通信双方都能确认彼此的发送与接收序列号（SYN/ACK）同步正常。',
      tags: ['TCP', '面试高频'],
      state: 'new',
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      due: isoNow,
      lastReview: null,
      createdAt: isoNow,
    },
    {
      id: 'sample-card-5',
      deckId: 'sample-deck-network',
      type: 'cloze',
      front: 'HTTP 状态码中，{{c1::301}} 表示永久重定向，{{c2::302}} 表示临时重定向，而 {{c3::304}} 表示资源未修改可命中本地缓存。',
      back: '301 Moved Permanently；302 Found；304 Not Modified。',
      tags: ['HTTP', '状态码'],
      state: 'new',
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      due: isoNow,
      lastReview: null,
      createdAt: isoNow,
    },
    {
      id: 'sample-card-6',
      deckId: 'sample-deck-network',
      type: 'qa',
      front: 'HTTPS 在握手阶段是如何结合非对称加密与对称加密的？',
      back: '握手阶段使用非对称加密（如 ECDHE + RSA/ECDSA 证书验证）安全协商并交换会话密钥；真正传输应用数据时改用高效的对称加密（如 AES-GCM），兼顾安全性与性能。',
      tags: ['TLS', '安全'],
      state: 'review',
      stability: 12.6,
      difficulty: 4.1,
      elapsedDays: 3,
      scheduledDays: 12,
      reps: 4,
      lapses: 0,
      due: fiveDaysLater,
      lastReview: oneDayAgo,
      createdAt: oneDayAgo,
    },
    {
      id: 'sample-card-7',
      deckId: 'sample-deck-memory',
      type: 'cloze',
      front: 'FSRS-5 记忆模型使用三个核心状态量描述单张卡片：记忆稳定度 {{c1::Stability (S)}}、记忆难度 {{c2::Difficulty (D)}} 与当前回忆概率 {{c3::Retrievability (R)}}。',
      back: '当经过时间 t 等于稳定度 S 时，回忆概率 R 恰好降至 90%。',
      tags: ['FSRS-5', '记忆原理'],
      state: 'new',
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      due: isoNow,
      lastReview: null,
      createdAt: isoNow,
    },
    {
      id: 'sample-card-8',
      deckId: 'sample-deck-memory',
      type: 'qa',
      front: '什么是“提取练习效应”（Testing Effect）？为什么闪卡比反复划线更有效？',
      back: '主动从大脑中检索答案的行为本身会显著强化神经通路，即便回忆过程稍显吃力，其长期保留率也远高于被动重读或画重点。',
      tags: ['认知科学'],
      state: 'new',
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      due: isoNow,
      lastReview: null,
      createdAt: isoNow,
    },
  ];

  return { decks, cards };
}

export const SAMPLE_NOTE_TEMPLATE = `# 操作系统核心考点
## 进程与线程的区别
进程是操作系统资源分配的基本单位，拥有独立的虚拟地址空间；线程是 CPU 调度的基本单位，同一进程内的多个线程共享地址空间与文件描述符。

- 虚拟内存：通过页表将进程的逻辑地址映射到物理内存或磁盘交换区，实现进程隔离与按需调页。
- 死锁的四个必要条件：**互斥条件**、**占有并等待**、**不可剥夺**、**循环等待**。
问：什么是局部性原理？
答：程序在执行时倾向于重复访问最近访问过的数据（时间局部性）以及相邻地址的数据（空间局部性），这是多级缓存高效工作的基石。`;
