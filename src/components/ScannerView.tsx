import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ImagePlus,
  Loader2,
  SearchCheck,
  Shield,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { QUICK_SAMPLES, VIDEO_DEEPFAKE_SIGNALS, type QuickSample } from '../data/seedData';
import type { AccountTier, AnalysisResult, InputKind, MediaAttachment } from '../types/scam';
import { RiskResultPanel } from './RiskResultPanel';

interface ScannerViewProps {
  isAnalyzing: boolean;
  latestResult: AnalysisResult | null;
  errorMessage: string | null;
  accountTier: AccountTier;
  activeGuardianCount: number;
  blockedPhoneSet: Set<string>;
  flaggedBankSet: Set<string>;
  autoBlockEnabled: boolean;
  onAnalyze: (input: {
    content: string;
    senderPhone: string;
    bankAccount: string;
    bankName: string;
    inputKind: InputKind;
    videoSignals: string[];
    mediaAttachment?: MediaAttachment;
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
  onClearResult: () => void;
}

const MODE_OPTIONS: Array<{ id: InputKind; label: string }> = [
  { id: 'auto', label: 'Tự động' },
  { id: 'message', label: 'Tin nhắn' },
  { id: 'link', label: 'Đường link' },
  { id: 'phone', label: 'Số điện thoại' },
  { id: 'bank_account', label: 'STK ngân hàng' },
  { id: 'video_call', label: 'Cuộc gọi Video AI' },
];

const MAX_FILE_BYTES = 4 * 1024 * 1024;

export function ScannerView({
  isAnalyzing,
  latestResult,
  errorMessage,
  accountTier,
  activeGuardianCount,
  blockedPhoneSet,
  flaggedBankSet,
  autoBlockEnabled,
  onAnalyze,
  onManualBlockPhone,
  onManualFlagBank,
  onManualNotifyFamily,
  onNavigateBlocked,
  onNavigateFamily,
  onClearResult,
}: ScannerViewProps) {
  const [inputKind, setInputKind] = useState<InputKind>('auto');
  const [senderPhone, setSenderPhone] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankName, setBankName] = useState('');
  const [content, setContent] = useState('');
  const [videoSignals, setVideoSignals] = useState<string[]>([]);
  const [mediaAttachment, setMediaAttachment] = useState<MediaAttachment | undefined>(undefined);
  const [validationError, setValidationError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleVideoSignal = (signal: string) => {
    setValidationError(null);
    setVideoSignals((prev) =>
      prev.includes(signal) ? prev.filter((item) => item !== signal) : [...prev, signal]
    );
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
    ];
    if (!allowed.includes(file.type)) {
      setValidationError('Vui lòng chọn ảnh (JPG, PNG, WebP) hoặc video ngắn (MP4, WebM).');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setValidationError('Dung lượng tệp vượt quá 4MB. Vui lòng chọn ảnh chụp màn hình hoặc clip ngắn hơn.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) return;
      setValidationError(null);
      setMediaAttachment({
        name: file.name,
        mimeType: file.type,
        base64Data: dataUrl.slice(commaIdx + 1),
        previewUrl: file.type.startsWith('image/') ? dataUrl : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleApplySample = (sample: QuickSample) => {
    setValidationError(null);
    setInputKind(sample.inputKind);
    setSenderPhone(sample.senderPhone);
    setBankAccount(sample.bankAccount ?? '');
    setBankName(sample.bankName ?? '');
    setVideoSignals(sample.videoSignals ?? []);
    setContent(sample.content);
    setMediaAttachment(undefined);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleReset = () => {
    setSenderPhone('');
    setBankAccount('');
    setBankName('');
    setContent('');
    setVideoSignals([]);
    setMediaAttachment(undefined);
    setValidationError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClearResult();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedContent = content.trim();
    const trimmedPhone = senderPhone.trim();
    const trimmedBank = bankAccount.trim();

    if (
      !trimmedContent &&
      !trimmedPhone &&
      !trimmedBank &&
      videoSignals.length === 0 &&
      !mediaAttachment
    ) {
      setValidationError(
        'Vui lòng nhập nội dung, số điện thoại, số tài khoản ngân hàng hoặc tải ảnh/video cần kiểm tra.'
      );
      return;
    }

    if (trimmedContent.length > 4000) {
      setValidationError('Nội dung kiểm tra không được vượt quá 4.000 ký tự.');
      return;
    }

    setValidationError(null);
    await onAnalyze({
      content: trimmedContent,
      senderPhone: trimmedPhone,
      bankAccount: trimmedBank,
      bankName: bankName.trim(),
      inputKind,
      videoSignals,
      mediaAttachment,
    });
  };

  const showBankFields = inputKind === 'bank_account' || inputKind === 'video_call';
  const showVideoFields = inputKind === 'video_call';

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Kiểm tra dấu hiệu lừa đảo bằng AI
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Phân tích tin nhắn, đường link, số điện thoại, số tài khoản ngân hàng hoặc cuộc gọi video
            mạo danh người thân.{' '}
            {autoBlockEnabled
              ? 'Chế độ tự động chặn số lừa đảo đang bật.'
              : 'Chế độ tự động chặn hiện đang tắt.'}
          </p>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
        {/* Left: Input Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          {/* Mode Segmented Tabs */}
          <div>
            <span className="block text-xs font-semibold text-slate-500 mb-2">
              Loại đối tượng kiểm tra
            </span>
            <div
              role="group"
              aria-label="Chọn loại đối tượng kiểm tra"
              className="grid grid-cols-2 sm:grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {MODE_OPTIONS.map((mode) => {
                const active = inputKind === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setInputKind(mode.id);
                      setValidationError(null);
                    }}
                    aria-pressed={active}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 text-center cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sender Phone Field */}
          {inputKind !== 'link' && (
            <div>
              <label
                htmlFor="sender-phone"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Số điện thoại người gửi / liên hệ{' '}
                <span className="text-xs font-normal text-slate-500">
                  (tự động chặn nếu phát hiện lừa đảo)
                </span>
              </label>
              <input
                id="sender-phone"
                type="text"
                value={senderPhone}
                onChange={(e) => {
                  setSenderPhone(e.target.value);
                  setValidationError(null);
                }}
                placeholder="Ví dụ: 0984 219 774 hoặc +855 96 882 1409"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
          )}

          {/* Bank Account Fields */}
          {showBankFields && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="bank-account"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Số tài khoản ngân hàng (STK)
                </label>
                <input
                  id="bank-account"
                  type="text"
                  value={bankAccount}
                  onChange={(e) => {
                    setBankAccount(e.target.value);
                    setValidationError(null);
                  }}
                  placeholder="Ví dụ: 19038849201122"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="bank-name"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Tên ngân hàng (tùy chọn)
                </label>
                <input
                  id="bank-name"
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Ví dụ: Techcombank, MB, Vietcombank"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>
          )}

          {/* AI Video Call Deepfake Checklist & Media Upload */}
          {showVideoFields && (
            <div className="space-y-4 pt-1 border-t border-slate-200">
              <div>
                <div className="flex items-center gap-2 text-sm font-medium text-slate-800 mb-2">
                  <Video className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>Biểu hiện quan sát được trong cuộc gọi video</span>
                </div>
                <div className="space-y-2">
                  {VIDEO_DEEPFAKE_SIGNALS.map((signal) => {
                    const checked = videoSignals.includes(signal);
                    return (
                      <button
                        key={signal}
                        type="button"
                        onClick={() => toggleVideoSignal(signal)}
                        aria-pressed={checked}
                        className={`w-full text-left px-3 py-2 text-xs rounded-lg border transition-colors cursor-pointer ${
                          checked
                            ? 'bg-blue-50 border-blue-300 text-blue-900 font-medium'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {signal}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="video-media-upload"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Ảnh chụp màn hình hoặc clip ngắn cuộc gọi (tùy chọn, tối đa 4MB)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    ref={fileInputRef}
                    id="video-media-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" aria-hidden="true" />
                    <span>Chọn ảnh / video cuộc gọi</span>
                  </button>
                  {mediaAttachment && (
                    <div className="flex items-center gap-2 min-w-0 text-xs text-slate-700">
                      <span className="truncate font-mono">{mediaAttachment.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setMediaAttachment(undefined);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        aria-label="Xóa tệp đính kèm"
                        className="p-1 text-slate-500 hover:text-red-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
                {mediaAttachment?.previewUrl && (
                  <img
                    src={mediaAttachment.previewUrl}
                    alt="Ảnh chụp màn hình cuộc gọi đính kèm"
                    className="mt-2.5 max-h-40 rounded-lg border border-slate-200 object-contain"
                  />
                )}
              </div>
            </div>
          )}

          {/* Main Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="scan-content" className="text-sm font-medium text-slate-800">
                {inputKind === 'link'
                  ? 'Đường link / URL cần kiểm tra'
                  : inputKind === 'phone'
                    ? 'Mô tả bối cảnh cuộc gọi / tin nhắn từ số này'
                    : inputKind === 'bank_account'
                      ? 'Lý do chuyển khoản hoặc tin nhắn yêu cầu chuyển tiền'
                      : inputKind === 'video_call'
                        ? 'Mô tả chi tiết cuộc gọi video & yêu cầu của đối phương'
                        : 'Nội dung tin nhắn, đường link hoặc thông tin cần kiểm tra'}
              </label>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {content.length}/4000
              </span>
            </div>
            <textarea
              id="scan-content"
              rows={5}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                setValidationError(null);
              }}
              placeholder={
                inputKind === 'link'
                  ? 'Dán đường link đáng ngờ vào đây, ví dụ: https://vietcombank-xacminh.vip/login'
                  : inputKind === 'video_call'
                    ? 'Ví dụ: Vừa có cuộc gọi video từ tài khoản Zalo giống hệt mặt người thân nhưng giật lag 4 giây rồi tắt, sau đó nhắn tin mượn 15 triệu gấp...'
                    : 'Dán toàn bộ nội dung tin nhắn, đường link, số tài khoản hoặc bối cảnh cuộc gọi vào đây để AI kiểm tra...'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>

          {/* Validation or Server Error */}
          {(validationError || errorMessage) && (
            <div
              role="alert"
              className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              {validationError || errorMessage}
            </div>
          )}

          {/* Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleReset}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xóa dữ liệu</span>
            </button>

            <button
              type="submit"
              disabled={isAnalyzing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Đang phân tích AI...</span>
                </>
              ) : (
                <>
                  <SearchCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Phân tích bằng AI</span>
                </>
              )}
            </button>
          </div>

          {/* Quick Sample Presets */}
          <div className="pt-4 border-t border-slate-200">
            <div className="text-xs font-semibold text-slate-500 mb-2.5">
              Mẫu thử nhanh phổ biến tại Việt Nam
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleApplySample(sample)}
                  className="text-left px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        </form>

        {/* Right: Result / Skeleton / Empty Guidance */}
        <div>
          {isAnalyzing ? (
            <div
              aria-busy="true"
              aria-label="Đang phân tích nội dung"
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="h-5 w-44 bg-slate-200 rounded animate-pulse" />
                <div className="h-8 w-16 bg-slate-200 rounded animate-pulse" />
              </div>
              <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-5/6 bg-slate-100 rounded animate-pulse" />
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
                <div className="h-4 w-2/3 bg-slate-100 rounded animate-pulse" />
                <div className="h-4 w-4/5 bg-slate-100 rounded animate-pulse" />
              </div>
            </div>
          ) : latestResult ? (
            <RiskResultPanel
              result={latestResult}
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
              <div className="mx-auto w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
                <Shield className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Sẵn sàng kiểm tra thông minh
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
                Nhập nội dung hoặc chọn một mẫu thử bên trái. AI sẽ kiểm tra thủ đoạn giả mạo,
                tên miền lừa đảo, số tài khoản bất thường và dấu hiệu cuộc gọi video deepfake.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
