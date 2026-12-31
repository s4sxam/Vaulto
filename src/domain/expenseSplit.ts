import { fromMinorUnits, toMinorUnits } from './money';

export type SplitAllocationMode = 'EQUAL' | 'EXACT' | 'PERCENT';

export interface SplitDraftParticipant {
  id: string;
  name: string;
  value: string; // exact ₹ in EXACT mode, % in PERCENT mode, ignored in EQUAL
  isSelf?: boolean;
}

export interface ComputedPersonSplit {
  id: string;
  name: string;
  share: number;
  isSelf: boolean;
}

export interface SplitComputationResult {
  splits: ComputedPersonSplit[];
  valid: boolean;
  error: string;
  myShare: number;
}

/**
 * Computes exact paisa-balanced splits across people for Equal, Exact ₹, or Percent %.
 */
export function computePersonSplits(
  totalAmount: number,
  participants: SplitDraftParticipant[],
  mode: SplitAllocationMode
): SplitComputationResult {
  const safeTotal = Number.isFinite(totalAmount) ? totalAmount : 0;
  if (safeTotal <= 0) {
    return { splits: [], valid: false, error: 'Enter an amount first', myShare: 0 };
  }
  const active = participants.filter((p) => p.name.trim().length > 0);
  if (active.length < 2) {
    return {
      splits: [],
      valid: false,
      error: 'Add at least 2 people to split with',
      myShare: safeTotal,
    };
  }

  const totalMinor = toMinorUnits(safeTotal);
  const splits: ComputedPersonSplit[] = [];

  if (mode === 'EQUAL') {
    const base = Math.floor(totalMinor / active.length);
    const remainder = totalMinor - base * active.length;
    active.forEach((p, idx) => {
      const shareMinor = base + (idx < remainder ? 1 : 0);
      splits.push({
        id: p.id,
        name: p.name.trim(),
        share: fromMinorUnits(shareMinor),
        isSelf: Boolean(p.isSelf),
      });
    });
  } else if (mode === 'EXACT') {
    let sumMinor = 0;
    for (const p of active) {
      const val = Number(p.value) || 0;
      if (val < 0) {
        return {
          splits: [],
          valid: false,
          error: 'Split amounts cannot be negative',
          myShare: safeTotal,
        };
      }
      const m = toMinorUnits(val);
      sumMinor += m;
      splits.push({
        id: p.id,
        name: p.name.trim(),
        share: fromMinorUnits(m),
        isSelf: Boolean(p.isSelf),
      });
    }
    if (sumMinor !== totalMinor) {
      const diff = fromMinorUnits(totalMinor - sumMinor);
      return {
        splits,
        valid: false,
        error:
          diff > 0
            ? `₹${diff.toFixed(2)} left to assign`
            : `₹${Math.abs(diff).toFixed(2)} over total`,
        myShare: splits.find((s) => s.isSelf)?.share ?? 0,
      };
    }
  } else {
    let pctSum = 0;
    let allocatedMinor = 0;
    const rawPcts = active.map((p) => Number(p.value) || 0);
    if (rawPcts.some((x) => x < 0)) {
      return {
        splits: [],
        valid: false,
        error: 'Percentages cannot be negative',
        myShare: safeTotal,
      };
    }
    pctSum = rawPcts.reduce((a, b) => a + b, 0);
    if (Math.abs(pctSum - 100) > 0.01) {
      return {
        splits: [],
        valid: false,
        error: `Percentages total ${pctSum.toFixed(1)}% (must equal 100%)`,
        myShare: safeTotal,
      };
    }
    active.forEach((p, idx) => {
      const shareMinor =
        idx === active.length - 1
          ? totalMinor - allocatedMinor
          : Math.round((totalMinor * rawPcts[idx]) / 100);
      allocatedMinor += shareMinor;
      splits.push({
        id: p.id,
        name: p.name.trim(),
        share: fromMinorUnits(shareMinor),
        isSelf: Boolean(p.isSelf),
      });
    });
  }

  const myShare = splits.find((s) => s.isSelf)?.share ?? splits[0]?.share ?? safeTotal;
  return { splits, valid: true, error: '', myShare };
}
