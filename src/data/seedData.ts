import type {
  AnalysisResult,
  BlockedNumber,
  ElderlyProfile,
  FamilyAlert,
  FlaggedBankAccount,
  GuardianContact,
  IncomingMessage,
  InputKind,
} from '../types/scam';

export interface QuickSample {
  id: string;
  label: string;
  kindLabel: string;
  inputKind: InputKind;
  senderPhone: string;
  bankAccount?: string;
  bankName?: string;
  videoSignals?: string[];
  content: string;
}

export const INITIAL_ELDERLY_PROFILE: ElderlyProfile = {
  accountTier: 'elderly',
  ownerName: 'Bác Nguyễn Văn Minh',
  ownerPhone: '0903 456 789',
  largeTextMode: false,
  notifyOnSuspicious: true,
  upgradedAt: '2026-12-01T08:00:00.000Z',
};

export const INITIAL_GUARDIANS: GuardianContact[] = [
  {
    id: 'grd-seed-1',
    name: 'Nguyễn Minh Anh',
    relationship: 'Con gái',
    phone: '0912 345 678',
    normalizedPhone: '0912345678',
    email: 'minhanh.nguyen@example.com',
    channel: 'SMS & Zalo',
    active: true,
    addedAt: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'grd-seed-2',
    name: 'Nguyễn Hoàng Nam',
    relationship: 'Con trai',
    phone: '0987 654 321',
    normalizedPhone: '0987654321',
    email: 'hoangnam.nguyen@example.com',
    channel: 'Gọi & SMS',
    active: true,
    addedAt: '2026-12-01T08:05:00.000Z',
  },
  {
    id: 'grd-seed-3',
    name: 'Trần Bảo An',
    relationship: 'Cháu',
    phone: '0938 112 445',
    normalizedPhone: '0938112445',
    channel: 'SMS & Zalo',
    active: true,
    addedAt: '2026-12-01T08:10:00.000Z',
  },
];

export const INITIAL_FAMILY_ALERTS: FamilyAlert[] = [
  {
    id: 'falert-seed-1',
    createdAt: '2026-11-30T09:15:00.000Z',
    riskLevel: 'scam',
    riskScore: 96,
    category: 'Mạo danh Công an / VNeID',
    summary:
      'Tin nhắn lừa đảo mạo danh cơ quan công quyền, dụ tải tệp cài đặt độc hại (.apk) nhằm chiếm quyền điều khiển điện thoại.',
    senderPhone: '+855884129901',
    autoBlockedNumbers: ['+855884129901'],
    messageText:
      '[Lá Chắn AI] CẢNH BÁO LỪA ĐẢO trên tài khoản của Bác Nguyễn Văn Minh. Phân loại: Mạo danh Công an / VNeID (Mức rủi ro: 96/100). Chi tiết: Tin nhắn lừa đảo mạo danh cơ quan công quyền, dụ tải tệp cài đặt độc hại (.apk) nhằm chiếm quyền điều khiển điện thoại. Số liên hệ liên quan: +855884129901. Hệ thống đã tự động chặn số: +855884129901. Khuyến nghị cho con/cháu: Vui lòng gọi điện xác minh ngay cho người thân và nhắc tuyệt đối không chuyển khoản hoặc cung cấp mã OTP.',
    notifiedGuardians: [
      {
        id: 'grd-seed-1',
        name: 'Nguyễn Minh Anh',
        relationship: 'Con gái',
        phone: '0912345678',
        channel: 'SMS & Zalo',
      },
      {
        id: 'grd-seed-2',
        name: 'Nguyễn Hoàng Nam',
        relationship: 'Con trai',
        phone: '0987654321',
        channel: 'Gọi & SMS',
      },
      {
        id: 'grd-seed-3',
        name: 'Trần Bảo An',
        relationship: 'Cháu',
        phone: '0938112445',
        channel: 'SMS & Zalo',
      },
    ],
    status: 'sent',
    source: 'auto_ai',
  },
];

export const VIDEO_DEEPFAKE_SIGNALS: string[] = [
  'Cuộc gọi video chỉ hiện 3-5 giây rồi tắt vì lý do mạng yếu',
  'Hình ảnh khuôn mặt mờ, giật, méo vùng miệng hoặc ánh sáng bất thường',
  'Giọng nói ngắt quãng, thiếu cảm xúc hoặc không khớp khẩu hình',
  'Từ chối gọi lại trực tiếp để trò chuyện xác minh',
  'Ngay sau đó nhắn tin mượn tiền hoặc nhờ chuyển khoản gấp',
];

