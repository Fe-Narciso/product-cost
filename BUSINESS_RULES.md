# Regras de Negócio

## 1. Princípios gerais

O custo de uma peça é composto pela soma
de seus componentes de custo.

Cada componente possui:

- Identificação
- Tipo de custo
- Moeda
- Parâmetros específicos
- Regra de cálculo

O custo total de um veículo corresponde
à soma dos custos das peças multiplicados
pelas quantidades utilizadas.

## 2. Matéria-prima

Exemplo:

Cost ID: 11
Material: Plástico

Peso de entrada: 300 g
Peso de saída: 280 g
Preço: 1 USD/kg

### Fórmula

Input Weight KG = Input Weight G / 1000

Material Cost =
Input Weight KG * Price Per KG

### Resultado

Input Weight KG = 0.300

Material Cost = 0.300 USD

### Regras

BR-001:
O custo da matéria-prima será calculado
utilizando o peso de entrada.

BR-002:
O peso de saída deverá ser armazenado.

BR-003:
O preço por quilograma deverá possuir
uma moeda identificada.

BR-004:
O peso de entrada deve ser maior que zero.

BR-005:
O peso de saída não pode ser negativo
nem superior ao peso de entrada,
salvo regra específica aprovada posteriormente.

## 3. Processo

Exemplo:

Cost ID: 23
Processo: Injeção plástica

Custo por processo: 2 BRL
Peças por processo: 2

Shares:

MO = 20%
ENER = 50%
GGF = 10%
DEP = 20%

### Fórmula

Unit Process Cost =
Process Cost / Parts Per Process

### Resultado

Unit Process Cost = 1.00 BRL

### Composição

MO Cost = Unit Process Cost * MO Share

ENER Cost = Unit Process Cost * ENER Share

GGF Cost = Unit Process Cost * GGF Share

DEP Cost = Unit Process Cost * DEP Share

### Resultado

MO = 0.20 BRL
ENER = 0.50 BRL
GGF = 0.10 BRL
DEP = 0.20 BRL

Total = 1.00 BRL

### Regras

BR-006:
Todo processo possui quatro shares:

- MO
- ENER
- GGF
- DEP

BR-007:
Os shares serão armazenados diretamente
no componente de custo PROCESS.

BR-008:
A soma dos shares deverá ser 100%.

BR-009:
A quantidade de peças por processo
deverá ser maior que zero.

BR-010:
Os shares serão utilizados para calcular
o impacto de alterações econômicas
sobre o custo do processo.

## 4. Simulação de processo

Cada share poderá receber um fator de variação.

### Fórmula

Simulated Process Cost =
Unit Process Cost *
(
MO Share * MO Factor +
ENER Share * ENER Factor +
GGF Share * GGF Factor +
DEP Share * DEP Factor
)

### Exemplo

MO Factor = 1.05
ENER Factor = 1.10
GGF Factor = 1.00
DEP Factor = 1.00

Resultado:

MO = 0.20 * 1.05 = 0.21

ENER = 0.50 * 1.10 = 0.55

GGF = 0.10

DEP = 0.20

Simulated Process Cost = 1.06 BRL

Observação:

Os fatores representam multiplicadores.

Exemplo:

1.05 = aumento de 5%.

Não confundir multiplicadores com
variações percentuais informadas pelo usuário.

## 5. Frete

Exemplo:

Cost ID: 72
Tipo: Nacional
Destino: Itirapina-SP

Unit Freight Cost = 0.40 BRL

### Regra

BR-011:
O frete unitário deverá ser incorporado
ao custo da peça.

A definição de outras modalidades de frete
será realizada posteriormente.

## 6. Conversão cambial

Cada componente poderá possuir
uma moeda diferente.

A conversão deverá utilizar as premissas
efetivas do contexto de cálculo.

### Fórmula

Converted Cost =
Original Cost * Exchange Rate

Essa fórmula considera uma taxa expressa
em unidades da moeda de destino
por unidade da moeda de origem.

### Exemplo

Material Cost = 0.30 USD

USD/BRL = 5.30

Converted Material Cost =
0.30 * 5.30

Resultado = 1.59 BRL

### Regra

BR-012:
A conversão cambial será aplicada
conforme a moeda do componente
e a moeda de destino.

BR-013:
Componentes já expressos na moeda
de destino não precisam de conversão.

BR-014:
As taxas cambiais utilizadas deverão
ser identificáveis e rastreáveis.

## 7. Custo total da peça

### Fórmula

Part Cost =
SUM(Converted Cost Items)

### Exemplo

