# Arquitetura do Sistema

## 1. Visão geral

O sistema utilizará uma arquitetura modular.

As responsabilidades principais serão:

- Gerenciamento de veículos e peças.
- Gerenciamento de cotações.
- Composição detalhada dos custos.
- Gerenciamento de premissas econômicas.
- Motor de cálculo.
- Fechamento de custos.
- Simulação de cenários.

As regras de negócio deverão ser independentes
dos componentes visuais.

## 2. Entidades principais

### 2.1 PARTS

Responsabilidade:
Armazenar o cadastro das peças.

Campos propostos:

- id
- part_number
- description
- created_at
- updated_at

Relacionamentos:

- Uma peça pode possuir várias cotações.
- Uma peça pode participar de várias BOMs.

### 2.2 QUOTATIONS

Responsabilidade:
Armazenar as cotações associadas às peças.

Campos propostos:

- id
- part_id
- quotation_number
- revision
- quotation_date
- status
- created_at

Relacionamentos:

- Cada cotação pertence a uma peça.
- Cada cotação possui componentes de custo.
- Cada cotação pode possuir premissas econômicas.

Pendente:
Definir regras de revisão, fornecedores e validade.

### 2.3 COST_TYPES

Responsabilidade:
Identificar os tipos de componentes de custo.

Campos propostos:

- id
- cost_id
- name
- category
- calculation_type

Exemplos conhecidos:

| Cost ID | Descrição | Categoria |
|---|---|---|
| 11 | Plástico | MATERIAL |
| 23 | Injeção plástica | PROCESS |
| 72 | Frete nacional | FREIGHT |

Esses registros são exemplos conhecidos,
não um catálogo completo de Cost IDs.

### 2.4 COST_ITEMS

Responsabilidade:
Armazenar os componentes de custo das cotações.

Campos comuns propostos:

- id
- quotation_id
- cost_type_id
- currency
- sequence
- created_at

Cada componente terá atributos específicos
conforme seu tipo de cálculo.

#### MATERIAL

Campos propostos:

- input_weight_g
- output_weight_g
- price_per_kg

#### PROCESS

Campos propostos:

- process_cost
- parts_per_process
- mo_share
- ener_share
- ggf_share
- dep_share

#### FREIGHT

Campos propostos:

- origin
- destination
- unit_cost

A implementação física dos atributos específicos
ainda será definida.

Não criar uma entidade PROCESS_SHARES.

Os quatro shares são campos do custo tipo PROCESS.

### 2.5 ASSUMPTIONS

Responsabilidade:
Manter o catálogo das premissas econômicas.

Campos propostos:

- id
- code
- name
- unit
- assumption_type

Exemplos:

- FX_USD
- FX_JPY
- MO
- ENER
- GGF
- DEP

O catálogo poderá ser expandido posteriormente.

### 2.6 QUOTATION_ASSUMPTIONS

Responsabilidade:
Registrar as premissas utilizadas em cada cotação.

Campos propostos:

- id
- quotation_id
- assumption_id
- value

Relacionamentos:

- Cada registro pertence a uma cotação.
- Cada registro referencia uma premissa cadastrada.

Regra:

Uma cotação não deve possuir dois valores
simultaneamente ativos para a mesma premissa.

### 2.7 VEHICLES

Responsabilidade:
Cadastrar veículos.

Campos propostos:

- id
- model
- version
- project
- created_at

### 2.8 BOM

Responsabilidade:
Relacionar veículos e peças.

Campos propostos:

- id
- vehicle_id
- part_id
- quantity

Pendente:

Definir revisão, vigência e configuração da BOM.

### 2.9 CLOSINGS

Responsabilidade:
Registrar fechamentos de custo.

Campos propostos:

- id
- vehicle_id
- name
- reference_date
- status
- target_currency
- created_at

Cada fechamento deverá utilizar um conjunto
identificável de peças, quantidades e cotações.

Pendente:

Definir a estrutura que preservará a seleção
de cotações e a versão da BOM utilizada.

### 2.10 CLOSING_ASSUMPTIONS

Responsabilidade:
Registrar premissas específicas dos fechamentos.

Campos propostos:

- id
- closing_id
- assumption_id
- value

Regra:

As premissas de fechamento têm prioridade
sobre as premissas individuais das cotações.

## 3. Relacionamentos

Relacionamentos conceituais:

PARTS 1:N QUOTATIONS

QUOTATIONS 1:N COST_ITEMS

COST_TYPES 1:N COST_ITEMS

QUOTATIONS 1:N QUOTATION_ASSUMPTIONS

ASSUMPTIONS 1:N QUOTATION_ASSUMPTIONS

VEHICLES 1:N BOM

PARTS 1:N BOM

VEHICLES 1:N CLOSINGS

CLOSINGS 1:N CLOSING_ASSUMPTIONS

ASSUMPTIONS 1:N CLOSING_ASSUMPTIONS

A seleção de cotações utilizadas em cada
fechamento ainda precisa ser modelada.

## 4. Hierarquia de premissas

Prioridade:

1. Premissa definida no fechamento.
2. Premissa definida na cotação.

Se o fechamento definir uma premissa,
seu valor substituirá o valor da cotação
durante o cálculo daquele fechamento.

Os valores originais não serão modificados.

O tratamento de premissas ausentes
ainda precisa ser definido.

## 5. Motor de cálculo

O motor de cálculo deverá:

1. Receber os componentes de custo.
2. Identificar o tipo de cada componente.
3. Resolver as premissas efetivas.
4. Calcular o custo na moeda de origem.
5. Converter para a moeda de fechamento.
6. Somar os componentes por peça.
7. Multiplicar pelas quantidades da BOM.
8. Consolidar o custo do veículo.

O motor não deverá depender diretamente
dos componentes React.

## 6. Simulações

As simulações deverão utilizar:

- Uma referência de fechamento.
- Um conjunto de premissas alternativas.
- O mesmo motor de cálculo.

As alterações de simulação não poderão
modificar permanentemente as cotações.

A persistência e a estrutura de cenários
ainda serão definidas.

## 7. Decisões arquiteturais aprovadas

ADR-001:
Manter ASSUMPTIONS e QUOTATION_ASSUMPTIONS
como entidades separadas.

ADR-002:
Manter CLOSING_ASSUMPTIONS separada
de QUOTATION_ASSUMPTIONS.

ADR-003:
Eliminar PROCESS_SHARES.

ADR-004:
Armazenar MO, ENER, GGF e DEP
diretamente no custo tipo PROCESS.

ADR-005:
Utilizar premissas de fechamento
para substituir premissas de cotação
durante o cálculo.

ADR-006:
Preservar os dados originais das cotações.

## 8. Decisões pendentes

- Modelo físico de COST_ITEMS.
- Catálogo completo de Cost IDs.
- Versionamento das cotações.
- Versionamento das BOMs.
- Seleção de cotações por fechamento.
- Estrutura de cenários.
- Estratégia de persistência.
- Regras de arredondamento.
- Tratamento de premissas ausentes.
