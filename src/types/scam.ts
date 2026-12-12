export type RiskLevel = 'safe' | 'suspicious' | 'scam';

export type InputKind =
  | 'auto'
  | 'message'
  | 'link'
  | 'phone'
  | 'bank_account'
  | 'video_call';

export type AccountTier = 'standard' | 'elderly';

export type GuardianRelationship =
  | 'Con trai'
  | 'Con gái'
  | 'Cháu'
  | 'Vợ / Chồng'
  | 'Người thân khác';

export type AlertChannel = 'SMS & Zalo' | 'Gọi & SMS' | 'Email';

export interface GuardianContact {
  id: string;
  name: string;
  relationship: GuardianRelationship;
  phone: string;
  normalizedPhone: string;
  email?: string;
  channel: AlertChannel;
  active: boolean;
  addedAt: string;
}

export interface ElderlyProfile {
  accountTier: AccountTier;
  ownerName: string;
  ownerPhone: string;
  largeTextMode: boolean;
  notifyOnSuspicious: boolean;
  upgradedAt?: string;
}

export interface FamilyAlert {
  id: string;
  createdAt: string;
  riskLevel: RiskLevel;
  riskScore: number;
  category: string;
  summary: string;
  senderPhone?: string;
  flaggedBankAccount?: string;
  autoBlockedNumbers: string[];
  messageText: string;
  notifiedGuardians: Array<{
    id: string;
    name: string;
    relationship: GuardianRelationship;
    phone: string;
    channel: AlertChannel;
  }>;
  status: 'sent' | 'acknowledged';
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  source: 'auto_ai' | 'manual' | 'test';
}

export interface AnalyzedEntity {
  value: string;
  assessment: string;
  risk: RiskLevel;
}

export interface MediaAttachment {
  name: string;
  mimeType: string;
  base64Data: string;
  previewUrl?: string;
}

export interface AnalysisResult {
  id: string;
  timestamp: string;
  inputKind: InputKind;
  content: string;
  senderPhone: string;
  bankAccountInput?: string;
  bankNameInput?: string;
  riskLevel: RiskLevel;
  riskScore: number;
  category: string;
  summary: string;
  redFlags: string[];
  extractedLinks: AnalyzedEntity[];
  extractedPhones: AnalyzedEntity[];
  extractedBankAccounts: AnalyzedEntity[];
  recommendedActions: string[];
  autoBlockedNumbers: string[];
  autoFlaggedBankAccounts: string[];
  alreadyBlockedMatch: boolean;
  notifiedGuardians: string[];
  familyAlertId?: string;
  source: 'manual_scan' | 'auto_monitor';
  hasMediaAttachment?: boolean;
}

export interface BlockedNumber {
  id: string;
  phone: string;
  normalizedPhone: string;
  reason: string;
  category: string;
  blockedAt: string;
  source: 'auto_ai' | 'manual';
  riskScore?: number;
}

export interface FlaggedBankAccount {
  id: string;
  accountNumber: string;
  bankName: string;
  reason: string;
  category: string;
  flaggedAt: string;
  source: 'auto_ai' | 'manual';
  riskScore?: number;
}

export interface IncomingMessage {
  id: string;
  senderPhone: string;
  senderLabel?: string;
  content: string;
  receivedAt: string;
  status: 'pending' | 'safe' | 'suspicious' | 'blocked';
  analysis?: AnalysisResult;
  error?: string;
}
