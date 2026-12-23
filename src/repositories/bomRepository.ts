import type { BomItem } from "../models/BomItem";
import { getVehicles } from "./carRepository";
import { getParts } from "./partRepository";

const KEY = "product_cost_bom";

export type BomInput = Omit<BomItem, "id">;

export type BomDiagnostic = {
  id: string;
  tree: string;
  issue: string;
  suggestedParentId: string | null;
};

function read(): BomItem[] {
  const raw = localStorage.getItem(KEY);

  if (!raw) return [];

  try {
    const value: unknown = JSON.parse(raw);

    if (!Array.isArray(value)) {
      throw new Error();
    }

    return value as BomItem[];
  } catch {
    throw new Error("Dados da BOM inválidos no navegador.");
  }
}

function write(items: BomItem[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    throw new Error("Não foi possível salvar a BOM no navegador.");
  }
}

export function getBomItems(vehicleId?: string): BomItem[] {
  const items = read();

  return vehicleId
    ? items.filter(x => x.vehicle_id === vehicleId)
    : items;
}

function sourceId(
  sec: string,
  itemSfx: string,
  tree: string
): string {
  return [sec, itemSfx, tree]
    .map(value => value.trim())
    .join("|");
}

function normalizeTree(value: string): string {
  return value
    .split(";")
    .map(x => x.trim())
    .join(";");
}

function getParentTree(tree: string): string | null {
  const parts = normalizeTree(tree).split(";");

  if (parts.length <= 1) return null;

  return parts.slice(0, -1).join(";");
}

function same(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}

function findParent(
  items: BomItem[],
  vehicleId: string,
  parentId: string | null
): BomItem | null {
  if (!parentId) return null;

  const parent = items.find(
    x => x.id === parentId && x.vehicle_id === vehicleId
  );

  if (!parent) {
    throw new Error("Pai não encontrado no mesmo veículo.");
  }

  return parent;
}

function ensureNoCycle(
  items: BomItem[],
  id: string,
  parentId: string | null
): void {
  let cursor = parentId;
  const visited = new Set<string>();

  while (cursor) {
    if (cursor === id || visited.has(cursor)) {
      throw new Error("Hierarquia circular inválida.");
    }

    visited.add(cursor);

    const parent = items.find(x => x.id === cursor);

    if (!parent) {
      throw new Error("Referência de pai inexistente.");
    }

    cursor = parent.parent_id;
  }
}

function normalizeInput(
  input: BomInput,
  items: BomItem[]
): BomInput {
  const parent = findParent(
    items,
    input.vehicle_id,
    input.parent_id
  );

  const part = getParts().find(p => p.id === input.part_id);

  if (!part) {
    throw new Error("Selecione uma peça cadastrada em PARTS.");
  }

  const slim = part.slim?.trim() ?? "";

  if (!slim) {
    throw new Error(
      "A peça precisa possuir SLIM cadastrado em PARTS."
    );
  }

  // TREE sempre automática:
  // Raiz = SLIM
  // Filho = TREE do pai + ";" + SLIM
  const tree = parent
    ? `${normalizeTree(parent.tree)};${slim}`
    : slim;

  // SEC e ITEM_SFX herdados apenas para filhos.
  const sec = parent
    ? parent.sec.trim()
    : input.sec.trim();

  const itemSfx = parent
    ? parent.item_sfx.trim()
    : input.item_sfx.trim();

  // L1_PART_NUMBER sempre automático:
  // Raiz = PART_NUMBER
  // Filho = L1_PART_NUMBER do pai
  const l1PartNumber = parent
    ? parent.l1_part_number
    : part.part_number;

  return {
    ...input,

    parent_id: parent?.id ?? null,
    level: parent ? parent.level + 1 : 1,

    tree,
    sec,
    item_sfx: itemSfx,

    source_id: sourceId(sec, itemSfx, tree),

    part_number: part.part_number,
    part_name: part.part_name,
    slim,

    l1_part_number: l1PartNumber,

    basic_part_number:
      input.basic_part_number || part.part_number
  };
}

