import Decimal from "decimal.js";
import type { CostItem } from "../models/CostItem";

// ==========================================
// TIPOS
// ==========================================

export interface ExchangeRate {
  from: string;
  to: string;
  rate: number;
}

export interface CalculationContext {
  base_currency: string;
  exchange_rates: ExchangeRate[];
}

export interface CalculatedCostItem {
  id: string;
  costing_type: CostItem["costing_type"];

  original_currency: string;
  original_value: number;

  converted_value: number;
}

export interface CalculationResult {
  currency: string;
  items: CalculatedCostItem[];
  total: number;
}

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

function decimal(value: number): Decimal {
  if (!Number.isFinite(value)) {
    throw new Error("Valor numérico inválido.");
  }

  return new Decimal(value);
}

function nonNegative(
  value: number,
  field: string
): Decimal {
  const result = decimal(value);

  if (result.isNegative()) {
    throw new Error(`${field} não pode ser negativo.`);
  }

  return result;
}

function positive(
  value: number,
  field: string
): Decimal {
  const result = decimal(value);

  if (!result.isPositive()) {
    throw new Error(`${field} deve ser maior que zero.`);
  }

  return result;
}

// ==========================================
// CONVERSÃO CAMBIAL
// ==========================================

function convertCurrency(
  value: Decimal,
  from: string,
  to: string,
  rates: ExchangeRate[]
): Decimal {

  if (from === to) {
    return value;
  }

  const exchange = rates.find(
    rate =>
      rate.from === from &&
      rate.to === to
  );

  if (!exchange) {
    throw new Error(
      `Taxa cambial não encontrada: ${from}/${to}`
    );
  }

  return value.mul(
    positive(exchange.rate, "Taxa cambial")
  );
}

// ==========================================
// CÁLCULOS INDIVIDUAIS
// ==========================================

function calculateIndividualCost(
  item: CostItem
): Decimal {

  switch (item.costing_type) {

    case "RAW_MATERIAL": {

      const inputWeight = positive(
        item.input_weight_g,
        "Peso de entrada"
      );

      const outputWeight = nonNegative(
        item.output_weight_g,
        "Peso de saída"
      );

      if (outputWeight.gt(inputWeight)) {
        throw new Error(
          "Peso de saída não pode superar o peso de entrada."
        );
      }

      const price = nonNegative(
        item.price_per_kg,
        "Preço por kg"
      );

      return inputWeight
        .div(1000)
        .mul(price);
    }

    case "PROCESS": {

      const processCost = nonNegative(
        item.process_cost,
        "Custo do processo"
      );

      const parts = positive(
        item.parts_per_process,
        "Peças por processo"
      );

      const shares = [
        item.mo_share,
        item.ener_share,
        item.ggf_share,
        item.dep_share
      ];

      const totalShares = shares.reduce(
        (sum, share) =>
          sum.plus(
            nonNegative(share, "Share")
          ),
        new Decimal(0)
      );

      if (!totalShares.eq(100)) {
        throw new Error(
          "A soma dos shares do processo deve ser 100%."
        );
      }

      return processCost.div(parts);
    }

    case "FREIGHT":
      return nonNegative(
        item.unit_cost,
        "Custo de frete"
      );

    case "BOP":
      return nonNegative(
        item.unit_cost,
        "Custo unitário BOP"
      ).mul(
        positive(
          item.quantity,
          "Quantidade BOP"
        )
      );

    case "TAX":
      nonNegative(
        item.tax_rate,
        "Alíquota"
      );

      return nonNegative(
        item.total_value,
        "Valor do imposto"
      );

    case "AMORTIZATION":
      nonNegative(
        item.investment,
        "Investimento"
      );

      positive(
        item.amortization_volume,
        "Volume de amortização"
      );

      return nonNegative(
        item.unit_cost,
        "Custo de amortização"
      );

    case "OTHERS":
      return nonNegative(
        item.unit_cost,
        "Outros custos"
      );

    case "MARKUP":
    case "SGA":
      throw new Error(
        "Custos percentuais exigem cálculo de dependências."
      );

    default: {
      const exhaustive: never = item;
      throw new Error(
        `Tipo de custo não suportado: ${String(exhaustive)}`
      );
    }
  }
}

// ==========================================
// MOTOR PRINCIPAL
// ==========================================

export function calculateQuotation(
  items: CostItem[],
  context: CalculationContext
): CalculationResult {

  if (!context.base_currency.trim()) {
    throw new Error("Moeda-base não informada.");
  }

  const calculated = new Map<string, Decimal>();
  const processing = new Set<string>();

  const itemMap = new Map<string, CostItem>();

  // Identificar componentes
  for (const item of items) {

    if (itemMap.has(item.id)) {
      throw new Error(
        `ID de componente duplicado: ${item.id}`
      );
    }

    itemMap.set(item.id, item);
  }

  // ========================================
  // CÁLCULO RECURSIVO
  // ========================================

  function calculateItem(id: string): Decimal {

    if (calculated.has(id)) {
      return calculated.get(id)!;
    }

    if (processing.has(id)) {
      throw new Error(
        `Dependência circular identificada no custo ${id}`
      );
    }

    const item = itemMap.get(id);

    if (!item) {
      throw new Error(
        `Componente não encontrado: ${id}`
      );
    }

    processing.add(id);

    try {
      let value: Decimal;

      if (
        item.costing_type === "MARKUP" ||
        item.costing_type === "SGA"
      ) {

        const percentage = nonNegative(
          item.percentage,
          "Percentual"
        );

        const uniqueIds = new Set(
          item.base_cost_item_ids
        );

        if (
          uniqueIds.size !==
          item.base_cost_item_ids.length
        ) {
          throw new Error(
            `Base de cálculo duplicada no custo ${id}`
          );
        }

        let base = new Decimal(0);

        for (const baseId of uniqueIds) {
          base = base.plus(
            calculateItem(baseId)
          );
        }

        value = base
          .mul(percentage)
          .div(100);

      } else {

        const originalValue =
          calculateIndividualCost(item);

        value = convertCurrency(
          originalValue,
          item.currency,
          context.base_currency,
          context.exchange_rates
        );
      }

      calculated.set(id, value);

      return value;

    } finally {
      processing.delete(id);
    }
  }

  // ========================================
  // CALCULAR TODOS OS COMPONENTES
  // ========================================

  const results: CalculatedCostItem[] = [];

  let total = new Decimal(0);

  for (const item of items) {

    const convertedValue =
      calculateItem(item.id);

    const isPercentage =
      item.costing_type === "MARKUP" ||
      item.costing_type === "SGA";

    const originalValue = isPercentage
      ? convertedValue
      : calculateIndividualCost(item);

    results.push({
      id: item.id,
      costing_type: item.costing_type,

      original_currency: isPercentage
        ? context.base_currency
        : item.currency,

      original_value: originalValue.toNumber(),

      converted_value: convertedValue.toNumber()
    });

    total = total.plus(convertedValue);
  }

  return {
    currency: context.base_currency,
    items: results,
    total: total.toNumber()
  };
}
