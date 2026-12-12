import { useState, type FormEvent } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  MessageSquare,
  PhoneCall,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AlertChannel,
  ElderlyProfile,
  FamilyAlert,
  GuardianContact,
  GuardianRelationship,
} from '../types/scam';
import {
  formatPhoneDisplay,
  isValidPhoneCandidate,
  normalizePhoneNumber,
} from '../utils/scamRules';

interface FamilyAccountViewProps {
  profile: ElderlyProfile;
  guardians: GuardianContact[];
  familyAlerts: FamilyAlert[];
  onUpdateProfile: (patch: Partial<ElderlyProfile>) => void;
  onAddGuardian: (input: {
    name: string;
    relationship: GuardianRelationship;
    phone: string;
    email?: string;
    channel: AlertChannel;
  }) => void;
  onToggleGuardianActive: (id: string) => void;
  onRemoveGuardian: (id: string) => void;
  onSendTestAlert: () => void;
  onAcknowledgeAlert: (id: string) => void;
}

const RELATIONSHIP_OPTIONS: GuardianRelationship[] = [
  'Con gái',
  'Con trai',
  'Cháu',
  'Vợ / Chồng',
  'Người thân khác',
];

const CHANNEL_OPTIONS: AlertChannel[] = ['SMS & Zalo', 'Gọi & SMS', 'Email'];

