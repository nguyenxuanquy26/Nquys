import type {
  BlockedNumber,
  FlaggedBankAccount,
  InputKind,
  RiskLevel,
} from '../types/scam';

const SUSPICIOUS_TLDS = [
  '.vip',
  '.top',
  '.xyz',
  '.click',
  '.icu',
  '.tk',
  '.ml',
  '.ga',
  '.cf',
  '.gq',
  '.cc',
  '.buzz',
  '.club',
  '.work',
  '.shop',
  '.online',
];

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  'cutt.ly',
  'rb.gy',
  't.co',
  'shorturl.at',
  'bom.so',
  's.id',
  'is.gd',
]);

const BRAND_IMPERSONATION_KEYWORDS: Array<{ brand: string; officialDomains: string[] }> = [
  { brand: 'vietcombank', officialDomains: ['vietcombank.com.vn'] },
  { brand: 'techcombank', officialDomains: ['techcombank.com', 'techcombank.com.vn'] },
  { brand: 'bidv', officialDomains: ['bidv.com.vn'] },
  { brand: 'vietinbank', officialDomains: ['vietinbank.vn'] },
  { brand: 'mbbank', officialDomains: ['mbbank.com.vn'] },
  { brand: 'vpbank', officialDomains: ['vpbank.com.vn'] },
  { brand: 'acb', officialDomains: ['acb.com.vn'] },
  { brand: 'sacombank', officialDomains: ['sacombank.com.vn'] },
  { brand: 'tpbank', officialDomains: ['tpb.vn'] },
  { brand: 'agribank', officialDomains: ['agribank.com.vn'] },
  { brand: 'vneid', officialDomains: ['vneid.gov.vn', 'bocongan.gov.vn'] },
  { brand: 'dichvucong', officialDomains: ['dichvucong.gov.vn'] },
  { brand: 'giaohangtietkiem', officialDomains: ['giaohangtietkiem.vn', 'ghtk.vn'] },
  { brand: 'ghtk', officialDomains: ['giaohangtietkiem.vn', 'ghtk.vn'] },
  { brand: 'shopee', officialDomains: ['shopee.vn'] },
  { brand: 'momo', officialDomains: ['momo.vn'] },
  { brand: 'zalopay', officialDomains: ['zalopay.vn'] },
];

export function stripVietnameseAccents(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

const SCAM_PHRASE_PATTERNS: Array<{ regex: RegExp; weight: number; label: string }> = [
  {
    regex:
      /(khoa tai khoan|tam khoa|dong bang|phong toa|chuyen khoan ngay|xac minh khan|cap nhat sinh trac|sinh trac hoc)/i,
    weight: 28,
    label: 'Thúc ép khẩn cấp liên quan đến khóa tài khoản hoặc xác minh danh tính',
  },
  {
    regex:
      /(cong an|vien kiem sat|toa an|canh sat dieu tra|cuc thue|lenh bat|trieu tap|vneid|can cuoc cong dan|cccd)/i,
    weight: 28,
    label: 'Mạo danh cơ quan công quyền, công an, tòa án hoặc dịch vụ công VNeID',
  },
  {
    regex: /(ma otp|\botp\b|mat khau|ma pin|so the|\bcvv\b|thong tin dang nhap|mat khau ngan hang)/i,
    weight: 25,
    label: 'Yêu cầu cung cấp mã OTP, mật khẩu hoặc thông tin bảo mật ngân hàng',
  },
  {
    regex:
      /(cong tac vien|viec nhe luong cao|hoa hong|lam nhiem vu|tang tuong tac|nap tien nhan thuong|trung thuong|nhan qua mien phi)/i,
    weight: 28,
    label: 'Dấu hiệu dụ dỗ tuyển cộng tác viên, làm nhiệm vụ hoặc trúng thưởng giả',
  },
  {
    regex: /(\.apk\b|cai dat ung dung|tai app|tai phan mem|cap quyen truy cap)/i,
    weight: 30,
    label: 'Yêu cầu tải file cài đặt (.apk) hoặc ứng dụng ngoài kho chính thống',
  },
  {
    regex: /(phi giao hang|buu pham that lac|dong phi|chuyen truoc|dat coc|hoan tien)/i,
    weight: 20,
    label: 'Yêu cầu đóng phí, đặt cọc hoặc bấm link xử lý đơn hàng/hoàn tiền',
  },
  {
    regex:
      /(tai khoan tam giu|chung minh tai chinh|chuyen nham|tai khoan trung gian|stk la|chuyen vao stk|muon tien gap|cap cuu|tai nan)/i,
    weight: 30,
    label: 'Yêu cầu chuyển tiền gấp tới số tài khoản lạ (mạo danh người thân hoặc cơ quan điều tra)',
  },
  {
    regex:
      /(deepfake|cuoc goi video|goi video|mang yeu|chap chon|tat may|meo mat|khong khop khau hinh|nguoi than|gia giong|khuon mat mo)/i,
    weight: 26,
    label: 'Xuất hiện dấu hiệu cuộc gọi video AI mạo danh người thân (chập chờn, ngắt nhanh, né xác minh)',
  },
];

export function normalizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  // Convert +84xxxxxxxxx or 84xxxxxxxxx (10-12 digits starting with 84) -> 0xxxxxxxxx
  if (digits.startsWith('84') && digits.length >= 10 && digits.length <= 12) {
    return `0${digits.slice(2)}`;
  }

  if (hasPlus) {
    return `+${digits}`;
  }

  return digits;
}

