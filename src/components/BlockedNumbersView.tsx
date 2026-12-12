import { useState, type FormEvent } from 'react';
import { Landmark, Plus, Search, ShieldBan, Trash2 } from 'lucide-react';
import type { BlockedNumber, FlaggedBankAccount } from '../types/scam';
import {
  formatPhoneDisplay,
  isValidBankAccountCandidate,
  isValidPhoneCandidate,
  normalizeBankAccount,
  normalizePhoneNumber,
} from '../utils/scamRules';

interface BlockedNumbersViewProps {
  blockedNumbers: BlockedNumber[];
  flaggedBankAccounts: FlaggedBankAccount[];
  onAddManualPhone: (phone: string, category: string, reason: string, riskScore?: number) => void;
  onUnblockPhone: (id: string) => void;
  onAddManualBank: (
    accountNumber: string,
    bankName: string,
    category: string,
    reason: string,
    riskScore?: number
  ) => void;
  onRemoveFlaggedBank: (id: string) => void;
}

export function BlockedNumbersView({
  blockedNumbers,
  flaggedBankAccounts,
  onAddManualPhone,
  onUnblockPhone,
  onAddManualBank,
  onRemoveFlaggedBank,
}: BlockedNumbersViewProps) {
  const [activeTab, setActiveTab] = useState<'phones' | 'banks'>('phones');
  const [searchQuery, setSearchQuery] = useState('');

  // Manual Phone Form
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneReason, setPhoneReason] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Manual Bank Form
  const [bankAccInput, setBankAccInput] = useState('');
  const [bankNameInput, setBankNameInput] = useState('');
  const [bankReason, setBankReason] = useState('');
  const [bankError, setBankError] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredPhones = blockedNumbers.filter((item) => {
    if (!normalizedQuery) return true;
    return (
      item.phone.toLowerCase().includes(normalizedQuery) ||
      item.normalizedPhone.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery) ||
      item.reason.toLowerCase().includes(normalizedQuery)
    );
  });

  const filteredBanks = flaggedBankAccounts.filter((item) => {
    if (!normalizedQuery) return true;
    return (
      item.accountNumber.toLowerCase().includes(normalizedQuery) ||
      item.bankName.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery) ||
      item.reason.toLowerCase().includes(normalizedQuery)
    );
  });

  const handleAddPhone = (e: FormEvent) => {
    e.preventDefault();
    if (!isValidPhoneCandidate(phoneInput)) {
      setPhoneError('Số điện thoại không hợp lệ (cần 8-15 chữ số).');
      return;
    }
    const norm = normalizePhoneNumber(phoneInput);
    if (blockedNumbers.some((b) => normalizePhoneNumber(b.normalizedPhone) === norm)) {
      setPhoneError('Số điện thoại này đã có trong danh sách chặn.');
      return;
    }
    setPhoneError(null);
    onAddManualPhone(
      norm,
      'Chặn thủ công',
      phoneReason.trim() || 'Số điện thoại nghi ngờ lừa đảo được người dùng chặn.'
    );
    setPhoneInput('');
    setPhoneReason('');
  };

  const handleAddBank = (e: FormEvent) => {
    e.preventDefault();
    if (!isValidBankAccountCandidate(bankAccInput)) {
      setBankError('Số tài khoản không hợp lệ (cần 6-19 chữ số).');
      return;
    }
    const norm = normalizeBankAccount(bankAccInput);
    if (flaggedBankAccounts.some((b) => normalizeBankAccount(b.accountNumber) === norm)) {
      setBankError('Số tài khoản này đã có trong danh sách cảnh báo.');
      return;
    }
    setBankError(null);
    onAddManualBank(
      norm,
      bankNameInput.trim() || 'Chưa rõ ngân hàng',
      'Cảnh báo thủ công',
      bankReason.trim() || 'Số tài khoản ngân hàng có dấu hiệu lừa đảo.'
    );
    setBankAccInput('');
    setBankNameInput('');
    setBankReason('');
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Danh sách Chặn & Cảnh báo Lừa đảo
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Quản lý các số điện thoại bị AI tự động chặn và số tài khoản ngân hàng lừa đảo đã đánh dấu.
          </p>
        </div>

        {/* Sub-view Switcher */}
        <div role="tablist" aria-label="Loại danh sách chặn" className="flex gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'phones'}
            onClick={() => setActiveTab('phones')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'phones'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Số điện thoại đã chặn ({blockedNumbers.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'banks'}
            onClick={() => setActiveTab('banks')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'banks'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            STK ngân hàng cảnh báo ({flaggedBankAccounts.length})
          </button>
        </div>
      </div>

      {/* Add Form */}
      {activeTab === 'phones' ? (
        <form
          onSubmit={handleAddPhone}
          noValidate
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-900">Chặn số điện thoại thủ công</h3>
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr_auto] gap-3 items-start">
            <div>
              <label htmlFor="manual-block-phone" className="sr-only">
                Số điện thoại cần chặn
              </label>
              <input
                id="manual-block-phone"
                type="text"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  setPhoneError(null);
                }}
                placeholder="Ví dụ: 0987 654 321"
                className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="manual-block-reason" className="sr-only">
                Lý do chặn
              </label>
              <input
                id="manual-block-reason"
                type="text"
                value={phoneReason}
                onChange={(e) => setPhoneReason(e.target.value)}
                placeholder="Lý do chặn (tùy chọn, vd: Mạo danh shipper thu phí)"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Chặn số</span>
            </button>
          </div>
          {phoneError && (
            <div role="alert" className="text-xs font-medium text-red-700">
              {phoneError}
            </div>
          )}
        </form>
      ) : (
        <form
          onSubmit={handleAddBank}
          noValidate
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            Lưu cảnh báo số tài khoản ngân hàng lừa đảo
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-[200px_180px_1fr_auto] gap-3 items-start">
            <div>
              <label htmlFor="manual-bank-acc" className="sr-only">
                Số tài khoản ngân hàng
              </label>
              <input
                id="manual-bank-acc"
                type="text"
                value={bankAccInput}
                onChange={(e) => {
                  setBankAccInput(e.target.value);
                  setBankError(null);
                }}
                placeholder="Số tài khoản (STK)"
                className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="manual-bank-name" className="sr-only">
                Tên ngân hàng
              </label>
              <input
                id="manual-bank-name"
                type="text"
                value={bankNameInput}
                onChange={(e) => setBankNameInput(e.target.value)}
                placeholder="Ngân hàng (vd: MB)"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="manual-bank-reason" className="sr-only">
                Lý do cảnh báo
              </label>
              <input
                id="manual-bank-reason"
                type="text"
                value={bankReason}
                onChange={(e) => setBankReason(e.target.value)}
                placeholder="Lý do (tùy chọn, vd: Mạo danh người thân mượn tiền)"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Lưu cảnh báo</span>
            </button>
          </div>
          {bankError && (
            <div role="alert" className="text-xs font-medium text-red-700">
              {bankError}
            </div>
          )}
        </form>
      )}

      {/* Search Bar & Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label={
                activeTab === 'phones'
                  ? 'Tìm kiếm số điện thoại đã chặn'
                  : 'Tìm kiếm số tài khoản cảnh báo'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'phones'
                  ? 'Tìm theo số điện thoại hoặc lý do...'
                  : 'Tìm theo số tài khoản, ngân hàng...'
              }
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Hiển thị{' '}
            {activeTab === 'phones' ? filteredPhones.length : filteredBanks.length}{' '}
            mục
          </div>
        </div>

        {activeTab === 'phones' ? (
          filteredPhones.length === 0 ? (
            <div className="p-10 text-center">
              <ShieldBan className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="mt-2.5 text-sm text-slate-600">
                {searchQuery
                  ? 'Không tìm thấy số điện thoại phù hợp với từ khóa.'
                  : 'Chưa có số điện thoại nào trong danh sách chặn.'}
              </p>
            </div>
          ) : (
            <>
              <ul className="md:hidden divide-y divide-slate-200">
                {filteredPhones.map((item) => (
                  <li key={item.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatPhoneDisplay(item.phone)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUnblockPhone(item.id)}
                        aria-label={`Bỏ chặn ${formatPhoneDisplay(item.phone)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-red-700 bg-slate-100 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Bỏ chặn</span>
                      </button>
                    </div>
                    <div className="text-sm font-medium text-slate-900">{item.category}</div>
                    <div className="text-xs text-slate-600 leading-relaxed">{item.reason}</div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {item.source === 'auto_ai' ? 'Tự động bởi AI' : 'Thủ công'} ·{' '}
                      {formatDate(item.blockedAt)}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-5">Số điện thoại</th>
                      <th className="py-3 px-5">Phân loại & Lý do</th>
                      <th className="py-3 px-5">Nguồn</th>
                      <th className="py-3 px-5">Thời gian</th>
                      <th className="py-3 px-5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredPhones.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatPhoneDisplay(item.phone)}
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="font-medium text-slate-900">{item.category}</div>
                          <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                            {item.reason}
                          </div>
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap text-xs text-slate-600">
                          {item.source === 'auto_ai' ? 'Tự động bởi AI' : 'Thủ công'}
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap font-mono text-xs text-slate-500 tabular-nums">
                          {formatDate(item.blockedAt)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onUnblockPhone(item.id)}
                            aria-label={`Bỏ chặn ${formatPhoneDisplay(item.phone)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-red-700 bg-slate-100 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Bỏ chặn</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : filteredBanks.length === 0 ? (
          <div className="p-10 text-center">
            <Landmark className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="mt-2.5 text-sm text-slate-600">
              {searchQuery
                ? 'Không tìm thấy số tài khoản phù hợp với từ khóa.'
                : 'Chưa có số tài khoản ngân hàng nào bị đánh dấu lừa đảo.'}
            </p>
          </div>
        ) : (
          <>
            <ul className="md:hidden divide-y divide-slate-200">
              {filteredBanks.map((item) => (
                <li key={item.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {item.accountNumber} · {item.bankName}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveFlaggedBank(item.id)}
                      aria-label={`Gỡ cảnh báo STK ${item.accountNumber}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-red-700 bg-slate-100 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gỡ</span>
                    </button>
                  </div>
                  <div className="text-sm font-medium text-slate-900">{item.category}</div>
                  <div className="text-xs text-slate-600 leading-relaxed">{item.reason}</div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {formatDate(item.flaggedAt)}
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-5">Số tài khoản</th>
                    <th className="py-3 px-5">Ngân hàng</th>
                    <th className="py-3 px-5">Phân loại & Lý do</th>
                    <th className="py-3 px-5">Thời gian</th>
                    <th className="py-3 px-5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredBanks.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {item.accountNumber}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-slate-700">
                        {item.bankName}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-slate-900">{item.category}</div>
                        <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                          {item.reason}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap font-mono text-xs text-slate-500 tabular-nums">
                        {formatDate(item.flaggedAt)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRemoveFlaggedBank(item.id)}
                          aria-label={`Gỡ cảnh báo STK ${item.accountNumber}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-red-700 bg-slate-100 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Gỡ cảnh báo</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
