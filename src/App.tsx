import { useEffect, useMemo, useState } from 'react';
import {
  History,
  Menu,
  MessageSquareWarning,
  SearchCheck,
  ShieldAlert,
  ShieldBan,
  Users,
  X,
} from 'lucide-react';
import { AutoMonitorView } from './components/AutoMonitorView';
import { BlockedNumbersView } from './components/BlockedNumbersView';
import { FamilyAccountView } from './components/FamilyAccountView';
import { HistoryView } from './components/HistoryView';
import { ScannerView } from './components/ScannerView';
import {
  INITIAL_BLOCKED_NUMBERS,
  INITIAL_ELDERLY_PROFILE,
  INITIAL_FAMILY_ALERTS,
  INITIAL_FLAGGED_BANK_ACCOUNTS,
  INITIAL_GUARDIANS,
  INITIAL_INCOMING_MESSAGES,
  INITIAL_SCAN_HISTORY,
} from './data/seedData';
import { analyzeWithAI } from './services/scamApi';
import type {
  AlertChannel,
  AnalysisResult,
  BlockedNumber,
  ElderlyProfile,
  FamilyAlert,
  FlaggedBankAccount,
  GuardianContact,
  GuardianRelationship,
  IncomingMessage,
  InputKind,
  MediaAttachment,
} from './types/scam';
import {
  createFamilyAlertRecord,
  shouldNotifyRelatives,
} from './utils/familyAlerts';
import {
  evaluateAutoBlock,
  evaluateAutoFlagBankAccounts,
  formatPhoneDisplay,
  normalizeBankAccount,
  normalizePhoneNumber,
} from './utils/scamRules';

type ActiveSection = 'scanner' | 'monitor' | 'blocked' | 'family' | 'history';