export function normalizeBankAccount(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

export function isValidBankAccountCandidate(raw: string): boolean {
  const norm = normalizeBankAccount(raw);
  return /^[0-9]{6,19}$/.test(norm);
}

export function isValidPhoneCandidate(raw: string): boolean {
  const normalized = normalizePhoneNumber(raw);
  if (!normalized) return false;
  const digitCount = normalized.replace(/\D/g, '').length;
  return digitCount >= 8 && digitCount <= 15;
}

export function formatPhoneDisplay(raw: string): string {
  const norm = normalizePhoneNumber(raw);
  if (!norm) return raw.trim();
  if (norm.startsWith('0') && norm.length === 10) {
    return `${norm.slice(0, 4)} ${norm.slice(4, 7)} ${norm.slice(7)}`;
  }
  return norm;
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractUrls(text: string): string[] {
  if (!text) return [];
  const matches = new Set<string>();
  const urlRegex =
    /(?:https?:\/\/[^\s<>"')\]}]+)|(?:\b(?:[a-z0-9-]+\.)+(?:com|vn|net|org|vip|top|xyz|click|icu|tk|ml|ga|cf|gq|cc|buzz|club|work|shop|online|ly|me|io|gov)(?:\/[^\s<>"')\]}]*)?)/gi;

  let m: RegExpExecArray | null;
  while ((m = urlRegex.exec(text)) !== null) {
    if (m.index > 0 && text[m.index - 1] === '@') {
      continue;
    }
    const cleaned = m[0].replace(/[.,;!?]+$/, '');
    if (cleaned && !cleaned.includes('@') && isSafeHttpUrl(cleaned)) {
      matches.add(cleaned);
    }
  }
  return Array.from(matches);
}

export function extractPhoneNumbers(text: string): string[] {
  if (!text) return [];
  const bankAccounts = extractBankAccounts(text);
  const matches = new Set<string>();
  const phoneRegex =
    /(?<!\d)(?:(?:\+84|0)(?:[\s.-]?\d){8,10}\b|1[89]00[\s.-]?\d{4,6}\b|\+\d{1,3}[\s.-]?\d{6,12}\b)/g;

  let m: RegExpExecArray | null;
  while ((m = phoneRegex.exec(text)) !== null) {
    const norm = normalizePhoneNumber(m[0]);
    const rawDigits = m[0].replace(/\D/g, '');
    if (
      isValidPhoneCandidate(norm) &&
      !bankAccounts.some((acc) => acc === rawDigits || acc.includes(rawDigits))
    ) {
      matches.add(norm);
    }
  }
  return Array.from(matches);
}

export function extractBankAccounts(text: string): string[] {
  if (!text) return [];
  const matches = new Set<string>();

  // Explicit STK / Số tài khoản / Bank context + 6-19 digit account number
  const contextualRegex =
    /(?:stk|số tài khoản|so tai khoan|tài khoản|tai khoan|tk|vietcombank|vcb|techcombank|tcb|mbbank|mb\s*bank|bidv|vietinbank|acb|vpbank|tpbank|sacombank|agribank|vib|ocb|hdbank|msb|shb)[\s:.\-]*([0-9][0-9\s.-]{5,20}[0-9])/gi;

  let m: RegExpExecArray | null;
  while ((m = contextualRegex.exec(text)) !== null) {
    const digits = normalizeBankAccount(m[1]);
    if (isValidBankAccountCandidate(digits)) {
      matches.add(digits);
    }
  }

  // Standalone long digit sequences (>= 11 digits) not starting with 0/+84 phone prefix
  const standaloneRegex = /\b([1-9][0-9]{10,16})\b/g;
  while ((m = standaloneRegex.exec(text)) !== null) {
    const digits = normalizeBankAccount(m[1]);
    if (isValidBankAccountCandidate(digits)) {
      matches.add(digits);
    }
  }

  return Array.from(matches);
}

export function inspectUrlSignals(rawUrl: string): { isSuspicious: boolean; reasons: string[] } {
  const reasons: string[] = [];
  let hostname = '';
  let fullUrl = rawUrl.trim();

  try {
    const parsed = new URL(fullUrl.startsWith('http') ? fullUrl : `https://${fullUrl}`);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { isSuspicious: true, reasons: ['Giao thức liên kết không an toàn'] };
    }
    hostname = parsed.hostname.toLowerCase();
    fullUrl = parsed.href.toLowerCase();
  } catch {
    return { isSuspicious: true, reasons: ['Đường link sai định dạng hoặc bị che giấu'] };
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    reasons.push('Liên kết trỏ trực tiếp tới địa chỉ IP thay vì tên miền chính thức');
  }

  if (hostname.includes('xn--')) {
    reasons.push('Tên miền sử dụng ký tự mã hóa Punycode (dễ giả mạo tên miền thật)');
  }

  if (SHORTENER_HOSTS.has(hostname)) {
    reasons.push(`Sử dụng dịch vụ rút gọn link (${hostname}) che giấu đích đến thực`);
  }

  if (SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld))) {
    reasons.push(
      `Tên miền dùng đuôi mở rộng rủi ro cao (${hostname.slice(hostname.lastIndexOf('.'))})`
    );
  }

  if (fullUrl.endsWith('.apk') || fullUrl.includes('.apk?')) {
    reasons.push('Đường link dẫn thẳng tới file cài đặt Android (.apk) ngoài Google Play');
  }

  for (const item of BRAND_IMPERSONATION_KEYWORDS) {
    const isOfficial = item.officialDomains.some(
      (official) => hostname === official || hostname.endsWith(`.${official}`)
    );
    if (!isOfficial && (hostname.includes(item.brand) || fullUrl.includes(item.brand))) {
      reasons.push(
        `Tên miền chứa từ khóa "${item.brand}" nhưng không thuộc tên miền chính thức (${item.officialDomains[0]})`
      );
    }
  }

  if (rawUrl.toLowerCase().startsWith('http://')) {
    reasons.push('Trang web không sử dụng mã hóa HTTPS bảo mật');
  }

  return {
    isSuspicious: reasons.length > 0,
    reasons,
  };
}

export function detectInputKind(
  content: string,
  senderPhone?: string,
  bankAccountInput?: string
): InputKind {
  if (bankAccountInput && bankAccountInput.trim()) {
    return 'bank_account';
  }
  const trimmed = content.trim();
  const urls = extractUrls(trimmed);
  const phones = extractPhoneNumbers(trimmed);
  const accounts = extractBankAccounts(trimmed);

  if (senderPhone && senderPhone.trim()) {
    return 'message';
  }
  if (urls.length === 1 && trimmed === urls[0]) {
    return 'link';
  }
  if (phones.length === 1 && trimmed.replace(/[\s.-]/g, '').length <= 15 && !trimmed.includes(' ')) {
    return 'phone';
  }
  if (accounts.length === 1 && trimmed.replace(/[\s.-]/g, '').length <= 19 && !trimmed.includes(' ')) {
    return 'bank_account';
  }
  return 'message';
}

export interface HeuristicReport {
  heuristicScore: number;
  heuristicLevel: RiskLevel;
  redFlags: string[];
  urls: string[];
  phones: string[];
  bankAccounts: string[];
}

export function inspectTextHeuristics(
  content: string,
  senderPhone = '',
  bankAccountInput = ''
): HeuristicReport {
  const combined = [senderPhone, bankAccountInput, content].filter(Boolean).join(' ');
  const urls = extractUrls(content);
  const phones = extractPhoneNumbers([senderPhone, content].filter(Boolean).join(' '));
  const bankAccounts = Array.from(
    new Set([
      ...(isValidBankAccountCandidate(bankAccountInput)
        ? [normalizeBankAccount(bankAccountInput)]
        : []),
      ...extractBankAccounts(combined),
    ])
  );

  const redFlags: string[] = [];
  let score = 0;
  const asciiContent = stripVietnameseAccents(content);

  for (const rule of SCAM_PHRASE_PATTERNS) {
    if (rule.regex.test(asciiContent)) {
      score += rule.weight;
      redFlags.push(rule.label);
    }
  }

  for (const url of urls) {
    const urlCheck = inspectUrlSignals(url);
    if (urlCheck.isSuspicious) {
      score += Math.min(45, urlCheck.reasons.length * 20);
      for (const reason of urlCheck.reasons) {
        redFlags.push(`${url}: ${reason}`);
      }
    }
  }

  if (
    bankAccounts.length > 0 &&
    /(cong an|thue|dien luc|toa an|ngan hang|tam giu|chung minh|muon gap|muon tien gap|cap cuu|trung thuong|lam nhiem vu)/i.test(
      asciiContent
    )
  ) {
    score += 25;
    redFlags.push(
      `Yêu cầu chuyển tiền vào số tài khoản (${bankAccounts[0]}) trong ngữ cảnh mạo danh hoặc khẩn cấp`
    );
  }

  const normalizedSender = normalizePhoneNumber(senderPhone);
  if (normalizedSender.startsWith('+') && !normalizedSender.startsWith('+84')) {
    score += 22;
    redFlags.push(
      `Số quốc tế lạ (${normalizedSender}) thường được dùng trong cuộc gọi/tin nhắn giả mạo`
    );
  }

  if (normalizedSender.startsWith('02') && /(cong an|toa an|ngan hang|thue|vneid)/i.test(asciiContent)) {
    score += 18;
    redFlags.push('Số cố định lạ kết hợp nội dung mạo danh cơ quan nhà nước hoặc ngân hàng');
  }

  const clampedScore = Math.max(0, Math.min(100, score));
  const heuristicLevel: RiskLevel =
    clampedScore >= 60 ? 'scam' : clampedScore >= 25 ? 'suspicious' : 'safe';

  return {
    heuristicScore: clampedScore,
    heuristicLevel,
    redFlags: Array.from(new Set(redFlags)),
    urls,
    phones,
    bankAccounts,
  };
}

export function evaluateAutoBlock(params: {
  riskLevel: RiskLevel;
  riskScore: number;
  candidatePhones: string[];
  blockedNumbers: BlockedNumber[];
  autoBlockEnabled: boolean;
}): {
  shouldBlock: boolean;
  numbersToBlock: string[];
  alreadyBlocked: string[];
} {
  const normalizedCandidates = Array.from(
    new Set(
      params.candidatePhones
        .map((p) => normalizePhoneNumber(p))
        .filter((p) => isValidPhoneCandidate(p))
    )
  );

  const blockedSet = new Set(
    params.blockedNumbers.map((b) => normalizePhoneNumber(b.normalizedPhone || b.phone))
  );

  const alreadyBlocked = normalizedCandidates.filter((p) => blockedSet.has(p));
  const notYetBlocked = normalizedCandidates.filter((p) => !blockedSet.has(p));

  const isScamConfirmed = params.riskLevel === 'scam' || params.riskScore >= 70;
  const shouldBlock = params.autoBlockEnabled && isScamConfirmed && notYetBlocked.length > 0;

  return {
    shouldBlock,
    numbersToBlock: shouldBlock ? notYetBlocked : [],
    alreadyBlocked,
  };
}

export function evaluateAutoFlagBankAccounts(params: {
  riskLevel: RiskLevel;
  riskScore: number;
  candidateAccounts: string[];
  flaggedAccounts: FlaggedBankAccount[];
  autoBlockEnabled: boolean;
}): {
  accountsToFlag: string[];
  alreadyFlagged: string[];
} {
  const normalizedCandidates = Array.from(
    new Set(
      params.candidateAccounts
        .map((a) => normalizeBankAccount(a))
        .filter((a) => isValidBankAccountCandidate(a))
    )
  );

  const flaggedSet = new Set(
    params.flaggedAccounts.map((a) => normalizeBankAccount(a.accountNumber))
  );

  const alreadyFlagged = normalizedCandidates.filter((a) => flaggedSet.has(a));
  const notYetFlagged = normalizedCandidates.filter((a) => !flaggedSet.has(a));
  const isScamConfirmed = params.riskLevel === 'scam' || params.riskScore >= 70;

  return {
    accountsToFlag: params.autoBlockEnabled && isScamConfirmed ? notYetFlagged : [],
    alreadyFlagged,
  };
}
