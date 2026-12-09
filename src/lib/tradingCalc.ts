export type TradeDirection = 'buy' | 'sell';

export type AccountCurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'AUD' | 'CAD' | 'JPY';

export interface AccountCurrencyMeta {
  code: AccountCurrencyCode;
  symbol: string;
  usdPerUnit: number;
  decimals: number;
}

export const ACCOUNT_CURRENCIES: AccountCurrencyMeta[] = [
  { code: 'USD', symbol: '$', usdPerUnit: 1.0, decimals: 2 },
  { code: 'EUR', symbol: '€', usdPerUnit: 1.085, decimals: 2 },
  { code: 'GBP', symbol: '£', usdPerUnit: 1.27, decimals: 2 },
  { code: 'INR', symbol: '₹', usdPerUnit: 0.0119, decimals: 2 },
  { code: 'AUD', symbol: 'A$', usdPerUnit: 0.655, decimals: 2 },
  { code: 'CAD', symbol: 'C$', usdPerUnit: 0.717, decimals: 2 },
  { code: 'JPY', symbol: '¥', usdPerUnit: 0.00656, decimals: 0 },
];

export const LEVERAGE_OPTIONS = [10, 30, 50, 100, 200, 500] as const;

export function getCurrencyMeta(code: AccountCurrencyCode): AccountCurrencyMeta {
  return ACCOUNT_CURRENCIES.find((c) => c.code === code) ?? ACCOUNT_CURRENCIES[0];
}

export function formatMoney(val: number, currency: AccountCurrencyCode = 'USD'): string {
  const meta = getCurrencyMeta(currency);
  return (
    meta.symbol +
    val.toLocaleString('en-US', {
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    })
  );
}

export interface AssetMeta {
  pair: string;
  label: string;
  group: 'Forex Pairs' | 'Precious Metals' | 'Cryptocurrencies';
  pipVal: number; // USD per pip per 1.00 standard lot
  pipSize: number;
  decimals: number;
  sampleEntry: string;
  contractSize: number; // Units per 1.00 standard lot
  baseIsUsd: boolean;
  baseUsdApprox?: number; // Approximate USD rate for cross pairs like GBP/JPY
}

export const ASSETS: AssetMeta[] = [
  { pair: 'EUR/USD', label: 'EUR/USD — Euro / US Dollar', group: 'Forex Pairs', pipVal: 10.0, pipSize: 0.0001, decimals: 4, sampleEntry: '1.0850', contractSize: 100000, baseIsUsd: false },
  { pair: 'GBP/USD', label: 'GBP/USD — British Pound / US Dollar', group: 'Forex Pairs', pipVal: 10.0, pipSize: 0.0001, decimals: 4, sampleEntry: '1.2700', contractSize: 100000, baseIsUsd: false },
  { pair: 'USD/JPY', label: 'USD/JPY — US Dollar / Japanese Yen', group: 'Forex Pairs', pipVal: 6.6, pipSize: 0.01, decimals: 2, sampleEntry: '152.50', contractSize: 100000, baseIsUsd: true },
  { pair: 'GBP/JPY', label: 'GBP/JPY — British Pound / Japanese Yen', group: 'Forex Pairs', pipVal: 6.6, pipSize: 0.01, decimals: 2, sampleEntry: '195.50', contractSize: 100000, baseIsUsd: false, baseUsdApprox: 1.27 },
  { pair: 'AUD/USD', label: 'AUD/USD — Australian Dollar / US Dollar', group: 'Forex Pairs', pipVal: 10.0, pipSize: 0.0001, decimals: 4, sampleEntry: '0.6550', contractSize: 100000, baseIsUsd: false },
  { pair: 'USD/CAD', label: 'USD/CAD — US Dollar / Canadian Dollar', group: 'Forex Pairs', pipVal: 7.2, pipSize: 0.0001, decimals: 4, sampleEntry: '1.3950', contractSize: 100000, baseIsUsd: true },
  { pair: 'XAU/USD', label: 'XAU/USD — Gold / US Dollar', group: 'Precious Metals', pipVal: 10.0, pipSize: 0.10, decimals: 2, sampleEntry: '2650.00', contractSize: 100, baseIsUsd: false },
  { pair: 'XAG/USD', label: 'XAG/USD — Silver / US Dollar', group: 'Precious Metals', pipVal: 50.0, pipSize: 0.01, decimals: 2, sampleEntry: '31.20', contractSize: 5000, baseIsUsd: false },
  { pair: 'BTC/USD', label: 'BTC/USD — Bitcoin / US Dollar', group: 'Cryptocurrencies', pipVal: 1.0, pipSize: 1.00, decimals: 2, sampleEntry: '95000.00', contractSize: 1, baseIsUsd: false },
  { pair: 'ETH/USD', label: 'ETH/USD — Ethereum / US Dollar', group: 'Cryptocurrencies', pipVal: 1.0, pipSize: 1.00, decimals: 2, sampleEntry: '3600.00', contractSize: 1, baseIsUsd: false },
  { pair: 'SOL/USD', label: 'SOL/USD — Solana / US Dollar', group: 'Cryptocurrencies', pipVal: 1.0, pipSize: 0.10, decimals: 2, sampleEntry: '220.00', contractSize: 1, baseIsUsd: false },
];

