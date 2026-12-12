import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Loader2,
  MessageSquareWarning,
  Plus,
  ShieldBan,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { INCOMING_SIMULATION_POOL } from '../data/seedData';
import type { AccountTier, AnalysisResult, IncomingMessage } from '../types/scam';
import { formatPhoneDisplay } from '../utils/scamRules';
import { RiskResultPanel } from './RiskResultPanel';

interface AutoMonitorViewProps {
  messages: IncomingMessage[];
  autoBlockEnabled: boolean;
  isProcessingIncoming: boolean;
  accountTier: AccountTier;
  activeGuardianCount: number;
  blockedPhoneSet: Set<string>;
  flaggedBankSet: Set<string>;
  onToggleAutoBlock: () => void;
  onReceiveIncomingMessage: (payload: {
    senderPhone: string;
    senderLabel: string;
    content: string;
  }) => Promise<void>;
  onManualBlockPhone: (phone: string, category: string, reason: string, riskScore: number) => void;
  onManualFlagBank: (
    accountNumber: string,
    bankName: string,
    category: string,
    reason: string,
    riskScore: number
  ) => void;
  onManualNotifyFamily: (result: AnalysisResult) => void;
  onNavigateBlocked: () => void;
  onNavigateFamily: () => void;
}

export function AutoMonitorView({
  messages,
  autoBlockEnabled,
  isProcessingIncoming,
  accountTier,
  activeGuardianCount,
  blockedPhoneSet,
  flaggedBankSet,
  onToggleAutoBlock,
  onReceiveIncomingMessage,
  onManualBlockPhone,
  onManualFlagBank,
  onManualNotifyFamily,
  onNavigateBlocked,
  onNavigateFamily,
}: AutoMonitorViewProps) {
  const [simIndex, setSimIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(messages[0]?.id ?? null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customPhone, setCustomPhone] = useState('');
  const [customContent, setCustomContent] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const selectedMessage =
    messages.find((m) => m.id === selectedId) ?? messages[0] ?? null;

  const handleSimulateNext = async () => {
    const sample = INCOMING_SIMULATION_POOL[simIndex % INCOMING_SIMULATION_POOL.length];
    setSimIndex((prev) => prev + 1);
    await onReceiveIncomingMessage(sample);
  };

  const handleSubmitCustom = async (e: FormEvent) => {
    e.preventDefault();
    const phone = customPhone.trim();
    const text = customContent.trim();
    if (!phone || !text) {
      setFormError('Vui lòng nhập đầy đủ số điện thoại người gửi và nội dung tin nhắn đến.');
      return;
    }
    setFormError(null);
    setCustomPhone('');
    setCustomContent('');
    setShowCustomForm(false);
    await onReceiveIncomingMessage({
      senderPhone: phone,
      senderLabel: 'Tin nhắn đến',
      content: text,
    });
  };

  const formatTime = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Auto-Block Control */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Giám sát & Chặn tin nhắn tự động
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            AI tự động kiểm tra tin nhắn vừa đến, cảnh báo dấu hiệu lừa đảo và chặn số gửi ngay lập tức.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Auto-block Toggle */}
          <div className="flex items-center gap-3 px-4 py-2 bg-white border border-slate-200 rounded-lg">
            <span id="autoblock-switch-label" className="text-xs font-medium text-slate-700 whitespace-nowrap">
              Tự động chặn số lừa đảo
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={autoBlockEnabled}
              aria-labelledby="autoblock-switch-label"
              onClick={onToggleAutoBlock}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                autoBlockEnabled ? 'bg-blue-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  autoBlockEnabled ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCustomForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nhập tin nhắn đến</span>
          </button>

          <button
            type="button"
            onClick={handleSimulateNext}
            disabled={isProcessingIncoming}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {isProcessingIncoming ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Đang quét tin đến...</span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mô phỏng tin nhắn đến</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Optional Custom Incoming Test Form */}
      {showCustomForm && (
        <form
          onSubmit={handleSubmitCustom}
          noValidate
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Thử nghiệm nhận tin nhắn từ số lạ
            </h3>
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Đóng
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-3">
            <div>
              <label htmlFor="custom-in-phone" className="block text-xs font-medium text-slate-700 mb-1">
                Số điện thoại gửi
              </label>
              <input
                id="custom-in-phone"
                type="text"
                value={customPhone}
                onChange={(e) => {
                  setCustomPhone(e.target.value);
                  setFormError(null);
                }}
                placeholder="0971 883 920"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="custom-in-content" className="block text-xs font-medium text-slate-700 mb-1">
                Nội dung tin nhắn
              </label>
              <input
                id="custom-in-content"
                type="text"
                value={customContent}
                onChange={(e) => {
                  setCustomContent(e.target.value);
                  setFormError(null);
                }}
                placeholder="Nhập nội dung tin nhắn hoặc đường link để AI tự động kiểm tra..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
          {formError && (
            <div role="alert" className="text-xs text-red-700 font-medium">
              {formError}
            </div>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isProcessingIncoming}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              Gửi vào hộp thư giám sát
            </button>
          </div>
        </form>
      )}

      {/* Split View: Incoming Feed + Selected Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-6 items-start">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Luồng tin nhắn đến ({messages.length})
            </h3>
            <span className="text-xs text-slate-500">Chọn một mục để xem báo cáo AI</span>
          </div>

          {messages.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Chưa có tin nhắn nào được ghi nhận.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {messages.map((msg) => {
                const isSelected = selectedMessage?.id === msg.id;
                return (
                  <li key={msg.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(msg.id)}
                      className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                        isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {formatPhoneDisplay(msg.senderPhone)}
                          </span>
                          {msg.senderLabel && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs text-slate-500 truncate">
                                {msg.senderLabel}
                              </span>
                            </>
                          )}
                        </div>
                        <span className="text-xs font-mono text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                          {formatTime(msg.receivedAt)}
                        </span>
                      </div>

                      <p className="mt-1.5 text-sm text-slate-700 line-clamp-2 leading-relaxed">
                        {msg.content}
                      </p>

                      <div className="mt-2.5 flex items-center gap-2 text-xs font-medium">
                        {msg.status === 'pending' && (
                          <span className="inline-flex items-center gap-1.5 text-blue-700">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            <span>Đang kiểm tra bằng AI...</span>
                          </span>
                        )}
                        {msg.status === 'blocked' && (
                          <span className="inline-flex items-center gap-1.5 text-red-700">
                            <ShieldBan className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {msg.analysis?.autoBlockedNumbers.length
                                ? 'Lừa đảo · Đã chặn tự động'
                                : 'Cảnh báo Lừa đảo'}
                            </span>
                          </span>
                        )}
                        {msg.status === 'suspicious' && (
                          <span className="inline-flex items-center gap-1.5 text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Đáng ngờ · Cần cảnh giác</span>
                          </span>
                        )}
                        {msg.status === 'safe' && (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700">
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>An toàn</span>
                          </span>
                        )}
                        {msg.error && (
                          <span className="text-red-700">Lỗi kiểm tra: {msg.error}</span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right: Selected Message AI Analysis */}
        <div>
          {selectedMessage?.status === 'pending' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-blue-700">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>AI đang phân tích tin nhắn từ {formatPhoneDisplay(selectedMessage.senderPhone)}...</span>
              </div>
              <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-4/5 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : selectedMessage?.analysis ? (
            <RiskResultPanel
              result={selectedMessage.analysis}
              accountTier={accountTier}
              activeGuardianCount={activeGuardianCount}
              blockedPhoneSet={blockedPhoneSet}
              flaggedBankSet={flaggedBankSet}
              onManualBlockPhone={onManualBlockPhone}
              onManualFlagBank={onManualFlagBank}
              onManualNotifyFamily={onManualNotifyFamily}
              onNavigateBlocked={onNavigateBlocked}
              onNavigateFamily={onNavigateFamily}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <MessageSquareWarning className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="mt-3 text-sm text-slate-600">
                Chọn một tin nhắn bên trái hoặc bấm &ldquo;Mô phỏng tin nhắn đến&rdquo; để xem AI tự động nhận diện và chặn số lừa đảo.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
