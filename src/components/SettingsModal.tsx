import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import type { AppSettings } from '../types/flashcard';
import { checkLocalServiceHealth } from '../lib/bridgeClient';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [pingMessage, setPingMessage] = useState<string | null>(null);
  const [pingOk, setPingOk] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(settings);
    setPingMessage(null);
    setPingOk(null);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, settings, onClose]);

  if (!open) return null;

  const handleTestConnection = async () => {
    if (!draft.localServiceUrl.trim()) {
      setPingOk(false);
      setPingMessage('请先填写本地增强服务地址，或保持留空使用纯离线模式。');
      return;
    }
    setPingMessage('正在检测服务连通性...');
    const res = await checkLocalServiceHealth(draft.localServiceUrl);
    if (res.ok) {
      setPingOk(true);
      setPingMessage(`连接成功 · 已就绪（${res.engine || 'FSRS-5'}）`);
    } else {
      setPingOk(false);
      setPingMessage('暂未检测到运行中的本地增强服务，将继续使用内置离线引擎。');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/25 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="偏好与服务设置"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              偏好与服务设置
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              核心记忆算法与文本拆卡完全离线可用；以下外部连接均为可选项（按 Esc 关闭）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#F9FAFB] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
            <div>
              <label
                htmlFor="settings-retention"
                className="mb-1 block text-xs font-medium text-[#475569]"
              >
                目标记忆保留率（{Math.round(draft.desiredRetention * 100)}%）
              </label>
              <input
                id="settings-retention"
                type="range"
                min={0.8}
                max={0.97}
                step={0.01}
                value={draft.desiredRetention}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    desiredRetention: Number(e.target.value),
                  }))
                }
                className="mt-1.5 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E5E7EB] accent-[#0F172A]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-daily-limit"
                className="mb-1 block text-xs font-medium text-[#475569]"
              >
                每日新卡片建议上限
              </label>
              <input
                id="settings-daily-limit"
                type="number"
                min={5}
                max={200}
                value={draft.dailyNewLimit}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    dailyNewLimit: Math.max(5, Number(e.target.value) || 20),
                  }))
                }
                className="w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="settings-local-url"
                  className="text-xs font-medium text-[#475569]"
                >
                  本地增强服务地址（可选）
                </label>
                <button
                  type="button"
                  onClick={handleTestConnection}
                  className="text-[11px] font-medium text-[#0F172A] underline-offset-2 hover:underline"
                >
                  检测连接
                </button>
              </div>
              <input
                id="settings-local-url"
                type="password"
                autoComplete="off"
                value={draft.localServiceUrl}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    localServiceUrl: e.target.value,
                  }))
                }
                placeholder="http://127.0.0.1:11434/v1"
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
              {pingMessage && (
                <p
                  className={`mt-1 flex items-center gap-1 text-[11px] ${
                    pingOk ? 'text-[#16A34A]' : 'text-[#475569]'
                  }`}
                >
                  {pingOk && <CheckCircle2 className="h-3 w-3" />}
                  {pingMessage}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-model-url"
                className="mb-1 block text-xs font-medium text-[#475569]"
              >
                自定义模型服务地址（可选）
              </label>
              <input
                id="settings-model-url"
                type="password"
                autoComplete="off"
                value={draft.modelEndpointUrl}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    modelEndpointUrl: e.target.value,
                  }))
                }
                placeholder="https://api.example.com/v1"
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-model-key"
                  className="mb-1 block text-xs font-medium text-[#475569]"
                >
                  访问密钥（可选）
                </label>
                <input
                  id="settings-model-key"
                  type="password"
                  autoComplete="off"
                  value={draft.modelApiKey}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      modelApiKey: e.target.value,
                    }))
                  }
                  placeholder="留空则不启用外部模型"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-model-name"
                  className="mb-1 block text-xs font-medium text-[#475569]"
                >
                  模型标识（可选）
                </label>
                <input
                  id="settings-model-name"
                  type="password"
                  autoComplete="off"
                  value={draft.modelName}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      modelName: e.target.value,
                    }))
                  }
                  placeholder="留空则使用本地离线引擎"
                  className="w-full rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-[11px] text-[#475569]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />
            <span>
              所有凭据字段默认留空并以密文显示，仅保存在当前浏览器本地会话中，绝不上传至任何第三方服务器。
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
            >
              取消
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              保存设置
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
