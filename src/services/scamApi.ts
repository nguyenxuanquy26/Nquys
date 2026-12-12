import type { AnalysisResult, InputKind } from '../types/scam';

export interface AnalyzePayload {
  content: string;
  senderPhone?: string;
  bankAccount?: string;
  bankName?: string;
  inputKind: InputKind;
  blockedPhones: string[];
  flaggedBankAccounts: string[];
  videoSignals?: string[];
  mediaAttachment?: {
    mimeType: string;
    base64Data: string;
    name: string;
  };
  source: 'manual_scan' | 'auto_monitor';
}

type ServerAnalyzeResponse = Omit<
  AnalysisResult,
  | 'id'
  | 'timestamp'
  | 'autoBlockedNumbers'
  | 'autoFlaggedBankAccounts'
  | 'notifiedGuardians'
  | 'familyAlertId'
  | 'source'
>;

export async function analyzeWithAI(payload: AnalyzePayload): Promise<ServerAnalyzeResponse> {
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      content: payload.content,
      senderPhone: payload.senderPhone ?? '',
      bankAccount: payload.bankAccount ?? '',
      bankName: payload.bankName ?? '',
      inputKind: payload.inputKind,
      blockedPhones: payload.blockedPhones,
      flaggedBankAccounts: payload.flaggedBankAccounts,
      videoSignals: payload.videoSignals ?? [],
      mediaAttachment: payload.mediaAttachment,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as ServerAnalyzeResponse & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Yêu cầu phân tích thất bại (${response.status}).`);
  }

  return data;
}