Material = 1.59 BRL
Process = 1.00 BRL
Freight = 0.40 BRL

Part Cost = 2.99 BRL

## 8. Premissas

Existem dois contextos principais:

- Cotação
- Fechamento

### Regra de prioridade

BR-015:
Quando existir uma premissa no fechamento,
ela substituirá a premissa correspondente
da cotação durante o cálculo.

BR-016:
Quando não existir uma premissa
de fechamento, utilizar a premissa
da cotação.

BR-017:
A substituição não poderá modificar
o registro original da cotação.

BR-018:
Cada premissa deverá possuir
uma identificação única no catálogo.

BR-019:
Cada cotação poderá possuir
valores próprios para as premissas.

BR-020:
Cada fechamento poderá possuir
valores próprios para as premissas.

## 9. Exemplo de fechamento

Cotação original:

Material = 0.30 USD
Process = 1.00 BRL
Freight = 0.40 BRL

Quotation USD/BRL = 5.30

Original Cost = 2.99 BRL

Premissa de fechamento:

USD/BRL = 5.50

Novo custo:

Material = 0.30 * 5.50 = 1.65 BRL

Process = 1.00 BRL

Freight = 0.40 BRL

Closing Cost = 3.05 BRL

Impact = 3.05 - 2.99

Impact = 0.06 BRL

## 10. Custo do veículo

O custo total do veículo será calculado
utilizando os custos das peças selecionadas
e suas respectivas quantidades na BOM.

### Fórmula

Vehicle Cost =
SUM(Part Cost * BOM Quantity)

### Exemplo

Part A:
Cost = 100 BRL
Quantity = 2

Part B:
Cost = 250 BRL
Quantity = 1

Vehicle Cost =
(100 * 2) + (250 * 1)

Vehicle Cost = 450 BRL

## 11. Simulações

BR-021:
As simulações não poderão alterar
permanentemente os custos originais.

BR-022:
As simulações deverão utilizar
o mesmo motor de cálculo dos fechamentos.

BR-023:
Alterações em premissas deverão
recalcular os componentes afetados.

BR-024:
O sistema deverá permitir comparar
o custo original, o custo de fechamento
e o custo simulado.

BR-025:
O sistema deverá permitir identificar
o impacto por peça e componente de custo.

## 12. Precisão numérica

Os cálculos financeiros deverão utilizar
representação decimal adequada.

Evitar erros de ponto flutuante.

Não arredondar valores intermediários
sem uma regra de negócio definida.

A política definitiva de arredondamento
ainda precisa ser aprovada.

## 13. Validações

O sistema deverá validar:

- Pesos negativos.
- Quantidades inválidas.
- Moedas desconhecidas.
- Premissas inexistentes.
- Shares de processo diferentes de 100%.
- Ausência de taxas cambiais necessárias.
- Componentes de custo incompletos.

## 14. Regras pendentes

Ainda precisam ser definidas:

- Catálogo completo de Cost IDs.
- Diferentes tipos de matérias-primas.
- Alteração de preço de matéria-prima.
- Tratamento de impostos.
- Regras de frete internacional.
- Regras de seleção de cotações.
- Versionamento de custos.
- Política de arredondamento.
- Persistência das simulações.

Nenhuma dessas regras deve ser presumida
como aprovada sem discussão com o usuário.


# Atualização de BUSINESS_RULES.md: BOM, cobertura e comparação

> **Instrução de integração:** acrescentar este conteúdo ao final do `BUSINESS_RULES.md` existente. Não substituir regras anteriores. As decisões abaixo complementam o modelo atual.

## Decisões aprovadas

### BR-BOM-01: Hierarquia e ocorrência
- A BOM é hierárquica; `TREE` representa o caminho da ocorrência, e `ID` de origem combina `SEC + ITEM_SFX + TREE`.
- Uma peça pode aparecer em múltiplas ocorrências, inclusive com combinações `GR`, `SGR`, `LOC1`, `LOC2`, `LOC3` e `SHARE` diferentes. Não identificar ocorrências somente por Part Number.
- As quantidades de aplicação recebidas da BOM já consideram a hierarquia e **não** devem ser multiplicadas novamente pelos níveis ancestrais.
- `SHARE` influencia o volume para amortização e o custo consolidado do veículo, mas não reduz o custo unitário de uma cotação individual.

