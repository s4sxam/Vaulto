import { Expense } from '../types/models';
import { fromMinorUnits, toMinorUnits } from './money';

export interface MemberDirectoryEntry {
  uid: string;
  name: string;
}

export interface MemberNetBalance {
  uid: string;
  name: string;
  paid: number;
  fairShare: number;
  net: number; // positive = should receive, negative = owes
}

export interface SettlementTransfer {
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  amount: number;
}

export interface FamilySettlementReport {
  totalShared: number;
  perMemberShare: number;
  memberCount: number;
  balances: MemberNetBalance[];
  transfers: SettlementTransfer[];
  isSettled: boolean;
}

/**
 * Computes exact minor-unit-safe net balances across family members from shared
 * family expenses and returns a minimal greedy set of transfers ("who owes whom").
 */
export function calculateFamilySettlements(
  members: readonly MemberDirectoryEntry[],
  expenses: readonly Pick<Expense, 'userId' | 'userName' | 'amount'>[]
): FamilySettlementReport {
  const nameMap = new Map<string, string>();
  const paidMinor = new Map<string, number>();

  for (const m of members) {
    if (!m.uid) continue;
    nameMap.set(m.uid, m.name || 'Member');
    paidMinor.set(m.uid, 0);
  }

  let totalMinor = 0;
  for (const exp of expenses) {
    const amtMinor = Math.max(0, toMinorUnits(exp.amount));
    if (amtMinor === 0) continue;
    totalMinor += amtMinor;
    const uid = exp.userId || 'unknown';
    if (!nameMap.has(uid)) {
      nameMap.set(uid, exp.userName || 'Member');
      paidMinor.set(uid, 0);
    }
    paidMinor.set(uid, (paidMinor.get(uid) ?? 0) + amtMinor);
  }

  const allUids = Array.from(paidMinor.keys());
  const memberCount = allUids.length;
  if (memberCount === 0 || totalMinor === 0) {
    return {
      totalShared: 0,
      perMemberShare: 0,
      memberCount,
      balances: allUids.map((uid) => ({
        uid,
        name: nameMap.get(uid) ?? 'Member',
        paid: 0,
        fairShare: 0,
        net: 0,
      })),
      transfers: [],
      isSettled: true,
    };
  }

  const baseShareMinor = Math.floor(totalMinor / memberCount);
  const remainderMinor = totalMinor - baseShareMinor * memberCount;

  const balances: MemberNetBalance[] = [];
  const creditors: { uid: string; name: string; minor: number }[] = [];
  const debtors: { uid: string; name: string; minor: number }[] = [];

  allUids.forEach((uid, index) => {
    const paid = paidMinor.get(uid) ?? 0;
    const share = baseShareMinor + (index < remainderMinor ? 1 : 0);
    const netMinor = paid - share;
    const name = nameMap.get(uid) ?? 'Member';

    balances.push({
      uid,
      name,
      paid: fromMinorUnits(paid),
      fairShare: fromMinorUnits(share),
      net: fromMinorUnits(netMinor),
    });

    if (netMinor > 0) {
      creditors.push({ uid, name, minor: netMinor });
    } else if (netMinor < 0) {
      debtors.push({ uid, name, minor: Math.abs(netMinor) });
    }
  });

  balances.sort((a, b) => b.net - a.net);
  creditors.sort((a, b) => b.minor - a.minor);
  debtors.sort((a, b) => b.minor - a.minor);

  const transfers: SettlementTransfer[] = [];
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const cred = creditors[ci];
    const debt = debtors[di];
    const settleMinor = Math.min(cred.minor, debt.minor);
    if (settleMinor > 0) {
      transfers.push({
        fromUid: debt.uid,
        fromName: debt.name,
        toUid: cred.uid,
        toName: cred.name,
        amount: fromMinorUnits(settleMinor),
      });
    }
    cred.minor -= settleMinor;
    debt.minor -= settleMinor;
    if (cred.minor === 0) ci += 1;
    if (debt.minor === 0) di += 1;
  }

  return {
    totalShared: fromMinorUnits(totalMinor),
    perMemberShare: fromMinorUnits(Math.round(totalMinor / memberCount)),
    memberCount,
    balances,
    transfers,
    isSettled: transfers.length === 0,
  };
}

export function buildSettlementSummaryText(
  familyName: string,
  monthLabel: string,
  report: FamilySettlementReport,
  formatAmount: (n: number) => string
): string {
  const header = `${familyName} — Settle-Up (${monthLabel})`;
  const totalLine = `Total shared: ${formatAmount(report.totalShared)} · Equal share: ${formatAmount(report.perMemberShare)} each`;
  if (report.isSettled) {
    return `${header}\n${totalLine}\n\nAll settled up! Nobody owes anything.`;
  }
  const lines = report.transfers.map(
    (t) => `• ${t.fromName} pays ${t.toName}: ${formatAmount(t.amount)}`
  );
  return `${header}\n${totalLine}\n\nSuggested transfers:\n${lines.join('\n')}`;
}