export function FamilyAccountView({
  profile,
  guardians,
  familyAlerts,
  onUpdateProfile,
  onAddGuardian,
  onToggleGuardianActive,
  onRemoveGuardian,
  onSendTestAlert,
  onAcknowledgeAlert,
}: FamilyAccountViewProps) {
  const [nameInput, setNameInput] = useState('');
  const [relationshipInput, setRelationshipInput] =
    useState<GuardianRelationship>('Con gái');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [channelInput, setChannelInput] = useState<AlertChannel>('SMS & Zalo');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedAlertId, setCopiedAlertId] = useState<string | null>(null);
  const [browserNotifStatus, setBrowserNotifStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const activeGuardians = guardians.filter((g) => g.active);
  const unacknowledgedCount = familyAlerts.filter((a) => a.status === 'sent').length;

  const handleRequestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setBrowserNotifStatus(result);
    } catch {
      // Ignore permission prompt errors
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setFormError('Vui lòng nhập họ tên người thân (con, cháu...).');
      return;
    }
    if (!isValidPhoneCandidate(phoneInput)) {
      setFormError('Số điện thoại người thân không hợp lệ (cần 8-15 chữ số).');
      return;
    }
    const normPhone = normalizePhoneNumber(phoneInput);
    if (guardians.some((g) => normalizePhoneNumber(g.normalizedPhone) === normPhone)) {
      setFormError('Số điện thoại người thân này đã có trong danh sách.');
      return;
    }

    setFormError(null);
    onAddGuardian({
      name: cleanName,
      relationship: relationshipInput,
      phone: normPhone,
      email: emailInput.trim() || undefined,
      channel: channelInput,
    });
    setNameInput('');
    setPhoneInput('');
    setEmailInput('');
  };

  const handleCopyMessage = async (alertId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAlertId(alertId);
      setTimeout(() => {
        setCopiedAlertId((prev) => (prev === alertId ? null : prev));
      }, 2000);
    } catch {
      // Clipboard fallback ignored
    }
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

  const isElderly = profile.accountTier === 'elderly';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Tài khoản Người lớn tuổi & Báo người thân
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Khi phát hiện tin nhắn, đường link, số tài khoản hoặc cuộc gọi video giả mạo, ứng dụng
            tự động gửi cảnh báo ngay cho con cháu để kịp thời hỗ trợ.
          </p>
        </div>

        <button
          type="button"
          onClick={onSendTestAlert}
          disabled={!isElderly || activeGuardians.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Gửi thử cảnh báo cho con/cháu</span>
        </button>
      </div>

      {/* Account Tier & Elderly Profile Settings */}
      <section
        aria-label="Cấu hình Tài khoản Người lớn tuổi"
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                isElderly ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">
                {isElderly
                  ? 'Tài khoản Người lớn tuổi (Đang kích hoạt bảo vệ gia đình)'
                  : 'Tài khoản Tiêu chuẩn'}
              </div>
              <p className="mt-0.5 text-sm text-slate-600">
                {isElderly
                  ? `Tự động cảnh báo tới ${activeGuardians.length} người thân đang bật mỗi khi AI phát hiện dấu hiệu lừa đảo.`
                  : 'Nâng cấp lên Tài khoản Người lớn tuổi để tự động báo cho con cháu khi phát hiện dấu hiệu lừa đảo.'}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Chọn gói tài khoản"
            className="flex gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
          >
            <button
              type="button"
              onClick={() => onUpdateProfile({ accountTier: 'standard' })}
              aria-pressed={!isElderly}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                !isElderly
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tiêu chuẩn
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateProfile({
                  accountTier: 'elderly',
                  upgradedAt: profile.upgradedAt ?? new Date().toISOString(),
                })
              }
              aria-pressed={isElderly}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                isElderly
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Người lớn tuổi
            </button>
          </div>
        </div>

        {/* Profile Details & Preferences */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="elderly-owner-name"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Tên chủ tài khoản (hiển thị trong tin nhắn báo con/cháu)
            </label>
            <input
              id="elderly-owner-name"
              type="text"
              value={profile.ownerName}
              onChange={(e) => onUpdateProfile({ ownerName: e.target.value })}
              placeholder="Ví dụ: Bác Nguyễn Văn Minh"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label
              htmlFor="elderly-owner-phone"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Số điện thoại của người lớn tuổi
            </label>
            <input
              id="elderly-owner-phone"
              type="text"
              value={profile.ownerPhone}
              onChange={(e) => onUpdateProfile({ ownerPhone: e.target.value })}
              placeholder="Ví dụ: 0903 456 789"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Protection Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <div id="notify-suspicious-label" className="text-xs font-semibold text-slate-900">
                Báo cả khi có dấu hiệu đáng ngờ
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Không chỉ chờ mức Lừa đảo chắc chắn
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.notifyOnSuspicious}
              aria-labelledby="notify-suspicious-label"
              onClick={() =>
                onUpdateProfile({ notifyOnSuspicious: !profile.notifyOnSuspicious })
              }
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                profile.notifyOnSuspicious ? 'bg-blue-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  profile.notifyOnSuspicious ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <div id="large-text-label" className="text-xs font-semibold text-slate-900">
                Chữ lớn dễ đọc
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Tăng cỡ chữ giúp người lớn tuổi dễ nhìn
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.largeTextMode}
              aria-labelledby="large-text-label"
              onClick={() => onUpdateProfile({ largeTextMode: !profile.largeTextMode })}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                profile.largeTextMode ? 'bg-blue-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  profile.largeTextMode ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <div className="text-xs font-semibold text-slate-900">Thông báo trình duyệt</div>
              <div className="text-xs text-slate-500 mt-0.5">
                {browserNotifStatus === 'granted'
                  ? 'Đã bật cảnh báo tức thì'
                  : browserNotifStatus === 'denied'
                    ? 'Đang bị chặn bởi trình duyệt'
                    : 'Bật để nhận cảnh báo nổi'}
              </div>
            </div>
            {browserNotifStatus !== 'granted' && browserNotifStatus !== 'unsupported' ? (
              <button
                type="button"
                onClick={handleRequestBrowserNotifications}
                className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                Bật ngay
              </button>
            ) : (
              <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                {browserNotifStatus === 'granted' ? 'Đã bật' : 'Không hỗ trợ'}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Main 2-Column Area: Guardian Contacts + Alert Dispatch Log */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-6 items-start">
        {/* Left: Guardian Contacts */}
        <section
          aria-label="Danh sách người thân nhận cảnh báo"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">
                Người thân nhận cảnh báo ({guardians.length})
              </h3>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              Đang bật: {activeGuardians.length}
            </span>
          </div>

          {/* Add Guardian Form */}
          <form onSubmit={handleAddSubmit} noValidate className="p-5 border-b border-slate-200 space-y-3">
            <div className="text-xs font-semibold text-slate-600">Thêm con / cháu nhận cảnh báo</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="guardian-name" className="sr-only">
                  Họ tên người thân
                </label>
                <input
                  id="guardian-name"
                  type="text"
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="Họ tên (vd: Cháu Minh)"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label htmlFor="guardian-relationship" className="sr-only">
                  Mối quan hệ
                </label>
                <select
                  id="guardian-relationship"
                  value={relationshipInput}
                  onChange={(e) => setRelationshipInput(e.target.value as GuardianRelationship)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {RELATIONSHIP_OPTIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="guardian-phone" className="sr-only">
                  Số điện thoại người thân
                </label>
                <input
                  id="guardian-phone"
                  type="text"
                  value={phoneInput}
                  onChange={(e) => {
                    setPhoneInput(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="SĐT (vd: 0912 345 678)"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label htmlFor="guardian-channel" className="sr-only">
                  Kênh nhận cảnh báo
                </label>
                <select
                  id="guardian-channel"
                  value={channelInput}
                  onChange={(e) => setChannelInput(e.target.value as AlertChannel)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {CHANNEL_OPTIONS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex-1 min-w-[180px]">
                <label htmlFor="guardian-email" className="sr-only">
                  Email người thân (tùy chọn)
                </label>
                <input
                  id="guardian-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Email (tùy chọn)"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Thêm người thân</span>
              </button>
            </div>

            {formError && (
              <div role="alert" className="text-xs font-medium text-red-700">
                {formError}
              </div>
            )}
          </form>

          {/* Guardians List */}
          {guardians.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Chưa có người thân nào. Hãy thêm số điện thoại của con hoặc cháu ở trên.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {guardians.map((g) => (
                <li key={g.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold text-slate-900 truncate">{g.name}</span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
                        {g.relationship}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                      <span>{formatPhoneDisplay(g.phone)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{g.channel}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleGuardianActive(g.id)}
                      aria-pressed={g.active}
                      aria-label={`${g.active ? 'Tạm tắt' : 'Bật'} nhận cảnh báo cho ${g.name}`}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                        g.active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {g.active ? 'Đang bật' : 'Tạm tắt'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveGuardian(g.id)}
                      aria-label={`Xóa người thân ${g.name}`}
                      className="p-1.5 text-slate-400 hover:text-red-700 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Right: Family Alert Dispatch Log */}
        <section
          aria-label="Nhật ký cảnh báo gửi người thân"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">
                Nhật ký cảnh báo gửi con/cháu ({familyAlerts.length})
              </h3>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              Chờ xác nhận: {unacknowledgedCount}
            </span>
          </div>

          {familyAlerts.length === 0 ? (
            <div className="p-10 text-center">
              <Users className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="mt-2.5 text-sm text-slate-600">
                Chưa có cảnh báo nào được gửi tới người thân. Khi phát hiện dấu hiệu lừa đảo, hệ
                thống sẽ tự động ghi nhận và gửi thông báo tại đây.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {familyAlerts.map((alert) => {
                const primaryGuardian = alert.notifiedGuardians[0];
                const smsHref = primaryGuardian
                  ? `sms:${primaryGuardian.phone}?body=${encodeURIComponent(alert.messageText)}`
                  : undefined;
                const telHref = primaryGuardian ? `tel:${primaryGuardian.phone}` : undefined;

                return (
                  <li key={alert.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <span
                            className={
                              alert.riskLevel === 'scam' ? 'text-red-700' : 'text-amber-700'
                            }
                          >
                            {alert.riskLevel === 'scam' ? 'Cảnh báo Lừa đảo' : 'Dấu hiệu Đáng ngờ'}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-600 tabular-nums">
                            {alert.riskScore}/100
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500 font-normal">
                            {alert.source === 'test'
                              ? 'Thử nghiệm'
                              : alert.source === 'manual'
                                ? 'Gửi thủ công'
                                : 'Tự động AI'}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-bold text-slate-900">
                          {alert.category}
                        </div>
                      </div>
                      <span className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        {formatDate(alert.createdAt)}
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                      {alert.messageText}
                    </div>

                    <div className="text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Đã báo tới: </span>
                      {alert.notifiedGuardians
                        .map((g) => `${g.name} (${g.relationship} · ${formatPhoneDisplay(g.phone)})`)
                        .join(', ')}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(alert.id, alert.messageText)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                        >
                          {copiedAlertId === alert.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                              <span>Đã chép nội dung</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Chép tin báo</span>
                            </>
                          )}
                        </button>

                        {smsHref && (
                          <a
                            href={smsHref}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Gửi SMS nhanh</span>
                          </a>
                        )}

                        {telHref && (
                          <a
                            href={telHref}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                          >
                            <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Gọi {primaryGuardian.name}</span>
                          </a>
                        )}
                      </div>

                      {alert.status === 'sent' ? (
                        <button
                          type="button"
                          onClick={() => onAcknowledgeAlert(alert.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Đánh dấu đã liên hệ</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Người thân đã xác nhận</span>
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
