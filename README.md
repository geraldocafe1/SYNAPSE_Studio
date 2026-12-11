<div align="center">

# ✦ SYNAPSE Studio

### Canvas Espacial Reativo • Fluxo de Dados Vivo • Laboratório Neural no Navegador • Apresentador Cinematográfico

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](#como-executar)
[![Dependências](https://img.shields.io/badge/Dependências-Zero-38bdf8?style=for-the-badge)](#arquitetura-do-projeto)
[![Arquitetura](https://img.shields.io/badge/Local--First-100%25_Offline-a855f7?style=for-the-badge)](#principais-recursos)
[![Licença](https://img.shields.io/badge/Licença-MIT-f59e0b?style=for-the-badge)](#licença)

<p>
  <a href="#tour-visual">Tour Visual</a> •
  <a href="#como-funciona-em-3-passos">Como Funciona</a> •
  <a href="#os-9-blocos-vivos">9 Blocos Vivos</a> •
  <a href="#como-executar">Como Executar</a> •
  <a href="#arquitetura-do-projeto">Arquitetura</a> •
  <a href="#atalhos-de-teclado">Atalhos</a>
</p>

<br />

<img src="docs/images/01-hero-overview.png" alt="SYNAPSE Studio — Estúdio Espacial Reativo com CSV, Código JS, Gráficos e Relatório Vivo" width="100%" />

*Interface real do **SYNAPSE Studio** rodando localmente: tabela CSV conectada a um motor JavaScript (`0.1ms`) alimentando gráficos em Canvas e um relatório executivo em Markdown ao vivo.*

</div>

---

## O que é o SYNAPSE Studio?

O **SYNAPSE Studio** combina a liberdade de um **quadro infinito** com o poder de um **motor de fluxo de dados reativo**, um **laboratório real de Inteligência Artificial** e um **apresentador cinematográfico**.

Em vez de criar blocos estáticos, você conecta **notas, tabelas, controles deslizantes, código JavaScript, gráficos, redes neurais, analisadores NLP, agentes de IA e sintetizadores de áudio** com cabos luminosos. Alterou qualquer valor na origem? **Todo o fluxo reage instantaneamente em cadeia.**

- **Zero instalação de pacotes (`npm install` não é necessário)** — construído com Node.js nativo + ES Modules + HTML5 Canvas + Web Audio API.
- **100% Local-First** — funciona sem internet, sem conta e sem chaves obrigatórias, salvando seus projetos diretamente em disco (`workspaces/*.json`).

---

## Tour Visual

### 1. Laboratório de Rede Neural Real ao Vivo + Convergência em Tempo Real

Treine uma **Rede Neural MLP real** (Backpropagation + otimizador Adam) diretamente no navegador sobre datasets não-lineares (**Espiral**, **XOR**, **Círculos**, **Clusters**). Clique no mapa de decisão para injetar novos pontos ao vivo e conecte a saída a um **Gráfico Vivo** para acompanhar a evolução de **Loss** e **Acurácia** em tempo real.

<p align="center">
  <img src="docs/images/02-neural-live.png" alt="Cérebro Neural treinando dataset Espiral com 96.3% de acurácia conectado à Curva de Convergência" width="100%" />
</p>

---

### 2. Conexão Inteligente em 1 Clique (`+`), Fluxos Reativos & Sonificação

Não precisa decorar atalhos nem procurar conexões: clique no botão **`+`** na borda direita de qualquer bloco para abrir o menu **Conectar saída com...**, que recomenda automaticamente os blocos mais compatíveis e já cria o novo card alinhado e ligado ao fluxo. Você também pode passar o mouse sobre qualquer cabo para cortá-lo no botão **`✕`**, ativar **✦ Sinapses IA** (descoberta semântica por TF-IDF + Cosseno) ou ouvir seus dados tocando no **Sintetizador Sônico**.

<p align="center">
  <img src="docs/images/03-smart-connect-synapses.png" alt="Menu de Conexão Inteligente + e fluxo reativo com sliders, gráfico de barras e sintetizador sônico" width="100%" />
</p>

---

### 3. Paleta de Comandos & Busca Semântica (`Ctrl + K`)

Pressione **`Ctrl + K`** de qualquer lugar para criar blocos, localizar ideias semanticamente pelo conteúdo, alternar temas (*Obsidian Aurora* escuro ↔ *Porcelain Studio* claro), auto-organizar o grafo ou exportar o workspace em JSON.

<p align="center">
  <img src="docs/images/04-command-palette.png" alt="Paleta de Comandos Ctrl+K com busca semântica e ações rápidas" width="100%" />
</p>

---

### 4. Modo Apresentação Cinematográfico (`F5`)

Capture pontos de câmera na barra inferior (**`+ Capturar Cena`**) e aperte **`F5`** (ou clique em **▶ Apresentar**). Toda a interface de edição desaparece suavemente e a câmera voa entre as cenas — **mantendo gráficos, controles, código e redes neurais 100% vivos e interativos durante a apresentação**.

<p align="center">
  <img src="docs/images/05-presentation-mode.png" alt="Modo Apresentação Cinematográfico com HUD limpo na base e blocos interativos ao vivo" width="100%" />
</p>

---

## Como Funciona em 3 Passos

1. **Crie ou escolha uma Receita** — clique em qualquer bloco na barra esquerda, dê **duplo clique** no fundo do canvas ou use **⚡ Receitas** para inserir um mini-fluxo pronto em 1 clique.
2. **Conecte com `+` ou arraste um cabo** — clique no **`+`** na borda direita de um bloco para encadear o próximo, ou arraste a bolinha de saída até qualquer porta de entrada (todas as portas compatíveis brilham automaticamente).
3. **Interaja ao vivo e apresente** — edite números, arraste sliders, treine a rede neural ou clique em **⚡ Demo ao Vivo** para assistir o SYNAPSE demonstrar tudo automaticamente.

---

## Os 9 Blocos Vivos

| Bloco | Categoria | O que faz |
| :--- | :--- | :--- |
| **✦ Nota Viva** | Conteúdo | Markdown rico com checklists clicáveis e interpolação reativa (`{{input}}`, `{{avg}}`, `{{sum}}`, `{{count}}`). |
| **◈ Fonte de Dados** | Dados | Editor CSV/JSON com tabela instantânea **ou** modo **Controles Vivos (Sliders)** em tempo real. |
| **◩ Gráfico Vivo** | Visualização | Gráficos HiDPI em Canvas (**Barras**, **Linha/Área**, **Dispersão** e **Radar**) reativos a qualquer entrada. |
| **⌘ Código Vivo** | Lógica | Sandbox JavaScript com helpers embutidos (`sum`, `avg`, `max`, `min`, `range`, `round`) e latência em ms. |
| **◎ Cérebro Neural** | IA / ML | Rede Neural MLP real (Backpropagation + Adam) com mapa de decisão clicável e saída de métricas por época. |
| **❖ Analisador NLP** | IA / Texto | Tokenizador visual colorido, sentimento em PT-BR, palavras-chave TF-IDF, legibilidade e resumo extrativo offline. |
| **✧ Agente IA** | IA Generativa | Funciona **100% offline** (Síntese, Flashcards, Plano de Ação, Crítica) ou conectado ao **Ollama local** / **OpenAI**. |
| **♫ Sintetizador Sônico** | Áudio | Converte séries numéricas em música pentatônica via Web Audio API + **Narrador de Voz PT-BR**. |
| **☑ Foco & Pomodoro** | Produtividade | Checklist com barra de progresso conectável e timer Pomodoro integrado com alerta sonoro. |

---

## Como Executar

**Pré-requisito:** [Node.js 20+](https://nodejs.org/) instalado.

```bash
# 1. Clonar o repositório
git clone https://github.com/geraldocafe1/SYNAPSE_Studio.git
cd SYNAPSE_Studio

# 2. Iniciar o servidor local (zero dependências — não precisa de npm install!)
npm start
```

Abra no navegador: **http://127.0.0.1:3456**

*(Opcional: para rodar em outra porta, defina `PORT=4000 node server.mjs` ou `$env:PORT=4000; node server.mjs` no PowerShell.)*

---

## Arquitetura do Projeto

```mermaid
flowchart LR
    UI["Frontend Spatial Canvas<br/>(ES Modules + HTML5 Canvas)"]
    Engine["Motores Locais<br/>Graph DAG • MLP Neural • TF-IDF NLP • Web Audio"]
    Server["server.mjs<br/>(Node.js HTTP Zero-Deps)"]
    Disk["workspaces/*.json<br/>(Persistência Local)"]
    AI["Ollama Local / OpenAI API<br/>(Opcional)"]

    UI <--> Engine
    UI <--> Server
    Server <--> Disk
    Server -. Proxy CORS .-> AI
```

```text
SYNAPSE_Studio/
├── server.mjs                    # Servidor HTTP zero-dependências, API de workspaces e proxy IA
├── package.json                  # Scripts npm start / npm run dev
├── docs/images/                  # Screenshots reais da interface em alta resolução
├── workspaces/                   # Universos salvos automaticamente em disco (.json)
└── public/
    ├── index.html                # Shell principal, HUD, Barra Quickstart, Paleta Ctrl+K e Modais
    ├── styles.css                # Temas Obsidian Aurora (escuro) e Porcelain Studio (claro)
    └── js/
        ├── app.js                # Controlador principal, undo/redo, auto-layout DAG, demo e popovers
        ├── engine/
        │   ├── canvas.js         # Viewport infinito 60fps, cabos Bezier, corte ✕, pulsos e minimapa
        │   ├── graph.js          # Motor reativo de avaliação topológica (DAG)
        │   ├── neural.js         # Rede Neural MLP + otimizador Adam + datasets interativos
        │   ├── semantic.js       # TF-IDF, cosseno, tokenizador visual, sentimento e agente local
        │   └── audio.js          # Micro-SFX táteis, sonificação pentatônica e voz PT-BR
        ├── nodes/
        │   ├── registry.js       # Definições, portas e sugestões inteligentes dos 9 blocos
        │   └── renderers.js      # Renderizadores interativos de cada bloco vivo
        └── ui/
            ├── palette.js        # Paleta de Comandos e busca semântica (Ctrl+K)
            ├── presenter.js      # Diretor de câmera e modo apresentação (F5)
            └── templates.js      # 4 universos prontos + 4 receitas rápidas em 1 clique
```

---

## Atalhos de Teclado

| Atalho | Ação |
| :--- | :--- |
| `Ctrl + K` | Abrir Paleta de Comandos e Busca Semântica |
| `F5` | Iniciar / sair do Modo Apresentação Cinematográfico |
| `←` / `→` / `Espaço` | Navegar entre cenas durante a apresentação |
| `?` | Abrir Guia Visual Rápido |
| `Duplo clique` / `Botão direito` | Abrir menu rápido de Blocos e Receitas no ponto do cursor |
| `Scroll` | Zoom suave focado no cursor |
| `Shift + Arrastar` | Seleção múltipla por caixa |
| `Ctrl + D` | Duplicar blocos selecionados |
| `Ctrl + Z` / `Ctrl + Y` | Desfazer / Refazer |
| `Delete` | Excluir blocos ou cabo selecionado |

---

## Licença

Distribuído sob a licença **MIT**. Sinta-se à vontade para usar, modificar, apresentar em aulas e evoluir o projeto.
