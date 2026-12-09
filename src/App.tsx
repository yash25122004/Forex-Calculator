import { useEffect, useMemo, useState } from 'react';
import {
  ACCOUNT_CURRENCIES,
  ASSET_GROUPS,
  ASSETS,
  LEVERAGE_OPTIONS,
  calculateBasicLot,
  calculatePriceLevelsPnL,
  calculateRiskPosition,
  formatMoney,
  formatPips,
  getAssetMeta,
  getCurrencyMeta,
  type AccountCurrencyCode,
  type PriceSizingMode,
  type TradeDirection,
} from './lib/tradingCalc';
import { MobileInstallControl, OfflineIndicator } from './components/MobileInstallControl';
import { SavedTradesPanel, type SavedTradeSetup } from './components/SavedTradesPanel';

type CalculatorView = 'risk' | 'basic';
type TargetInputMode = 'pips' | 'price';

const RISK_PRESETS = ['0.5', '1', '2'] as const;
const SPLIT_PCT_PRESETS = [25, 50, 75] as const;
const SAVED_TRADES_KEY = 'twr-saved-trades';

export default function App() {
  const [view, setView] = useState<CalculatorView>('risk');
  const [targetMode, setTargetMode] = useState<TargetInputMode>('pips');
  const [priceSizingMode, setPriceSizingMode] = useState<PriceSizingMode>('risk');
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  // Core inputs
  const [pair, setPair] = useState<string>('EUR/USD');
  const [balanceStr, setBalanceStr] = useState<string>('10000');
  const [riskPctStr, setRiskPctStr] = useState<string>('1');
  const [customLotsStr, setCustomLotsStr] = useState<string>('0.20');
  const [direction, setDirection] = useState<TradeDirection>('buy');
  const [entryStr, setEntryStr] = useState<string>('1.0850');
  const [slPipsStr, setSlPipsStr] = useState<string>('50');
  const [tpPipsStr, setTpPipsStr] = useState<string>('100');
  const [slPriceStr, setSlPriceStr] = useState<string>('1.0800');
  const [tpPriceStr, setTpPriceStr] = useState<string>('1.0950');

  // Broker & Currency settings
  const [showBrokerSettings, setShowBrokerSettings] = useState<boolean>(false);
  const [currency, setCurrency] = useState<AccountCurrencyCode>('USD');
  const [leverage, setLeverage] = useState<number>(100);
  const [spreadPipsStr, setSpreadPipsStr] = useState<string>('0');
  const [commissionPerLotStr, setCommissionPerLotStr] = useState<string>('0');

  // Split TP (TP1 + TP2)
  const [splitEnabled, setSplitEnabled] = useState<boolean>(false);
  const [tp1Pct, setTp1Pct] = useState<number>(50);
  const [tp2PipsStr, setTp2PipsStr] = useState<string>('200');
  const [tp2PriceStr, setTp2PriceStr] = useState<string>('1.1050');

  // Copy & Save feedback
  const [copiedTicket, setCopiedTicket] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [savedTrades, setSavedTrades] = useState<SavedTradeSetup[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(SAVED_TRADES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('twr-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage access failures
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_TRADES_KEY, JSON.stringify(savedTrades));
    } catch {
      // Ignore storage access failures
    }
  }, [savedTrades]);

  const currentMeta = useMemo(() => getAssetMeta(pair), [pair]);
  const currencyMeta = useMemo(() => getCurrencyMeta(currency), [currency]);
  const brokerOptions = useMemo(
    () => ({ currency, leverage, spreadPipsStr, commissionPerLotStr }),
    [currency, leverage, spreadPipsStr, commissionPerLotStr],
  );

  const riskResult = useMemo(
    () =>
      calculateRiskPosition({
        pair,
        balanceStr,
        riskPctStr,
        entryStr,
        slPipsStr,
        tpPipsStr,
        direction,
        broker: brokerOptions,
        splitTp: { enabled: splitEnabled, tp1Pct, tp2PipsStr },
      }),
    [pair, balanceStr, riskPctStr, entryStr, slPipsStr, tpPipsStr, direction, brokerOptions, splitEnabled, tp1Pct, tp2PipsStr],
  );

  const pricePnLResult = useMemo(
    () =>
      calculatePriceLevelsPnL({
        pair,
        sizingMode: priceSizingMode,
        balanceStr,
        riskPctStr,
        lotsStr: customLotsStr,
        entryStr,
        slPriceStr,
        tpPriceStr,
        direction,
        broker: brokerOptions,
        splitTp: { enabled: splitEnabled, tp1Pct, tp2PriceStr },
      }),
    [
      pair,
      priceSizingMode,
      balanceStr,
      riskPctStr,
      customLotsStr,
      entryStr,
      slPriceStr,
      tpPriceStr,
      direction,
      brokerOptions,
      splitEnabled,
      tp1Pct,
      tp2PriceStr,
    ],
  );

  const basicResult = useMemo(
    () => calculateBasicLot(pair, balanceStr, riskPctStr, slPipsStr, brokerOptions),
    [pair, balanceStr, riskPctStr, slPipsStr, brokerOptions],
  );

  function handlePairChange(nextPair: string) {
    const meta = getAssetMeta(nextPair);
    const sampleEntry = parseFloat(meta.sampleEntry);
    const sign = direction === 'sell' ? -1 : 1;
    setPair(nextPair);
    setEntryStr(meta.sampleEntry);
    setSlPriceStr(Math.max(meta.pipSize, sampleEntry - sign * 50 * meta.pipSize).toFixed(meta.decimals));
    setTpPriceStr(Math.max(meta.pipSize, sampleEntry + sign * 100 * meta.pipSize).toFixed(meta.decimals));
    setTp2PriceStr(Math.max(meta.pipSize, sampleEntry + sign * 200 * meta.pipSize).toFixed(meta.decimals));
  }

  function handleTargetModeChange(nextMode: TargetInputMode) {
    if (nextMode === 'price' && targetMode === 'pips' && riskResult.valid) {
      setSlPriceStr(riskResult.slPrice.toFixed(riskResult.decimals));
      setTpPriceStr(riskResult.tpPrice.toFixed(riskResult.decimals));
      if (riskResult.tp2Price !== null) {
        setTp2PriceStr(riskResult.tp2Price.toFixed(riskResult.decimals));
      }
      setCustomLotsStr(riskResult.lots.toFixed(2));
    } else if (nextMode === 'pips' && targetMode === 'price' && pricePnLResult.valid) {
      setSlPipsStr(formatPips(pricePnLResult.slPips));
      setTpPipsStr(formatPips(pricePnLResult.tpPips));
      if (pricePnLResult.tp2Pips !== null) {
        setTp2PipsStr(formatPips(pricePnLResult.tp2Pips));
      }
    }
    setTargetMode(nextMode);
  }

  function handleDirectionChange(nextDir: TradeDirection) {
    setDirection(nextDir);
    if (targetMode === 'price') {
      const entry = parseFloat(entryStr);
      const slPrice = parseFloat(slPriceStr);
      const tpPrice = parseFloat(tpPriceStr);
      const tp2Price = parseFloat(tp2PriceStr);
      if (Number.isFinite(entry) && Number.isFinite(slPrice) && Number.isFinite(tpPrice)) {
        const slDiff = Math.abs(entry - slPrice);
        const tpDiff = Math.abs(tpPrice - entry);
        if (slDiff > 0 && tpDiff > 0) {
          const sign = nextDir === 'sell' ? -1 : 1;
          const nextSl = entry - sign * slDiff;
          const nextTp = entry + sign * tpDiff;
          if (nextSl > 0 && nextTp > 0) {
            setSlPriceStr(nextSl.toFixed(currentMeta.decimals));
            setTpPriceStr(nextTp.toFixed(currentMeta.decimals));
          }
          if (splitEnabled && Number.isFinite(tp2Price)) {
            const tp2Diff = Math.abs(tp2Price - entry);
            const nextTp2 = entry + sign * tp2Diff;
            if (tp2Diff > 0 && nextTp2 > 0) {
              setTp2PriceStr(nextTp2.toFixed(currentMeta.decimals));
            }
          }
        }
      }
    }
  }

  function handleReset() {
    setPair('EUR/USD');
    setBalanceStr('10000');
    setRiskPctStr('1');
    setCustomLotsStr('0.20');
    setEntryStr('1.0850');
    setSlPipsStr('50');
    setTpPipsStr('100');
    setSlPriceStr('1.0800');
    setTpPriceStr('1.0950');
    setDirection('buy');
    setPriceSizingMode('risk');
    setSplitEnabled(false);
    setTp1Pct(50);
    setTp2PipsStr('200');
    setTp2PriceStr('1.1050');
    setSpreadPipsStr('0');
    setCommissionPerLotStr('0');
    setCurrency('USD');
    setLeverage(100);
  }

  function buildTradeTicketText(): string | null {
    const dirLabel = direction === 'buy' ? 'BUY (Long)' : 'SELL (Short)';
    const entryNum = parseFloat(entryStr);
    if (!Number.isFinite(entryNum) || entryNum <= 0) return null;

    if (targetMode === 'pips' && riskResult.valid) {
      const lines = [
        `${pair} · ${dirLabel}`,
        `Lot Size: ${riskResult.lots.toFixed(2)}`,
        `Entry: ${entryNum.toFixed(riskResult.decimals)}`,
        `Stop Loss: ${riskResult.slPrice.toFixed(riskResult.decimals)} (${formatPips(riskResult.slPips)} pips · -${formatMoney(riskResult.actualRisk, currency)})`,
      ];
      if (splitEnabled && riskResult.tp2Price !== null && riskResult.tp2Pips !== null) {
        lines.push(
          `TP1 (${tp1Pct}%): ${riskResult.tpPrice.toFixed(riskResult.decimals)} (${formatPips(riskResult.tpPips)} pips)`,
          `TP2 (${100 - tp1Pct}%): ${riskResult.tp2Price.toFixed(riskResult.decimals)} (${formatPips(riskResult.tp2Pips)} pips)`,
          `Total Target Profit: +${formatMoney(riskResult.netReward, currency)} (1:${riskResult.rr.toFixed(1)})`,
        );
      } else {
        lines.push(
          `Take Profit: ${riskResult.tpPrice.toFixed(riskResult.decimals)} (${formatPips(riskResult.tpPips)} pips · +${formatMoney(riskResult.netReward, currency)})`,
          `Risk:Reward: 1:${riskResult.rr.toFixed(1)}`,
        );
      }
      return lines.join('\n');
    }

    if (targetMode === 'price' && pricePnLResult.valid) {
      const slNum = parseFloat(slPriceStr);
      const tpNum = parseFloat(tpPriceStr);
      const tp2Num = parseFloat(tp2PriceStr);
      const lines = [
        `${pair} · ${dirLabel}`,
        `Lot Size: ${pricePnLResult.lots.toFixed(2)}`,
        `Entry: ${entryNum.toFixed(currentMeta.decimals)}`,
        `Stop Loss: ${slNum.toFixed(currentMeta.decimals)} (${formatPips(pricePnLResult.slPips)} pips · -${formatMoney(pricePnLResult.lossAmount, currency)})`,
      ];
      if (splitEnabled && pricePnLResult.tp2Pips !== null && Number.isFinite(tp2Num)) {
        lines.push(
          `TP1 (${tp1Pct}%): ${tpNum.toFixed(currentMeta.decimals)} (${formatPips(pricePnLResult.tpPips)} pips)`,
          `TP2 (${100 - tp1Pct}%): ${tp2Num.toFixed(currentMeta.decimals)} (${formatPips(pricePnLResult.tp2Pips)} pips)`,
          `Total Target Profit: +${formatMoney(pricePnLResult.profitAmount, currency)} (1:${pricePnLResult.rr.toFixed(1)})`,
        );
      } else {
        lines.push(
          `Take Profit: ${tpNum.toFixed(currentMeta.decimals)} (${formatPips(pricePnLResult.tpPips)} pips · +${formatMoney(pricePnLResult.profitAmount, currency)})`,
          `Risk:Reward: 1:${pricePnLResult.rr.toFixed(1)}`,
        );
      }
      return lines.join('\n');
    }

    return null;
  }

  async function handleCopyTradeLevels() {
    const ticket = buildTradeTicketText();
    if (!ticket) return;
    try {
      await navigator.clipboard.writeText(ticket);
      setCopiedTicket(true);
      window.setTimeout(() => setCopiedTicket(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  function handleSaveTradeSetup() {
    const ticket = buildTradeTicketText();
    const entryNum = parseFloat(entryStr);
    if (!ticket || !Number.isFinite(entryNum)) return;

    let setup: SavedTradeSetup | null = null;
    if (targetMode === 'pips' && riskResult.valid) {
      setup = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
        pair,
        direction,
        targetMode,
        priceSizingMode,
        currency,
        leverage,
        balanceStr,
        riskPctStr,
        customLotsStr,
        entryStr,
        slPipsStr,
        tpPipsStr,
        slPriceStr: riskResult.slPrice.toFixed(riskResult.decimals),
        tpPriceStr: riskResult.tpPrice.toFixed(riskResult.decimals),
        splitEnabled,
        tp1Pct,
        tp2PipsStr,
        tp2PriceStr: riskResult.tp2Price !== null ? riskResult.tp2Price.toFixed(riskResult.decimals) : tp2PriceStr,
        spreadPipsStr,
        commissionPerLotStr,
        lots: riskResult.lots,
        entryPrice: entryNum,
        slPrice: riskResult.slPrice,
        tpPrice: riskResult.tpPrice,
        tp2Price: riskResult.tp2Price,
        slPips: riskResult.slPips,
        tpPips: riskResult.tpPips,
        tp2Pips: riskResult.tp2Pips,
        lossAmount: riskResult.actualRisk,
        profitAmount: riskResult.netReward,
        rr: riskResult.rr,
        decimals: riskResult.decimals,
        ticketText: ticket,
      };
    } else if (targetMode === 'price' && pricePnLResult.valid) {
      setup = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
        pair,
        direction,
        targetMode,
        priceSizingMode,
        currency,
        leverage,
        balanceStr,
        riskPctStr,
        customLotsStr,
        entryStr,
        slPipsStr: formatPips(pricePnLResult.slPips),
        tpPipsStr: formatPips(pricePnLResult.tpPips),
        slPriceStr,
        tpPriceStr,
        splitEnabled,
        tp1Pct,
        tp2PipsStr: pricePnLResult.tp2Pips !== null ? formatPips(pricePnLResult.tp2Pips) : tp2PipsStr,
        tp2PriceStr,
        spreadPipsStr,
        commissionPerLotStr,
        lots: pricePnLResult.lots,
        entryPrice: entryNum,
        slPrice: parseFloat(slPriceStr),
        tpPrice: parseFloat(tpPriceStr),
        tp2Price: splitEnabled ? parseFloat(tp2PriceStr) : null,
        slPips: pricePnLResult.slPips,
        tpPips: pricePnLResult.tpPips,
        tp2Pips: pricePnLResult.tp2Pips,
        lossAmount: pricePnLResult.lossAmount,
        profitAmount: pricePnLResult.profitAmount,
        rr: pricePnLResult.rr,
        decimals: currentMeta.decimals,
        ticketText: ticket,
      };
    }

    if (!setup) return;
    setSavedTrades((prev) => [setup, ...prev].slice(0, 20));
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  }

  function handleLoadTrade(trade: SavedTradeSetup) {
    setView('risk');
    setPair(trade.pair);
    setDirection(trade.direction);
    setTargetMode(trade.targetMode);
    setPriceSizingMode(trade.priceSizingMode);
    setCurrency(trade.currency);
    setLeverage(trade.leverage);
    setBalanceStr(trade.balanceStr);
    setRiskPctStr(trade.riskPctStr);
    setCustomLotsStr(trade.customLotsStr);
    setEntryStr(trade.entryStr);
    setSlPipsStr(trade.slPipsStr);
    setTpPipsStr(trade.tpPipsStr);
    setSlPriceStr(trade.slPriceStr);
    setTpPriceStr(trade.tpPriceStr);
    setSplitEnabled(trade.splitEnabled);
    setTp1Pct(trade.tp1Pct);
    setTp2PipsStr(trade.tp2PipsStr);
    setTp2PriceStr(trade.tp2PriceStr);
    setSpreadPipsStr(trade.spreadPipsStr);
    setCommissionPerLotStr(trade.commissionPerLotStr);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const slDirWord = direction === 'buy' ? 'below' : 'above';
  const tpDirWord = direction === 'buy' ? 'above' : 'below';
  const activeValidationError =
    view === 'basic'
      ? !basicResult.valid
        ? basicResult.error
        : undefined
      : targetMode === 'pips'
        ? !riskResult.valid
          ? riskResult.error
          : undefined
        : !pricePnLResult.valid
          ? pricePnLResult.error
          : undefined;

  const hasBrokerCosts =
    (parseFloat(spreadPipsStr) || 0) > 0 || (parseFloat(commissionPerLotStr) || 0) > 0;
  const activeResultValid =
    view === 'risk' && (targetMode === 'pips' ? riskResult.valid : pricePnLResult.valid);
  const currentMarginWarning =
    view === 'risk' &&
    ((targetMode === 'pips' && riskResult.valid && riskResult.marginExceeded) ||
      (targetMode === 'price' && pricePnLResult.valid && pricePnLResult.marginExceeded));
  const currentRequiredMargin =
    targetMode === 'pips' ? riskResult.requiredMargin : pricePnLResult.requiredMargin;

  return (
    <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased transition-colors duration-150 ease-out flex flex-col items-center justify-center px-gutter-md py-gutter-xl md:px-gutter-xl md:py-section">
      <main className="w-full max-w-[880px] flex flex-col gap-gutter-lg">
        {/* Header */}
        <header className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <button
              type="button"
              onClick={() => setView(view === 'risk' ? 'basic' : 'risk')}
              className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary dark:text-dark-primary hover:text-light-primary-container dark:hover:text-dark-primary transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded-[10px] px-gutter-xs py-gutter-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_back
              </span>
              <span>{view === 'risk' ? 'Basic Lot Calculator' : 'Trading Risk Calculator'}</span>
            </button>

            <div className="flex items-center gap-gutter-sm">
              <MobileInstallControl />
              <button
                id="theme-toggle"
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                aria-label="Toggle dark or light theme"
                className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low hover:bg-light-surface-container dark:hover:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span id="theme-icon" className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {isDark ? 'light_mode' : 'dark_mode'}
                </span>
                <span id="theme-label">{isDark ? 'Light' : 'Dark'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface tracking-tight text-balance">
              {view === 'risk' ? 'Trading Risk Calculator' : 'Basic Lot Calculator'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-prose">
              {view === 'risk'
                ? 'Size every trade around how much of your account you are comfortable risking. Enter your balance, risk percentage, entry price, and trade direction to see your exact lot size, stop loss, and take profit levels.'
                : 'Quickly calculate your standard, mini, and micro lot sizes from your account balance, risk percentage, and stop loss distance in pips.'}
            </p>
          </div>
        </header>

        {/* Main Calculator Card */}
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface rounded-lg p-gutter-lg md:p-gutter-xl shadow-sm border border-light-outline-variant/40 dark:border-dark-outline-variant/40 w-full flex flex-col gap-gutter-xl">
          {/* Calculation Mode Selector */}
          {view === 'risk' && (
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-md border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Calculation Method
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {targetMode === 'pips'
                    ? 'Enter pip distances to get exact lot size and SL/TP prices'
                    : 'Enter Entry, SL, and TP prices to see exact profit and loss'}
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Calculation method"
                className="inline-flex rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-xs border border-light-outline-variant/60 dark:border-dark-outline-variant/60 gap-gutter-xs"
              >
                <button
                  id="mode-pips"
                  type="button"
                  role="tab"
                  aria-selected={targetMode === 'pips'}
                  onClick={() => handleTargetModeChange('pips')}
                  className={`rounded-sm px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                    targetMode === 'pips'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  By Pip Distance
                </button>
                <button
                  id="mode-price"
                  type="button"
                  role="tab"
                  aria-selected={targetMode === 'price'}
                  onClick={() => handleTargetModeChange('price')}
                  className={`rounded-sm px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                    targetMode === 'price'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  By Price Levels (P&amp;L)
                </button>
              </div>
            </div>
          )}

          {/* Validation Alert Banner */}
          {activeValidationError && (
            <div
              id="error-banner"
              role="alert"
              className="rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm"
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  error
                </span>
                <p id="error-banner-text" className="font-body text-body-md">
                  {activeValidationError}
                </p>
              </div>
              {view === 'risk' && targetMode === 'price' && pricePnLResult.oppositeDirectionHint && (
                <button
                  type="button"
                  onClick={() => setDirection(pricePnLResult.oppositeDirectionHint!)}
                  className="rounded-sm bg-light-on-error-container dark:bg-dark-on-error-container text-light-error-container dark:text-dark-error-container px-gutter-md py-gutter-xs font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Switch to {pricePnLResult.oppositeDirectionHint === 'sell' ? 'Sell (Short)' : 'Buy (Long)'}
                </button>
              )}
            </div>
          )}

          {/* Section 1: Account Balance, Currency, Leverage & Costs */}
          <section className="flex flex-col gap-gutter-md" aria-labelledby="risk-setup-heading">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-md shrink-0">
                  1
                </span>
                <h2 id="risk-setup-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {view === 'risk' && targetMode === 'price' && priceSizingMode === 'lots'
                    ? 'Asset, Balance & Lot Size'
                    : 'Account Balance & Risk Percentage'}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm">
                {view === 'risk' && targetMode === 'price' && (
                  <div
                    role="group"
                    aria-label="Position sizing basis"
                    className="inline-flex rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-xs border border-light-outline-variant/60 dark:border-dark-outline-variant/60 gap-gutter-xs"
                  >
                    <button
                      type="button"
                      aria-pressed={priceSizingMode === 'risk'}
                      onClick={() => setPriceSizingMode('risk')}
                      className={`rounded-sm px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap cursor-pointer ${
                        priceSizingMode === 'risk'
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-xs'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      Size by Risk %
                    </button>
                    <button
                      type="button"
                      aria-pressed={priceSizingMode === 'lots'}
                      onClick={() => setPriceSizingMode('lots')}
                      className={`rounded-sm px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap cursor-pointer ${
                        priceSizingMode === 'lots'
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-xs'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      Custom Lot Size
                    </button>
                  </div>
                )}

                {/* Quick Risk Presets */}
                {(view !== 'risk' || targetMode === 'pips' || priceSizingMode === 'risk') && (
                  <div className="flex items-center gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Quick risk:
                    </span>
                    {RISK_PRESETS.map((preset) => {
                      const isActive = parseFloat(riskPctStr) === parseFloat(preset);
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setRiskPctStr(preset)}
                          aria-pressed={isActive}
                          className={`rounded-full px-gutter-sm py-gutter-xs font-mono text-label-md border transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-light-surface-variant/60 dark:bg-dark-surface-variant/70 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                              : 'bg-light-surface-container-low dark:bg-dark-surface-container hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border-light-outline-variant/60 dark:border-dark-outline-variant/60'
                          }`}
                        >
                          {preset}%
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              {/* Asset / Pair */}
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Asset / Pair
                </span>
                <select
                  id="pair-select"
                  value={pair}
                  onChange={(e) => handlePairChange(e.target.value)}
                  className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm min-h-[44px] font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                >
                  {ASSET_GROUPS.map((group) => (
                    <optgroup key={group} label={group}>
                      {ASSETS.filter((asset) => asset.group === group).map((asset) => (
                        <option key={asset.pair} value={asset.pair}>
                          {asset.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Instrument you are trading
                </span>
              </label>

              {/* Account Balance */}
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Account Balance
                </span>
                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="absolute left-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                  >
                    {currencyMeta.symbol}
                  </span>
                  <input
                    id="balance-input"
                    type="number"
                    min="1"
                    step="any"
                    value={balanceStr}
                    onChange={(e) => setBalanceStr(e.target.value)}
                    placeholder="10000"
                    inputMode="decimal"
                    aria-describedby="balance-hint"
                    className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-gutter-xl pr-gutter-md py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                  />
                </div>
                <span
                  id="balance-hint"
                  className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Total trading capital in {currency}
                </span>
              </label>

              {/* Risk Percentage OR Custom Lot Size */}
              {view === 'risk' && targetMode === 'price' && priceSizingMode === 'lots' ? (
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Position Size (Lots)
                  </span>
                  <div className="relative flex items-center">
                    <input
                      id="custom-lots-input"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={customLotsStr}
                      onChange={(e) => setCustomLotsStr(e.target.value)}
                      placeholder="0.20"
                      inputMode="decimal"
                      aria-describedby="lots-hint"
                      className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-gutter-md pr-gutter-xl py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute right-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                    >
                      lots
                    </span>
                  </div>
                  <span
                    id="lots-hint"
                    className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    1.00 = Standard · 0.10 = Mini · 0.01 = Micro
                  </span>
                </label>
              ) : (
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Risk Percentage
                  </span>
                  <div className="relative flex items-center">
                    <input
                      id="risk-input"
                      type="number"
                      min="0.1"
                      max="100"
                      step="0.1"
                      value={riskPctStr}
                      onChange={(e) => setRiskPctStr(e.target.value)}
                      placeholder="1"
                      inputMode="decimal"
                      aria-describedby="risk-hint"
                      className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-gutter-md pr-gutter-xl py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute right-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                    >
                      %
                    </span>
                  </div>
                  <span
                    id="risk-hint"
                    className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Most traders risk 0.5% to 2% per trade
                  </span>
                </label>
              )}
            </div>

            {/* Compact Broker, Currency & Leverage Settings Bar */}
            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-sm flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <p className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {currency} · 1:{leverage} Leverage · {parseFloat(spreadPipsStr) || 0} pips spread ·{' '}
                  {formatMoney(parseFloat(commissionPerLotStr) || 0, currency)}/lot comm.
                </p>

                <button
                  type="button"
                  onClick={() => setShowBrokerSettings((prev) => !prev)}
                  aria-expanded={showBrokerSettings}
                  className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:text-light-primary-container dark:hover:text-dark-primary transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    tune
                  </span>
                  <span>{showBrokerSettings ? 'Hide Broker Settings' : 'Currency, Leverage & Fees'}</span>
                </button>
              </div>

              {showBrokerSettings && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Account Currency
                    </span>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as AccountCurrencyCode)}
                      className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs min-h-[40px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                    >
                      {ACCOUNT_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Leverage
                    </span>
                    <select
                      value={leverage}
                      onChange={(e) => setLeverage(Number(e.target.value))}
                      className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs min-h-[40px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                    >
                      {LEVERAGE_OPTIONS.map((lev) => (
                        <option key={lev} value={lev}>
                          1:{lev}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Spread (pips)
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={spreadPipsStr}
                      onChange={(e) => setSpreadPipsStr(e.target.value)}
                      placeholder="0"
                      inputMode="decimal"
                      className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs min-h-[40px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Commission / Lot ({currencyMeta.symbol})
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={commissionPerLotStr}
                      onChange={(e) => setCommissionPerLotStr(e.target.value)}
                      placeholder="0"
                      inputMode="decimal"
                      className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs min-h-[40px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                    />
                  </label>
                </div>
              )}
            </div>
          </section>

          {view === 'risk' ? (
            targetMode === 'pips' ? (
              <>
                {/* Section 2: Entry Price, Direction & Trade Targets */}
                <section className="flex flex-col gap-gutter-md" aria-labelledby="trade-params-heading">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-md shrink-0">
                        2
                      </span>
                      <h2 id="trade-params-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Entry Price, Direction &amp; Targets
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <button
                        type="button"
                        aria-pressed={splitEnabled}
                        onClick={() => setSplitEnabled((prev) => !prev)}
                        className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-md border transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                          splitEnabled
                            ? 'bg-light-surface-variant/60 dark:bg-dark-surface-variant/70 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          call_split
                        </span>
                        <span>Split TP (TP1/TP2)</span>
                      </button>

                      {/* Buy / Sell Direction Toggle */}
                      <div
                        className="inline-flex rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-xs border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
                        role="group"
                        aria-label="Trade direction"
                      >
                        <button
                          id="dir-buy"
                          type="button"
                          aria-pressed={direction === 'buy'}
                          onClick={() => handleDirectionChange('buy')}
                          className={`rounded-sm px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                            direction === 'buy'
                              ? 'bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                          }`}
                        >
                          Buy (Long)
                        </button>
                        <button
                          id="dir-sell"
                          type="button"
                          aria-pressed={direction === 'sell'}
                          onClick={() => handleDirectionChange('sell')}
                          className={`rounded-sm px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                            direction === 'sell'
                              ? 'bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                          }`}
                        >
                          Sell (Short)
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
                    {/* Entry Price */}
                    <label className="flex flex-col gap-gutter-xs w-full">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Entry Price
                      </span>
                      <input
                        id="entry-input"
                        type="number"
                        min="0"
                        step="any"
                        value={entryStr}
                        onChange={(e) => setEntryStr(e.target.value)}
                        placeholder={currentMeta.sampleEntry}
                        inputMode="decimal"
                        aria-describedby="entry-hint"
                        className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                      />
                      <span
                        id="entry-hint"
                        className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        Current price where you enter the trade
                      </span>
                    </label>

                    {/* Stop Loss Distance (pips) */}
                    <label className="flex flex-col gap-gutter-xs w-full">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Stop Loss Distance
                      </span>
                      <div className="relative flex items-center">
                        <input
                          id="sl-input"
                          type="number"
                          min="1"
                          step="any"
                          value={slPipsStr}
                          onChange={(e) => setSlPipsStr(e.target.value)}
                          placeholder="50"
                          inputMode="decimal"
                          aria-describedby="sl-hint"
                          className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-gutter-md pr-gutter-xl py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute right-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                        >
                          pips
                        </span>
                      </div>
                      <span
                        id="sl-hint"
                        className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        How far price can move against you
                      </span>
                    </label>

                    {/* Take Profit Distance (pips) */}
                    <label className="flex flex-col gap-gutter-xs w-full">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        {splitEnabled ? `TP1 Distance (${tp1Pct}% close)` : 'Take Profit Distance'}
                      </span>
                      <div className="relative flex items-center">
                        <input
                          id="tp-input"
                          type="number"
                          min="1"
                          step="any"
                          value={tpPipsStr}
                          onChange={(e) => setTpPipsStr(e.target.value)}
                          placeholder="100"
                          inputMode="decimal"
                          aria-describedby="tp-hint"
                          className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-gutter-md pr-gutter-xl py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute right-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                        >
                          pips
                        </span>
                      </div>
                      <span
                        id="tp-hint"
                        className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        {splitEnabled ? 'First partial target distance' : 'Your target profit distance in pips'}
                      </span>
                    </label>
                  </div>

                  {/* Split TP2 Controls (Pips Mode) */}
                  {splitEnabled && (
                    <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                          TP1 Partial Close Split ({tp1Pct}% at TP1 · {100 - tp1Pct}% at TP2)
                        </span>
                        <div className="flex items-center gap-gutter-xs">
                          {SPLIT_PCT_PRESETS.map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setTp1Pct(pct)}
                              aria-pressed={tp1Pct === pct}
                              className={`rounded-full px-gutter-md py-gutter-xs font-mono text-label-md border transition-colors duration-150 ease-out cursor-pointer ${
                                tp1Pct === pct
                                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent'
                                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant/60 dark:border-dark-outline-variant/60'
                              }`}
                            >
                              {pct}% / {100 - pct}%
                            </button>
                          ))}
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Tip: Move SL to Break-Even ({entryStr}) once TP1 is reached.
                        </span>
                      </div>

                      <label className="flex flex-col gap-gutter-xs w-full">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                          TP2 Distance ({100 - tp1Pct}% runner)
                        </span>
                        <div className="relative flex items-center">
                          <input
                            type="number"
                            min="1"
                            step="any"
                            value={tp2PipsStr}
                            onChange={(e) => setTp2PipsStr(e.target.value)}
                            placeholder="200"
                            inputMode="decimal"
                            className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low pl-gutter-md pr-gutter-xl py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute right-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                          >
                            pips
                          </span>
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Final target distance for remaining {100 - tp1Pct}% position
                        </span>
                      </label>
                    </div>
                  )}
                </section>

                {/* Section 3: Calculated Outputs */}
                <section className="flex flex-col gap-gutter-md" aria-labelledby="output-heading" aria-live="polite">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-md shrink-0">
                        3
                      </span>
                      <h2 id="output-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Calculated Position &amp; Price Levels
                      </h2>
                    </div>
                    <span
                      id="risk-dollar-badge"
                      className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-xs rounded-full tabular-nums"
                    >
                      {riskResult.valid
                        ? `Max Risk: ${formatMoney(riskResult.riskTarget, currency)} (${riskResult.riskPct.toFixed(1)}%)`
                        : 'Max Risk: —'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
                    {/* Lot Size Output */}
                    <article className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
                      <header className="flex items-center justify-between gap-gutter-xs">
                        <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Recommended Lot Size
                        </h3>
                        <span
                          className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                          aria-hidden="true"
                        >
                          balance
                        </span>
                      </header>
                      <div className="flex flex-col gap-gutter-xs">
                        <p
                          id="out-lot"
                          className="font-mono text-mono-lg text-light-primary dark:text-dark-primary tabular-nums"
                        >
                          {riskResult.valid ? riskResult.lots.toFixed(2) : '—'}
                        </p>
                        <p
                          id="out-lot-explain"
                          className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty"
                        >
                          {riskResult.valid
                            ? `Margin req: ${formatMoney(riskResult.requiredMargin, currency)} (1:${leverage}) · ${riskResult.riskPct.toFixed(1)}% risk.`
                            : 'Enter valid inputs above to calculate lot size.'}
                        </p>
                      </div>
                    </article>

                    {/* Stop Loss Level Output */}
                    <article className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
                      <header className="flex items-center justify-between gap-gutter-xs">
                        <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Stop Loss (SL) Level
                        </h3>
                        <span
                          className="material-symbols-outlined text-title-md text-light-error dark:text-dark-error"
                          aria-hidden="true"
                        >
                          shield
                        </span>
                      </header>
                      <div className="flex flex-col gap-gutter-xs">
                        <p
                          id="out-sl-price"
                          className="font-mono text-mono-lg text-light-error dark:text-dark-error tabular-nums"
                        >
                          {riskResult.valid ? riskResult.slPrice.toFixed(riskResult.decimals) : '—'}
                        </p>
                        <p
                          id="out-sl-explain"
                          className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty"
                        >
                          {riskResult.valid
                            ? `${formatPips(riskResult.slPips)} pips ${slDirWord} entry · Loss ~${formatMoney(riskResult.actualRisk, currency)}${
                                hasBrokerCosts ? ` (incl. ${formatMoney(riskResult.tradingCost, currency)} costs)` : ''
                              }.`
                            : 'Enter valid inputs above to calculate stop loss.'}
                        </p>
                      </div>
                    </article>

                    {/* Take Profit Level Output */}
                    <article className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
                      <header className="flex items-center justify-between gap-gutter-xs">
                        <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {splitEnabled ? 'Split TP1 / TP2 Levels' : 'Take Profit (TP) Level'}
                        </h3>
                        <span
                          className="material-symbols-outlined text-title-md text-light-secondary dark:text-dark-secondary"
                          aria-hidden="true"
                        >
                          trending_up
                        </span>
                      </header>
                      <div className="flex flex-col gap-gutter-xs">
                        <p
                          id="out-tp-price"
                          className="font-mono text-mono-lg text-light-secondary dark:text-dark-secondary tabular-nums"
                        >
                          {riskResult.valid
                            ? splitEnabled && riskResult.tp2Price !== null
                              ? `${riskResult.tpPrice.toFixed(riskResult.decimals)} / ${riskResult.tp2Price.toFixed(riskResult.decimals)}`
                              : riskResult.tpPrice.toFixed(riskResult.decimals)
                            : '—'}
                        </p>
                        <p
                          id="out-tp-explain"
                          className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty"
                        >
                          {riskResult.valid
                            ? splitEnabled && riskResult.tp1Reward !== null && riskResult.tp2Reward !== null
                              ? `TP1 +${formatMoney(riskResult.tp1Reward, currency)} · TP2 +${formatMoney(riskResult.tp2Reward, currency)} · Net +${formatMoney(riskResult.netReward, currency)} (1:${riskResult.rr.toFixed(1)}).`
                              : `${formatPips(riskResult.tpPips)} pips ${tpDirWord} entry · ${hasBrokerCosts ? 'Net' : 'Target'} gain ~${formatMoney(riskResult.netReward, currency)} (1:${riskResult.rr.toFixed(1)}).`
                            : 'Enter valid inputs above to calculate take profit.'}
                        </p>
                      </div>
                    </article>
                  </div>
                </section>
              </>
            ) : (
              <>
                {/* Section 2: Entry Price, SL Price & TP Price */}
                <section className="flex flex-col gap-gutter-md" aria-labelledby="price-params-heading">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-md shrink-0">
                        2
                      </span>
                      <h2 id="price-params-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Entry, Stop Loss &amp; Take Profit Prices
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <button
                        type="button"
                        aria-pressed={splitEnabled}
                        onClick={() => setSplitEnabled((prev) => !prev)}
                        className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs font-label text-label-md border transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                          splitEnabled
                            ? 'bg-light-surface-variant/60 dark:bg-dark-surface-variant/70 border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          call_split
                        </span>
                        <span>Split TP (TP1/TP2)</span>
                      </button>

                      {/* Buy / Sell Direction Toggle */}
                      <div
                        className="inline-flex rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-xs border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
                        role="group"
                        aria-label="Trade direction"
                      >
                        <button
                          id="dir-buy"
                          type="button"
                          aria-pressed={direction === 'buy'}
                          onClick={() => handleDirectionChange('buy')}
                          className={`rounded-sm px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                            direction === 'buy'
                              ? 'bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                          }`}
                        >
                          Buy (Long)
                        </button>
                        <button
                          id="dir-sell"
                          type="button"
                          aria-pressed={direction === 'sell'}
                          onClick={() => handleDirectionChange('sell')}
                          className={`rounded-sm px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                            direction === 'sell'
                              ? 'bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                          }`}
                        >
                          Sell (Short)
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
                    {/* Entry Price */}
                    <label className="flex flex-col gap-gutter-xs w-full">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Entry Price
                      </span>
                      <input
                        id="price-entry-input"
                        type="number"
                        min="0"
                        step="any"
                        value={entryStr}
                        onChange={(e) => setEntryStr(e.target.value)}
                        placeholder={currentMeta.sampleEntry}
                        inputMode="decimal"
                        aria-describedby="price-entry-hint"
                        className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                      />
                      <span
                        id="price-entry-hint"
                        className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        Price where you open the position
                      </span>
                    </label>

                    {/* Stop Loss Price */}
                    <label className="flex flex-col gap-gutter-xs w-full">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Stop Loss (SL) Price
                      </span>
                      <input
                        id="price-sl-input"
                        type="number"
                        min="0"
                        step="any"
                        value={slPriceStr}
                        onChange={(e) => setSlPriceStr(e.target.value)}
                        placeholder={currentMeta.sampleEntry}
                        inputMode="decimal"
                        aria-describedby="price-sl-hint"
                        className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                      />
                      <span
                        id="price-sl-hint"
                        className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        {direction === 'buy' ? 'Must be below Entry Price' : 'Must be above Entry Price'}
                      </span>
                    </label>

                    {/* Take Profit Price */}
                    <label className="flex flex-col gap-gutter-xs w-full">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        {splitEnabled ? `TP1 Price (${tp1Pct}% close)` : 'Take Profit (TP) Price'}
                      </span>
                      <input
                        id="price-tp-input"
                        type="number"
                        min="0"
                        step="any"
                        value={tpPriceStr}
                        onChange={(e) => setTpPriceStr(e.target.value)}
                        placeholder={currentMeta.sampleEntry}
                        inputMode="decimal"
                        aria-describedby="price-tp-hint"
                        className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                      />
                      <span
                        id="price-tp-hint"
                        className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        {direction === 'buy' ? 'Must be above Entry Price' : 'Must be below Entry Price'}
                      </span>
                    </label>
                  </div>

                  {/* Split TP2 Controls (Price Mode) */}
                  {splitEnabled && (
                    <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                          TP1 Partial Close Split ({tp1Pct}% at TP1 · {100 - tp1Pct}% at TP2)
                        </span>
                        <div className="flex items-center gap-gutter-xs">
                          {SPLIT_PCT_PRESETS.map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setTp1Pct(pct)}
                              aria-pressed={tp1Pct === pct}
                              className={`rounded-full px-gutter-md py-gutter-xs font-mono text-label-md border transition-colors duration-150 ease-out cursor-pointer ${
                                tp1Pct === pct
                                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent'
                                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant/60 dark:border-dark-outline-variant/60'
                              }`}
                            >
                              {pct}% / {100 - pct}%
                            </button>
                          ))}
                        </div>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Tip: Move SL to Break-Even ({entryStr}) once TP1 is reached.
                        </span>
                      </div>

                      <label className="flex flex-col gap-gutter-xs w-full">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                          TP2 Price ({100 - tp1Pct}% runner)
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={tp2PriceStr}
                          onChange={(e) => setTp2PriceStr(e.target.value)}
                          placeholder={currentMeta.sampleEntry}
                          inputMode="decimal"
                          className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                        />
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {direction === 'buy' ? 'Second higher target price' : 'Second lower target price'}
                        </span>
                      </label>
                    </div>
                  )}
                </section>

                {/* Section 3: Profit & Loss Outputs */}
                <section className="flex flex-col gap-gutter-md" aria-labelledby="pnl-output-heading" aria-live="polite">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-md shrink-0">
                        3
                      </span>
                      <h2 id="pnl-output-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Calculated Profit &amp; Loss
                      </h2>
                    </div>
                    <span
                      id="pnl-summary-badge"
                      className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-xs rounded-full tabular-nums"
                    >
                      {pricePnLResult.valid
                        ? `Risk:Reward 1:${pricePnLResult.rr.toFixed(1)} · ${pricePnLResult.lots.toFixed(2)} lots`
                        : 'Risk:Reward —'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
                    {/* Position Size / Margin Card */}
                    <article className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
                      <header className="flex items-center justify-between gap-gutter-xs">
                        <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {priceSizingMode === 'risk' ? 'Recommended Lot Size' : 'Risk : Reward Ratio'}
                        </h3>
                        <span
                          className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                          aria-hidden="true"
                        >
                          balance
                        </span>
                      </header>
                      <div className="flex flex-col gap-gutter-xs">
                        <p
                          id="out-price-lots"
                          className="font-mono text-mono-lg text-light-primary dark:text-dark-primary tabular-nums"
                        >
                          {pricePnLResult.valid
                            ? priceSizingMode === 'risk'
                              ? pricePnLResult.lots.toFixed(2)
                              : `1 : ${pricePnLResult.rr.toFixed(1)}`
                            : '—'}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                          {pricePnLResult.valid
                            ? `Margin req: ${formatMoney(pricePnLResult.requiredMargin, currency)} (1:${leverage}) · ${formatPips(pricePnLResult.slPips)}p SL.`
                            : 'Enter valid Entry, SL, and TP prices above.'}
                        </p>
                      </div>
                    </article>

                    {/* Loss Card */}
                    <article className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
                      <header className="flex items-center justify-between gap-gutter-xs">
                        <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Potential Loss (at SL)
                        </h3>
                        <span
                          className="material-symbols-outlined text-title-md text-light-error dark:text-dark-error"
                          aria-hidden="true"
                        >
                          shield
                        </span>
                      </header>
                      <div className="flex flex-col gap-gutter-xs">
                        <p
                          id="out-dollar-loss"
                          className="font-mono text-mono-lg text-light-error dark:text-dark-error tabular-nums"
                        >
                          {pricePnLResult.valid ? `-${formatMoney(pricePnLResult.lossAmount, currency)}` : '—'}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                          {pricePnLResult.valid
                            ? `${formatPips(pricePnLResult.slPips)} pips ${slDirWord} entry${
                                pricePnLResult.lossPctOfBalance !== null
                                  ? ` · -${pricePnLResult.lossPctOfBalance.toFixed(1)}% of balance`
                                  : ''
                              }${hasBrokerCosts ? ` (incl. fees)` : ''}.`
                            : 'Enter valid prices to see potential loss.'}
                        </p>
                      </div>
                    </article>

                    {/* Profit Card */}
                    <article className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
                      <header className="flex items-center justify-between gap-gutter-xs">
                        <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {splitEnabled ? 'Combined Profit (TP1+TP2)' : 'Potential Profit (at TP)'}
                        </h3>
                        <span
                          className="material-symbols-outlined text-title-md text-light-secondary dark:text-dark-secondary"
                          aria-hidden="true"
                        >
                          trending_up
                        </span>
                      </header>
                      <div className="flex flex-col gap-gutter-xs">
                        <p
                          id="out-dollar-profit"
                          className="font-mono text-mono-lg text-light-secondary dark:text-dark-secondary tabular-nums"
                        >
                          {pricePnLResult.valid ? `+${formatMoney(pricePnLResult.profitAmount, currency)}` : '—'}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                          {pricePnLResult.valid
                            ? splitEnabled && pricePnLResult.tp1Profit !== null && pricePnLResult.tp2Profit !== null
                              ? `TP1 +${formatMoney(pricePnLResult.tp1Profit, currency)} · TP2 +${formatMoney(pricePnLResult.tp2Profit, currency)} (1:${pricePnLResult.rr.toFixed(1)}).`
                              : `${formatPips(pricePnLResult.tpPips)} pips ${tpDirWord} entry${
                                  pricePnLResult.profitPctOfBalance !== null
                                    ? ` · +${pricePnLResult.profitPctOfBalance.toFixed(1)}% return.`
                                    : '.'
                                }`
                            : 'Enter valid prices to see potential profit.'}
                        </p>
                      </div>
                    </article>
                  </div>
                </section>
              </>
            )
          ) : (
            <>
              {/* Basic Lot Calculator View */}
              <section className="flex flex-col gap-gutter-md" aria-labelledby="basic-sl-heading">
                <div className="flex items-center gap-gutter-sm">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-md shrink-0">
                    2
                  </span>
                  <h2 id="basic-sl-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Stop Loss Distance
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                  <label className="flex flex-col gap-gutter-xs w-full">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Stop Loss Distance
                    </span>
                    <div className="relative flex items-center">
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={slPipsStr}
                        onChange={(e) => setSlPipsStr(e.target.value)}
                        placeholder="50"
                        inputMode="decimal"
                        className="w-full rounded-[10px] border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-gutter-md pr-gutter-xl py-gutter-sm min-h-[44px] font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 dark:focus:ring-dark-primary/20 focus:outline-none transition-colors duration-150 ease-out"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute right-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                      >
                        pips
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Pip value reference: {formatMoney(currentMeta.pipVal / currencyMeta.usdPerUnit, currency)} per standard lot
                    </span>
                  </label>
                </div>
              </section>

              <section className="flex flex-col gap-gutter-md" aria-labelledby="basic-output-heading" aria-live="polite">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-label-md shrink-0">
                      3
                    </span>
                    <h2 id="basic-output-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Calculated Lot Breakdown
                    </h2>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-xs rounded-full tabular-nums">
                    {basicResult.valid
                      ? `Amount at Risk: ${formatMoney(basicResult.riskTarget, currency)} (${basicResult.riskPct.toFixed(1)}%)`
                      : 'Amount at Risk: —'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
                  <article className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
                    <header className="flex items-center justify-between gap-gutter-xs">
                      <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Standard Lots
                      </h3>
                      <span
                        className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                        aria-hidden="true"
                      >
                        balance
                      </span>
                    </header>
                    <div className="flex flex-col gap-gutter-xs">
                      <p className="font-mono text-mono-lg text-light-primary dark:text-dark-primary tabular-nums">
                        {basicResult.valid ? basicResult.lots.toFixed(2) : '—'}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                        {basicResult.valid
                          ? `${formatMoney(basicResult.pipValueAtLot, currency)} per pip move on ${pair}.`
                          : 'Enter valid inputs above.'}
                      </p>
                    </div>
                  </article>

                  <article className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
                    <header className="flex items-center justify-between gap-gutter-xs">
                      <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Mini Lots (0.10)
                      </h3>
                      <span
                        className="material-symbols-outlined text-title-md text-light-secondary dark:text-dark-secondary"
                        aria-hidden="true"
                      >
                        layers
                      </span>
                    </header>
                    <div className="flex flex-col gap-gutter-xs">
                      <p className="font-mono text-mono-lg text-light-secondary dark:text-dark-secondary tabular-nums">
                        {basicResult.valid ? basicResult.miniLots.toFixed(1) : '—'}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                        {basicResult.valid
                          ? `Equivalent mini lot units for ${basicResult.slPips}-pip stop.`
                          : 'Enter valid inputs above.'}
                      </p>
                    </div>
                  </article>

                  <article className="bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
                    <header className="flex items-center justify-between gap-gutter-xs">
                      <h3 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Micro Lots (0.01)
                      </h3>
                      <span
                        className="material-symbols-outlined text-title-md text-light-tertiary dark:text-dark-tertiary"
                        aria-hidden="true"
                      >
                        grid_view
                      </span>
                    </header>
                    <div className="flex flex-col gap-gutter-xs">
                      <p className="font-mono text-mono-lg text-light-tertiary dark:text-dark-tertiary tabular-nums">
                        {basicResult.valid ? Math.round(basicResult.microLots).toString() : '—'}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                        {basicResult.valid
                          ? `Limits stop loss exposure to ~${formatMoney(basicResult.actualRisk, currency)}.`
                          : 'Enter valid inputs above.'}
                      </p>
                    </div>
                  </article>
                </div>
              </section>
            </>
          )}

          {/* Margin Warning & Break-Even Strip */}
          {activeResultValid && (currentMarginWarning || hasBrokerCosts) && (
            <div className="flex flex-col gap-gutter-xs">
              {currentMarginWarning && (
                <div
                  role="status"
                  className="rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm flex items-center gap-gutter-sm"
                >
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                    warning
                  </span>
                  <p className="font-body text-body-sm">
                    Required margin ({formatMoney(currentRequiredMargin, currency)} at 1:{leverage}) exceeds your account balance ({formatMoney(parseFloat(balanceStr) || 0, currency)}). Increase leverage or reduce risk.
                  </p>
                </div>
              )}
              {hasBrokerCosts && (
                <p className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Break-even move required to cover spread &amp; commission: +
                  {formatPips(targetMode === 'pips' ? riskResult.breakEvenPips : pricePnLResult.breakEvenPips)} pips
                </p>
              )}
            </div>
          )}

          {/* Action Bar: Copy Levels, Save Setup & Reset */}
          <footer className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-gutter-md pt-gutter-md border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-prose">
              Calculated using standard position-sizing formulas. Actual fill prices and dollar risk may vary slightly depending on live spreads, slippage, and market volatility.
            </p>

            <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
              {view === 'risk' && (
                <>
                  <button
                    id="copy-levels-btn"
                    type="button"
                    disabled={!activeResultValid}
                    onClick={handleCopyTradeLevels}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-11 rounded-[10px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:opacity-90 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {copiedTicket ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedTicket ? 'Copied Levels' : 'Copy Levels'}</span>
                  </button>

                  <button
                    id="save-trade-btn"
                    type="button"
                    disabled={!activeResultValid}
                    onClick={handleSaveTradeSetup}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-11 rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {savedNotice ? 'bookmark_added' : 'bookmark_add'}
                    </span>
                    <span>{savedNotice ? 'Saved' : 'Save Setup'}</span>
                  </button>
                </>
              )}

              <button
                id="reset-btn"
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm min-h-11 rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  restart_alt
                </span>
                <span>Reset</span>
              </button>
            </div>
          </footer>
        </article>

        {/* Saved Trade Setups & Multi-Trade Open Risk */}
        <SavedTradesPanel
          trades={savedTrades}
          currentCurrency={currency}
          currentBalance={parseFloat(balanceStr) || 0}
          onLoadTrade={handleLoadTrade}
          onDeleteTrade={(id) => setSavedTrades((prev) => prev.filter((t) => t.id !== id))}
          onClearAll={() => setSavedTrades([])}
        />
      </main>
      <OfflineIndicator />
    </div>
  );
}
