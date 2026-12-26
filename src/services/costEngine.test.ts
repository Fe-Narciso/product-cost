import { describe, it, expect } from "vitest";

import { calculateQuotation } from "./costEngine";

import type { CostItem } from "../models/CostItem";

describe("Cost Engine", () => {

  it("calcula BOP com conversão cambial", () => {

    const items: CostItem[] = [
      {
        id: "1",
        quotation_id: "Q1",
        quotation_component_id: "QC1",
        cost_type_id: "BOP1",

        costing_type: "BOP",

        unit_cost: 0.15,
        quantity: 4,

        currency: "USD",
        sequence: 1,

        created_at: "",
        updated_at: ""
      }
    ];

    const result = calculateQuotation(
      items,
      {
        base_currency: "BRL",

        exchange_rates: [
          {
            from: "USD",
            to: "BRL",
            rate: 5.30
          }
        ]
      }
    );

    expect(result.total).toBeCloseTo(3.18);
  });

  it("calcula SGA e MARKUP com dependências", () => {

    const common = {
      quotation_id: "Q1",
      quotation_component_id: "QC1",
      currency: "BRL",
      created_at: "",
      updated_at: ""
    };

    const items: CostItem[] = [

      {
        ...common,

        id: "M1",
        cost_type_id: "RM1",
        costing_type: "RAW_MATERIAL",

        input_weight_g: 1000,
        output_weight_g: 900,
        price_per_kg: 100,

        sequence: 1
      },

      {
        ...common,

        id: "MK1",
        cost_type_id: "MK",
        costing_type: "MARKUP",

        percentage: 10,
        base_cost_item_ids: ["M1", "S1"],

        sequence: 2
      },

      {
        ...common,

        id: "S1",
        cost_type_id: "SGA",
        costing_type: "SGA",

        percentage: 5,
        base_cost_item_ids: ["M1"],

        sequence: 3
      }
    ];

    const result = calculateQuotation(
      items,
      {
        base_currency: "BRL",
        exchange_rates: []
      }
    );

    expect(result.total).toBeCloseTo(115.50);
  });

  it("bloqueia dependências circulares", () => {

    const common = {
      quotation_id: "Q1",
      quotation_component_id: "QC1",
      currency: "BRL",
      created_at: "",
      updated_at: ""
    };

    const items: CostItem[] = [

      {
        ...common,

        id: "MK1",
        cost_type_id: "MK",
        costing_type: "MARKUP",

        percentage: 10,
        base_cost_item_ids: ["SGA1"],

        sequence: 1
      },

      {
        ...common,

        id: "SGA1",
        cost_type_id: "SGA",
        costing_type: "SGA",

        percentage: 5,
        base_cost_item_ids: ["MK1"],

        sequence: 2
      }
    ];

    expect(() =>
      calculateQuotation(
        items,
        {
          base_currency: "BRL",
          exchange_rates: []
        }
      )
    ).toThrow(/circular/);
  });

});
