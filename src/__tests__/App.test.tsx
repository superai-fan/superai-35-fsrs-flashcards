import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

describe('SuperAI 记忆闪卡官界面集成测试', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('初始呈现优雅空态，不预塞假牌组，并提供新建/制卡/载入示例入口', () => {
    render(<App />);

    expect(screen.getByText('欢迎使用 SuperAI 记忆闪卡官')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '新建牌组' })).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: '文本一键制卡' }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole('button', { name: '载入示例牌组' }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('点击载入示例牌组后进入复习台，支持 Space 翻面与 FSRS-5 四档评分', () => {
    render(<App />);

    const loadButtons = screen.getAllByRole('button', { name: '载入示例牌组' });
    fireEvent.click(loadButtons[loadButtons.length - 1]);

    expect(screen.getAllByText('考研英语核心词根').length).toBeGreaterThanOrEqual(1);

    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    const goodBtn = screen.getByRole('button', { name: /良好/ });
    expect(goodBtn).toBeInTheDocument();

    fireEvent.click(goodBtn);
    expect(screen.getByText(/已评为「良好」/)).toBeInTheDocument();
  });

  it('文本一键制卡可将中文笔记拆解为草稿并导入新牌组', async () => {
    render(<App />);

    const navBtn = screen.getAllByRole('button', { name: '文本一键制卡' })[0];
    fireEvent.click(navBtn);

    const textarea = screen.getByLabelText('原始笔记文本');
    fireEvent.change(textarea, {
      target: {
        value:
          '问：什么是间隔重复？\n答：在即将遗忘的临界点进行主动回忆以延长记忆稳定度。\n- 艾宾浩斯遗忘曲线：记忆随时间呈非线性衰减规律。',
      },
    });

    fireEvent.click(screen.getByRole('button', { name: '智能拆解为闪卡' }));
    const importBtn = await screen.findByRole('button', {
      name: /一键导入所选 \d+ 张闪卡/,
    });
    expect(importBtn).toBeInTheDocument();
    fireEvent.click(importBtn);

    expect(screen.getByText(/已成功将 \d+ 张闪卡导入牌组/)).toBeInTheDocument();
  });

  it('设置弹窗所有凭据字段默认留空、为密文输入框，并支持 Esc 关闭', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '偏好与服务设置' }));
    const dialog = screen.getByRole('dialog', { name: '偏好与服务设置' });
    expect(dialog).toBeInTheDocument();

    const localInput = screen.getByPlaceholderText(
      'http://127.0.0.1:11434/v1',
    ) as HTMLInputElement;
    const modelUrlInput = screen.getByPlaceholderText(
      'https://api.example.com/v1',
    ) as HTMLInputElement;
    const keyInput = screen.getByPlaceholderText(
      '留空则不启用外部模型',
    ) as HTMLInputElement;

    expect(localInput.value).toBe('');
    expect(localInput.type).toBe('password');
    expect(modelUrlInput.value).toBe('');
    expect(modelUrlInput.type).toBe('password');
    expect(keyInput.value).toBe('');
    expect(keyInput.type).toBe('password');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: '偏好与服务设置' }),
    ).not.toBeInTheDocument();
  });
});
