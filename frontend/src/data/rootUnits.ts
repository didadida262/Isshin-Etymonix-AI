import type { RootUnit } from '../types/rootUnit';
import { fetchUnits } from '../lib/contentApi';

const TOTAL = 30;

/**
 * 首页 30 单元：解锁状态由后端词库决定
 */
export async function getAvailableRootUnits(
  accessToken: string
): Promise<RootUnit[]> {
  const data = await fetchUnits(accessToken);
  if (!data) {
    return Array.from({ length: TOTAL }, (_, i) => ({
      id: i + 1,
      label: `Unit ${i + 1}`,
      locked: true,
    }));
  }

  return data.items.map((u) => ({
    id: u.id,
    label: u.title || `Unit ${u.id}`,
    locked: !u.unlocked,
  }));
}