export const ASSET_GROUPS: Array<AssetMeta['group']> = [
  'Forex Pairs',
  'Precious Metals',
  'Cryptocurrencies',
];

export function getAssetMeta(pair: string): AssetMeta {
  return ASSETS.find((a) => a.pair === pair) ?? ASSETS[0];
}

export function formatPips(pips: number): string {
  const rounded = Math.round(pips * 10) / 10;
  return Number.isInteger(rounded) ? rounded.toString() : rounded.toFixed(1);
}

export function calculateRequiredMargin(
  meta: AssetMeta,
  lots: number,
  entryPrice: number,
  leverage: number,
  currency: AccountCurrencyCode,
): number {
  const currMeta = getCurrencyMeta(currency);
  let notionalUsd: number;
  if (meta.baseIsUsd) {
    notionalUsd = lots * meta.contractSize;
  } else if (meta.baseUsdApprox) {
    notionalUsd = lots * meta.contractSize * meta.baseUsdApprox;
  } else {
    notionalUsd = lots * meta.contractSize * entryPrice;
  }
  const notionalAcct = notionalUsd / currMeta.usdPerUnit;
  return notionalAcct / Math.max(1, leverage);
}

export interface BrokerCostOptions {
  currency: AccountCurrencyCode;
  leverage: number;
  spreadPipsStr: string;
  commissionPerLotStr: string;
}

function parseBrokerCosts(meta: AssetMeta, opts: BrokerCostOptions) {
  const currMeta = getCurrencyMeta(opts.currency);
  const pipValAcct = meta.pipVal / currMeta.usdPerUnit;
  const spreadRaw = parseFloat(opts.spreadPipsStr);
  const commRaw = parseFloat(opts.commissionPerLotStr);
  const spreadPips = Number.isFinite(spreadRaw) && spreadRaw >= 0 ? spreadRaw : 0;
  const commissionPerLot = Number.isFinite(commRaw) && commRaw >= 0 ? commRaw : 0;
  const costPerLot = spreadPips * pipValAcct + commissionPerLot;
  const breakEvenPips = pipValAcct > 0 ? costPerLot / pipValAcct : 0;
  return { pipValAcct, spreadPips, commissionPerLot, costPerLot, breakEvenPips };
}

export interface SplitTpConfig {
  enabled: boolean;
  tp1Pct: number; // 1..99
  tp2PipsStr: string;
  tp2PriceStr: string;
}

export interface RiskCalculationInput {
  pair: string;
  balanceStr: string;
  riskPctStr: string;
  entryStr: string;
  slPipsStr: string;
  tpPipsStr: string;
  direction: TradeDirection;
  broker: BrokerCostOptions;
  splitTp: Pick<SplitTpConfig, 'enabled' | 'tp1Pct' | 'tp2PipsStr'>;
}

export interface RiskCalculationResult {
  valid: boolean;
  error?: string;
  riskTarget: number;
  riskPct: number;
  lots: number;
  actualRisk: number;
  grossReward: number;
  netReward: number;
  tradingCost: number;
  breakEvenPips: number;
  requiredMargin: number;
  marginExceeded: boolean;
  rr: number;
  slPrice: number;
  tpPrice: number;
  tp2Price: number | null;
  tp1Reward: number | null;
  tp2Reward: number | null;
  slPips: number;
  tpPips: number;
  tp2Pips: number | null;
  decimals: number;
}