function validate(
  input: BomInput,
  items: BomItem[],
  existingId?: string
): void {
  if (!getVehicles().some(v => v.id === input.vehicle_id)) {
    throw new Error("Veículo inexistente.");
  }

  if (
    !input.tree.trim() ||
    !input.part_number.trim() ||
    !input.part_name.trim()
  ) {
    throw new Error(
      "TREE, número e nome da peça são obrigatórios."
    );
  }

  if (!Number.isInteger(input.level) || input.level < 1) {
    throw new Error("Nível deve ser inteiro positivo.");
  }

  if (
    !Number.isFinite(input.quantity) ||
    input.quantity <= 0
  ) {
    throw new Error(
      "Quantidade aplicada deve ser maior que zero."
    );
  }

  if (
    input.share !== null &&
    (
      !Number.isFinite(input.share) ||
      input.share < 0 ||
      input.share > 100
    )
  ) {
    throw new Error("SHARE deve estar entre 0 e 100.");
  }

  if (
    input.weight_kg !== null &&
    (
      !Number.isFinite(input.weight_kg) ||
      input.weight_kg < 0
    )
  ) {
    throw new Error("Peso inválido.");
  }

  if (
    input.begin_date &&
    input.end_date &&
    input.end_date < input.begin_date
  ) {
    throw new Error("Vigência final anterior à inicial.");
  }

  const part = getParts().find(p => p.id === input.part_id);

  if (!part) {
    throw new Error(
      "Selecione uma peça cadastrada em PARTS."
    );
  }

  if (
    part.part_number !== input.part_number ||
    part.part_name !== input.part_name
  ) {
    throw new Error(
      "Os dados da peça não correspondem ao cadastro PARTS."
    );
  }

  if (input.slim !== (part.slim?.trim() ?? "")) {
    throw new Error(
      "SLIM deve corresponder ao cadastro PARTS."
    );
  }

  const expectedSource = sourceId(
    input.sec,
    input.item_sfx,
    input.tree
  );

  if (input.source_id !== expectedSource) {
    throw new Error(
      "SOURCE_ID deve ser gerado automaticamente."
    );
  }

  const duplicate = items.some(x =>
    x.id !== existingId &&
    x.vehicle_id === input.vehicle_id &&
    same(x.tree, input.tree) &&
    same(x.sec, input.sec) &&
    same(x.item_sfx, input.item_sfx)
  );

  if (duplicate) {
    throw new Error(
      "Já existe ocorrência com SEC + ITEM_SFX + TREE neste veículo."
    );
  }

  if (input.parent_id) {
    const parent = findParent(
      items,
      input.vehicle_id,
      input.parent_id
    );

    if (!parent) {
      throw new Error("Pai não encontrado.");
    }

    if (parent.id === existingId) {
      throw new Error(
        "Uma ocorrência não pode ser seu próprio pai."
      );
    }

    if (input.level !== parent.level + 1) {
      throw new Error(
        "Nível deve ser o nível do pai + 1."
      );
    }

    const expectedTree =
      `${normalizeTree(parent.tree)};${input.slim.trim()}`;

    if (!same(input.tree, expectedTree)) {
      throw new Error(
        "TREE incompatível com a hierarquia."
      );
    }

    if (
      input.sec !== parent.sec ||
      input.item_sfx !== parent.item_sfx
    ) {
      throw new Error(
        "SEC e ITEM_SFX devem ser herdados do pai."
      );
    }

    if (input.l1_part_number !== parent.l1_part_number) {
      throw new Error(
        "L1_PART_NUMBER deve ser herdado do pai."
      );
    }

    if (existingId) {
      ensureNoCycle(
        items,
        existingId,
        input.parent_id
      );
    }
  } else {
    if (input.level !== 1) {
      throw new Error(
        "Ocorrências sem pai devem ter nível 1."
      );
    }

    if (input.tree !== input.slim) {
      throw new Error(
        "TREE da raiz deve ser igual ao SLIM."
      );
    }

    if (input.l1_part_number !== input.part_number) {
      throw new Error(
        "L1_PART_NUMBER da raiz deve ser igual ao PART_NUMBER."
      );
    }
  }
}

function rebuildDescendants(
  items: BomItem[],
  parentId: string,
  visited = new Set<string>()
): void {
  if (visited.has(parentId)) {
    throw new Error("Hierarquia circular encontrada.");
  }

  visited.add(parentId);

  const parent = items.find(x => x.id === parentId);

  if (!parent) {
    throw new Error("Pai inexistente.");
  }

  const children = items.filter(
    x => x.parent_id === parentId
  );

  for (const child of children) {
    if (child.vehicle_id !== parent.vehicle_id) {
      throw new Error(
        "Filho vinculado a veículo diferente do pai."
      );
    }

    if (!child.slim.trim()) {
      throw new Error(
        `SLIM não informado para a ocorrência ${child.id}.`
      );
    }

    const tree =
      `${parent.tree};${child.slim.trim()}`;

    const updated: BomItem = {
      ...child,

      level: parent.level + 1,
      tree,

      sec: parent.sec,
      item_sfx: parent.item_sfx,

      l1_part_number: parent.l1_part_number,

      source_id: sourceId(
        parent.sec,
        parent.item_sfx,
        tree
      )
    };

    const index = items.findIndex(
      x => x.id === child.id
    );

    items[index] = updated;

    rebuildDescendants(
      items,
      child.id,
      visited
    );
  }

  visited.delete(parentId);
}