### BR-QUO-01: Recebimento de cotações
- O Product Cost **não** é responsável pela elaboração de cotações pelo fornecedor. Recebe dados de outro sistema, contendo a estrutura dos componentes cotados e seus `COST_ITEMS`.
- Uma cotação pode cobrir um conjunto hierárquico, com custos próprios na peça pai e custos detalhados nos descendentes.
- O custo calculado do conjunto é a soma dos `COST_ITEMS` dos componentes incluídos, respeitando a unidade e a base de quantidade dos dados importados; não somar novamente subtotais acumulados.
- Preservar a versão da estrutura e os dados originais da cotação, mesmo que a BOM vigente mude.

### BR-QUO-02: Cobertura rígida
- Ao escolher uma cotação principal, **todos os componentes incluídos nela permanecem vinculados a essa cotação**. Não é permitido substituí-los individualmente por componentes de outra cotação.
- Somente componentes explicitamente excluídos podem receber cotações complementares.
- Ausência de um componente no arquivo recebido **não equivale** a exclusão explícita: requer validação de mapeamento/cobertura.
- A mesma ocorrência econômica não pode ser coberta duas vezes em uma combinação.

### BR-CMP-01: Comparabilidade
- Cotações parciais podem ser armazenadas e analisadas, mas não podem ser comparadas economicamente como alternativas completas enquanto houver componentes obrigatórios sem cobertura.
- Uma combinação de cotação principal e complementares é `COMPLETE` quando cobre todos os componentes obrigatórios sem conflito; `INCOMPLETE` quando falta cobertura; `CONFLICT` quando existe sobreposição ou incompatibilidade.
- Apenas combinações `COMPLETE` e sem erros de validação são elegíveis para comparação econômica conclusiva e seleção para fechamento oficial.
- O status da cotação original é distinto do status da combinação. Uma cotação `PARTIAL` continua parcial mesmo quando uma combinação que a utiliza está completa.
- Comparações devem usar a mesma estrutura-alvo, base de quantidade, moeda e premissas equivalentes. Mostrar custos originais e permitir uma comparação normalizada por premissas comuns sem alterar dados originais.
- A comparação deve apresentar total e detalhamento por componente e `COST_ITEM`, e permitir avaliar alternativas compostas por múltiplas cotações.

### BR-CLS-01: Seleção para fechamento
- A escolha para custeio é uma **combinação de cotações com cobertura validada**, não apenas uma cotação vinculada à peça pai.
- A seleção registra quais cotações cobrem quais ocorrências da BOM e deve ser rastreável.
- A escolha de uma alternativa não altera automaticamente fechamentos já consolidados.
- As `CLOSING_ASSUMPTIONS` prevalecem sobre as `QUOTATION_ASSUMPTIONS` correspondentes somente no cálculo do fechamento, sem sobrescrever a cotação.

## Exemplo de aceitação (valores ilustrativos)
- Q-A: farol incluindo CLIP = R$ 104; cobertura completa; comparável.
- Q-B: farol excluindo CLIP = R$ 91; cobertura parcial; **não comparável isoladamente**.
- Q-C: CLIP = R$ 5; cotação complementar.
- Combinação Q-B + Q-C = R$ 96; comparável se a cobertura for completa e sem sobreposição.
- Q-A + Q-C não pode ser aceita se Q-A já incluir o CLIP.

## Testes de negócio obrigatórios
1. Impedir comparação conclusiva entre Q-A e Q-B isolada.
2. Liberar comparação entre Q-A e Q-B + Q-C quando a cobertura estiver completa.
3. Detectar CLIP duplicado em Q-A + Q-C.
4. Impedir substituição de componente já incluído em Q-B por outra cotação.
5. Preservar duas ocorrências da mesma peça com chaves de BOM distintas.
6. Não multiplicar quantidades da BOM novamente pelos ancestrais.
7. Aplicar `SHARE` no fechamento/amortização, não como desconto no custo unitário cotado.
8. Recalcular comparação normalizada sem alterar valores/premissas originais.

## Pendências para definição
- Contrato de importação (Excel/JSON/API), identificadores externos e regras de correspondência entre componentes da cotação e ocorrências da BOM.
- Tratamento de componentes `BUY`, `MAKE`, `NO BUY`, documentos e itens sem custo obrigatório.
- Tratamento de `GR`/`SGR`, vigência `BEGIN`/`END`, diferentes fornecedores e shares na seleção de cenários.
- Unidade dos custos importados (por peça, por conjunto ou quantidade aplicada) e regra de conversão para custo do carro.
- Persistência de comparações: inicialmente pode ser transitória, salvando somente a seleção final.
- Quantidade de alternativas simultâneas na interface de comparação (recomendação: várias lado a lado; ainda não aprovada).