export const QUICK_SAMPLES: QuickSample[] = [
  {
    id: 'sample-bank',
    label: 'Giả mạo Ngân hàng khóa tài khoản',
    kindLabel: 'Tin nhắn + Link giả',
    inputKind: 'message',
    senderPhone: '0984 219 774',
    content:
      'Vietcombank thong bao: Tai khoan cua quy khach bi tam khoa do sai thong tin sinh trac hoc. Vui long xac minh ngay trong 2h tai https://vietcombank-xacminh.vip/login va nhap ma OTP de tranh mat quyen truy cap.',
  },
  {
    id: 'sample-stk',
    label: 'Chuyển khoản vào STK cá nhân mạo danh',
    kindLabel: 'Số TK ngân hàng lừa đảo',
    inputKind: 'bank_account',
    senderPhone: '024 3998 4412',
    bankAccount: '19038849201122',
    bankName: 'Techcombank',
    content:
      'Can bo dieu tra yeu cau anh/chi chuyen 50.000.000d vao tai khoan tam giu so STK 19038849201122 (Nguyen Van Hung - Techcombank) de chung minh tai chinh phuc vu dieu tra.',
  },
  {
    id: 'sample-deepfake',
    label: 'Cuộc gọi Video AI Deepfake mạo danh người thân',
    kindLabel: 'Cuộc gọi Video AI',
    inputKind: 'video_call',
    senderPhone: '0972 614 889',
    bankAccount: '102938475612',
    bankName: 'MB Bank',
    videoSignals: [
      'Cuộc gọi video chỉ hiện 3-5 giây rồi tắt vì lý do mạng yếu',
      'Hình ảnh khuôn mặt mờ, giật, méo vùng miệng hoặc ánh sáng bất thường',
      'Ngay sau đó nhắn tin mượn tiền hoặc nhờ chuyển khoản gấp',
    ],
    content:
      'Vua co cuoc goi video tu Facebook/Zalo cua anh trai thay mat giong het nhung mang chap chon 4 giay roi tat. Sau do nhan tin bao dang cap cuu nho chuyen gap 15 trieu vao STK 102938475612 MB Bank cua ban anh ay.',
  },
  {
    id: 'sample-vneid',
    label: 'Mạo danh Công an / VNeID cài file APK',
    kindLabel: 'Tin nhắn + File APK',
    inputKind: 'message',
    senderPhone: '+855 96 882 1409',
    content:
      'Phong Canh sat Quan ly Hanh chinh yeu cau cong dan cap nhat dinh danh muc 2 VNeID gap truoc 17h hom nay. Tai ung dung tai http://dichvucong-vneid.top/vneid-capnhat.apk hoac goi 024 3998 4412.',
  },
  {
    id: 'sample-safe',
    label: 'Tin nhắn giao hàng hợp lệ (An toàn)',
    kindLabel: 'Nội dung an toàn',
    inputKind: 'message',
    senderPhone: '0903 456 789',
    content:
      'Chao anh/chi, em la shipper giao don quan ao dat hom qua tai 45 Nguyen Hue. Khoang 14h30 em ghe giao, tong thanh toan 320.000d khi nhan hang a.',
  },
];

export const INCOMING_SIMULATION_POOL: Array<{
  senderPhone: string;
  senderLabel: string;
  content: string;
}> = [
  {
    senderPhone: '0971 883 920',
    senderLabel: 'Số lạ (+84)',
    content:
      'THONG BAO KHAN: Tai khoan Techcombank cua ban phat sinh giao dich 18.500.000d bat thuong. Bam huy ngay tai https://techcombank-baomat.xyz/cancel va cung cap ma OTP.',
  },
  {
    senderPhone: '0389 441 720',
    senderLabel: 'Zalo người thân lạ',
    content:
      'Me oi con vua goi video ma mang yeu bi tat ngang do. Con dang gap nan o benh vien can chuyen gap 12 trieu vao STK 0041998877662 Vietcombank cua bac si truc nhe.',
  },
  {
    senderPhone: '+855 71 904 3318',
    senderLabel: 'Số quốc tế lạ',
    content:
      'Chuc mung ban da duoc chon lam cong tac vien Shopee tai nha, hoa hong 300k-800k/ngay. Nhan link https://shopee-tuyendung.club/nhiemvu de nhan thuong 100k dau tien.',
  },
  {
    senderPhone: '0918 442 105',
    senderLabel: 'Số lạ',
    content:
      'Chieu nay 16h hop nhom thiet ke o phong 302 nha anh, anh nho mang giup em tai lieu du an tuan truoc.',
  },
];

export const INITIAL_BLOCKED_NUMBERS: BlockedNumber[] = [
  {
    id: 'blk-seed-1',
    phone: '+855 88 412 9901',
    normalizedPhone: '+855884129901',
    reason: 'Gửi link tải file .apk giả mạo cập nhật định danh VNeID mức 2.',
    category: 'Mạo danh Công an / VNeID',
    blockedAt: '2026-11-30T09:15:00.000Z',
    source: 'auto_ai',
    riskScore: 96,
  },
  {
    id: 'blk-seed-2',
    phone: '0965 330 814',
    normalizedPhone: '0965330814',
    reason: 'Giả mạo thông báo khóa tài khoản ngân hàng, yêu cầu nhập OTP tại tên miền .vip.',
    category: 'Giả mạo Ngân hàng',
    blockedAt: '2026-11-30T07:42:00.000Z',
    source: 'auto_ai',
    riskScore: 94,
  },
];

