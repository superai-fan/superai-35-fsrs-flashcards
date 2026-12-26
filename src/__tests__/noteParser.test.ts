import { describe, expect, it } from 'vitest';
import { parseNotesToFlashcards } from '../lib/noteParser';
import {
  extractClozeAnswers,
  hasClozeSyntax,
  renderClozePlainFront,
} from '../lib/cloze';

describe('离线中文笔记制卡与挖空语法解析', () => {
  it('能够识别问/答对、标题段落与加粗关键词并拆解为闪卡草稿', () => {
    const notes = `# 计算机组成原理
## 缓存命中率
缓存命中率是指 CPU 访问数据时在高速缓存中直接找到所需数据的比例。

- 流水线冒险：分为**结构冒险**、**数据冒险**与**控制冒险**三类。
问：什么是局部性原理？
答：包括时间局部性与空间局部性。`;

    const drafts = parseNotesToFlashcards(notes, 'auto', 20);
    expect(drafts.length).toBeGreaterThanOrEqual(3);
    expect(drafts.some((d) => d.type === 'qa')).toBe(true);
    expect(drafts.some((d) => d.type === 'cloze')).toBe(true);
  });

  it('在仅挖空模式下生成包含 {{c1::...}} 语法的挖空卡', () => {
    const notes = `TCP 协议：面向连接的可靠传输层协议，通过三次握手建立连接。
HTTP 304 状态码表示资源未修改。`;

    const drafts = parseNotesToFlashcards(notes, 'cloze', 10);
    expect(drafts.length).toBeGreaterThanOrEqual(2);
    for (const draft of drafts) {
      expect(draft.type).toBe('cloze');
      expect(hasClozeSyntax(draft.front)).toBe(true);
    }
  });

  it('挖空渲染器正确遮盖关键词并提取答案', () => {
    const text = 'FSRS-5 使用 {{c1::稳定度::S}} 与 {{c2::难度}} 建模记忆状态。';
    expect(extractClozeAnswers(text)).toEqual(['稳定度', '难度']);
    expect(renderClozePlainFront(text)).toBe(
      'FSRS-5 使用 [ S ] 与 [ …… ] 建模记忆状态。',
    );
  });
});
