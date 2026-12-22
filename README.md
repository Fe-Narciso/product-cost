# Automotive Cost Closing System

Sistema web para composição, fechamento e simulação de custos
de veículos automotivos.

## 1. Objetivo

Desenvolver uma aplicação que permita consolidar os custos
das peças de um veículo, considerando suas respectivas
cotações, composições de custo e premissas econômicas.

O sistema deverá permitir simulações de cenários econômicos,
recalculando automaticamente os custos das peças e o custo
total do veículo.

## 2. Funcionalidades previstas

### Cadastro de veículos
- Cadastrar modelos e versões.
- Associar listas de peças aos veículos.
- Gerenciar quantidades de peças por veículo.

### Cadastro de peças
- Cadastrar peças e suas identificações.
- Associar cotações às peças.
- Consultar o histórico de custos.

### Gestão de cotações
- Registrar cotações de peças.
- Registrar componentes detalhados de custo.
- Definir premissas econômicas por cotação.
- Calcular custos em diferentes moedas.

### Fechamento de custos
- Selecionar o veículo.
- Selecionar as cotações utilizadas.
- Definir premissas econômicas de fechamento.
- Recalcular os custos das peças.
- Consolidar o custo total do veículo.
- Preservar o histórico dos fechamentos.

### Simulação de cenários
- Alterar premissas cambiais.
- Simular alterações de matérias-primas.
- Simular reajustes de custos de processo.
- Comparar cenários.
- Identificar impactos por peça e componente de custo.

## 3. Tecnologias propostas

| Tecnologia | Finalidade |
|---|---|
| React | Interface web |
| TypeScript | Desenvolvimento da aplicação |
| GitHub | Versionamento |
| GitHub Pages | Publicação inicial |
| LocalStorage | Persistência temporária |

A tecnologia de banco de dados definitivo ainda
não foi selecionada.

## 4. Estrutura conceitual

O sistema será organizado em cinco áreas:

1. Veículos e BOM
2. Peças e cotações
3. Composição de custos
4. Premissas econômicas
5. Fechamentos e simulações

## 5. Documentação

- [Arquitetura](ARCHITECTURE.md)
- [Regras de negócio](BUSINESS_RULES.md)

## 6. Estado do projeto

Status: Planejamento e modelagem.

### Decisões aprovadas

- Separação entre custos e premissas econômicas.
- Premissas específicas por cotação.
- Premissas específicas por fechamento.
- Prioridade das premissas de fechamento.
- Composição detalhada dos custos.
- Shares de processo armazenados no próprio custo.
- Preservação dos custos e premissas originais.

### Pendências

- Detalhamento completo dos tipos de custo.
- Estrutura definitiva de COST_ITEMS.
- Seleção de cotações para cada fechamento.
- Regras de versionamento de cotações.
- Persistência definitiva dos dados.
- Interface e navegação da aplicação.

## 7. Princípios de desenvolvimento

- Desenvolver incrementalmente.
- Priorizar simplicidade e manutenção.
- Preservar rastreabilidade dos cálculos.
- Não alterar dados originais durante simulações.
- Separar regras de negócio da interface.
- Documentar decisões arquiteturais.
- Implementar testes para os cálculos.

## 8. Idioma

Interface e documentação de negócio em português brasileiro.

Identificadores técnicos preferencialmente em inglês.
