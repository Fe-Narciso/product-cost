import type { Part } from "../models/Part";

const STORAGE_KEY = "product_cost_parts";

export type PartInput = Omit<
  Part,
  "id" | "created_at" | "updated_at"
>;

function normalize(value: string): string {
  return value.trim().toUpperCase();
}

function validatePart(
  data: PartInput,
  existingId?: string
): void {
  if (!data.slim.trim()) {
    throw new Error("SLIM é obrigatório.");
  }

  if (!data.part_number.trim()) {
    throw new Error("Número da peça é obrigatório.");
  }

  if (!data.part_name.trim()) {
    throw new Error("Nome da peça é obrigatório.");
  }

  if (
    !Number.isInteger(data.ver) ||
    data.ver < 0
  ) {
    throw new Error(
      "Versão deve ser um número inteiro não negativo."
    );
  }

  if (typeof data.active !== "boolean") {
    throw new Error("Status ativo inválido.");
  }

  // Unicidade provisória:
  // SLIM + número + cor + versão.
  const duplicate = getParts().find(
    (part) =>
      part.id !== existingId &&
      normalize(part.slim) === normalize(data.slim) &&
      normalize(part.part_number) ===
        normalize(data.part_number) &&
      normalize(part.color_code) ===
        normalize(data.color_code) &&
      part.ver === data.ver
  );

  if (duplicate) {
    throw new Error(
      "Já existe uma peça com essa combinação de SLIM, número, cor e versão."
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
