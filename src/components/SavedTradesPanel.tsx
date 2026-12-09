import {useState} from 'react';
import {
  formatMoney,
  formatPips,
  type AccountCurrencyCode,
  type PriceSizingMode,
  type TradeDirection,
} from '../lib/tradingCalc';

export interface SavedTradeSetup {
  id: string;
  createdAt: number;
  pair: string;
  direction: TradeDirection;
  targetMode: 'pips' | 'price';
  priceSizingMode: PriceSizingMode;
  currency: AccountCurrencyCode;
  leverage: number;
  balanceStr: string;
  riskPctStr: string;
  customLotsStr: string;
  entryStr: string;
  slPipsStr: string;
  tpPipsStr: string;
  slPriceStr: string;
  tpPriceStr: string;
  splitEnabled: boolean;
  tp1Pct: number;
  tp2PipsStr: string;
  tp2PriceStr: string;
  spreadPipsStr: string;
  commissionPerLotStr: string;
  // Computed snapshot
  lots: number;
  entryPrice: number;
  slPrice: number;
  tpPrice: number;
  tp2Price: number | null;
  slPips: number;
  tpPips: number;
  tp2Pips: number | null;
  lossAmount: number;
  profitAmount: number;
  rr: number;
  decimals: number;
  ticketText: string;
}

interface SavedTradesPanelProps {
  trades: SavedTradeSetup[];
  currentCurrency: AccountCurrencyCode;
  currentBalance: number;
  onLoadTrade: (trade: SavedTradeSetup) => void;
  onDeleteTrade: (id: string) => void;
  onClearAll: () => void;
}

export function SavedTradesPanel({
  trades,
  currentCurrency,
  currentBalance,
  onLoadTrade,
  onDeleteTrade,
  onClearAll,
}: SavedTradesPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (trades.length === 0) {
    return null;
  }

  // Sum combined risk for trades matching the active currency (or show multi-currency notice)
  const matchingCurrencyTrades = trades.filter((t) => t.currency === currentCurrency);
  const totalOpenRisk = matchingCurrencyTrades.reduce((acc, t) => acc + t.lossAmount, 0);
  const totalOpenReward = matchingCurrencyTrades.reduce((acc, t) => acc + t.profitAmount, 0);
  const totalRiskPct =
    Number.isFinite(currentBalance) && currentBalance > 0
      ? (totalOpenRisk / currentBalance) * 100
      : null;

  async function handleCopyTicket(trade: SavedTradeSetup) {
    try {
      await navigator.clipboard.writeText(trade.ticketText);
      setCopiedId(trade.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === trade.id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <section
      aria-labelledby="saved-trades-heading"
      className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface rounded-lg p-gutter-lg md:p-gutter-xl shadow-sm border border-light-outline-variant/40 dark:border-dark-outline-variant/40 w-full flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
        <div className="flex flex-col gap-gutter-xs">
          <h2
            id="saved-trades-heading"
            className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
          >
            Saved Trade Setups ({trades.length})
          </h2>
          <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            Total Open Risk ({currentCurrency}):{' '}
            <span className="text-light-error dark:text-dark-error font-semibold">
              -{formatMoney(totalOpenRisk, currentCurrency)}
            </span>
            {totalRiskPct !== null && ` (${totalRiskPct.toFixed(1)}% of balance)`}
            <span aria-hidden="true"> · </span>
            Target:{' '}
            <span className="text-light-secondary dark:text-dark-secondary font-semibold">
              +{formatMoney(totalOpenReward, currentCurrency)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-9 rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:border-light-error/60 dark:hover:border-dark-error/60 font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            delete_sweep
          </span>
          <span>Clear All</span>
        </button>
      </div>

      <div className="flex flex-col divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30">
        {trades.map((trade) => {
          const isBuy = trade.direction === 'buy';
          return (
            <div
              key={trade.id}
              className="py-gutter-md first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <div className="flex flex-wrap items-center gap-gutter-xs font-label text-label-lg">
                  <span className="text-light-on-surface dark:text-dark-on-surface">{trade.pair}</span>
                  <span aria-hidden="true" className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    ·
                  </span>
                  <span
                    className={
                      isBuy
                        ? 'text-light-secondary dark:text-dark-secondary'
                        : 'text-light-error dark:text-dark-error'
                    }
                  >
                    {isBuy ? 'Buy (Long)' : 'Sell (Short)'}
                  </span>
                  <span aria-hidden="true" className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    ·
                  </span>
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                    {trade.lots.toFixed(2)} lots
                  </span>
                  <span aria-hidden="true" className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    ·
                  </span>
                  <span className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    1:{trade.rr.toFixed(1)}
                  </span>
                </div>

                <p className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Entry {trade.entryPrice.toFixed(trade.decimals)} · SL {trade.slPrice.toFixed(trade.decimals)} (
                  {formatPips(trade.slPips)}p) · TP {trade.tpPrice.toFixed(trade.decimals)} ({formatPips(trade.tpPips)}p)
                  {trade.tp2Price !== null && trade.tp2Pips !== null
                    ? ` · TP2 ${trade.tp2Price.toFixed(trade.decimals)} (${formatPips(trade.tp2Pips)}p)`
                    : ''}
                </p>

                <p className="font-mono text-body-sm tabular-nums">
                  <span className="text-light-error dark:text-dark-error">
                    -{formatMoney(trade.lossAmount, trade.currency)}
                  </span>
                  <span aria-hidden="true" className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {' '}
                    /{' '}
                  </span>
                  <span className="text-light-secondary dark:text-dark-secondary">
                    +{formatMoney(trade.profitAmount, trade.currency)}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-gutter-xs shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadTrade(trade)}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs min-h-9 rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-label text-label-md text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 ease-out whitespace-nowrap cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    upload
                  </span>
                  <span>Load</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyTicket(trade)}
                  aria-label={`Copy ${trade.pair} trade levels`}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs min-h-9 rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-label text-label-md text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 ease-out whitespace-nowrap cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {copiedId === trade.id ? 'check' : 'content_copy'}
                  </span>
                  <span>{copiedId === trade.id ? 'Copied' : 'Copy'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteTrade(trade.id)}
                  aria-label={`Remove ${trade.pair} setup`}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-150 ease-out cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    delete
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