export function calculateRiskPosition(input: RiskCalculationInput): RiskCalculationResult {
  const meta = getAssetMeta(input.pair);
  const balance = parseFloat(input.balanceStr);
  const riskPct = parseFloat(input.riskPctStr);
  const entry = parseFloat(input.entryStr);
  const slPips = parseFloat(input.slPipsStr);
  const tpPips = parseFloat(input.tpPipsStr);
  const tp2Pips = parseFloat(input.splitTp.tp2PipsStr);

  const invalidBase: Omit<RiskCalculationResult, 'error'> = {
    valid: false,
    riskTarget: 0,
    riskPct: 0,
    lots: 0,
    actualRisk: 0,
    grossReward: 0,
    netReward: 0,
    tradingCost: 0,
    breakEvenPips: 0,
    requiredMargin: 0,
    marginExceeded: false,
    rr: 0,
    slPrice: 0,
    tpPrice: 0,
    tp2Price: null,
    tp1Reward: null,
    tp2Reward: null,
    slPips: 0,
    tpPips: 0,
    tp2Pips: null,
    decimals: meta.decimals,
  };

  if (!Number.isFinite(balance) || balance <= 0) {
    return { ...invalidBase, error: 'Please enter an Account Balance greater than 0.' };
  }
  if (!Number.isFinite(riskPct) || riskPct <= 0 || riskPct > 100) {
    return { ...invalidBase, error: 'Risk Percentage must be between 0.1% and 100%.' };
  }
  if (!Number.isFinite(entry) || entry <= 0) {
    return { ...invalidBase, error: 'Please enter a valid Entry Price greater than 0.' };
  }
  if (!Number.isFinite(slPips) || slPips <= 0) {
    return { ...invalidBase, error: 'Stop Loss Distance must be greater than 0 pips.' };
  }
  if (!Number.isFinite(tpPips) || tpPips <= 0) {
    return { ...invalidBase, error: 'Take Profit Distance must be greater than 0 pips.' };
  }
  if (input.splitTp.enabled && (!Number.isFinite(tp2Pips) || tp2Pips <= 0)) {
    return { ...invalidBase, error: 'TP2 Distance must be greater than 0 pips.' };
  }

  const sign = input.direction === 'sell' ? -1 : 1;
  const slPrice = entry - sign * slPips * meta.pipSize;
  const tpPrice = entry + sign * tpPips * meta.pipSize;
  const tp2Price = input.splitTp.enabled ? entry + sign * tp2Pips * meta.pipSize : null;

  if (slPrice <= 0 || tpPrice <= 0 || (tp2Price !== null && tp2Price <= 0)) {
    return {
      ...invalidBase,
      error: 'Your Stop Loss or Take Profit distance places the target price at or below zero. Please reduce the pip distance.',
    };
  }

  const { pipValAcct, costPerLot, breakEvenPips } = parseBrokerCosts(meta, input.broker);
  const riskTarget = balance * (riskPct / 100);
  const lossPerLot = slPips * pipValAcct + costPerLot;
  const rawLots = lossPerLot > 0 ? riskTarget / lossPerLot : 0;
  const lots = Math.max(0.01, Math.round(rawLots * 100) / 100);
  const tradingCost = lots * costPerLot;
  const actualRisk = lots * slPips * pipValAcct + tradingCost;

  let grossReward: number;
  let tp1Reward: number | null = null;
  let tp2Reward: number | null = null;
  let effectiveTpPips = tpPips;

  if (input.splitTp.enabled) {
    const w1 = Math.min(99, Math.max(1, input.splitTp.tp1Pct)) / 100;
    const w2 = 1 - w1;
    tp1Reward = lots * w1 * tpPips * pipValAcct;
    tp2Reward = lots * w2 * tp2Pips * pipValAcct;
    grossReward = tp1Reward + tp2Reward;
    effectiveTpPips = w1 * tpPips + w2 * tp2Pips;
  } else {
    grossReward = lots * tpPips * pipValAcct;
  }

  const netReward = grossReward - tradingCost;
  const requiredMargin = calculateRequiredMargin(
    meta,
    lots,
    entry,
    input.broker.leverage,
    input.broker.currency,
  );
  const rr = actualRisk > 0 ? Math.max(0, netReward) / actualRisk : effectiveTpPips / slPips;

  return {
    valid: true,
    riskTarget,
    riskPct,
    lots,
    actualRisk,
    grossReward,
    netReward,
    tradingCost,
    breakEvenPips,
    requiredMargin,
    marginExceeded: requiredMargin > balance,
    rr,
    slPrice,
    tpPrice,
    tp2Price,
    tp1Reward,
    tp2Reward,
    slPips,
    tpPips,
    tp2Pips: input.splitTp.enabled ? tp2Pips : null,
    decimals: meta.decimals,
  };
}

export interface BasicLotResult {
  valid: boolean;
  error?: string;
  riskTarget: number;
  riskPct: number;
  lots: number;
  miniLots: number;
  microLots: number;
  actualRisk: number;
  pipValueAtLot: number;
  slPips: number;
}

