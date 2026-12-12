import type {
  ElderlyProfile,
  FamilyAlert,
  GuardianContact,
  RiskLevel,
} from '../types/scam';
import { formatPhoneDisplay, normalizePhoneNumber } from './scamRules';

export interface RelativeNotificationDecision {
  shouldNotify: boolean;
  targetGuardians: GuardianContact[];
  triggerReason: 'scam' | 'suspicious' | 'none';
}

export function shouldNotifyRelatives(params: {
  profile: ElderlyProfile;
  riskLevel: RiskLevel;
  riskScore: number;
  guardians: GuardianContact[];
}): RelativeNotificationDecision {
  const activeGuardians = params.guardians.filter((g) => g.active);

  if (params.profile.accountTier !== 'elderly' || activeGuardians.length === 0) {
    return {
      shouldNotify: false,
      targetGuardians: [],
      triggerReason: 'none',
    };
  }

  const isScam = params.riskLevel === 'scam' || params.riskScore >= 70;
  if (isScam) {
    return {
      shouldNotify: true,
      targetGuardians: activeGuardians,
      triggerReason: 'scam',
    };
  }

  const isSuspicious = params.riskLevel === 'suspicious' || params.riskScore >= 40;
  if (params.profile.notifyOnSuspicious && isSuspicious) {
    return {
      shouldNotify: true,
      targetGuardians: activeGuardians,
      triggerReason: 'suspicious',
    };
  }

  return {
    shouldNotify: false,
    targetGuardians: [],
    triggerReason: 'none',
  };
}

export function buildFamilyAlertMessage(params: {
  ownerName: string;
  riskLevel: RiskLevel;
  riskScore: number;
  category: string;
  summary: string;
  senderPhone?: string;
  flaggedBankAccount?: string;
  autoBlockedNumbers: string[];
}): string {
  const owner = params.ownerName.trim() || 'Người lớn tuổi trong gia đình';
  const severity =
    params.riskLevel === 'scam' ? 'CẢNH BÁO LỪA ĐẢO' : 'CẢNH BÁO DẤU HIỆU ĐÁNG NGỜ';

  const parts: string[] = [
    `[Lá Chắn AI] ${severity} trên tài khoản của ${owner}.`,
    `Phân loại: ${params.category} (Mức rủi ro: ${params.riskScore}/100).`,
    `Chi tiết: ${params.summary}`,
  ];

  if (params.senderPhone) {
    parts.push(`Số liên hệ liên quan: ${formatPhoneDisplay(params.senderPhone)}.`);
  }

  if (params.autoBlockedNumbers.length > 0) {
    parts.push(
      `Hệ thống đã tự động chặn số: ${params.autoBlockedNumbers.map(formatPhoneDisplay).join(', ')}.`
    );
  }

  if (params.flaggedBankAccount) {
    parts.push(`Số tài khoản ngân hàng đáng ngờ: ${params.flaggedBankAccount}.`);
  }

  parts.push(
    'Khuyến nghị cho con/cháu: Vui lòng gọi điện xác minh ngay cho người thân và nhắc tuyệt đối không chuyển khoản hoặc cung cấp mã OTP.'
  );

  return parts.join(' ');
}

export function createFamilyAlertRecord(params: {
  profile: ElderlyProfile;
  guardians: GuardianContact[];
  riskLevel: RiskLevel;
  riskScore: number;
  category: string;
  summary: string;
  senderPhone?: string;
  flaggedBankAccount?: string;
  autoBlockedNumbers: string[];
  source: 'auto_ai' | 'manual' | 'test';
  nowIso?: string;
}): FamilyAlert {
  const createdAt = params.nowIso ?? new Date().toISOString();
  const messageText = buildFamilyAlertMessage({
    ownerName: params.profile.ownerName,
    riskLevel: params.riskLevel,
    riskScore: params.riskScore,
    category: params.category,
    summary: params.summary,
    senderPhone: params.senderPhone,
    flaggedBankAccount: params.flaggedBankAccount,
    autoBlockedNumbers: params.autoBlockedNumbers,
  });

  return {
    id: `falert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt,
    riskLevel: params.riskLevel,
    riskScore: params.riskScore,
    category: params.category,
    summary: params.summary,
    senderPhone: params.senderPhone ? normalizePhoneNumber(params.senderPhone) : undefined,
    flaggedBankAccount: params.flaggedBankAccount,
    autoBlockedNumbers: params.autoBlockedNumbers,
    messageText,
    notifiedGuardians: params.guardians.map((g) => ({
      id: g.id,
      name: g.name,
      relationship: g.relationship,
      phone: g.normalizedPhone || normalizePhoneNumber(g.phone),
      channel: g.channel,
    })),
    status: 'sent',
    source: params.source,
  };
}