export const INITIAL_FLAGGED_BANK_ACCOUNTS: FlaggedBankAccount[] = [
  {
    id: 'ba-seed-1',
    accountNumber: '19038849201122',
    bankName: 'Techcombank',
    reason: 'Mạo danh cán bộ điều tra yêu cầu chuyển tiền vào "tài khoản tạm giữ".',
    category: 'STK ngân hàng lừa đảo',
    flaggedAt: '2026-11-30T08:55:00.000Z',
    source: 'auto_ai',
    riskScore: 95,
  },
];

export const INITIAL_INCOMING_MESSAGES: IncomingMessage[] = [
  {
    id: 'msg-seed-1',
    senderPhone: '+855884129901',
    senderLabel: 'Số quốc tế lạ',
    content:
      'Canh bao khan: CCCD cua ban chua dong bo VNeID muc 2. Tai ngay http://vneid-dichvucong.top/update.apk de tranh bi khoa tai khoan ngan hang.',
    receivedAt: '2026-11-30T09:15:00.000Z',
    status: 'blocked',
    analysis: {
      id: 'ana-seed-1',
      timestamp: '2026-11-30T09:15:00.000Z',
      inputKind: 'message',
      content:
        'Canh bao khan: CCCD cua ban chua dong bo VNeID muc 2. Tai ngay http://vneid-dichvucong.top/update.apk de tranh bi khoa tai khoan ngan hang.',
      senderPhone: '+855884129901',
      riskLevel: 'scam',
      riskScore: 96,
      category: 'Mạo danh Công an / VNeID',
      summary:
        'Tin nhắn lừa đảo mạo danh cơ quan công quyền, dụ tải tệp cài đặt độc hại (.apk) nhằm chiếm quyền điều khiển điện thoại.',
      redFlags: [
        'Sử dụng đầu số quốc tế (+855) để gửi thông báo mạo danh VNeID.',
        'Đường link chứa đuôi .top giả mạo dịch vụ công và dẫn trực tiếp tới tệp .apk.',
        'Ngôn ngữ đe dọa khóa tài khoản ngân hàng để ép nạn nhân làm theo ngay.',
      ],
      extractedLinks: [
        {
          value: 'http://vneid-dichvucong.top/update.apk',
          assessment:
            'Tên miền giả mạo VNeID phát tán mã độc Android (.apk), không phải tên miền .gov.vn.',
          risk: 'scam',
        },
      ],
      extractedPhones: [
        {
          value: '+855884129901',
          assessment: 'Số quốc tế gửi tin nhắn lừa đảo, đã được tự động chặn.',
          risk: 'scam',
        },
      ],
      extractedBankAccounts: [],
      recommendedActions: [
        'Tuyệt đối không bấm vào đường link và không cài đặt tệp .apk.',
        'Số điện thoại người gửi đã được hệ thống tự động đưa vào danh sách chặn.',
      ],
      autoBlockedNumbers: ['+855884129901'],
      autoFlaggedBankAccounts: [],
      alreadyBlockedMatch: false,
      notifiedGuardians: ['Nguyễn Minh Anh (Con gái)', 'Nguyễn Hoàng Nam (Con trai)', 'Trần Bảo An (Cháu)'],
      familyAlertId: 'falert-seed-1',
      source: 'auto_monitor',
    },
  },
  {
    id: 'msg-seed-2',
    senderPhone: '0909123456',
    senderLabel: 'Liên hệ cá nhân',
    content:
      'Anh oi trua nay 12h minh gap o quan com van phong gan cong ty nhe, em da dat ban truoc roi.',
    receivedAt: '2026-11-30T08:30:00.000Z',
    status: 'safe',
    analysis: {
      id: 'ana-seed-2',
      timestamp: '2026-11-30T08:30:00.000Z',
      inputKind: 'message',
      content:
        'Anh oi trua nay 12h minh gap o quan com van phong gan cong ty nhe, em da dat ban truoc roi.',
      senderPhone: '0909123456',
      riskLevel: 'safe',
      riskScore: 4,
      category: 'Giao tiếp bình thường',
      summary:
        'Tin nhắn hẹn gặp mặt thông thường, không chứa đường link đáng ngờ hay yêu cầu nhạy cảm.',
      redFlags: [],
      extractedLinks: [],
      extractedPhones: [
        {
          value: '0909123456',
          assessment: 'Số điện thoại di động trong nước, không có dấu hiệu bất thường.',
          risk: 'safe',
        },
      ],
      extractedBankAccounts: [],
      recommendedActions: ['Tin nhắn an toàn, bạn có thể phản hồi bình thường.'],
      autoBlockedNumbers: [],
      autoFlaggedBankAccounts: [],
      alreadyBlockedMatch: false,
      notifiedGuardians: [],
      source: 'auto_monitor',
    },
  },
];

export const INITIAL_SCAN_HISTORY: AnalysisResult[] = INITIAL_INCOMING_MESSAGES.map(
  (m) => m.analysis!
);