export function calculateBasicLot(
  pair: string,
  balanceStr: string,
  riskPctStr: string,
  slPipsStr: string,
  broker: BrokerCostOptions,
): BasicLotResult {
  const meta = getAssetMeta(pair);
  const balance = parseFloat(balanceStr);
  const riskPct = parseFloat(riskPctStr);
  const slPips = parseFloat(slPipsStr);

  const invalidBase: Omit<BasicLotResult, 'error'> = {
    valid: false,
    riskTarget: 0,
    riskPct: 0,
    lots: 0,
    miniLots: 0,
    microLots: 0,
    actualRisk: 0,
    pipValueAtLot: 0,
    slPips: 0,
  };

  if (!Number.isFinite(balance) || balance <= 0) {
    return { ...invalidBase, error: 'Please enter an Account Balance greater than 0.' };
  }
  if (!Number.isFinite(riskPct) || riskPct <= 0 || riskPct > 100) {
    return { ...invalidBase, error: 'Risk Percentage must be between 0.1% and 100%.' };
  }
  if (!Number.isFinite(slPips) || slPips <= 0) {
    return { ...invalidBase, error: 'Stop Loss Distance must be greater than 0 pips.' };
  }

  const { pipValAcct, costPerLot } = parseBrokerCosts(meta, broker);
  const riskTarget = balance * (riskPct / 100);
  const rawLots = riskTarget / (slPips * pipValAcct + costPerLot);
  const lots = Math.max(0.01, Math.round(rawLots * 100) / 100);
  const actualRisk = lots * (slPips * pipValAcct + costPerLot);
  const pipValueAtLot = lots * pipValAcct;

  return {
    valid: true,
    riskTarget,
    riskPct,
    lots,
    miniLots: lots * 10,
    microLots: lots * 100,
    actualRisk,
    pipValueAtLot,
    slPips,
  };
}

export type PriceSizingMode = 'risk' | 'lots';

export interface PriceLevelsPnLInput {
  pair: string;
  sizingMode: PriceSizingMode;
  balanceStr: string;
  riskPctStr: string;
  lotsStr: string;
  entryStr: string;
  slPriceStr: string;
  tpPriceStr: string;
  direction: TradeDirection;
  broker: BrokerCostOptions;
  splitTp: Pick<SplitTpConfig, 'enabled' | 'tp1Pct' | 'tp2PriceStr'>;
}

export interface PriceLevelsPnLResult {
  valid: boolean;
  error?: string;
  oppositeDirectionHint?: TradeDirection;
  lots: number;
  grossLoss: number;
  lossAmount: number;
  grossProfit: number;
  profitAmount: number;
  tradingCost: number;
  breakEvenPips: number;
  requiredMargin: number;
  marginExceeded: boolean;
  tp1Profit: number | null;
  tp2Profit: number | null;
  lossPctOfBalance: number | null;
  profitPctOfBalance: number | null;
  slPips: number;
  tpPips: number;
  tp2Pips: number | null;
  rr: number;
}

