# ✦ SYNAPSE Studio

> **Canvas Espacial Reativo • Motor de Fluxo de Dados Vivo • Laboratório Neural no Navegador • Apresentador Cinematográfico**

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/Dependências-Zero-38bdf8?style=for-the-badge)
![Local-First](https://img.shields.io/badge/Arquitetura-Local--First-a855f7?style=for-the-badge)

O **SYNAPSE Studio** é um ambiente espacial infinito onde **notas, dados, código JavaScript, gráficos, redes neurais, análise NLP, agentes de IA e síntese sonora** vivem no mesmo canvas e reagem uns aos outros em tempo real.

Funciona **100% localmente** com **zero dependências externas**, inicia em milissegundos com Node.js e salva seus universos diretamente em disco (`workspaces/*.json`).

---

## ✨ Principais Recursos

### 1. 9 Blocos Vivos e Conectáveis (Dataflow Reativo)
Arraste cabos entre as portas de saída e entrada de qualquer bloco — pulsos luminosos percorrem as conexões e propagam atualizações em tempo real pelo grafo:

| Bloco | O que faz |
| :--- | :--- |
| **✦ Nota Viva** | Markdown rico com checklists clicáveis e interpolação reativa `{{input}}`, `{{avg}}`, `{{sum}}`, `{{count}}`. |
| **◈ Fonte de Dados** | Editor CSV/JSON com tabela instantânea **ou** modo **Controles Vivos (Sliders)** que atualizam todo o fluxo enquanto você arrasta. |
| **◩ Gráfico Vivo** | Visualizações HiDPI em Canvas (**Barras**, **Linha/Área**, **Dispersão** e **Radar**) reativas a qualquer dado conectado. |
| **⌘ Código Vivo** | Sandbox JavaScript ao vivo com helpers integrados (`sum`, `avg`, `max`, `min`, `range`, `round`) e medição de latência. |
| **◎ Cérebro Neural** | **Rede Neural MLP real** (Backpropagation + otimizador Adam) treinada no navegador (Espiral, XOR, Círculos, Clusters). Clique no mapa para adicionar pontos ao vivo e conecte a saída a um gráfico para acompanhar a curva de *Loss*. |
| **❖ Analisador NLP** | Tokenizador visual colorido, análise de sentimento em PT-BR, palavras-chave TF-IDF, legibilidade e resumo extrativo 100% offline. |
| **✧ Agente IA Híbrido** | Roda **100% offline** (Síntese, Flashcards, Plano de Ação, Análise Crítica) e conecta ao **Ollama local** ou **APIs compatíveis com OpenAI** sem erro de CORS via proxy local. |
| **♫ Sintetizador Sônico** | Converte séries numéricas em música pentatônica via Web Audio API com osciloscópio + **Narrador de Voz em PT-BR**. |
| **☑ Foco & Pomodoro** | Checklist com barra de progresso conectável e timer Pomodoro integrado. |

### 2. ✦ Descoberta Sináptica (IA Semântica Local)
Clique em **✦ Sinapses IA** na barra superior para executar o motor **TF-IDF + Similaridade de Cosseno** sobre todos os blocos do canvas e revelar pontes conceituais ocultas. Clique no selo de `%` para converter a sugestão em um fluxo real.

### 3. ▶ Diretor de Câmera Cinematográfico (`F5`)
Capture posições da câmera como **Cenas** na barra inferior e pressione **`F5`** para apresentar voando suavemente entre os blocos — **mantendo todos os gráficos, sliders e redes neurais 100% vivos e interativos durante a apresentação**.

### 4. Experiência Intuitiva sem Curva de Aprendizado
- **Botão `+` de Conexão Inteligente (estilo n8n)**: clique no `+` na borda direita de qualquer bloco para ver os próximos blocos compatíveis e criar já conectado em 1 clique.
- **Corte Fácil de Cabos (`✕`) & Portas Magnéticas**: passe o mouse sobre qualquer cabo para cortá-lo no botão `✕`; ao arrastar um fio, todas as portas válidas brilham e pulsam.
- **Duplo Clique & ⚡ Receitas Prontas**: dê duplo clique (ou clique direito) no fundo para inserir blocos ali mesmo ou dropar mini-fluxos prontos (*CSV → Gráfico*, *Texto → NLP + Flashcards*, *Rede Neural → Loss*, *Pomodoro + Nota*).
- **Barra "Comece em 3 Cliques" + ⚡ Demo ao Vivo**: guia interativo com missões clicáveis e piloto automático que demonstra o sistema ao vivo em 10 segundos.

### 5. 4 Universos Prontos + Persistência em Disco
Alterne com 1 clique entre **Universo SYNAPSE (Showcase)**, **Laboratório de IA & NLP**, **Estúdio de Dados Reativo** e **Tela em Branco**, com salvamento automático em `workspaces/*.json` e importação/exportação portátil em JSON.

---

## 🚀 Como Executar

Pré-requisito: **Node.js 20+**

```bash
# Clonar o repositório
git clone https://github.com/geraldocafe1/SYNAPSE_Studio.git
cd SYNAPSE_Studio

# Iniciar o servidor local (sem precisar de npm install!)
npm start
```

Abra no navegador: **http://127.0.0.1:3456**

---

## 🏗️ Arquitetura do Projeto

```mermaid
flowchart LR
    UI["Frontend Spatial Canvas (ES Modules + HTML5 Canvas)"]
    Engine["Motores Locais: Graph DAG • MLP Neural • TF-IDF NLP • Web Audio"]
    Server["server.mjs (Node.js HTTP Zero-Deps)"]
    Disk["workspaces/*.json"]
    AI["Ollama Local / OpenAI API (Opcional)"]

    UI <--> Engine
    UI <--> Server
    Server <--> Disk
    Server -. Proxy CORS .-> AI
```

```text
├── server.mjs                  # Servidor HTTP zero-dependências, API REST de workspaces e proxy IA
├── package.json                # Scripts npm start / npm run dev
├── workspaces/                 # Universos salvos automaticamente em JSON
└── public/
    ├── index.html              # Interface principal + HUD + Paleta Ctrl+K + Modais
    ├── styles.css              # Temas Obsidian Aurora (escuro) e Porcelain Studio (claro)
    └── js/
        ├── app.js              # Controlador principal, undo/redo, auto-layout DAG e persistência
        ├── engine/
        │   ├── canvas.js       # Viewport infinito 60fps, cabos Bezier, pulsos e minimapa
        │   ├── graph.js        # Motor reativo de propagação topológica (DAG)
        │   ├── neural.js       # Rede Neural MLP + Adam + datasets interativos
        │   ├── semantic.js     # TF-IDF, cosseno, tokenizador visual, sentimento e agente local
        │   └── audio.js        # Micro-SFX táteis, sonificação pentatônica e voz PT-BR
        ├── nodes/
        │   ├── registry.js     # Definições e portas dos 9 blocos vivos
        │   └── renderers.js    # Renderizadores interativos de cada bloco
        └── ui/
            ├── palette.js      # Paleta de Comandos e busca semântica (Ctrl+K)
            ├── presenter.js    # Diretor de câmera e modo apresentação (F5)
            └── templates.js    # 4 universos interativos prontos
```

---

## ⌨️ Atalhos de Teclado

| Atalho | Ação |
| :--- | :--- |
| `Ctrl + K` | Abrir Paleta de Comandos e Busca Semântica |
| `F5` | Iniciar / sair do Modo Apresentação Cinematográfico |
| `←` / `→` / `Espaço` | Navegar entre cenas durante a apresentação |
| `Scroll` | Zoom suave focado no cursor |
| `Shift + Arrastar` | Seleção múltipla por caixa |
| `Ctrl + D` | Duplicar blocos selecionados |
| `Ctrl + Z` / `Ctrl + Y` | Desfazer / Refazer |
| `Delete` | Excluir blocos ou cabo selecionado |

---

## 📄 Licença

MIT — sinta-se livre para usar, adaptar e evoluir.
