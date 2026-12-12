import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shouldNotifyRelatives,
  buildFamilyAlertMessage,
  createFamilyAlertRecord,
} from './familyAlerts';
import type { ElderlyProfile, GuardianContact } from '../types/scam';

const baseGuardians: GuardianContact[] = [
  {
    id: 'g1',
    name: 'Nguyễn Minh Anh',
    relationship: 'Con gái',
    phone: '0912 345 678',
    normalizedPhone: '0912345678',
    channel: 'SMS & Zalo',
    active: true,
    addedAt: '2026-12-01T08:00:00Z',
  },
  {
    id: 'g2',
    name: 'Nguyễn Hoàng Nam',
    relationship: 'Con trai',
    phone: '0987 654 321',
    normalizedPhone: '0987654321',
    channel: 'Gọi & SMS',
    active: false,
    addedAt: '2026-12-01T08:00:00Z',
  },
];

const elderlyProfile: ElderlyProfile = {
  accountTier: 'elderly',
  ownerName: 'Bác Nguyễn Văn Hùng',
  ownerPhone: '0903 111 222',
  largeTextMode: true,
  notifyOnSuspicious: true,
};

test('shouldNotifyRelatives does not trigger on standard account tier', () => {
  const res = shouldNotifyRelatives({
    profile: { ...elderlyProfile, accountTier: 'standard' },
    riskLevel: 'scam',
    riskScore: 95,
    guardians: baseGuardians,
  });
  assert.equal(res.shouldNotify, false);
  assert.equal(res.targetGuardians.length, 0);
});

test('shouldNotifyRelatives triggers only for active guardians on scam in elderly mode', () => {
  const res = shouldNotifyRelatives({
    profile: elderlyProfile,
    riskLevel: 'scam',
    riskScore: 92,
    guardians: baseGuardians,
  });
  assert.equal(res.shouldNotify, true);
  assert.equal(res.triggerReason, 'scam');
  assert.equal(res.targetGuardians.length, 1);
  assert.equal(res.targetGuardians[0].id, 'g1');
});

test('shouldNotifyRelatives respects notifyOnSuspicious setting', () => {
  const withSuspicious = shouldNotifyRelatives({
    profile: { ...elderlyProfile, notifyOnSuspicious: true },
    riskLevel: 'suspicious',
    riskScore: 55,
    guardians: baseGuardians,
  });
  assert.equal(withSuspicious.shouldNotify, true);
  assert.equal(withSuspicious.triggerReason, 'suspicious');

  const withoutSuspicious = shouldNotifyRelatives({
    profile: { ...elderlyProfile, notifyOnSuspicious: false },
    riskLevel: 'suspicious',
    riskScore: 55,
    guardians: baseGuardians,
  });
  assert.equal(withoutSuspicious.shouldNotify, false);

  const safeResult = shouldNotifyRelatives({
    profile: elderlyProfile,
    riskLevel: 'safe',
    riskScore: 10,
    guardians: baseGuardians,
  });
  assert.equal(safeResult.shouldNotify, false);
});

test('buildFamilyAlertMessage and createFamilyAlertRecord include owner, category, blocked phones, and action guidance', () => {
  const msg = buildFamilyAlertMessage({
    ownerName: 'Bác Nguyễn Văn Hùng',
    riskLevel: 'scam',
    riskScore: 96,
    category: 'Cuộc gọi AI Deepfake mạo danh người thân',
    summary: 'Phát hiện cuộc gọi video giả mặt người thân mượn tiền gấp.',
    senderPhone: '0972614889',
    flaggedBankAccount: '102938475612',
    autoBlockedNumbers: ['0972614889'],
  });

  assert.ok(msg.includes('Bác Nguyễn Văn Hùng'));
  assert.ok(msg.includes('CẢNH BÁO LỪA ĐẢO'));
  assert.ok(msg.includes('0972 614 889'));
  assert.ok(msg.includes('102938475612'));

  const record = createFamilyAlertRecord({
    profile: elderlyProfile,
    guardians: [baseGuardians[0]],
    riskLevel: 'scam',
    riskScore: 96,
    category: 'Cuộc gọi AI Deepfake mạo danh người thân',
    summary: 'Phát hiện cuộc gọi video giả mặt người thân mượn tiền gấp.',
    senderPhone: '0972614889',
    autoBlockedNumbers: ['0972614889'],
    source: 'auto_ai',
    nowIso: '2026-12-11T10:00:00Z',
  });

  assert.equal(record.status, 'sent');
  assert.equal(record.notifiedGuardians[0].name, 'Nguyễn Minh Anh');
  assert.equal(record.createdAt, '2026-12-11T10:00:00Z');
});
