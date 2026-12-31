import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchMonthSummary, type MonthSummaryDto } from '../lib/studyApi';
import { MonthSummaryModal } from './MonthSummaryModal';

function seenKey(userId: string, monthKey: string): string {
  return `etymonix-month-summary-seen:${userId}:${monthKey}`;
}

function alreadySeen(userId: string, monthKey: string): boolean {
  try {
    return localStorage.getItem(seenKey(userId, monthKey)) === '1';
  } catch {
    return false;
  }
}

function markSeen(userId: string, monthKey: string): void {
  try {
    localStorage.setItem(seenKey(userId, monthKey), '1');
  } catch {
    /* ignore */
  }
}

export function MonthSummaryGate() {
  const { user, getAccessToken } = useAuth();
  const [summary, setSummary] = useState<MonthSummaryDto | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      setOpen(false);
      setSummary(null);
      return;
    }
    let cancelled = false;
    const run = async () => {
      const token = await getAccessToken();
      if (!token || cancelled) return;
      const dto = await fetchMonthSummary(token);
      if (!dto || cancelled) return;
      if (alreadySeen(user.id, dto.current_month_key)) return;
      if (!dto.has_activity) {
        markSeen(user.id, dto.current_month_key);
        return;
      }
      setSummary(dto);
      setOpen(true);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [getAccessToken, user]);

  const close = useCallback(() => {
    if (user && summary) {
      markSeen(user.id, summary.current_month_key);
    }
    setOpen(false);
  }, [summary, user]);

  return <MonthSummaryModal open={open} summary={summary} onClose={close} />;
}