function validateUnique(items: BomItem[]): void {
  const keys = new Set<string>();

  for (const item of items) {
    const key = JSON.stringify([
      item.vehicle_id.trim().toUpperCase(),
      item.sec.trim().toUpperCase(),
      item.item_sfx.trim().toUpperCase(),
      item.tree.trim().toUpperCase()
    ]);

    if (keys.has(key)) {
      throw new Error(
        `Hierarquia duplicada: ${item.tree}`
      );
    }

    keys.add(key);
  }
}

export function createBomItem(
  input: BomInput
): BomItem {
  const items = read();

  const normalized = normalizeInput(
    input,
    items
  );

  validate(normalized, items);

  const item: BomItem = {
    ...normalized,
    id: crypto.randomUUID()
  };

  const updated = [...items, item];

  validateUnique(updated);
  write(updated);

  return item;
}

export function updateBomItem(
  id: string,
  input: BomInput
): BomItem {
  const items = read();

  const index = items.findIndex(
    x => x.id === id
  );

  if (index < 0) {
    throw new Error(
      "Ocorrência não encontrada."
    );
  }

  const original = items[index];

  if (original.vehicle_id !== input.vehicle_id) {
    throw new Error(
      "Não é possível alterar o veículo de uma ocorrência existente."
    );
  }

  ensureNoCycle(
    items,
    id,
    input.parent_id
  );

  const normalized = normalizeInput(
    input,
    items
  );

  validate(
    normalized,
    items,
    id
  );

  const updatedItem: BomItem = {
    ...normalized,
    id
  };

  items[index] = updatedItem;

  // Atualiza TREE, SEC, ITEM_SFX, LEVEL,
  // L1_PART_NUMBER e SOURCE_ID dos descendentes.
  rebuildDescendants(items, id);

  validateUnique(items);

  // Uma única gravação após todas as validações.
  write(items);

  return updatedItem;
}

export function deleteBomItem(id: string): void {
  const items = read();

  if (!items.some(x => x.id === id)) {
    throw new Error(
      "Ocorrência não encontrada."
    );
  }

  if (items.some(x => x.parent_id === id)) {
    throw new Error(
      "Exclua primeiro as ocorrências filhas."
    );
  }

  write(items.filter(x => x.id !== id));
}

export function diagnoseBomHierarchy(
  vehicleId: string
): BomDiagnostic[] {
  const items = read().filter(
    x => x.vehicle_id === vehicleId
  );

  const diagnostics: BomDiagnostic[] = [];

  for (const item of items) {
    const parentTree = getParentTree(item.tree);

    const candidates = parentTree
      ? items.filter(x =>
          x.id !== item.id &&
          same(x.tree, parentTree) &&
          same(x.sec, item.sec) &&
          same(x.item_sfx, item.item_sfx)
        )
      : [];

    const actualParent = item.parent_id
      ? items.find(x => x.id === item.parent_id)
      : null;

    if (!parentTree) {
      if (item.parent_id !== null || item.level !== 1) {
        diagnostics.push({
          id: item.id,
          tree: item.tree,
          issue: "Ocorrência raiz com vínculo ou nível incorreto.",
          suggestedParentId: null
        });
      }

      if (!same(item.tree, item.slim)) {
        diagnostics.push({
          id: item.id,
          tree: item.tree,
          issue: "TREE da raiz diferente do SLIM.",
          suggestedParentId: null
        });
      }

      if (item.l1_part_number !== item.part_number) {
        diagnostics.push({
          id: item.id,
          tree: item.tree,
          issue: "L1_PART_NUMBER da raiz diferente do PART_NUMBER.",
          suggestedParentId: null
        });
      }

      continue;
    }

    if (candidates.length !== 1) {
      diagnostics.push({
        id: item.id,
        tree: item.tree,
        issue: candidates.length === 0
          ? "Pai não identificado pela TREE."
          : "Mais de um pai possível para esta TREE.",
        suggestedParentId: null
      });

      continue;
    }

    const expectedParent = candidates[0];

    if (
      actualParent?.id !== expectedParent.id ||
      item.level !== expectedParent.level + 1
    ) {
      diagnostics.push({
        id: item.id,
        tree: item.tree,
        issue: "PARENT_ID ou LEVEL incompatível com TREE.",
        suggestedParentId: expectedParent.id
      });
    }

    if (item.l1_part_number !== expectedParent.l1_part_number) {
      diagnostics.push({
        id: item.id,
        tree: item.tree,
        issue: "L1_PART_NUMBER diferente do valor herdado do pai.",
        suggestedParentId: expectedParent.id
      });
    }
  }

  return diagnostics;
}
