import { useState } from 'react';
import {
  AlertTriangle,
  History,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AccountTier, AnalysisResult, RiskLevel } from '../types/scam';
import { RiskResultPanel } from './RiskResultPanel';

interface HistoryViewProps {
  history: AnalysisResult[];
  accountTier: AccountTier;
  activeGuardianCount: number;
  blockedPhoneSet: Set<string>;
  flaggedBankSet: Set<string>;
  onClearHistory: () => void;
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

const FILTER_OPTIONS: Array<{ id: 'all' | RiskLevel; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'scam', label: 'Lừa đảo' },
  { id: 'suspicious', label: 'Đáng ngờ' },
  { id: 'safe', label: 'An toàn' },
];

export function HistoryView({
  history,
  accountTier,
  activeGuardianCount,
  blockedPhoneSet,
  flaggedBankSet,
  onClearHistory,
  onManualBlockPhone,
  onManualFlagBank,
  onManualNotifyFamily,
  onNavigateBlocked,
  onNavigateFamily,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<'all' | RiskLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(history[0]?.id ?? null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = history.filter((item) => {
    if (filter !== 'all' && item.riskLevel !== filter) return false;
    if (!normalizedQuery) return true;
    return (
      item.content.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery) ||
      item.senderPhone.toLowerCase().includes(normalizedQuery) ||
      (item.bankAccountInput ?? '').toLowerCase().includes(normalizedQuery)
    );
  });

  const selectedItem =
    filtered.find((item) => item.id === selectedId) ?? filtered[0] ?? null;

  const formatDate = (iso: string) => {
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Lịch sử kiểm tra AI</h2>
          <p className="mt-1 text-sm text-slate-600">
            Xem lại chi tiết toàn bộ tin nhắn, đường link, số tài khoản và cuộc gọi video đã phân tích.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-red-700 bg-white hover:bg-red-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Xóa lịch sử</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Lọc theo mức độ rủi ro"
          className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                aria-pressed={active}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[240px] flex-1 max-w-sm">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Tìm kiếm trong lịch sử kiểm tra"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo nội dung, số điện thoại, STK..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Split List & Details */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <History className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="mt-2.5 text-sm text-slate-600">
            {history.length === 0
              ? 'Chưa có lượt kiểm tra nào được lưu.'
              : 'Không có kết quả nào khớp với bộ lọc hiện tại.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-6 items-start">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <ul className="divide-y divide-slate-200">
              {filtered.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                        isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0 text-xs font-semibold">
                          {item.riskLevel === 'scam' && (
                            <span className="inline-flex items-center gap-1.5 text-red-700">
                              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Lừa đảo</span>
                            </span>
                          )}
                          {item.riskLevel === 'suspicious' && (
                            <span className="inline-flex items-center gap-1.5 text-amber-700">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Đáng ngờ</span>
                            </span>
                          )}
                          {item.riskLevel === 'safe' && (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700">
                              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>An toàn</span>
                            </span>
                          )}
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-700 truncate">{item.category}</span>
                        </div>
                        <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                          {formatDate(item.timestamp)}
                        </span>
                      </div>

                      <p className="mt-1.5 text-sm text-slate-700 line-clamp-2 leading-relaxed">
                        {item.content}
                      </p>

                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                        <span>Rủi ro: {item.riskScore}/100</span>
                        {item.senderPhone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>SĐT: {item.senderPhone}</span>
                          </>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            {selectedItem && (
              <RiskResultPanel
                result={selectedItem}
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}
