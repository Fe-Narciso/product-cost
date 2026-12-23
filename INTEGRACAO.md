# Integração no Product Cost

1. Copie os arquivos `src/models/BomItem.ts`, `src/repositories/carRepository.ts`, `src/repositories/bomRepository.ts` e `src/pages/VehiclesPage.tsx` para os caminhos correspondentes. Preserve `src/models/Cars.ts` existente.
2. Em `src/App.tsx`, adicione no início: `import VehiclesPage from "./pages/VehiclesPage";`
3. Na cadeia de renderização, antes de `activeModule === "parts"`, acrescente: `activeModule === "vehicles" ? (<VehiclesPage />) :`.
4. Opcional: altere o status do módulo `vehicles` para `available`.
5. Execute `npm run build` e `npm test` no repositório completo.

## Persistência

Veículos: `product_cost_vehicles`. BOM: `product_cost_bom`. Os registros existentes de peças (`product_cost_parts`) e componentes de custo (`product_cost_items`) não são alterados.

## Limitações deliberadas

- A tela permite cadastro manual e árvore, mas não faz importação em massa, vinculação automática ao catálogo PARTS nem cobertura de cotações.
- TREE é digitado pelo usuário e não é recalculado ao mudar de pai. Verifique sua coerência antes de salvar.
- A chave de ocorrência validada nesta versão é `vehicle_id + sec + item_sfx + tree`; versionamento de BOM e tratamento de revisões ainda pendentes.
- Antes de produção, criar backup/exportação JSON e persistência em banco de dados.

# Atualização: seleção automática de PARTS na BOM

Substitua os arquivos `src/pages/VehiclesPage.tsx` e `src/repositories/bomRepository.ts` pelos arquivos deste pacote.

- O formulário apresenta uma lista das peças existentes em `product_cost_parts`.
- `PART_ID` recebe o `id` interno da peça selecionada, sem digitação manual.
- Número, nome e SLIM são copiados da peça selecionada.
- `SOURCE_ID` é montado provisoriamente como `SEC|ITEM_SFX|TREE`. **Esse formato é uma convenção temporária da interface, não o contrato confirmado do sistema de origem.**
- Nenhum registro antigo é migrado ou alterado automaticamente.
- O repositório agora exige uma peça cadastrada ao criar ou editar uma ocorrência. Para registros anteriores sem vínculo, será necessário vinculá-los ao editar.
- A lista de peças é carregada ao abrir o módulo; reabra o módulo após cadastrar novas peças.

Verifique `npm run build` no projeto completo após substituir os arquivos.
