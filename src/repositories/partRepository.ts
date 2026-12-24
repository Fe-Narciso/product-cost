import type { Part } from "../models/Part";
import { getColors } from "./colorRepository";

const STORAGE_KEY = "product_cost_parts";

export type PartInput = Omit<
  Part,
  "id" | "created_at" | "updated_at"
>;

export type PartImportRecord = Pick<
  PartInput,
  "slim" | "part_number" | "part_name" | "color_code" | "ver" | "active"
>;

export type ImportMode = "skip" | "update";

export interface ImportResult {
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
}

function normalize(value: string): string {
  return value.trim().toUpperCase();
}

function partKey(partNumber: string, colorCode: string): string {
  return `${normalize(partNumber)}|${normalize(colorCode)}`;
}

function validateColor(
  colorCode: string,
  previousColorCode?: string
): void {
  const code = normalize(colorCode);

  // Mantém a possibilidade de peças sem cor.
  if (!code) return;

  const colors = getColors();

  const color = colors.find(
    item => normalize(item.color_code) === code
  );

  // Permite manter uma cor antiga, mesmo desativada.
  if (
    previousColorCode !== undefined &&
    normalize(previousColorCode) === code
  ) {
    return;
  }

  if (!color) {
    throw new Error(
      `A cor ${code} não está cadastrada no catálogo COLORS.`
    );
  }

  if (!color.active) {
    throw new Error(
      `A cor ${code} está desativada no catálogo COLORS.`
    );
  }
}

function validateFields(data: PartImportRecord): void {
  if (!data.slim.trim()) {
    throw new Error("SLIM é obrigatório.");
  }

  if (!data.part_number.trim()) {
    throw new Error("Número da peça é obrigatório.");
  }

  if (!data.part_name.trim()) {
    throw new Error("Nome da peça é obrigatório.");
  }

  // Versões decimais são permitidas.
  if (
    !Number.isFinite(data.ver) ||
    data.ver < 0
  ) {
    throw new Error(
      "Versão deve ser um número válido e não negativo."
    );
  }

  if (typeof data.active !== "boolean") {
    throw new Error("Status ativo inválido.");
  }
}

function validatePart(
  data: PartInput,
  existingId?: string
): void {
  validateFields(data);

  const existing = existingId
    ? getParts().find(part => part.id === existingId)
    : undefined;

  validateColor(
    data.color_code,
    existing?.color_code
  );

  const duplicate = getParts().find(
    part =>
      part.id !== existingId &&
      normalize(part.part_number) ===
        normalize(data.part_number) &&
      normalize(part.color_code) ===
        normalize(data.color_code)
  );

  if (duplicate) {
    throw new Error(
      "Já existe uma peça com esse número e código de cor."
    );
  }
}

function saveParts(parts: Part[]): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(parts)
    );
  } catch {
    throw new Error(
      "Não foi possível salvar as peças no navegador."
    );
  }
}

export function getParts(): Part[] {
  const stored = localStorage.getItem(STORAGE_KEY);

  if (!stored) {
    return [];
  }

  try {
    const data: unknown = JSON.parse(stored);

    if (!Array.isArray(data)) {
      throw new Error("Formato inválido.");
    }

    return data as Part[];
  } catch {
    throw new Error(
      "Os dados de peças armazenados estão inválidos."
    );
  }
}

export function createPart(data: PartInput): Part {
  validatePart(data);

  const now = new Date().toISOString();

  const newPart: Part = {
    ...data,
    slim: normalize(data.slim),
    part_number: normalize(data.part_number),
    part_name: data.part_name.trim(),
    color_code: normalize(data.color_code),

    id: crypto.randomUUID(),

    created_at: now,
    updated_at: now
  };

  saveParts([...getParts(), newPart]);

  return newPart;
}

export function updatePart(
  id: string,
  data: PartInput
): Part {
  const parts = getParts();

  const index = parts.findIndex(
    (part) => part.id === id
  );

  if (index === -1) {
    throw new Error("Peça não encontrada.");
  }

  validatePart(data, id);

  const updated: Part = {
    ...parts[index],
    ...data,

    slim: normalize(data.slim),
    part_number: normalize(data.part_number),
    part_name: data.part_name.trim(),
    color_code: normalize(data.color_code),

    updated_at: new Date().toISOString()
  };

  parts[index] = updated;

  saveParts(parts);

  return updated;
}

export function togglePartActive(id: string): Part {
  const parts = getParts();

  const part = parts.find(
    (item) => item.id === id
  );

  if (!part) {
    throw new Error("Peça não encontrada.");
  }

  const updated: Part = {
    ...part,
    active: !part.active,
    updated_at: new Date().toISOString()
  };

  saveParts(
    parts.map((item) =>
      item.id === id ? updated : item
    )
  );

  return updated;
}

/**
 * Importação em lote. Tudo ou nada: se qualquer registro for inválido,
 * nada é gravado. A gravação ocorre uma única vez no final.
 *
 * - Peça nova (PART_NUMBER + COLOR_CODE inexistente): criada.
 * - Peça existente em modo "skip": ignorada.
 * - Peça existente em modo "update": atualiza SLIM, nome, versão e status,
 *   preservando o id (vínculos da BOM continuam válidos).
 */
export function importParts(
  records: PartImportRecord[],
  mode: ImportMode
): ImportResult {
  const parts = getParts();
  const indexByKey = new Map<string, number>();

  parts.forEach((part, index) => {
    indexByKey.set(partKey(part.part_number, part.color_code), index);
  });

  const seen = new Set<string>();
  const result: ImportResult = {
    created: 0,
    updated: 0,
    unchanged: 0,
    skipped: 0
  };
  const now = new Date().toISOString();

  records.forEach((record, position) => {
    try {
      validateFields(record);
    } catch (error) {
      throw new Error(
        `Registro ${position + 1}: ${
          error instanceof Error ? error.message : "dados inválidos."
        }`
      );
    }

    const key = partKey(record.part_number, record.color_code);

    if (seen.has(key)) {
      throw new Error(
        `Registro ${position + 1}: número e código de cor repetidos no lote.`
      );
    }
    seen.add(key);

    const normalized = {
      slim: normalize(record.slim),
      part_number: normalize(record.part_number),
      part_name: record.part_name.trim(),
      color_code: normalize(record.color_code),
      ver: record.ver,
      active: record.active
    };

    const existingIndex = indexByKey.get(key);
    if (existingIndex === undefined) {
  validateColor(normalized.color_code);
}

    if (existingIndex === undefined) {
      parts.push({
        ...normalized,
        id: crypto.randomUUID(),
        created_at: now,
        updated_at: now
      } as Part);
      result.created += 1;
      return;
    }

    if (mode === "skip") {
      result.skipped += 1;
      return;
    }

    const current = parts[existingIndex];
    const changed =
      current.slim !== normalized.slim ||
      current.part_name !== normalized.part_name ||
      current.ver !== normalized.ver ||
      current.active !== normalized.active;

    if (!changed) {
      result.unchanged += 1;
      return;
    }

    parts[existingIndex] = {
      ...current,
      slim: normalized.slim,
      part_name: normalized.part_name,
      ver: normalized.ver,
      active: normalized.active,
      updated_at: now
    };
    result.updated += 1;
  });

  if (result.created > 0 || result.updated > 0) {
    saveParts(parts);
  }

  return result;
}