export function calculatePriceLevelsPnL(input: PriceLevelsPnLInput): PriceLevelsPnLResult {
  const meta = getAssetMeta(input.pair);
  const balance = parseFloat(input.balanceStr);
  const riskPct = parseFloat(input.riskPctStr);
  const customLots = parseFloat(input.lotsStr);
  const entry = parseFloat(input.entryStr);
  const slPrice = parseFloat(input.slPriceStr);
  const tpPrice = parseFloat(input.tpPriceStr);
  const tp2Price = parseFloat(input.splitTp.tp2PriceStr);

  const invalidBase: Omit<PriceLevelsPnLResult, 'error'> = {
    valid: false,
    lots: 0,
    grossLoss: 0,
    lossAmount: 0,
    grossProfit: 0,
    profitAmount: 0,
    tradingCost: 0,
    breakEvenPips: 0,
    requiredMargin: 0,
    marginExceeded: false,
    tp1Profit: null,
    tp2Profit: null,
    lossPctOfBalance: null,
    profitPctOfBalance: null,
    slPips: 0,
    tpPips: 0,
    tp2Pips: null,
    rr: 0,
  };

  if (input.sizingMode === 'risk') {
    if (!Number.isFinite(balance) || balance <= 0) {
      return { ...invalidBase, error: 'Please enter an Account Balance greater than 0.' };
    }
    if (!Number.isFinite(riskPct) || riskPct <= 0 || riskPct > 100) {
      return { ...invalidBase, error: 'Risk Percentage must be between 0.1% and 100%.' };
    }
  } else {
    if (!Number.isFinite(customLots) || customLots <= 0) {
      return { ...invalidBase, error: 'Please enter a valid Lot Size greater than 0 (e.g. 0.10).' };
    }
  }

  if (!Number.isFinite(entry) || entry <= 0) {
    return { ...invalidBase, error: 'Please enter a valid Entry Price greater than 0.' };
  }
  if (!Number.isFinite(slPrice) || slPrice <= 0) {
    return { ...invalidBase, error: 'Please enter a valid Stop Loss Price greater than 0.' };
  }
  if (!Number.isFinite(tpPrice) || tpPrice <= 0) {
    return { ...invalidBase, error: 'Please enter a valid Take Profit Price greater than 0.' };
  }
  if (input.splitTp.enabled && (!Number.isFinite(tp2Price) || tp2Price <= 0)) {
    return { ...invalidBase, error: 'Please enter a valid TP2 Price greater than 0.' };
  }

  if (input.direction === 'buy') {
    const tp2Invalid = input.splitTp.enabled && tp2Price <= entry;
    if (slPrice >= entry || tpPrice <= entry || tp2Invalid) {
      const looksLikeSell =
        slPrice > entry && tpPrice < entry && (!input.splitTp.enabled || tp2Price < entry);
      return {
        ...invalidBase,
        oppositeDirectionHint: looksLikeSell ? 'sell' : undefined,
        error:
          'For a Buy (Long) trade, Stop Loss Price must be below Entry Price and Take Profit Price(s) must be above Entry Price.',
      };
    }
  } else {
    const tp2Invalid = input.splitTp.enabled && tp2Price >= entry;
    if (slPrice <= entry || tpPrice >= entry || tp2Invalid) {
      const looksLikeBuy =
        slPrice < entry && tpPrice > entry && (!input.splitTp.enabled || tp2Price > entry);
      return {
        ...invalidBase,
        oppositeDirectionHint: looksLikeBuy ? 'buy' : undefined,
        error:
          'For a Sell (Short) trade, Stop Loss Price must be above Entry Price and Take Profit Price(s) must be below Entry Price.',
      };
    }
  }

  const slPips = Math.abs(entry - slPrice) / meta.pipSize;
  const tpPips = Math.abs(tpPrice - entry) / meta.pipSize;
  const tp2Pips = input.splitTp.enabled ? Math.abs(tp2Price - entry) / meta.pipSize : null;

  if (slPips <= 0 || tpPips <= 0 || (tp2Pips !== null && tp2Pips <= 0)) {
    return { ...invalidBase, error: 'Stop Loss and Take Profit prices must differ from Entry Price.' };
  }

  const { pipValAcct, costPerLot, breakEvenPips } = parseBrokerCosts(meta, input.broker);

  let lots: number;
  if (input.sizingMode === 'risk') {
    const targetRisk = balance * (riskPct / 100);
    const lossPerLot = slPips * pipValAcct + costPerLot;
    const rawLots = lossPerLot > 0 ? targetRisk / lossPerLot : 0;
    lots = Math.max(0.01, Math.round(rawLots * 100) / 100);
  } else {
    lots = customLots;
  }

  const tradingCost = lots * costPerLot;
  const grossLoss = lots * slPips * pipValAcct;
  const lossAmount = grossLoss + tradingCost;

  let grossProfit: number;
  let tp1Profit: number | null = null;
  let tp2Profit: number | null = null;

  if (input.splitTp.enabled && tp2Pips !== null) {
    const w1 = Math.min(99, Math.max(1, input.splitTp.tp1Pct)) / 100;
    const w2 = 1 - w1;
    tp1Profit = lots * w1 * tpPips * pipValAcct;
    tp2Profit = lots * w2 * tp2Pips * pipValAcct;
    grossProfit = tp1Profit + tp2Profit;
  } else {
    grossProfit = lots * tpPips * pipValAcct;
  }

  const profitAmount = grossProfit - tradingCost;
  const hasBalance = Number.isFinite(balance) && balance > 0;
  const requiredMargin = calculateRequiredMargin(
    meta,
    lots,
    entry,
    input.broker.leverage,
    input.broker.currency,
  );
  const rr = lossAmount > 0 ? Math.max(0, profitAmount) / lossAmount : tpPips / slPips;

  return {
    valid: true,
    lots,
    grossLoss,
    lossAmount,
    grossProfit,
    profitAmount,
    tradingCost,
    breakEvenPips,
    requiredMargin,
    marginExceeded: hasBalance ? requiredMargin > balance : false,
    tp1Profit,
    tp2Profit,
    lossPctOfBalance: hasBalance ? (lossAmount / balance) * 100 : null,
    profitPctOfBalance: hasBalance ? (profitAmount / balance) * 100 : null,
    slPips,
    tpPips,
    tp2Pips,
    rr,
  };
}
