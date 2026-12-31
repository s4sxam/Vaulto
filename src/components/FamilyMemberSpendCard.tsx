import React, { useMemo } from 'react';
import { ShieldCheck, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useVaulto } from '../context/VaultoContext';
import { Expense, FamilyGroup } from '../types/models';
import { BAR_COLORS } from '../utils/constants';
import { formatRupees } from '../utils/formatters';
import { AvatarBadge } from './AvatarBadge';

export interface MemberSpendSummary {
  uid: string;
  name: string;
  username?: string;
  avatarKey: string;
  photoUrl?: string;
  amount: number;
  count: number;
  pct: number;
  topCategory: string | null;
  isCurrentUser: boolean;
  isAdmin: boolean;
}

interface FamilyMemberSpendCardProps {
  expenses: Expense[];
  family: FamilyGroup;
  title?: string;
  subtitle?: string;
  selectedMemberUid?: string | null;
  onSelectMember?: (uid: string | null) => void;
  onViewFamily?: () => void;
}

export const FamilyMemberSpendCard: React.FC<FamilyMemberSpendCardProps> = ({
  expenses,
  family,
  title = 'Family Member Spending',
  subtitle = 'See how much each member spent this month',
  selectedMemberUid = null,
  onSelectMember,
  onViewFamily,
}) => {
  const { profile, darkMode, memberPublicProfiles } = useVaulto();

  const { memberRows, totalSpent } = useMemo(() => {
    const agg = new Map<
      string,
      {
        uid: string;
        name: string;
        username?: string;
        avatarKey: string;
        photoUrl?: string;
        amount: number;
        count: number;
        catTotals: Map<string, number>;
      }
    >();

    // Seed with all registered family members so ₹0 spenders also show up
    for (const memberUid of family.members) {
      const snap = family.memberProfiles?.[memberUid];
      const pub = memberPublicProfiles[memberUid];
      const isMe = memberUid === profile?.uid;
      agg.set(memberUid, {
        uid: memberUid,
        name:
          pub?.name ||
          snap?.name ||
          (isMe ? profile?.name : undefined) ||
          `Member ${memberUid.slice(0, 4)}`,
        username:
          pub?.username ||
          snap?.username ||
          (isMe ? profile?.username : undefined),
        avatarKey:
          pub?.emoji ||
          snap?.emoji ||
          (isMe ? profile?.emoji : undefined) ||
          'avatar:family',
        photoUrl:
          pub?.photoUrl || (isMe ? profile?.photoUrl : undefined) || undefined,
        amount: 0,
        count: 0,
        catTotals: new Map<string, number>(),
      });
    }

    let grandTotal = 0;
    for (const exp of expenses) {
      grandTotal += exp.amount;
      const key = exp.userId || exp.userName;
      let entry = agg.get(key);
      if (!entry) {
        const pub = memberPublicProfiles[key];
        entry = {
          uid: key,
          name: pub?.name || exp.userName || 'Member',
          username: pub?.username,
          avatarKey: pub?.emoji || exp.userEmoji || 'avatar:family',
          photoUrl: pub?.photoUrl,
          amount: 0,
          count: 0,
          catTotals: new Map<string, number>(),
        };
        agg.set(key, entry);
      } else {
        if (exp.userName && entry.name.startsWith('Member ')) {
          entry.name = exp.userName;
        }
        if (exp.userEmoji && entry.avatarKey === 'avatar:family') {
          entry.avatarKey = exp.userEmoji;
        }
      }
      entry.amount += exp.amount;
      entry.count += 1;
      entry.catTotals.set(
        exp.categoryName,
        (entry.catTotals.get(exp.categoryName) ?? 0) + exp.amount
      );
    }

    const adminSet = new Set(
      family.admins.length > 0 ? family.admins : [family.createdBy]
    );

    const list: MemberSpendSummary[] = Array.from(agg.values())
      .map((entry) => {
        let topCat: string | null = null;
        let topVal = 0;
        for (const [catName, val] of entry.catTotals.entries()) {
          if (val > topVal) {
            topVal = val;
            topCat = catName;
          }
        }
        return {
          uid: entry.uid,
          name: entry.name,
          username: entry.username,
          avatarKey: entry.avatarKey,
          photoUrl: entry.photoUrl,
          amount: entry.amount,
          count: entry.count,
          pct: grandTotal > 0 ? Math.round((entry.amount / grandTotal) * 100) : 0,
          topCategory: topCat,
          isCurrentUser: entry.uid === profile?.uid,
          isAdmin: adminSet.has(entry.uid),
        };
      })
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

    return { memberRows: list, totalSpent: grandTotal };
  }, [
    expenses,
    family.members,
    family.admins,
    family.createdBy,
    family.memberProfiles,
    memberPublicProfiles,
    profile?.uid,
    profile?.name,
    profile?.username,
    profile?.emoji,
    profile?.photoUrl,
  ]);

  const chartHeight = Math.max(120, Math.min(memberRows.length * 42 + 24, 240));

  return (
    <section
      className="glass-panel flex flex-col gap-4 rounded-[24px] p-5"
      aria-label={title}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-family-blue/12 text-family-blue"
            aria-hidden="true"
          >
            <Users size={17} strokeWidth={2.2} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-text-primary leading-tight">
              {title}
            </h2>
            <p className="text-[11px] font-medium text-text-secondary">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-family-blue/12 px-2.5 py-1 text-[11px] font-bold text-family-blue tabular-nums">
            {memberRows.length} {memberRows.length === 1 ? 'member' : 'members'}
          </span>
          {onViewFamily && (
            <button
              type="button"
              onClick={onViewFamily}
              className="text-xs font-semibold text-family-blue hover:underline whitespace-nowrap"
            >
              Family →
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Bar Chart of member spend */}
      {totalSpent > 0 && memberRows.length > 0 && (
        <div className="w-full" style={{ height: `${chartHeight}px` }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={memberRows}
              layout="vertical"
              margin={{ top: 2, right: 16, left: 4, bottom: 2 }}
            >
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tick={{
                  fontSize: 10,
                  fill: darkMode ? '#A6AAC4' : '#6B6B8A',
                }}
                tickFormatter={(v) =>
                  v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                }
              />
              <YAxis
                type="category"
                dataKey="name"
                width={90}
                axisLine={false}
                tickLine={false}
                tick={{
                  fontSize: 11,
                  fill: darkMode ? '#F3F4FA' : '#141527',
                  fontWeight: 600,
                }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(58,134,255,0.08)' }}
                formatter={(value) => [
                  formatRupees(Number(value ?? 0)),
                  'Spent',
                ]}
                contentStyle={{
                  backgroundColor: '#141527',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '6px 10px',
                  fontSize: '12px',
                  color: '#FFFFFF',
                }}
                itemStyle={{ color: '#FFFFFF', fontWeight: 700 }}
              />
              <Bar dataKey="amount" radius={[0, 8, 8, 0]} maxBarSize={24}>
                {memberRows.map((entry, idx) => (
                  <Cell
                    key={entry.uid}
                    fill={BAR_COLORS[idx % BAR_COLORS.length]}
                    fillOpacity={
                      selectedMemberUid && selectedMemberUid !== entry.uid
                        ? 0.35
                        : 1
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Detailed per-member rows */}
      <div className="flex flex-col gap-2.5">
        {memberRows.map((member, idx) => {
          const color = BAR_COLORS[idx % BAR_COLORS.length];
          const widthPct =
            totalSpent > 0 ? Math.min((member.amount / totalSpent) * 100, 100) : 0;
          const isSelected = selectedMemberUid === member.uid;

          const content = (
            <>
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <AvatarBadge
                    avatarKey={member.avatarKey}
                    photoUrl={member.photoUrl}
                    name={member.name}
                    size="sm"
                    variant="tinted"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-text-primary">
                        {member.name}
                      </span>
                      {member.username && (
                        <span className="truncate text-[11px] font-medium text-text-secondary">
                          @{member.username}
                        </span>
                      )}
                      {member.isAdmin && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-saffron-container px-1.5 py-0.5 text-[10px] font-bold text-saffron-dark dark:text-saffron-light">
                          <ShieldCheck size={10} />
                          Admin
                        </span>
                      )}
                      {member.isCurrentUser && (
                        <span className="shrink-0 rounded-md bg-family-blue/12 px-1.5 py-0.5 text-[10px] font-bold text-family-blue">
                          You
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-text-secondary">
                      {member.count === 0
                        ? 'No expenses logged yet'
                        : `${member.count} ${member.count === 1 ? 'expense' : 'expenses'}${
                            member.topCategory ? ` · Top: ${member.topCategory}` : ''
                          }`}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end tabular-nums">
                  <span className="privacy-amt text-sm font-extrabold text-text-primary">
                    {formatRupees(member.amount)}
                  </span>
                  <span className="text-[11px] font-semibold text-text-secondary">
                    {member.pct}% of spend
                  </span>
                </div>
              </div>

              <div
                className="h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: `${color}20` }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${widthPct}%`, backgroundColor: color }}
                />
              </div>
            </>
          );

          if (onSelectMember) {
            return (
              <button
                key={member.uid}
                type="button"
                onClick={() => onSelectMember(isSelected ? null : member.uid)}
                className={`flex w-full flex-col gap-2 rounded-2xl p-3 text-left transition-all ${
                  isSelected
                    ? 'bg-family-blue/10 ring-1.5 ring-family-blue'
                    : 'glass-panel-subtle hover:bg-surface-variant/70'
                }`}
              >
                {content}
              </button>
            );
          }

          return (
            <div
              key={member.uid}
              className="glass-panel-subtle flex flex-col gap-2 rounded-2xl p-3"
            >
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
};
