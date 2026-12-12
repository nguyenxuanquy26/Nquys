import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Landmark,
  Link2,
  Phone,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { AccountTier, AnalysisResult, RiskLevel } from '../types/scam';
import {
  formatPhoneDisplay,
  normalizeBankAccount,
  normalizePhoneNumber,
} from '../utils/scamRules';

interface RiskResultPanelProps {
  result: AnalysisResult;
  accountTier: AccountTier;
  activeGuardianCount: number;
  blockedPhoneSet: Set<string>;
  flaggedBankSet: Set<string>;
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

const RISK_META: Record<
  RiskLevel,
  {
    label: string;
    textClass: string;
    surfaceClass: string;
    Icon: typeof ShieldAlert;
  }
> = {
  scam: {
    label: 'Cảnh báo Lừa đảo',
    textClass: 'text-red-700',
    surfaceClass: 'bg-red-50 border-red-200',
    Icon: ShieldAlert,
  },
  suspicious: {
    label: 'Đáng ngờ — Cần kiểm tra kỹ',
    textClass: 'text-amber-700',
    surfaceClass: 'bg-amber-50 border-amber-200',
    Icon: AlertTriangle,
  },
  safe: {
    label: 'An toàn',
    textClass: 'text-emerald-700',
    surfaceClass: 'bg-emerald-50 border-emerald-200',
    Icon: ShieldCheck,
  },
};

export function RiskResultPanel({
  result,
  accountTier,
  activeGuardianCount,
  blockedPhoneSet,
  flaggedBankSet,
  onManualBlockPhone,
  onManualFlagBank,
  onManualNotifyFamily,
  onNavigateBlocked,
  onNavigateFamily,
}: RiskResultPanelProps) {
  const meta = RISK_META[result.riskLevel];
  const VerdictIcon = meta.Icon;
  const hasAutoBlocks =
    result.autoBlockedNumbers.length > 0 || result.autoFlaggedBankAccounts.length > 0;
  const hasNotifiedGuardians = result.notifiedGuardians && result.notifiedGuardians.length > 0;
  const canManualNotify =
    !hasNotifiedGuardians &&
    result.riskLevel !== 'safe' &&
    activeGuardianCount > 0;

  return (
    <section
      aria-label="Kết quả phân tích AI"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Verdict Summary Header */}
      <div className={`px-6 py-5 border-b ${meta.surfaceClass}`}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className={`flex items-center gap-2 text-sm font-semibold ${meta.textClass}`}>
              <VerdictIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{meta.label}</span>
            </div>
            <h3 className="mt-1.5 text-lg font-bold text-slate-900 text-balance">
              {result.category}
            </h3>
            <p className="mt-1 text-sm text-slate-700 leading-relaxed">{result.summary}</p>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-xs font-medium text-slate-500">Mức độ rủi ro</div>
            <div className={`mt-0.5 font-mono text-2xl font-semibold tabular-nums ${meta.textClass}`}>
              {result.riskScore}
              <span className="text-sm font-normal text-slate-500">/100</span>
            </div>
          </div>
        </div>
      </div>

      {/* Auto-block or Already-blocked Notification */}
      {(hasAutoBlocks || result.alreadyBlockedMatch) && (
        <div className="px-6 py-3.5 bg-red-50/70 border-b border-red-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-red-900">
            <ShieldBan className="w-4 h-4 mt-0.5 text-red-700 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
              {result.autoBlockedNumbers.length > 0 && (
                <div>
                  Đã tự động chặn số điện thoại{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {result.autoBlockedNumbers.map(formatPhoneDisplay).join(', ')}
                  </span>
                </div>
              )}
              {result.autoFlaggedBankAccounts.length > 0 && (
                <div>
                  Đã đưa số tài khoản vào danh sách cảnh báo lừa đảo:{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {result.autoFlaggedBankAccounts.join(', ')}
                  </span>
                </div>
              )}
              {!hasAutoBlocks && result.alreadyBlockedMatch && (
                <div>Số điện thoại hoặc số tài khoản này đã nằm trong danh sách cảnh báo/chặn.</div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateBlocked}
            className="text-xs font-semibold text-red-800 hover:text-red-950 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Xem danh sách chặn
          </button>
        </div>
      )}

      {/* Family Guardian Alert Status */}
      {hasNotifiedGuardians ? (
        <div className="px-6 py-3.5 bg-blue-50/80 border-b border-blue-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-blue-950">
            <Users className="w-4 h-4 mt-0.5 text-blue-700 shrink-0" aria-hidden="true" />
            <div>
              <span className="font-semibold">Đã tự động báo cho người thân: </span>
              <span>{result.notifiedGuardians.join(', ')}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateFamily}
            className="text-xs font-semibold text-blue-800 hover:text-blue-950 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Xem nhật ký báo người thân
          </button>
        </div>
      ) : (
        result.riskLevel !== 'safe' && (
          <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <BellRing className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span>
                {accountTier === 'elderly'
                  ? activeGuardianCount === 0
                    ? 'Chưa có người thân đang bật nhận cảnh báo.'
                    : 'Chưa gửi cảnh báo cho người thân đối với kết quả này.'
                  : 'Nâng cấp Tài khoản Người lớn tuổi để tự động báo cho con/cháu khi gặp lừa đảo.'}
              </span>
            </div>
            {canManualNotify ? (
              <button
                type="button"
                onClick={() => onManualNotifyFamily(result)}
                className="px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Báo ngay cho người thân
              </button>
            ) : (
              <button
                type="button"
                onClick={onNavigateFamily}
                className="text-xs font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cài đặt người thân
              </button>
            )}
          </div>
        )
      )}

      {/* Detailed Findings */}
      <div className="divide-y divide-slate-200">
        {/* Red Flags */}
        <div className="px-6 py-4">
          <h4 className="text-xs font-semibold text-slate-500 tracking-wide">
            Dấu hiệu nhận diện
          </h4>
          {result.redFlags.length > 0 ? (
            <ul className="mt-2.5 space-y-2">
              {result.redFlags.map((flag, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-slate-800 leading-relaxed"
                >
                  <AlertTriangle
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      result.riskLevel === 'scam' ? 'text-red-600' : 'text-amber-600'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{flag}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 flex items-center gap-2 text-sm text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Không phát hiện dấu hiệu lừa đảo, giả mạo hay deepfake.</span>
            </p>
          )}
        </div>

        {/* Extracted Bank Accounts */}
        {result.extractedBankAccounts.length > 0 && (
          <div className="px-6 py-4">
            <h4 className="text-xs font-semibold text-slate-500 tracking-wide">
              Số tài khoản ngân hàng liên quan
            </h4>
            <ul className="mt-2.5 space-y-3">
              {result.extractedBankAccounts.map((accItem, idx) => {
                const norm = normalizeBankAccount(accItem.value);
                const isFlagged = norm ? flaggedBankSet.has(norm) : false;
                const accMeta = RISK_META[accItem.risk];

                return (
                  <li key={idx} className="flex items-start justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Landmark className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {accItem.value}
                        </span>
                        {result.bankNameInput && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs text-slate-600">{result.bankNameInput}</span>
                          </>
                        )}
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className={`text-xs font-medium ${accMeta.textClass}`}>
                          {isFlagged
                            ? 'Đã cảnh báo'
                            : accItem.risk === 'scam'
                              ? 'STK lừa đảo'
                              : accItem.risk === 'suspicious'
                                ? 'Đáng ngờ'
                                : 'Bình thường'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 pl-5.5">{accItem.assessment}</p>
                    </div>
                    {norm && !isFlagged && (
                      <button
                        type="button"
                        onClick={() =>
                          onManualFlagBank(
                            norm,
                            result.bankNameInput || 'Chưa rõ ngân hàng',
                            result.category,
                            result.summary,
                            result.riskScore
                          )
                        }
                        aria-label={`Lưu cảnh báo STK ${norm}`}
                        className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Lưu STK cảnh báo
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Extracted Links */}
        {result.extractedLinks.length > 0 && (
          <div className="px-6 py-4">
            <h4 className="text-xs font-semibold text-slate-500 tracking-wide">
              Đường link được kiểm tra
            </h4>
            <ul className="mt-2.5 space-y-2.5">
              {result.extractedLinks.map((link, idx) => {
                const linkMeta = RISK_META[link.risk];
                return (
                  <li key={idx} className="text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0 font-mono text-xs text-slate-900">
                        <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <span className="truncate">{link.value}</span>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap shrink-0 ${linkMeta.textClass}`}
                      >
                        {link.risk === 'scam'
                          ? 'Nguy hiểm'
                          : link.risk === 'suspicious'
                            ? 'Đáng ngờ'
                            : 'Hợp lệ'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 pl-5.5">{link.assessment}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Extracted / Sender Phone Numbers */}
        {result.extractedPhones.length > 0 && (
          <div className="px-6 py-4">
            <h4 className="text-xs font-semibold text-slate-500 tracking-wide">
              Số điện thoại liên quan
            </h4>
            <ul className="mt-2.5 space-y-3">
              {result.extractedPhones.map((phoneItem, idx) => {
                const norm = normalizePhoneNumber(phoneItem.value);
                const isBlocked = norm ? blockedPhoneSet.has(norm) : false;
                const phoneMeta = RISK_META[phoneItem.risk];

                return (
                  <li key={idx} className="flex items-start justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatPhoneDisplay(phoneItem.value)}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className={`text-xs font-medium ${phoneMeta.textClass}`}>
                          {isBlocked
                            ? 'Đã chặn'
                            : phoneItem.risk === 'scam'
                              ? 'Nguy hiểm'
                              : phoneItem.risk === 'suspicious'
                                ? 'Đáng ngờ'
                                : 'Bình thường'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 pl-5.5">{phoneItem.assessment}</p>
                    </div>
                    {norm && !isBlocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onManualBlockPhone(
                            norm,
                            result.category,
                            result.summary,
                            result.riskScore
                          )
                        }
                        aria-label={`Chặn số ${formatPhoneDisplay(norm)}`}
                        className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Chặn số này
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Recommended Actions */}
        <div className="px-6 py-4">
          <h4 className="text-xs font-semibold text-slate-500 tracking-wide">
            Khuyến nghị cho bạn
          </h4>
          <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700 list-disc pl-5">
            {result.recommendedActions.map((action, idx) => (
              <li key={idx} className="leading-relaxed">
                {action}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
