import type { Color } from "../models/Color";

const KEY = "product_cost_colors";

export type ColorInput = Omit<Color, "id">;

function read(): Color[] {
  const raw = localStorage.getItem(KEY);

  if (!raw) return [];

  try {
    const value: unknown = JSON.parse(raw);

    if (!Array.isArray(value)) {
      throw new Error("Formato inválido.");
    }

    return value as Color[];
  } catch {
    throw new Error(
      "Dados do catálogo de cores inválidos."
    );
  }
}

function write(colors: Color[]): void {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify(colors)
    );
  } catch {
    throw new Error(
      "Não foi possível salvar o catálogo de cores."
    );
  }
}

export function getColors(): Color[] {
  return read().sort((a, b) =>
    a.color_code.localeCompare(
      b.color_code,
      undefined,
      { numeric: true }
    )
  );
}

function validate(
  input: ColorInput,
  existingId?: string
): void {
  if (!input.color_code.trim()) {
    throw new Error(
      "O código da cor é obrigatório."
    );
  }

  if (!input.color_name.trim()) {
    throw new Error(
      "O nome da cor é obrigatório."
    );
  }

  const duplicate = read().some(
    color =>
      color.id !== existingId &&
      color.color_code.trim().toUpperCase() ===
        input.color_code.trim().toUpperCase()
  );

  if (duplicate) {
    throw new Error(
      "Já existe uma cor cadastrada com este código."
    );
  }
}

export function createColor(
  input: ColorInput
): Color {
  validate(input);

  const color: Color = {
    id: crypto.randomUUID(),
    color_code: input.color_code.trim().toUpperCase(),
    color_name: input.color_name.trim(),
    active: input.active
  };

  write([...read(), color]);

  return color;
}

export function updateColor(
  id: string,
  input: ColorInput
): Color {
  const colors = read();

  const index = colors.findIndex(
    color => color.id === id
  );

  if (index < 0) {
    throw new Error("Cor não encontrada.");
  }

  validate(input, id);

  const updated: Color = {
    id,
    color_code: input.color_code.trim().toUpperCase(),
    color_name: input.color_name.trim(),
    active: input.active
  };

  colors[index] = updated;

  write(colors);

  return updated;
}

export function toggleColorActive(
  id: string
): Color {
  const colors = read();

  const index = colors.findIndex(
    color => color.id === id
  );

  if (index < 0) {
    throw new Error("Cor não encontrada.");
  }

  const updated: Color = {
    ...colors[index],
    active: !colors[index].active
  };

  colors[index] = updated;

  write(colors);

  return updated;
}
