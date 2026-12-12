import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePhoneNumber,
  extractUrls,
  extractPhoneNumbers,
  extractBankAccounts,
  inspectUrlSignals,
  inspectTextHeuristics,
  evaluateAutoBlock,
  evaluateAutoFlagBankAccounts,
} from './scamRules';
import type { BlockedNumber, FlaggedBankAccount } from '../types/scam';

test('normalizePhoneNumber normalizes Vietnamese +84 and spaced numbers cleanly', () => {
  assert.equal(normalizePhoneNumber('+84 912 345 678'), '0912345678');
  assert.equal(normalizePhoneNumber('0912-345.678'), '0912345678');
  assert.equal(normalizePhoneNumber('84987654321'), '0987654321');
  assert.equal(normalizePhoneNumber('+1 415 555 0199'), '+14155550199');
  assert.equal(normalizePhoneNumber('   '), '');
});

test('extractUrls extracts suspicious phishing domains and filters email addresses', () => {
  const text =
    'Tai khoan cua ban bi tam khoa. Truy cap https://vietcombank-login.vip/xac-minh hoac lien he support@vietcombank.com.vn';
  const urls = extractUrls(text);
  assert.deepEqual(urls, ['https://vietcombank-login.vip/xac-minh']);
});

test('extractPhoneNumbers extracts Vietnamese mobile, hotline, and international numbers without matching bank account substrings', () => {
  const text = 'Lien he ngay +84 988 112 233 hoac 024 3999 8888 va STK 102938475612 de xac minh.';
  const phones = extractPhoneNumbers(text);
  assert.deepEqual(phones, ['0988112233', '02439998888']);
});

test('extractBankAccounts extracts contextual STK and standalone bank account numbers', () => {
  const text = 'Chuyen khoan gap vao STK: 1903 4567 8901 23 ngan hang Techcombank hoac 102938475612.';
  const accounts = extractBankAccounts(text);
  assert.deepEqual(accounts, ['19034567890123', '102938475612']);
});

test('inspectUrlSignals detects impersonation, risky TLDs, shorteners, and APK links', () => {
  const fakeBank = inspectUrlSignals('http://vietcombank-verify.vip/login');
  assert.equal(fakeBank.isSuspicious, true);
  assert.ok(fakeBank.reasons.length >= 2);

  const officialBank = inspectUrlSignals('https://www.vietcombank.com.vn');
  assert.equal(officialBank.isSuspicious, false);

  const apkLink = inspectUrlSignals('https://dichvucong-update.top/vneid.apk');
  assert.equal(apkLink.isSuspicious, true);
});

test('inspectTextHeuristics flags VNeID, bank account transfer, and deepfake video call scams', () => {
  const bankScamReport = inspectTextHeuristics(
    'Goi video nguoi than mang yeu 3 giay roi tat may, sau do nhan tin muon tien gap chuyen vao tai khoan tam giu STK 19038888999900.',
    '0988112233'
  );
  assert.equal(bankScamReport.heuristicLevel, 'scam');
  assert.ok(bankScamReport.heuristicScore >= 60);
  assert.ok(bankScamReport.bankAccounts.includes('19038888999900'));
});

test('evaluateAutoBlock blocks new scam numbers when auto-block is enabled and avoids duplicates', () => {
  const existing: BlockedNumber[] = [
    {
      id: 'b1',
      phone: '0901112222',
      normalizedPhone: '0901112222',
      reason: 'Giả mạo ngân hàng',
      category: 'Giả mạo ngân hàng',
      blockedAt: '2026-11-30T10:00:00Z',
      source: 'auto_ai',
    },
  ];

  const result = evaluateAutoBlock({
    riskLevel: 'scam',
    riskScore: 92,
    candidatePhones: ['0901 112 222', '+84 988 777 666'],
    blockedNumbers: existing,
    autoBlockEnabled: true,
  });

  assert.equal(result.shouldBlock, true);
  assert.deepEqual(result.alreadyBlocked, ['0901112222']);
  assert.deepEqual(result.numbersToBlock, ['0988777666']);
});

test('evaluateAutoFlagBankAccounts flags scam bank accounts without duplicates', () => {
  const existing: FlaggedBankAccount[] = [
    {
      id: 'ba1',
      accountNumber: '1903111222333',
      bankName: 'Techcombank',
      reason: 'Lừa đảo chuyển khoản',
      category: 'STK lừa đảo',
      flaggedAt: '2026-11-30T10:00:00Z',
      source: 'auto_ai',
    },
  ];

  const result = evaluateAutoFlagBankAccounts({
    riskLevel: 'scam',
    riskScore: 89,
    candidateAccounts: ['1903 111 222 333', '999988887777'],
    flaggedAccounts: existing,
    autoBlockEnabled: true,
  });

  assert.deepEqual(result.alreadyFlagged, ['1903111222333']);
  assert.deepEqual(result.accountsToFlag, ['999988887777']);
});
