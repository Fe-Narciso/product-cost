import { useState } from "react";
import PartsPage from "./pages/PartsPage";
import CostTypesPage from "./pages/CostTypesPage";
import VehiclesPage from "./pages/VehiclesPage";
import PartsImport from "./components/PartsImport";
import ColorsPage from "./pages/ColorsPage";

type ModuleId =
  | "dashboard"
  | "vehicles"
  | "parts"
  | "colors"
  | "costTypes"
  | "quotations"
  | "closings"
  | "simulations";

interface AppModule {
  id: ModuleId;
  title: string;
  description: string;
  icon: string;
  status: "available" | "development";
}

const modules: AppModule[] = [
  {
    id: "dashboard",
    title: "Visão geral",
    description: "Acompanhamento do sistema.",
    icon: "◫",
    status: "available",
  },
  {
    id: "vehicles",
    title: "Veículos e BOM",
    description: "Cadastro de veículos e listas de peças.",
    icon: "▣",
    status: "development",
  },
  {
    id: "parts",
    title: "Peças",
    description: "Cadastro e gerenciamento de peças.",
    icon: "▦",
    status: "development",
  },
  {
  id: "colors",
  title: "Cores",
  description: "Catálogo e gerenciamento de cores.",
  icon: "◈",
  status: "development",
},
  {
    id: "costTypes",
    title: "Estruturas de custo",
    description: "Catálogo dos tipos de custo.",
    icon: "▤",
    status: "development",
  },
  {
    id: "quotations",
    title: "Cotações",
    description: "Composição detalhada dos custos.",
    icon: "▧",
    status: "development",
  },
  {
    id: "closings",
    title: "Fechamentos",
    description: "Consolidação dos custos dos veículos.",
    icon: "▥",
    status: "development",
  },
  {
    id: "simulations",
    title: "Simulações",
    description: "Análise de cenários econômicos.",
    icon: "◇",
    status: "development",
  },
];

