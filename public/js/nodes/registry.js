// Registry of the 9 Living Reactive Node Types

export const NODE_TYPES = {
  note: {
    type: 'note',
    label: 'Nota Viva',
    shortLabel: 'Nota',
    icon: '✦',
    color: '#f59e0b',
    description: 'Markdown rico, checklists clicáveis e interpolação reativa {{variável}}',
    defaultWidth: 340,
    hasInput: true,
    hasOutput: true,
    suggestedNext: ['nlp', 'ai', 'sonic'],
    createConfig: () => ({
      editing: false,
      markdown: '### Nova Nota Viva\nEscreva suas ideias ou conecte um nó de entrada e use `{{input}}` para atualizar este texto ao vivo.\n\n- [ ] Conectar a outro nó\n- [ ] Explorar descoberta sináptica',
    }),
  },

  data: {
    type: 'data',
    label: 'Fonte de Dados',
    shortLabel: 'Dados',
    icon: '◈',
    color: '#06b6d4',
    description: 'Editor CSV/JSON com tabela ao vivo ou controles deslizantes interativos',
    defaultWidth: 350,
    hasInput: false,
    hasOutput: true,
    suggestedNext: ['chart', 'code', 'sonic', 'note'],
    createConfig: () => ({
      mode: 'table', // 'table' | 'sliders'
      rawData: 'Mês,Receita,Meta\nJan,42,40\nFev,58,50\nMar,73,62\nAbr,68,70\nMai,94,80\nJun,118,95',
      sliders: [
        { key: 'velocidade', label: 'Velocidade', value: 72, min: 0, max: 100, step: 1 },
        { key: 'precisao', label: 'Precisão', value: 88, min: 0, max: 100, step: 1 },
        { key: 'escala', label: 'Escala', value: 64, min: 0, max: 100, step: 1 },
      ],
    }),
  },

  chart: {
    type: 'chart',
    label: 'Gráfico Vivo',
    shortLabel: 'Gráfico',
    icon: '◩',
    color: '#38bdf8',
    description: 'Visualizações em Canvas (Barras, Linha/Área, Dispersão e Radar) em tempo real',
    defaultWidth: 390,
    hasInput: true,
    hasOutput: true,
    suggestedNext: ['note', 'sonic'],
    createConfig: () => ({
      chartType: 'bar', // 'bar' | 'line' | 'scatter' | 'radar'
    }),
  },

  code: {
    type: 'code',
    label: 'Código Vivo',
    shortLabel: 'Código',
    icon: '⌘',
    color: '#10b981',
    description: 'Motor JavaScript reativo em sandbox — transforma dados em milissegundos',
    defaultWidth: 370,
    hasInput: true,
    hasOutput: true,
    suggestedNext: ['chart', 'note', 'sonic', 'ai'],
    createConfig: () => ({
      code: '// Recebe: input, rows, numbers, text, h (sum, avg, max, min, range)\nif (rows.length > 0) {\n  return rows.map((r, i) => ({\n    ...r,\n    projetado: h.round((numbers[i] || 10) * 1.25, 1)\n  }));\n}\nreturn h.range(8, 1).map(x => ({ x: `T${x}`, onda: h.round(Math.sin(x * 0.8) * 40 + 50, 1) }));',
    }),
  },

  neural: {
    type: 'neural',
    label: 'Cérebro Neural',
    shortLabel: 'Neural',
    icon: '◎',
    color: '#a855f7',
    description: 'Rede Neural MLP real treinada no navegador com fronteira de decisão ao vivo',
    defaultWidth: 390,
    hasInput: false,
    hasOutput: true,
    suggestedNext: ['chart', 'note', 'sonic'],
    createConfig: () => ({
      dataset: 'spiral',
      activation: 'tanh',
      learningRate: 0.045,
      neurons: 8,
      running: false,
    }),
  },

  nlp: {
    type: 'nlp',
    label: 'Analisador NLP',
    shortLabel: 'NLP',
    icon: '❖',
    color: '#14b8a6',
    description: 'Tokenizador visual, sentimento, TF-IDF, legibilidade e resumo extrativo 100% local',
    defaultWidth: 380,
    hasInput: true,
    hasOutput: true,
    suggestedNext: ['ai', 'chart', 'note', 'sonic'],
    createConfig: () => ({
      sampleText: 'A inteligência artificial espacial transforma como pensamos, conectamos ideias complexas e construímos conhecimento vivo de forma rápida e criativa.',
      tab: 'overview', // 'overview' | 'tokens'
    }),
  },

  ai: {
    type: 'ai',
    label: 'Agente IA',
    shortLabel: 'Agente IA',
    icon: '✧',
    color: '#f43f5e',
    description: 'Modo Local instantâneo (sem API key) ou conexão real com Ollama / OpenAI / Gemini',
    defaultWidth: 380,
    hasInput: true,
    hasOutput: true,
    suggestedNext: ['note', 'nlp', 'sonic'],
    createConfig: () => ({
      provider: 'local', // 'local' | 'ollama' | 'openai'
      localMode: 'synthesize', // 'synthesize' | 'flashcards' | 'action-plan' | 'critique'
      endpoint: 'http://localhost:11434/api/generate',
      model: 'llama3.2',
      apiKey: '',
      prompt: 'Sintetize os pontos mais inovadores e proponha próximos passos práticos.',
      lastOutput: '',
      showSettings: false,
    }),
  },

  sonic: {
    type: 'sonic',
    label: 'Sintetizador Sônico',
    shortLabel: 'Sônico',
    icon: '♫',
    color: '#6366f1',
    description: 'Sonificação de dados em sintetizador pentatônico Web Audio + Narrador de Voz PT-BR',
    defaultWidth: 350,
    hasInput: true,
    hasOutput: false,
    suggestedNext: [],
    createConfig: () => ({
      mode: 'synth', // 'synth' | 'voice'
      tempo: 185,
      wave: 'triangle',
      rate: 1.05,
    }),
  },

  task: {
    type: 'task',
    label: 'Foco & Pomodoro',
    shortLabel: 'Foco',
    icon: '☑',
    color: '#fb7185',
    description: 'Checklist vivo com progresso reativo e timer Pomodoro integrado',
    defaultWidth: 330,
    hasInput: false,
    hasOutput: true,
    suggestedNext: ['chart', 'note'],
    createConfig: () => ({
      tasks: [
        { id: 't1', text: 'Explorar o fluxo de dados ao vivo', done: true },
        { id: 't2', text: 'Treinar a Rede Neural e clicar no gráfico', done: false },
        { id: 't3', text: 'Testar o Modo Apresentação (F5)', done: false },
      ],
      pomodoroSeconds: 25 * 60,
      pomodoroMode: 'focus', // 'focus' | 'break'
    }),
  },
};

export const NODE_COLORS = Object.fromEntries(
  Object.values(NODE_TYPES).map((def) => [def.type, def.color])
);