const STORAGE_KEYS = {
  blockedNumbers: 'lachan_ai_blocked_numbers_v1',
  flaggedBanks: 'lachan_ai_flagged_banks_v1',
  history: 'lachan_ai_scan_history_v1',
  incoming: 'lachan_ai_incoming_messages_v1',
  autoBlock: 'lachan_ai_auto_block_enabled_v1',
  elderlyProfile: 'lachan_ai_elderly_profile_v1',
  guardians: 'lachan_ai_guardians_v1',
  familyAlerts: 'lachan_ai_family_alerts_v1',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface ActiveAlertBanner {
  id: string;
  title: string;
  detail: string;
  blockedPhones: string[];
  flaggedBanks: string[];
  notifiedGuardians: string[];
}

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('scanner');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [autoBlockEnabled, setAutoBlockEnabled] = useState<boolean>(() =>
    loadStored<boolean>(STORAGE_KEYS.autoBlock, true)
  );
  const [elderlyProfile, setElderlyProfile] = useState<ElderlyProfile>(() =>
    loadStored<ElderlyProfile>(STORAGE_KEYS.elderlyProfile, INITIAL_ELDERLY_PROFILE)
  );
  const [guardians, setGuardians] = useState<GuardianContact[]>(() =>
    loadStored<GuardianContact[]>(STORAGE_KEYS.guardians, INITIAL_GUARDIANS)
  );
  const [familyAlerts, setFamilyAlerts] = useState<FamilyAlert[]>(() =>
    loadStored<FamilyAlert[]>(STORAGE_KEYS.familyAlerts, INITIAL_FAMILY_ALERTS)
  );
  const [blockedNumbers, setBlockedNumbers] = useState<BlockedNumber[]>(() =>
    loadStored<BlockedNumber[]>(STORAGE_KEYS.blockedNumbers, INITIAL_BLOCKED_NUMBERS)
  );
  const [flaggedBankAccounts, setFlaggedBankAccounts] = useState<FlaggedBankAccount[]>(() =>
    loadStored<FlaggedBankAccount[]>(STORAGE_KEYS.flaggedBanks, INITIAL_FLAGGED_BANK_ACCOUNTS)
  );
  const [scanHistory, setScanHistory] = useState<AnalysisResult[]>(() =>
    loadStored<AnalysisResult[]>(STORAGE_KEYS.history, INITIAL_SCAN_HISTORY)
  );
  const [incomingMessages, setIncomingMessages] = useState<IncomingMessage[]>(() =>
    loadStored<IncomingMessage[]>(STORAGE_KEYS.incoming, INITIAL_INCOMING_MESSAGES)
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isProcessingIncoming, setIsProcessingIncoming] = useState(false);
  const [latestResult, setLatestResult] = useState<AnalysisResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [alertBanner, setAlertBanner] = useState<ActiveAlertBanner | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.autoBlock, JSON.stringify(autoBlockEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [autoBlockEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.elderlyProfile, JSON.stringify(elderlyProfile));
    } catch {
      // Ignore
    }
  }, [elderlyProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.guardians, JSON.stringify(guardians));
    } catch {
      // Ignore
    }
  }, [guardians]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.familyAlerts, JSON.stringify(familyAlerts));
    } catch {
      // Ignore
    }
  }, [familyAlerts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.blockedNumbers, JSON.stringify(blockedNumbers));
    } catch {
      // Ignore
    }
  }, [blockedNumbers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.flaggedBanks, JSON.stringify(flaggedBankAccounts));
    } catch {
      // Ignore
    }
  }, [flaggedBankAccounts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(scanHistory));
    } catch {
      // Ignore
    }
  }, [scanHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.incoming, JSON.stringify(incomingMessages));
    } catch {
      // Ignore
    }
  }, [incomingMessages]);

  const blockedPhoneSet = useMemo(
    () => new Set(blockedNumbers.map((b) => normalizePhoneNumber(b.normalizedPhone || b.phone))),
    [blockedNumbers]
  );

  const flaggedBankSet = useMemo(
    () => new Set(flaggedBankAccounts.map((a) => normalizeBankAccount(a.accountNumber))),
    [flaggedBankAccounts]
  );

  const activeGuardians = useMemo(
    () => guardians.filter((g) => g.active),
    [guardians]
  );

  const fireBrowserNotification = (alert: FamilyAlert) => {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(`Lá Chắn AI — ${alert.category}`, {
          body: alert.messageText,
        });
      } catch {
        // Ignore notification failures in restricted contexts
      }
    }
  };

  const addBlockedPhone = (
    phone: string,
    category: string,
    reason: string,
    source: 'auto_ai' | 'manual',
    riskScore?: number
  ) => {
    const norm = normalizePhoneNumber(phone);
    if (!norm) return;
    setBlockedNumbers((prev) => {
      if (prev.some((b) => normalizePhoneNumber(b.normalizedPhone || b.phone) === norm)) {
        return prev;
      }
      return [
        {
          id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          phone: norm,
          normalizedPhone: norm,
          category,
          reason,
          blockedAt: new Date().toISOString(),
          source,
          riskScore,
        },
        ...prev,
      ];
    });
  };

  const addFlaggedBankAccount = (
    accountNumber: string,
    bankName: string,
    category: string,
    reason: string,
    source: 'auto_ai' | 'manual',
    riskScore?: number
  ) => {
    const norm = normalizeBankAccount(accountNumber);
    if (!norm) return;
    setFlaggedBankAccounts((prev) => {
      if (prev.some((a) => normalizeBankAccount(a.accountNumber) === norm)) {
        return prev;
      }
      return [
        {
          id: `ba-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          accountNumber: norm,
          bankName: bankName || 'Chưa rõ ngân hàng',
          category,
          reason,
          flaggedAt: new Date().toISOString(),
          source,
          riskScore,
        },
        ...prev,
      ];
    });
  };

  const applyAnalysisOutcome = (
    serverResp: Awaited<ReturnType<typeof analyzeWithAI>>,
    source: 'manual_scan' | 'auto_monitor',
    hasMediaAttachment: boolean
  ): AnalysisResult => {
    const candidatePhones = [
      serverResp.senderPhone,
      ...serverResp.extractedPhones.map((p) => p.value),
    ].filter(Boolean);

    const candidateBanks = [
      serverResp.bankAccountInput ?? '',
      ...serverResp.extractedBankAccounts.map((a) => a.value),
    ].filter(Boolean);

    const phoneDecision = evaluateAutoBlock({
      riskLevel: serverResp.riskLevel,
      riskScore: serverResp.riskScore,
      candidatePhones,
      blockedNumbers,
      autoBlockEnabled,
    });

    const bankDecision = evaluateAutoFlagBankAccounts({
      riskLevel: serverResp.riskLevel,
      riskScore: serverResp.riskScore,
      candidateAccounts: candidateBanks,
      flaggedAccounts: flaggedBankAccounts,
      autoBlockEnabled,
    });

    for (const phoneToBlock of phoneDecision.numbersToBlock) {
      addBlockedPhone(
        phoneToBlock,
        serverResp.category,
        serverResp.summary,
        'auto_ai',
        serverResp.riskScore
      );
    }

    for (const accToFlag of bankDecision.accountsToFlag) {
      addFlaggedBankAccount(
        accToFlag,
        serverResp.bankNameInput || 'Chưa rõ ngân hàng',
        serverResp.category,
        serverResp.summary,
        'auto_ai',
        serverResp.riskScore
      );
    }

    const relativeDecision = shouldNotifyRelatives({
      profile: elderlyProfile,
      riskLevel: serverResp.riskLevel,
      riskScore: serverResp.riskScore,
      guardians,
    });

    let notifiedGuardians: string[] = [];
    let familyAlertId: string | undefined;

    if (relativeDecision.shouldNotify) {
      const alertRecord = createFamilyAlertRecord({
        profile: elderlyProfile,
        guardians: relativeDecision.targetGuardians,
        riskLevel: serverResp.riskLevel,
        riskScore: serverResp.riskScore,
        category: serverResp.category,
        summary: serverResp.summary,
        senderPhone: serverResp.senderPhone || candidatePhones[0],
        flaggedBankAccount: candidateBanks[0],
        autoBlockedNumbers: phoneDecision.numbersToBlock,
        source: 'auto_ai',
      });
      setFamilyAlerts((prev) => [alertRecord, ...prev].slice(0, 60));
      fireBrowserNotification(alertRecord);
      familyAlertId = alertRecord.id;
      notifiedGuardians = relativeDecision.targetGuardians.map(
        (g) => `${g.name} (${g.relationship})`
      );
    }

    const fullResult: AnalysisResult = {
      ...serverResp,
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      autoBlockedNumbers: phoneDecision.numbersToBlock,
      autoFlaggedBankAccounts: bankDecision.accountsToFlag,
      alreadyBlockedMatch:
        serverResp.alreadyBlockedMatch ||
        phoneDecision.alreadyBlocked.length > 0 ||
        bankDecision.alreadyFlagged.length > 0,
      notifiedGuardians,
      familyAlertId,
      source,
      hasMediaAttachment,
    };

    setScanHistory((prev) => [fullResult, ...prev].slice(0, 60));

    if (
      fullResult.riskLevel === 'scam' ||
      fullResult.autoBlockedNumbers.length > 0 ||
      fullResult.autoFlaggedBankAccounts.length > 0 ||
      fullResult.notifiedGuardians.length > 0
    ) {
      setAlertBanner({
        id: fullResult.id,
        title: `Cảnh báo lừa đảo: ${fullResult.category}`,
        detail: fullResult.summary,
        blockedPhones: fullResult.autoBlockedNumbers,
        flaggedBanks: fullResult.autoFlaggedBankAccounts,
        notifiedGuardians: fullResult.notifiedGuardians,
      });
    }

    return fullResult;
  };

  const handleManualNotifyFamily = (result: AnalysisResult) => {
    if (activeGuardians.length === 0) return;

    const alertRecord = createFamilyAlertRecord({
      profile: elderlyProfile,
      guardians: activeGuardians,
      riskLevel: result.riskLevel,
      riskScore: result.riskScore,
      category: result.category,
      summary: result.summary,
      senderPhone: result.senderPhone || result.extractedPhones[0]?.value,
      flaggedBankAccount: result.bankAccountInput || result.extractedBankAccounts[0]?.value,
      autoBlockedNumbers: result.autoBlockedNumbers,
      source: 'manual',
    });

    setFamilyAlerts((prev) => [alertRecord, ...prev].slice(0, 60));
    fireBrowserNotification(alertRecord);

    const notifiedNames = activeGuardians.map((g) => `${g.name} (${g.relationship})`);

    setLatestResult((prev) =>
      prev && prev.id === result.id
        ? { ...prev, notifiedGuardians: notifiedNames, familyAlertId: alertRecord.id }
        : prev
    );
    setScanHistory((prev) =>
      prev.map((item) =>
        item.id === result.id
          ? { ...item, notifiedGuardians: notifiedNames, familyAlertId: alertRecord.id }
          : item
      )
    );
    setIncomingMessages((prev) =>
      prev.map((m) =>
        m.analysis?.id === result.id
          ? {
              ...m,
              analysis: {
                ...m.analysis,
                notifiedGuardians: notifiedNames,
                familyAlertId: alertRecord.id,
              },
            }
          : m
      )
    );

    setAlertBanner({
      id: alertRecord.id,
      title: `Đã gửi cảnh báo cho người thân: ${result.category}`,
      detail: result.summary,
      blockedPhones: result.autoBlockedNumbers,
      flaggedBanks: result.autoFlaggedBankAccounts,
      notifiedGuardians: notifiedNames,
    });
  };

  const handleSendTestAlert = () => {
    if (elderlyProfile.accountTier !== 'elderly' || activeGuardians.length === 0) return;

    const testAlert = createFamilyAlertRecord({
      profile: elderlyProfile,
      guardians: activeGuardians,
      riskLevel: 'scam',
      riskScore: 95,
      category: 'Kiểm tra kết nối báo động gia đình',
      summary:
        'Đây là thông báo thử nghiệm để xác nhận con/cháu nhận được cảnh báo khi phát hiện dấu hiệu lừa đảo.',
      senderPhone: '0972 614 889',
      autoBlockedNumbers: ['0972614889'],
      source: 'test',
    });

    setFamilyAlerts((prev) => [testAlert, ...prev].slice(0, 60));
    fireBrowserNotification(testAlert);
    setAlertBanner({
      id: testAlert.id,
      title: 'Đã gửi cảnh báo thử nghiệm tới con/cháu',
      detail: testAlert.summary,
      blockedPhones: [],
      flaggedBanks: [],
      notifiedGuardians: activeGuardians.map((g) => `${g.name} (${g.relationship})`),
    });
  };

  const handleManualAnalyze = async (input: {
    content: string;
    senderPhone: string;
    bankAccount: string;
    bankName: string;
    inputKind: InputKind;
    videoSignals: string[];
    mediaAttachment?: MediaAttachment;
  }) => {
    setIsAnalyzing(true);
    setScanError(null);
    try {
      const response = await analyzeWithAI({
        content: input.content,
        senderPhone: input.senderPhone,
        bankAccount: input.bankAccount,
        bankName: input.bankName,
        inputKind: input.inputKind,
        blockedPhones: Array.from(blockedPhoneSet),
        flaggedBankAccounts: Array.from(flaggedBankSet),
        videoSignals: input.videoSignals,
        mediaAttachment: input.mediaAttachment
          ? {
              mimeType: input.mediaAttachment.mimeType,
              base64Data: input.mediaAttachment.base64Data,
              name: input.mediaAttachment.name,
            }
          : undefined,
        source: 'manual_scan',
      });

      const fullResult = applyAnalysisOutcome(
        response,
        'manual_scan',
        Boolean(input.mediaAttachment)
      );
      setLatestResult(fullResult);
    } catch (err: unknown) {
      setScanError(
        err instanceof Error ? err.message : 'Không thể phân tích nội dung lúc này.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReceiveIncomingMessage = async (payload: {
    senderPhone: string;
    senderLabel: string;
    content: string;
  }) => {
    const newId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const normalizedSender = normalizePhoneNumber(payload.senderPhone);

    const pendingMessage: IncomingMessage = {
      id: newId,
      senderPhone: normalizedSender || payload.senderPhone,
      senderLabel: payload.senderLabel,
      content: payload.content,
      receivedAt: new Date().toISOString(),
      status: 'pending',
    };

    setIncomingMessages((prev) => [pendingMessage, ...prev]);
    setIsProcessingIncoming(true);

    try {
      const response = await analyzeWithAI({
        content: payload.content,
        senderPhone: normalizedSender || payload.senderPhone,
        inputKind: 'message',
        blockedPhones: Array.from(blockedPhoneSet),
        flaggedBankAccounts: Array.from(flaggedBankSet),
        source: 'auto_monitor',
      });

      const fullResult = applyAnalysisOutcome(response, 'auto_monitor', false);
      const nextStatus: IncomingMessage['status'] =
        fullResult.riskLevel === 'scam'
          ? 'blocked'
          : fullResult.riskLevel === 'suspicious'
            ? 'suspicious'
            : 'safe';

      setIncomingMessages((prev) =>
        prev.map((m) =>
          m.id === newId
            ? {
                ...m,
                status: nextStatus,
                analysis: fullResult,
              }
            : m
        )
      );
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Lỗi kết nối AI';
      setIncomingMessages((prev) =>
        prev.map((m) =>
          m.id === newId
            ? {
                ...m,
                status: 'suspicious',
                error: errMsg,
              }
            : m
        )
      );
    } finally {
      setIsProcessingIncoming(false);
    }
  };

  const unacknowledgedAlerts = familyAlerts.filter((a) => a.status === 'sent').length;

  const navItems: Array<{
    id: ActiveSection;
    label: string;
    count?: number;
    Icon: typeof SearchCheck;
  }> = [
    { id: 'scanner', label: 'Kiểm tra AI', Icon: SearchCheck },
    {
      id: 'monitor',
      label: 'Giám sát tin nhắn',
      count: incomingMessages.length,
      Icon: MessageSquareWarning,
    },
    {
      id: 'blocked',
      label: 'Số đã chặn & STK',
      count: blockedNumbers.length + flaggedBankAccounts.length,
      Icon: ShieldBan,
    },
    {
      id: 'family',
      label: 'Người thân & Tài khoản',
      count: unacknowledgedAlerts > 0 ? unacknowledgedAlerts : activeGuardians.length,
      Icon: Users,
    },
    {
      id: 'history',
      label: 'Lịch sử quét',
      count: scanHistory.length,
      Icon: History,
    },
  ];

  const sectionTitleMap: Record<ActiveSection, string> = {
    scanner: 'Kiểm tra AI',
    monitor: 'Giám sát tin nhắn',
    blocked: 'Số đã chặn & STK cảnh báo',
    family: 'Tài khoản Người lớn tuổi & Người thân',
    history: 'Lịch sử quét',
  };

  const selectSection = (section: ActiveSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const largeTextEnabled =
    elderlyProfile.accountTier === 'elderly' && elderlyProfile.largeTextMode;

  return (
    <div
      className={`min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row ${
        largeTextEnabled ? 'text-[17px]' : ''
      }`}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              selectSection('scanner');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Lá Chắn AI
          </a>
        </div>

        <nav aria-label="Điều hướng chính" className="flex-1 p-4 space-y-1">
          {navItems.map(({ id, label, count, Icon }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectSection(id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {typeof count === 'number' && (
                  <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-1.5 text-xs text-slate-600 leading-relaxed">
          <div className="font-semibold text-slate-800">
            {elderlyProfile.accountTier === 'elderly'
              ? 'Tài khoản Người lớn tuổi'
              : 'Tài khoản Tiêu chuẩn'}
          </div>
          <div>
            {elderlyProfile.accountTier === 'elderly'
              ? `Đang bảo vệ ${elderlyProfile.ownerName || 'chủ tài khoản'} · ${activeGuardians.length} con/cháu nhận tin`
              : 'Bảo vệ tin nhắn, liên kết, số điện thoại và STK.'}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Mở menu điều hướng"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
            <span className="lg:hidden text-base font-bold text-slate-900 whitespace-nowrap shrink-0">
              Lá Chắn AI
            </span>
            <span className="hidden lg:inline text-sm text-slate-500 whitespace-nowrap truncate">
              Lá Chắn AI <span className="mx-1.5 text-slate-300">/</span>{' '}
              <span className="font-semibold text-slate-900">{sectionTitleMap[activeSection]}</span>
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => selectSection('family')}
              className="hidden sm:inline-block text-xs font-medium text-slate-600 hover:text-blue-700 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {elderlyProfile.accountTier === 'elderly'
                ? `Người lớn tuổi · ${activeGuardians.length} người thân`
                : 'Nâng cấp Người lớn tuổi'}
            </button>
            <button
              type="button"
              onClick={() => {
                selectSection('scanner');
                setLatestResult(null);
                setScanError(null);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kiểm tra mới
            </button>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Điều hướng di động"
            className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1"
          >
            {navItems.map(({ id, label, count, Icon }) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectSection(id)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg cursor-pointer ${
                    active ? 'bg-blue-50 text-blue-800' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  {typeof count === 'number' && (
                    <span className="font-mono text-xs text-slate-500 tabular-nums">{count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Real-time Scam & Family Notification Banner */}
        {alertBanner && (
          <div
            role="alert"
            className="bg-red-700 text-white px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm min-w-0">
                <span className="font-semibold">{alertBanner.title}: </span>
                <span className="text-red-100">{alertBanner.detail}</span>
                {alertBanner.blockedPhones.length > 0 && (
                  <span className="ml-2 font-mono font-semibold underline underline-offset-2 tabular-nums">
                    Đã chặn: {alertBanner.blockedPhones.map(formatPhoneDisplay).join(', ')}
                  </span>
                )}
                {alertBanner.flaggedBanks.length > 0 && (
                  <span className="ml-2 font-mono font-semibold underline underline-offset-2 tabular-nums">
                    Đã cảnh báo STK: {alertBanner.flaggedBanks.join(', ')}
                  </span>
                )}
                {alertBanner.notifiedGuardians.length > 0 && (
                  <span className="ml-2 font-semibold underline underline-offset-2">
                    Đã báo người thân: {alertBanner.notifiedGuardians.join(', ')}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {alertBanner.notifiedGuardians.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    selectSection('family');
                    setAlertBanner(null);
                  }}
                  className="px-3 py-1 text-xs font-semibold bg-white text-red-800 rounded-md hover:bg-red-50 whitespace-nowrap cursor-pointer"
                >
                  Xem báo người thân
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  selectSection('blocked');
                  setAlertBanner(null);
                }}
                className="px-3 py-1 text-xs font-semibold bg-red-800 text-white border border-red-400/50 rounded-md hover:bg-red-900 whitespace-nowrap cursor-pointer"
              >
                Xem danh sách chặn
              </button>
              <button
                type="button"
                onClick={() => setAlertBanner(null)}
                aria-label="Đóng thông báo cảnh báo"
                className="p-1 text-red-100 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {activeSection === 'scanner' && (
            <ScannerView
              isAnalyzing={isAnalyzing}
              latestResult={latestResult}
              errorMessage={scanError}
              accountTier={elderlyProfile.accountTier}
              activeGuardianCount={activeGuardians.length}
              blockedPhoneSet={blockedPhoneSet}
              flaggedBankSet={flaggedBankSet}
              autoBlockEnabled={autoBlockEnabled}
              onAnalyze={handleManualAnalyze}
              onManualBlockPhone={(phone, category, reason, score) =>
                addBlockedPhone(phone, category, reason, 'manual', score)
              }
              onManualFlagBank={(acc, bank, category, reason, score) =>
                addFlaggedBankAccount(acc, bank, category, reason, 'manual', score)
              }
              onManualNotifyFamily={handleManualNotifyFamily}
              onNavigateBlocked={() => selectSection('blocked')}
              onNavigateFamily={() => selectSection('family')}
              onClearResult={() => {
                setLatestResult(null);
                setScanError(null);
              }}
            />
          )}

          {activeSection === 'monitor' && (
            <AutoMonitorView
              messages={incomingMessages}
              autoBlockEnabled={autoBlockEnabled}
              isProcessingIncoming={isProcessingIncoming}
              accountTier={elderlyProfile.accountTier}
              activeGuardianCount={activeGuardians.length}
              blockedPhoneSet={blockedPhoneSet}
              flaggedBankSet={flaggedBankSet}
              onToggleAutoBlock={() => setAutoBlockEnabled((prev) => !prev)}
              onReceiveIncomingMessage={handleReceiveIncomingMessage}
              onManualBlockPhone={(phone, category, reason, score) =>
                addBlockedPhone(phone, category, reason, 'manual', score)
              }
              onManualFlagBank={(acc, bank, category, reason, score) =>
                addFlaggedBankAccount(acc, bank, category, reason, 'manual', score)
              }
              onManualNotifyFamily={handleManualNotifyFamily}
              onNavigateBlocked={() => selectSection('blocked')}
              onNavigateFamily={() => selectSection('family')}
            />
          )}

          {activeSection === 'blocked' && (
            <BlockedNumbersView
              blockedNumbers={blockedNumbers}
              flaggedBankAccounts={flaggedBankAccounts}
              onAddManualPhone={(phone, category, reason, score) =>
                addBlockedPhone(phone, category, reason, 'manual', score)
              }
              onUnblockPhone={(id) =>
                setBlockedNumbers((prev) => prev.filter((item) => item.id !== id))
              }
              onAddManualBank={(acc, bank, category, reason, score) =>
                addFlaggedBankAccount(acc, bank, category, reason, 'manual', score)
              }
              onRemoveFlaggedBank={(id) =>
                setFlaggedBankAccounts((prev) => prev.filter((item) => item.id !== id))
              }
            />
          )}

          {activeSection === 'family' && (
            <FamilyAccountView
              profile={elderlyProfile}
              guardians={guardians}
              familyAlerts={familyAlerts}
              onUpdateProfile={(patch) =>
                setElderlyProfile((prev) => ({ ...prev, ...patch }))
              }
              onAddGuardian={(input: {
                name: string;
                relationship: GuardianRelationship;
                phone: string;
                email?: string;
                channel: AlertChannel;
              }) => {
                const norm = normalizePhoneNumber(input.phone);
                setGuardians((prev) => [
                  {
                    id: `grd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    name: input.name,
                    relationship: input.relationship,
                    phone: norm,
                    normalizedPhone: norm,
                    email: input.email,
                    channel: input.channel,
                    active: true,
                    addedAt: new Date().toISOString(),
                  },
                  ...prev,
                ]);
              }}
              onToggleGuardianActive={(id) =>
                setGuardians((prev) =>
                  prev.map((g) => (g.id === id ? { ...g, active: !g.active } : g))
                )
              }
              onRemoveGuardian={(id) =>
                setGuardians((prev) => prev.filter((g) => g.id !== id))
              }
              onSendTestAlert={handleSendTestAlert}
              onAcknowledgeAlert={(id) =>
                setFamilyAlerts((prev) =>
                  prev.map((a) =>
                    a.id === id
                      ? {
                          ...a,
                          status: 'acknowledged',
                          acknowledgedAt: new Date().toISOString(),
                        }
                      : a
                  )
                )
              }
            />
          )}

          {activeSection === 'history' && (
            <HistoryView
              history={scanHistory}
              accountTier={elderlyProfile.accountTier}
              activeGuardianCount={activeGuardians.length}
              blockedPhoneSet={blockedPhoneSet}
              flaggedBankSet={flaggedBankSet}
              onClearHistory={() => setScanHistory([])}
              onManualBlockPhone={(phone, category, reason, score) =>
                addBlockedPhone(phone, category, reason, 'manual', score)
              }
              onManualFlagBank={(acc, bank, category, reason, score) =>
                addFlaggedBankAccount(acc, bank, category, reason, 'manual', score)
              }
              onManualNotifyFamily={handleManualNotifyFamily}
              onNavigateBlocked={() => selectSection('blocked')}
              onNavigateFamily={() => selectSection('family')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
