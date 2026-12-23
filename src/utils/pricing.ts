import { ApiPreset } from '../types';

export interface ResolvedModelPricing {
  inputPer1M: number;
  outputPer1M: number;
  isCustom: boolean;
  isFreeLocal: boolean;
}

export const QUICK_PRICING_TEMPLATES: Array<{
  label: string;
  inputPer1M: number;
  outputPer1M: number;
}> = [
  { label: 'ฟรี / CLI ($0)', inputPer1M: 0, outputPer1M: 0 },
  { label: 'Flash Lite ($0.10 / $0.40)', inputPer1M: 0.1, outputPer1M: 0.4 },
  { label: 'Flash ($0.15 / $0.60)', inputPer1M: 0.15, outputPer1M: 0.6 },
  { label: 'Gemini Pro ($1.25 / $10)', inputPer1M: 1.25, outputPer1M: 10 },
  { label: 'Claude Sonnet ($3 / $15)', inputPer1M: 3, outputPer1M: 15 },
];

export const APPROX_THB_PER_USD = 34.5;

function isLocalEndpoint(baseUrl?: string): boolean {
  if (!baseUrl) return false;
  const lower = baseUrl.toLowerCase();
  return (
    lower.includes('127.0.0.1') ||
    lower.includes('localhost') ||
    lower.includes(':8901')
  );
}

function guessDefaultPricingByModel(modelId?: string): {
  inputPer1M: number;
  outputPer1M: number;
} {
  const m = (modelId || '').toLowerCase();
  if (!m) return { inputPer1M: 0.15, outputPer1M: 0.6 };
  if (m.includes('flash-lite') || m.includes('nano') || m.includes('mini')) {
    return { inputPer1M: 0.1, outputPer1M: 0.4 };
  }
  if (m.includes('flash') || m.includes('haiku')) {
    return { inputPer1M: 0.3, outputPer1M: 2.5 };
  }
  if (m.includes('opus')) {
    return { inputPer1M: 15, outputPer1M: 75 };
  }
  if (m.includes('sonnet')) {
    return { inputPer1M: 3, outputPer1M: 15 };
  }
  if (m.includes('pro') || m.includes('gpt-5') || m.includes('o3') || m.includes('o4')) {
    return { inputPer1M: 1.25, outputPer1M: 10 };
  }
  return { inputPer1M: 0.15, outputPer1M: 0.6 };
}

export function resolvePresetPricing(
  preset?: Partial<ApiPreset> | null,
  modelId?: string
): ResolvedModelPricing {
  const hasCustomIn =
    typeof preset?.costPer1MInput === 'number' &&
    Number.isFinite(preset.costPer1MInput) &&
    preset.costPer1MInput >= 0;
  const hasCustomOut =
    typeof preset?.costPer1MOutput === 'number' &&
    Number.isFinite(preset.costPer1MOutput) &&
    preset.costPer1MOutput >= 0;

  if (hasCustomIn || hasCustomOut) {
    const fallback = guessDefaultPricingByModel(modelId || preset?.selectedModel);
    const inVal = hasCustomIn ? preset!.costPer1MInput! : fallback.inputPer1M;
    const outVal = hasCustomOut ? preset!.costPer1MOutput! : fallback.outputPer1M;
    return {
      inputPer1M: inVal,
      outputPer1M: outVal,
      isCustom: true,
      isFreeLocal: inVal === 0 && outVal === 0,
    };
  }

  if (isLocalEndpoint(preset?.baseUrl)) {
    return {
      inputPer1M: 0,
      outputPer1M: 0,
      isCustom: false,
      isFreeLocal: true,
    };
  }

  const guessed = guessDefaultPricingByModel(modelId || preset?.selectedModel);
  return {
    ...guessed,
    isCustom: false,
    isFreeLocal: false,
  };
}

export function calculateUsageCostUsd(
  inputTokens: number,
  outputTokens: number,
  pricing: Pick<ResolvedModelPricing, 'inputPer1M' | 'outputPer1M'>
): number {
  const inCost = (Math.max(0, inputTokens) / 1_000_000) * Math.max(0, pricing.inputPer1M);
  const outCost = (Math.max(0, outputTokens) / 1_000_000) * Math.max(0, pricing.outputPer1M);
  return inCost + outCost;
}

export function formatUsd(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0.00';
  if (usd < 0.001) return `$${usd.toFixed(5)}`;
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  if (usd < 1) return `$${usd.toFixed(3)}`;
  return `$${usd.toFixed(2)}`;
}

export function formatThbApprox(usd: number): string {
  const thb = Math.max(0, usd) * APPROX_THB_PER_USD;
  if (thb <= 0) return '฿0.00';
  if (thb < 0.1) return `≈฿${thb.toFixed(3)}`;
  if (thb < 10) return `≈฿${thb.toFixed(2)}`;
  return `≈฿${thb.toFixed(1)}`;
}