export default function App() {
  const [activeModule, setActiveModule] =
    useState<ModuleId>("dashboard");
  const [partsVersion, setPartsVersion] = useState(0);

  const currentModule =
    modules.find((module) => module.id === activeModule)!;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">PC</div>

          <div>
            <h1>Product Cost</h1>
            <span>Automotive Cost Management</span>
          </div>
        </div>

        <nav aria-label="Menu principal">
          {modules.map((module) => (
            <button
              key={module.id}
              type="button"
              className={
                activeModule === module.id
                  ? "nav-item active"
                  : "nav-item"
              }
              onClick={() => setActiveModule(module.id)}
            >
              <span className="nav-icon">
                {module.icon}
              </span>

              <span>{module.title}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          Versão 0.1.0
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="eyebrow">
              PRODUCT COST
            </span>

            <h2>{currentModule.title}</h2>
          </div>

          <span className="environment-badge">
            Protótipo
          </span>
        </header>

{activeModule === "dashboard" ? (
  <Dashboard onNavigate={setActiveModule} />
) : activeModule === "vehicles" ? (
  <VehiclesPage />
) : activeModule === "parts" ? (
  <>
    <PartsImport onImported={() => setPartsVersion((v) => v + 1)} />
    <PartsPage key={partsVersion} />
  </>
) : activeModule === "colors" ? (
  <ColorsPage />
) : activeModule === "costTypes" ? (
  <CostTypesPage />
) : (
  <ModulePlaceholder module={currentModule} />
)}
      </main>

      <style>{styles}</style>
    </div>
  );
}

function Dashboard({
  onNavigate,
}: {
  onNavigate: (id: ModuleId) => void;
}) {
  const plannedModules = modules.filter(
    (module) => module.id !== "dashboard"
  );

  return (
    <>
      <section className="welcome-card">
        <span className="eyebrow">
          SISTEMA DE CUSTOS AUTOMOTIVOS
        </span>

        <h3>Bem-vindo ao Product Cost</h3>

        <p>
          Plataforma para composição, fechamento e
          simulação de custos de veículos.
        </p>
      </section>

      <section className="section">
        <div className="section-header">
          <div>
            <h3>Módulos do sistema</h3>
            <p>
              Selecione uma área para visualizar
              seu estágio de desenvolvimento.
            </p>
          </div>
        </div>

        <div className="module-grid">
          {plannedModules.map((module) => (
            <button
              key={module.id}
              type="button"
              className="module-card"
              onClick={() => onNavigate(module.id)}
            >
              <span className="module-icon">
                {module.icon}
              </span>

              <h4>{module.title}</h4>

              <p>{module.description}</p>

              <span className="status-badge">
                Em desenvolvimento
              </span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

function ModulePlaceholder({
  module,
}: {
  module: AppModule;
}) {
  return (
    <section className="placeholder-card">
      <div className="placeholder-icon">
        {module.icon}
      </div>

      <h3>{module.title}</h3>

      <p>{module.description}</p>

      <span className="status-badge">
        Módulo em desenvolvimento
      </span>
    </section>
  );
}

const styles = `
  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    font-family: Inter, Arial, sans-serif;
    background: #f4f6f9;
    color: #1e293b;
  }

  button {
    font: inherit;
  }

  .app {
    display: flex;
    min-height: 100vh;
  }

  .sidebar {
    width: 260px;
    background: #111827;
    color: white;
    display: flex;
    flex-direction: column;
    padding: 24px 16px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 8px 28px;
    border-bottom: 1px solid #374151;
  }

  .brand-icon {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    background: #2563eb;
    display: grid;
    place-items: center;
    font-weight: 700;
  }

  .brand h1 {
    font-size: 17px;
    margin: 0 0 4px;
  }

  .brand span {
    font-size: 10px;
    color: #9ca3af;
  }

  nav {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 24px;
  }

  .nav-item {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    border: 0;
    background: transparent;
    color: #cbd5e1;
    text-align: left;
    padding: 12px;
    border-radius: 9px;
    cursor: pointer;
  }

  .nav-item:hover {
    background: #1f2937;
  }

  .nav-item.active {
    background: #2563eb;
    color: white;
  }

  .nav-icon {
    font-size: 20px;
    width: 24px;
    text-align: center;
  }

  .sidebar-footer {
    margin-top: auto;
    padding: 24px 12px 0;
    color: #6b7280;
    font-size: 12px;
  }

  .main-content {
    flex: 1;
    min-width: 0;
    padding: 32px;
  }

  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 32px;
  }

  .topbar h2 {
    margin: 6px 0 0;
    font-size: 28px;
  }

  .eyebrow {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1.5px;
    color: #64748b;
  }

  .environment-badge {
    background: #dbeafe;
    color: #1d4ed8;
    padding: 8px 12px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 600;
  }

  .welcome-card {
    background: linear-gradient(
      120deg,
      #ffffff,
      #eaf1ff
    );
    border: 1px solid #e2e8f0;
    border-radius: 18px;
    padding: 32px;
    margin-bottom: 32px;
  }

  .welcome-card h3 {
    font-size: 26px;
    margin: 12px 0;
  }

  .welcome-card p {
    color: #64748b;
    max-width: 650px;
    line-height: 1.6;
  }

  .section-header {
    margin-bottom: 20px;
  }

  .section-header h3 {
    margin-bottom: 6px;
  }

  .section-header p {
    color: #64748b;
    font-size: 14px;
  }

  .module-grid {
    display: grid;
    grid-template-columns:
      repeat(auto-fit, minmax(220px, 1fr));
    gap: 18px;
  }

  .module-card {
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    padding: 24px;
    text-align: left;
    cursor: pointer;
    transition: 0.2s;
  }

  .module-card:hover {
    transform: translateY(-3px);
    border-color: #93c5fd;
    box-shadow: 0 8px 24px rgba(0,0,0,0.05);
  }

  .module-icon {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    background: #eff6ff;
    color: #2563eb;
    border-radius: 12px;
    font-size: 24px;
  }

  .module-card h4 {
    margin: 18px 0 8px;
    font-size: 16px;
  }

  .module-card p {
    color: #64748b;
    font-size: 13px;
    line-height: 1.5;
    min-height: 40px;
  }

  .status-badge {
    display: inline-block;
    margin-top: 12px;
    background: #fef3c7;
    color: #92400e;
    padding: 6px 10px;
    border-radius: 20px;
    font-size: 11px;
    font-weight: 600;
  }

  .placeholder-card {
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 18px;
    padding: 60px 24px;
    text-align: center;
  }

  .placeholder-icon {
    font-size: 48px;
    color: #2563eb;
  }

  .placeholder-card h3 {
    margin-top: 20px;
    font-size: 24px;
  }

  .placeholder-card p {
    color: #64748b;
  }

  @media (max-width: 768px) {
    .app {
      flex-direction: column;
    }

    .sidebar {
      width: 100%;
      padding: 16px;
    }

    .brand {
      padding-bottom: 16px;
    }

    nav {
      flex-direction: row;
      overflow-x: auto;
      margin-top: 16px;
    }

    .nav-item {
      flex-shrink: 0;
      width: auto;
      white-space: nowrap;
    }

    .main-content {
      padding: 20px;
    }

    .topbar h2 {
      font-size: 23px;
    }

    .welcome-card {
      padding: 24px;
    }
  }
`;
