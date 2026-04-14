// Tradovate CSV parser
// Tradovate export columns: Account, Contract, Buy/Sell, Qty, Entry Price, Exit Price, P&L, Commission, Entry Time, Exit Time

export interface ParsedTrade {
  date: string;
  instrument: string;
  direction: 'LONG' | 'SHORT';
  entry: number;
  exit: number;
  quantity: number;
  pnl: number;
  commission: number;
  net_pnl: number;
  stop: number;
  target: number;
  rr: number;
  result: 'WIN' | 'LOSS' | 'BE';
  setup: string;
  notes: string;
}

export function parseTradovateCsv(text: string): ParsedTrade[] {
  const lines = text.trim().split('\n');
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, '').toLowerCase());
  const trades: ParsedTrade[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map(c => c.trim().replace(/"/g, ''));
    if (cols.length < 5) continue;

    const get = (key: string) => {
      const idx = headers.indexOf(key);
      return idx >= 0 ? cols[idx] : '';
    };

    // Try multiple column name formats
    const buySell = get('buy/sell') || get('side') || get('action') || '';
    const contract = get('contract') || get('symbol') || get('instrument') || '';
    const entryPrice = parseFloat(get('entry price') || get('entry') || get('avg entry price') || '0');
    const exitPrice = parseFloat(get('exit price') || get('exit') || get('avg exit price') || '0');
    const qty = parseFloat(get('qty') || get('quantity') || get('size') || '1');
    const pnl = parseFloat(get('p&l') || get('pnl') || get('profit/loss') || get('realized p&l') || '0');
    const commission = parseFloat(get('commission') || get('fees') || '0');
    const entryTime = get('entry time') || get('date') || get('time') || '';

    if (!contract || !entryPrice) continue;

    const direction: 'LONG' | 'SHORT' = buySell.toLowerCase().includes('buy') || buySell.toLowerCase() === 'long' ? 'LONG' : 'SHORT';
    const net_pnl = pnl - Math.abs(commission);
    const result: 'WIN' | 'LOSS' | 'BE' = net_pnl > 0 ? 'WIN' : net_pnl < 0 ? 'LOSS' : 'BE';

    // Parse date
    let date = '';
    if (entryTime) {
      try {
        const d = new Date(entryTime);
        if (!isNaN(d.getTime())) {
          date = d.toISOString().split('T')[0];
        }
      } catch { date = entryTime.split(' ')[0] || ''; }
    }
    if (!date) date = new Date().toISOString().split('T')[0];

    trades.push({
      date,
      instrument: contract.replace(/\d{4}$/, '').replace('MNQ', 'MNQ').replace('MES', 'MES'),
      direction,
      entry: entryPrice,
      exit: exitPrice,
      quantity: qty,
      pnl,
      commission: Math.abs(commission),
      net_pnl,
      stop: 0,
      target: 0,
      rr: 0,
      result,
      setup: '',
      notes: '',
    });
  }

  return trades;
}

// Generic CSV fallback parser
export function parseGenericCsv(text: string): ParsedTrade[] {
  // Try Tradovate first, then fall back
  return parseTradovateCsv(text);
}
