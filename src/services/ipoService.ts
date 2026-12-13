import { SymbolEntry } from '../data/symbols';

interface IPORow {
  code: string;
  name: string;
  ipo_price: number | null;
  discovered_at: string;
}

export async function fetchDynamicIPOs(): Promise<SymbolEntry[]> {
  try {
    const res = await fetch('/api/ipo-symbols', { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return [];

    const json = await res.json();
    const rows: IPORow[] = json.data ?? [];

    return rows.map((r) => ({
      code: r.code,
      name: r.name,
      // Discovered symbols do not have a verified offering price.
      ipoPrice: undefined,
      category: 'ipo_dynamic' as const,
    }));
  } catch {
    return [];
  }
}
