import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  detectInputKind,
  extractBankAccounts,
  extractPhoneNumbers,
  inspectTextHeuristics,
  inspectUrlSignals,
  normalizeBankAccount,
  normalizePhoneNumber,
} from './src/utils/scamRules.ts';
import type { AnalyzedEntity, InputKind, RiskLevel } from './src/types/scam.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_MEDIA_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
]);

interface AnalyzeRequestBody {
  content?: unknown;
  senderPhone?: unknown;
  bankAccount?: unknown;
  bankName?: unknown;
  inputKind?: unknown;
  blockedPhones?: unknown;
  flaggedBankAccounts?: unknown;
  videoSignals?: unknown;
  mediaAttachment?: {
    mimeType?: unknown;
    base64Data?: unknown;
    name?: unknown;
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeRiskLevel(value: unknown): RiskLevel {
  if (value === 'scam' || value === 'suspicious' || value === 'safe') {
    return value;
  }
  return 'suspicious';
}

function sanitizeEntities(value: unknown): AnalyzedEntity[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      value: typeof item.value === 'string' ? item.value.slice(0, 300) : '',
      assessment: typeof item.assessment === 'string' ? item.assessment.slice(0, 400) : '',
      risk: sanitizeRiskLevel(item.risk),
    }))
    .filter((item) => item.value.length > 0);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as AnalyzeRequestBody;
      const rawContent = typeof body.content === 'string' ? body.content.trim() : '';
      const rawSenderPhone =
        typeof body.senderPhone === 'string' ? body.senderPhone.trim().slice(0, 40) : '';
      const rawBankAccount =
        typeof body.bankAccount === 'string' ? body.bankAccount.trim().slice(0, 40) : '';
      const rawBankName =
        typeof body.bankName === 'string' ? body.bankName.trim().slice(0, 80) : '';
      const videoSignals = Array.isArray(body.videoSignals)
        ? body.videoSignals.filter((s): s is string => typeof s === 'string').slice(0, 10)
        : [];

      const rawKind = body.inputKind;
      const inputKind: InputKind =
        rawKind === 'message' ||
        rawKind === 'link' ||
        rawKind === 'phone' ||
        rawKind === 'bank_account' ||
        rawKind === 'video_call' ||
        rawKind === 'auto'
          ? rawKind
          : 'auto';

      let mediaPart: { inlineData: { mimeType: string; data: string } } | null = null;
      if (body.mediaAttachment && typeof body.mediaAttachment === 'object') {
        const mime =
          typeof body.mediaAttachment.mimeType === 'string'
            ? body.mediaAttachment.mimeType.trim()
            : '';
        const b64 =
          typeof body.mediaAttachment.base64Data === 'string'
            ? body.mediaAttachment.base64Data.trim()
            : '';
        if (mime && b64) {
          if (!ALLOWED_MEDIA_MIMES.has(mime)) {
            res.status(400).json({
              error: 'Định dạng tệp không được hỗ trợ. Vui lòng chọn ảnh PNG/JPG/WebP hoặc video MP4/WebM.',
            });
            return;
          }
          if (b64.length > 5_500_000) {
            res.status(400).json({
              error: 'Tệp ảnh/video đính kèm vượt quá giới hạn dung lượng cho phép (4MB).',
            });
            return;
          }
          mediaPart = {
            inlineData: {
              mimeType: mime,
              data: b64,
            },
          };
        }
      }

      if (!rawContent && !rawSenderPhone && !rawBankAccount && videoSignals.length === 0 && !mediaPart) {
        res.status(400).json({
          error:
            'Vui lòng nhập nội dung tin nhắn, đường link, số điện thoại, số tài khoản ngân hàng hoặc tải ảnh/video cuộc gọi cần kiểm tra.',
        });
        return;
      }

      if (rawContent.length > 4000) {
        res.status(400).json({
          error: 'Nội dung kiểm tra vượt quá giới hạn 4.000 ký tự.',
        });
        return;
      }

      const normalizedSender = normalizePhoneNumber(rawSenderPhone);
      const normalizedBankAccount = normalizeBankAccount(rawBankAccount);

      const blockedPhones = Array.isArray(body.blockedPhones)
        ? body.blockedPhones
            .filter((p): p is string => typeof p === 'string')
            .map((p) => normalizePhoneNumber(p))
            .filter(Boolean)
        : [];

      const flaggedBankAccounts = Array.isArray(body.flaggedBankAccounts)
        ? body.flaggedBankAccounts
            .filter((a): a is string => typeof a === 'string')
            .map((a) => normalizeBankAccount(a))
            .filter(Boolean)
        : [];

      const heuristicText = [
        rawContent,
        videoSignals.length > 0 ? videoSignals.join('; ') : '',
      ]
        .filter(Boolean)
        .join('\n');

      const effectiveContent = [
        rawContent,
        videoSignals.length > 0 ? `Dấu hiệu cuộc gọi video ghi nhận: ${videoSignals.join('; ')}` : '',
        rawBankAccount
          ? `Số tài khoản: ${rawBankAccount}${rawBankName ? ` (${rawBankName})` : ''}`
          : '',
        rawSenderPhone && !rawContent ? rawSenderPhone : '',
      ]
        .filter(Boolean)
        .join('\n');

      const resolvedKind =
        inputKind === 'auto'
          ? detectInputKind(effectiveContent, normalizedSender, normalizedBankAccount)
          : inputKind;
      const heuristics = inspectTextHeuristics(
        heuristicText,
        normalizedSender,
        normalizedBankAccount
      );

      const alreadyBlockedMatch = Boolean(
        (normalizedSender && blockedPhones.includes(normalizedSender)) ||
          heuristics.phones.some((p) => blockedPhones.includes(p)) ||
          (normalizedBankAccount && flaggedBankAccounts.includes(normalizedBankAccount)) ||
          heuristics.bankAccounts.some((a) => flaggedBankAccounts.includes(a))
      );

      let ai: GoogleGenAI;
      try {
        ai = getGeminiClient();
      } catch {
        res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
        });
        return;
      }

      const systemInstruction = `Bạn là chuyên gia an ninh mạng tại Việt Nam chuyên phát hiện:
1. Tin nhắn lừa đảo (SMS, Zalo, Telegram, Messenger) và đường link giả mạo (phishing, file .apk độc hại).
2. Số điện thoại mạo danh (ngân hàng, công an, VNeID, thuế, giao hàng, tuyển cộng tác viên).
3. Số tài khoản ngân hàng giả mạo / lừa đảo (tài khoản cá nhân nhận tiền mạo danh cơ quan công quyền, tài khoản "tạm giữ / chứng minh tài chính", tài khoản dụ chuyển nhầm hoặc mượn tiền khẩn cấp).
4. Cuộc gọi video AI (Deepfake) mạo danh người thân: nhận diện qua hành vi (cuộc gọi ngắn vài giây rồi ngắt do "mạng yếu", né tránh hỏi đáp xác minh trực tiếp, đòi chuyển khoản gấp) VÀ qua hình ảnh/video đính kèm nếu có (méo mặt, nhòe vùng miệng/cằm, ánh sáng không đồng nhất, ghép mặt, chuyển động mắt bất thường, khung hình quay lại từ màn hình khác).

Nhiệm vụ của bạn:
- Đánh giá toàn diện ngữ cảnh, thủ đoạn thao túng tâm lý, tính hợp lệ của tên miền, số điện thoại, số tài khoản ngân hàng và dấu hiệu deepfake video call.
- Luôn trả lời bằng tiếng Việt tự nhiên, rõ ràng, súc tích và chính xác.
- Đặt riskLevel = "scam" khi có dấu hiệu lừa đảo/giả mạo/deepfake rõ ràng; "suspicious" khi có yếu tố đáng ngờ cần xác minh lại; "safe" khi hoàn toàn bình thường hoặc hợp lệ.`;

      const promptPayload = [
        `Loại kiểm tra: ${resolvedKind}`,
        normalizedSender
          ? `Số điện thoại người gửi / liên hệ: ${normalizedSender}`
          : 'Số điện thoại người gửi: Không có',
        normalizedBankAccount
          ? `Số tài khoản ngân hàng cần kiểm tra: ${normalizedBankAccount}${rawBankName ? ` - Ngân hàng: ${rawBankName}` : ''}`
          : '',
        videoSignals.length > 0
          ? `Các biểu hiện cuộc gọi video do người dùng chọn: ${videoSignals.join('; ')}`
          : '',
        mediaPart
          ? 'Có tệp ảnh chụp màn hình hoặc video cuộc gọi đính kèm — hãy phân tích kỹ dấu hiệu deepfake/AI ghép mặt, bất thường khuôn mặt, ánh sáng, khẩu hình hoặc giao diện giả mạo trong tệp đính kèm.'
          : '',
        alreadyBlockedMatch
          ? 'Lưu ý: Số điện thoại hoặc số tài khoản này đã nằm trong danh sách cảnh báo/chặn trước đó.'
          : '',
        `Nội dung mô tả / tin nhắn:\n"""\n${effectiveContent}\n"""`,
        heuristics.urls.length > 0
          ? `URL trích xuất được: ${heuristics.urls.join(', ')}`
          : 'URL trích xuất được: Không có',
        heuristics.phones.length > 0
          ? `Số điện thoại trích xuất được: ${heuristics.phones.join(', ')}`
          : 'Số điện thoại trích xuất được: Không có',
        heuristics.bankAccounts.length > 0
          ? `Số tài khoản ngân hàng trích xuất được: ${heuristics.bankAccounts.join(', ')}`
          : 'Số tài khoản ngân hàng trích xuất được: Không có',
        heuristics.redFlags.length > 0
          ? `Tín hiệu kỹ thuật sơ bộ phát hiện:\n- ${heuristics.redFlags.join('\n- ')}`
          : 'Tín hiệu kỹ thuật sơ bộ: Chưa thấy từ khóa hoặc tên miền nguy hiểm rõ ràng.',
      ]
        .filter(Boolean)
        .join('\n');

      const contents = mediaPart
        ? { parts: [mediaPart, { text: promptPayload }] }
        : promptPayload;

      const callModel = async (modelName: string) => {
        return ai.models.generateContent({
          model: modelName,
          contents,
          config: {
            systemInstruction,
            ...(modelName === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                riskLevel: {
                  type: Type.STRING,
                  description: 'Một trong 3 giá trị chính xác: safe, suspicious, scam',
                },
                riskScore: {
                  type: Type.INTEGER,
                  description: 'Điểm rủi ro từ 0 (an toàn tuyệt đối) đến 100 (lừa đảo chắc chắn)',
                },
                category: {
                  type: Type.STRING,
                  description:
                    'Phân loại ngắn gọn bằng tiếng Việt (vd: Cuộc gọi AI Deepfake mạo danh người thân, STK ngân hàng lừa đảo, Giả mạo Ngân hàng, Giao dịch hợp lệ)',
                },
                summary: {
                  type: Type.STRING,
                  description: 'Tóm tắt kết luận 1-2 câu rõ ràng cho người dùng',
                },
                redFlags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Danh sách các dấu hiệu lừa đảo, bất thường deepfake hoặc điểm cần lưu ý',
                },
                extractedLinks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      value: { type: Type.STRING },
                      assessment: { type: Type.STRING },
                      risk: { type: Type.STRING },
                    },
                  },
                  description: 'Đánh giá từng đường link xuất hiện trong nội dung',
                },
                extractedPhones: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      value: { type: Type.STRING },
                      assessment: { type: Type.STRING },
                      risk: { type: Type.STRING },
                    },
                  },
                  description: 'Đánh giá từng số điện thoại người gửi hoặc xuất hiện trong nội dung',
                },
                extractedBankAccounts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      value: { type: Type.STRING },
                      assessment: { type: Type.STRING },
                      risk: { type: Type.STRING },
                    },
                  },
                  description: 'Đánh giá từng số tài khoản ngân hàng được đề cập hoặc kiểm tra',
                },
                recommendedActions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Các bước hành động khuyến nghị cụ thể cho người dùng',
                },
              },
              required: [
                'riskLevel',
                'riskScore',
                'category',
                'summary',
                'redFlags',
                'recommendedActions',
              ],
            },
          },
        });
      };

      const isTransientError = (error: unknown): boolean => {
        const msg = error instanceof Error ? error.message : String(error ?? '');
        const code =
          typeof error === 'object' && error !== null && 'status' in error
            ? Number((error as { status?: unknown }).status)
            : 0;
        return (
          code === 503 ||
          code === 500 ||
          msg.includes('"code":503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('high demand')
        );
      };

      let response;
      const attemptSequence = [
        { model: 'gemini-4-hydrogen', timeoutMs: 12000 },
        { model: 'gemini-3.1-flash-lite', timeoutMs: 12000 },
      ];

      let lastErr: unknown;
      for (const attempt of attemptSequence) {
        try {
          response = await Promise.race([
            callModel(attempt.model),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('UNAVAILABLE_TIMEOUT')), attempt.timeoutMs)
            ),
          ]);
          break;
        } catch (attemptErr) {
          lastErr = attemptErr;
          const msg = attemptErr instanceof Error ? attemptErr.message : '';
          if (!isTransientError(attemptErr) && !msg.includes('UNAVAILABLE_TIMEOUT')) {
            throw attemptErr;
          }
        }
      }

      if (!response) {
        throw lastErr ?? new Error('UNAVAILABLE');
      }

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'AI không trả về dữ liệu phân tích. Vui lòng thử lại.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const aiRiskLevel = sanitizeRiskLevel(parsed.riskLevel);
      const rawScore =
        typeof parsed.riskScore === 'number' && Number.isFinite(parsed.riskScore)
          ? Math.round(parsed.riskScore)
          : heuristics.heuristicScore;
      const riskScore = Math.max(0, Math.min(100, rawScore));

      const aiRedFlags = Array.isArray(parsed.redFlags)
        ? parsed.redFlags.filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
        : [];
      const mergedRedFlags = Array.from(new Set([...aiRedFlags, ...heuristics.redFlags])).slice(
        0,
        10
      );

      const aiRecommended = Array.isArray(parsed.recommendedActions)
        ? parsed.recommendedActions.filter(
            (a): a is string => typeof a === 'string' && a.trim().length > 0
          )
        : [];

      const extractedLinks = sanitizeEntities(parsed.extractedLinks).map((link) => {
        const urlSignal = inspectUrlSignals(link.value);
        return {
          ...link,
          assessment:
            link.assessment ||
            urlSignal.reasons[0] ||
            (aiRiskLevel === 'safe'
              ? 'Liên kết không có dấu hiệu giả mạo.'
              : 'Liên kết có dấu hiệu rủi ro, không nên truy cập.'),
          risk: urlSignal.isSuspicious && aiRiskLevel === 'scam' ? 'scam' : link.risk,
        };
      });

      const rawAiPhones = sanitizeEntities(parsed.extractedPhones);
      const extractedPhones: AnalyzedEntity[] = [];
      for (const item of rawAiPhones) {
        const extracted = extractPhoneNumbers(item.value)[0] || normalizePhoneNumber(item.value);
        if (!extracted || extracted.length > 16) continue;
        if (!extractedPhones.some((p) => normalizePhoneNumber(p.value) === extracted)) {
          extractedPhones.push({
            value: extracted,
            assessment: item.assessment || (item.value !== extracted ? item.value : ''),
            risk: item.risk,
          });
        }
      }

      const rawAiBanks = sanitizeEntities(parsed.extractedBankAccounts);
      const extractedBankAccounts: AnalyzedEntity[] = [];
      for (const item of rawAiBanks) {
        const extracted = extractBankAccounts(item.value)[0] || normalizeBankAccount(item.value);
        if (!extracted || !/^[0-9]{6,19}$/.test(extracted)) continue;
        if (!extractedBankAccounts.some((a) => normalizeBankAccount(a.value) === extracted)) {
          extractedBankAccounts.push({
            value: extracted,
            assessment:
              item.assessment ||
              (item.value !== extracted
                ? item.value
                : 'Số tài khoản liên quan tới nội dung cần cảnh giác.'),
            risk: item.risk,
          });
        }
      }

      for (const u of heuristics.urls) {
        if (!extractedLinks.some((item) => item.value === u)) {
          const urlSignal = inspectUrlSignals(u);
          extractedLinks.push({
            value: u,
            assessment:
              urlSignal.reasons[0] ||
              (aiRiskLevel === 'safe'
                ? 'Liên kết không có dấu hiệu giả mạo.'
                : 'Liên kết cần cảnh giác, không truy cập hoặc đăng nhập.'),
            risk: aiRiskLevel,
          });
        }
      }

      const allCandidatePhones = Array.from(
        new Set([normalizedSender, ...heuristics.phones].filter(Boolean))
      );
      for (const p of allCandidatePhones) {
        const existing = extractedPhones.find((item) => normalizePhoneNumber(item.value) === p);
        if (!existing) {
          extractedPhones.push({
            value: p,
            assessment:
              aiRiskLevel === 'scam'
                ? 'Số điện thoại liên quan tới nội dung lừa đảo, nên chặn ngay.'
                : aiRiskLevel === 'suspicious'
                  ? 'Số điện thoại có dấu hiệu đáng ngờ, cần xác minh qua kênh chính thức.'
                  : 'Chưa phát hiện dấu hiệu bất thường từ số điện thoại này.',
            risk: aiRiskLevel,
          });
        } else if (!existing.assessment) {
          existing.assessment =
            aiRiskLevel === 'scam'
              ? 'Số điện thoại liên quan tới nội dung lừa đảo, nên chặn ngay.'
              : 'Chưa phát hiện dấu hiệu bất thường từ số điện thoại này.';
        }
      }

      const allCandidateAccounts = Array.from(
        new Set([normalizedBankAccount, ...heuristics.bankAccounts].filter(Boolean))
      );
      for (const acc of allCandidateAccounts) {
        if (!extractedBankAccounts.some((item) => normalizeBankAccount(item.value) === acc)) {
          extractedBankAccounts.push({
            value: acc,
            assessment:
              aiRiskLevel === 'scam'
                ? 'Số tài khoản có dấu hiệu nhận tiền lừa đảo hoặc mạo danh, tuyệt đối không chuyển khoản.'
                : aiRiskLevel === 'suspicious'
                  ? 'Cần kiểm chứng chủ tài khoản qua cuộc gọi xác thực trước khi chuyển tiền.'
                  : 'Chưa ghi nhận dấu hiệu bất thường từ số tài khoản này.',
            risk: aiRiskLevel,
          });
        }
      }

      res.json({
        inputKind: resolvedKind,
        content: rawContent || effectiveContent,
        senderPhone: normalizedSender,
        bankAccountInput: normalizedBankAccount || undefined,
        bankNameInput: rawBankName || undefined,
        riskLevel: aiRiskLevel,
        riskScore,
        category:
          typeof parsed.category === 'string' && parsed.category.trim()
            ? parsed.category.trim()
            : aiRiskLevel === 'scam'
              ? 'Cảnh báo Lừa đảo'
              : aiRiskLevel === 'suspicious'
                ? 'Nội dung Đáng ngờ'
                : 'An toàn',
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : 'Đã hoàn tất phân tích nội dung.',
        redFlags: mergedRedFlags,
        extractedLinks,
        extractedPhones,
        extractedBankAccounts,
        recommendedActions:
          aiRecommended.length > 0
            ? aiRecommended
            : ['Không cung cấp mã OTP, mật khẩu hay chuyển tiền khi chưa xác minh trực tiếp.'],
        alreadyBlockedMatch,
        hasMediaAttachment: Boolean(mediaPart),
      });
    } catch (err: unknown) {
      console.error('/api/analyze error:', err);
      const message = err instanceof Error ? err.message : 'Lỗi không xác định';
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      if (status === 429 || message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Hệ thống AI đang quá tải tạm thời. Vui lòng thử lại sau ít giây.',
        });
        return;
      }
      if (status === 503 || message.includes('"code":503') || message.includes('UNAVAILABLE')) {
        res.status(503).json({
          error: 'Dịch vụ AI đang có lưu lượng truy cập cao. Vui lòng thử lại sau vài giây.',
        });
        return;
      }
      if (
        status === 403 ||
        status === 400 ||
        message.includes('403') ||
        message.includes('API_KEY')
      ) {
        res.status(502).json({
          error:
            'Không thể kết nối dịch vụ AI do khóa API không hợp lệ hoặc thiếu quyền. Vui lòng kiểm tra Settings > Secrets.',
        });
        return;
      }
      if (status === 404 || message.includes('NOT_FOUND')) {
        res.status(502).json({
          error: `Mô hình AI không khả dụng (${message.slice(0, 120)}).`,
        });
        return;
      }
      res.status(500).json({
        error: `Không thể hoàn tất phân tích AI lúc này (${message.slice(0, 120)}).`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
