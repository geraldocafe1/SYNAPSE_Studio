// 4 Rich One-Click Starter Universes + 4 Instant Pre-Wired Mini-Recipes for SYNAPSE Studio

export const RECIPES = [
  {
    id: 'recipe_data_chart',
    icon: '◩',
    color: '#38bdf8',
    name: 'Dados → Gráfico Vivo',
    description: 'Tabela CSV editável conectada a um gráfico instantâneo',
    build: (ox, oy, uid) => {
      const n1 = `r_${uid}_d`;
      const n2 = `r_${uid}_c`;
      return {
        nodes: [
          {
            id: n1,
            type: 'data',
            title: '◈ Tabela Editável',
            x: ox,
            y: oy,
            width: 340,
            config: {
              mode: 'table',
              rawData: 'Mês,Vendas,Meta\nJan,45,40\nFev,62,55\nMar,78,65\nAbr,95,80',
              sliders: [],
            },
          },
          {
            id: n2,
            type: 'chart',
            title: '◩ Gráfico em Tempo Real',
            x: ox + 430,
            y: oy,
            width: 390,
            config: { chartType: 'bar' },
          },
        ],
        edges: [{ id: `re_${uid}_1`, from: n1, to: n2 }],
      };
    },
  },
  {
    id: 'recipe_text_nlp_ai',
    icon: '❖',
    color: '#14b8a6',
    name: 'Texto → NLP + Flashcards IA',
    description: 'Escreva um texto e gere tokens, sentimento e flashcards na hora',
    build: (ox, oy, uid) => {
      const n1 = `r_${uid}_t`;
      const n2 = `r_${uid}_nlp`;
      const n3 = `r_${uid}_ai`;
      return {
        nodes: [
          {
            id: n1,
            type: 'note',
            title: '✦ Texto de Estudo',
            x: ox,
            y: oy,
            width: 330,
            config: {
              editing: false,
              markdown: '### Conceito-Chave\nRedes neurais modernas aprendem representações hierárquicas ajustando pesos via gradiente descendente e retropropagação.',
            },
          },
          {
            id: n2,
            type: 'nlp',
            title: '❖ Tokens & Palavras-Chave',
            x: ox + 410,
            y: oy - 30,
            width: 370,
            config: { tab: 'overview', sampleText: '' },
          },
          {
            id: n3,
            type: 'ai',
            title: '✧ Flashcards Automáticos',
            x: ox + 860,
            y: oy - 30,
            width: 370,
            config: {
              provider: 'local',
              localMode: 'flashcards',
              endpoint: 'http://localhost:11434/api/generate',
              model: 'llama3.2',
              apiKey: '',
              prompt: 'Gere perguntas de revisão objetivas sobre o texto conectado.',
              lastOutput: '',
              showSettings: false,
            },
          },
        ],
        edges: [
          { id: `re_${uid}_1`, from: n1, to: n2 },
          { id: `re_${uid}_2`, from: n2, to: n3 },
        ],
      };
    },
  },
  {
    id: 'recipe_neural_loss',
    icon: '◎',
    color: '#a855f7',
    name: 'Rede Neural → Curva de Loss',
    description: 'Treine um modelo MLP ao vivo e acompanhe a convergência',
    build: (ox, oy, uid) => {
      const n1 = `r_${uid}_nn`;
      const n2 = `r_${uid}_ch`;
      return {
        nodes: [
          {
            id: n1,
            type: 'neural',
            title: '◎ Rede Neural (XOR)',
            x: ox,
            y: oy,
            width: 390,
            config: { dataset: 'xor', activation: 'tanh', learningRate: 0.05, neurons: 8, running: false },
          },
          {
            id: n2,
            type: 'chart',
            title: '◩ Curva de Loss ao Vivo',
            x: ox + 470,
            y: oy + 20,
            width: 390,
            config: { chartType: 'line' },
          },
        ],
        edges: [{ id: `re_${uid}_1`, from: n1, to: n2 }],
      };
    },
  },
  {
    id: 'recipe_focus_report',
    icon: '☑',
    color: '#fb7185',
    name: 'Pomodoro + Resumo Vivo',
    description: 'Checklist com timer conectado a uma nota de progresso',
    build: (ox, oy, uid) => {
      const n1 = `r_${uid}_tk`;
      const n2 = `r_${uid}_nt`;
      return {
        nodes: [
          {
            id: n1,
            type: 'task',
            title: '☑ Sprint de Foco',
            x: ox,
            y: oy,
            width: 330,
            config: {
              tasks: [
                { id: 'rt1', text: 'Definir objetivo principal', done: true },
                { id: 'rt2', text: 'Executar primeiro bloco de 25 min', done: false },
                { id: 'rt3', text: 'Revisar aprendizados', done: false },
              ],
              pomodoroSeconds: 25 * 60,
              pomodoroMode: 'focus',
            },
          },
          {
            id: n2,
            type: 'note',
            title: '✦ Status do Dia',
            x: ox + 410,
            y: oy + 20,
            width: 330,
            config: {
              editing: false,
              markdown: '### Acompanhamento ao Vivo\n**{{input}}**\n\n> Marque as tarefas ao lado para atualizar este resumo automaticamente.',
            },
          },
        ],
        edges: [{ id: `re_${uid}_1`, from: n1, to: n2 }],
      };
    },
  },
];

export const TEMPLATES = {
  showcase: {
    id: 'showcase',
    name: 'Universo SYNAPSE (Showcase Completo)',
    description: 'Rede Neural ao vivo, pipeline reativo de dados, NLP/Tokenizador, Agente IA e 4 cenas de apresentação.',
    data: () => ({
      id: 'showcase',
      name: 'Universo SYNAPSE',
      nodes: [
        {
          id: 'n_welcome',
          type: 'note',
          title: '✦ Bem-vindo ao SYNAPSE',
          x: 60,
          y: 60,
          width: 360,
          config: {
            editing: false,
            markdown: `## Canvas Espacial Reativo
Tudo aqui está **vivo e conectado**. Arraste cabos entre portas ou interaja com qualquer bloco agora mesmo:

- [ ] Clique em **▶ Treinar** no **Cérebro Neural** e veja a curva de Loss se desenhar ao vivo
- [ ] Arraste os **Controles Vivos** para transformar o gráfico e o áudio em tempo real
- [ ] Clique em **✦ Sinapses IA** na barra superior para descobrir conexões ocultas
- [ ] Aperte **F5** (ou **▶ Apresentar**) para voar pelas 4 cenas cinematográficas

> Atalhos: \`Ctrl+K\` Paleta de Comandos • \`Scroll\` Zoom • \`Espaço + Arrastar\` Mover`,
          },
        },
        {
          id: 'n_neural',
          type: 'neural',
          title: '◎ Cérebro Neural — Espiral ao Vivo',
          x: 490,
          y: 40,
          width: 400,
          config: {
            dataset: 'spiral',
            activation: 'tanh',
            learningRate: 0.045,
            neurons: 8,
            running: false,
          },
        },
        {
          id: 'n_loss_chart',
          type: 'chart',
          title: '◩ Curva de Convergência (Loss)',
          x: 960,
          y: 55,
          width: 390,
          config: {
            chartType: 'line',
          },
        },
        {
          id: 'n_sliders',
          type: 'data',
          title: '◈ Controles de Simulação',
          x: 60,
          y: 480,
          width: 350,
          config: {
            mode: 'sliders',
            rawData: '',
            sliders: [
              { key: 'inovacao', label: 'Inovação', value: 88, min: 10, max: 100, step: 1 },
              { key: 'velocidade', label: 'Velocidade', value: 76, min: 10, max: 100, step: 1 },
              { key: 'automacao', label: 'Automação IA', value: 92, min: 10, max: 100, step: 1 },
              { key: 'escala', label: 'Escala Cloud', value: 70, min: 10, max: 100, step: 1 },
              { key: 'impacto', label: 'Impacto', value: 84, min: 10, max: 100, step: 1 },
            ],
          },
        },
        {
          id: 'n_code',
          type: 'code',
          title: '⌘ Motor de Projeção JS',
          x: 490,
          y: 485,
          width: 390,
          config: {
            code: `// Transforma os parâmetros ao vivo em índice composto
const base = rows.length ? rows : [];
return base.map(r => ({
  pilar: r.parametro,
  atual: r.valor,
  potencial: h.round(Math.min(100, r.valor * 1.18 + 4), 1)
}));`,
          },
        },
        {
          id: 'n_radar',
          type: 'chart',
          title: '◩ Matriz de Impacto ao Vivo',
          x: 960,
          y: 440,
          width: 390,
          config: {
            chartType: 'bar',
          },
        },
        {
          id: 'n_sonic',
          type: 'sonic',
          title: '♫ Sonificação de Dados',
          x: 960,
          y: 770,
          width: 390,
          config: {
            mode: 'synth',
            tempo: 175,
            wave: 'triangle',
            rate: 1.05,
          },
        },
        {
          id: 'n_nlp',
          type: 'nlp',
          title: '❖ Analisador Semântico & Tokens',
          x: 60,
          y: 860,
          width: 380,
          config: {
            tab: 'overview',
            sampleText: '',
          },
        },
        {
          id: 'n_ai',
          type: 'ai',
          title: '✧ Agente Sintetizador IA',
          x: 490,
          y: 860,
          width: 390,
          config: {
            provider: 'local',
            localMode: 'action-plan',
            endpoint: 'http://localhost:11434/api/generate',
            model: 'llama3.2',
            apiKey: '',
            prompt: 'Crie um plano prático para demonstrar este canvas reativo com impacto máximo.',
            lastOutput: `### Plano de Ação Sugerido\n**Foco detectado:** \`canvas\` · \`neural\` · \`dados\` · \`sinapses\`\n\n1. **Demonstrar vida real**: inicie o treino da Rede Neural e adicione pontos com cliques.\n2. **Provar reatividade**: mova os sliders e mostre código, gráfico e som reagindo juntos.\n3. **Conectar IA local ou Ollama**: clique em **✦ Gerar** para sintetizar ou gerar flashcards.`,
            showSettings: false,
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'n_neural', to: 'n_loss_chart' },
        { id: 'e2', from: 'n_sliders', to: 'n_code' },
        { id: 'e3', from: 'n_code', to: 'n_radar' },
        { id: 'e4', from: 'n_code', to: 'n_sonic' },
        { id: 'e5', from: 'n_welcome', to: 'n_nlp' },
        { id: 'e6', from: 'n_nlp', to: 'n_ai' },
      ],
      scenes: [
        { id: 's1', name: '1. Visão Geral', x: 80, y: 40, zoom: 0.62 },
        { id: 's2', name: '2. Laboratório Neural', x: -340, y: 40, zoom: 0.96 },
        { id: 's3', name: '3. Fluxo Reativo & Áudio', x: -120, y: -330, zoom: 0.86 },
        { id: 's4', name: '4. NLP & Agente IA', x: 40, y: -620, zoom: 0.95 },
      ],
    }),
  },

  ai_lab: {
    id: 'ai_lab',
    name: 'Laboratório Interativo de IA & NLP',
    description: 'Compare 2 redes neurais (XOR vs Espiral), visualize tokens em tempo real e gere flashcards com IA.',
    data: () => ({
      id: 'ai-lab',
      name: 'Laboratório de IA & NLP',
      nodes: [
        {
          id: 'lab_concept',
          type: 'note',
          title: '✦ Fundamentos de IA Interativos',
          x: 60,
          y: 80,
          width: 360,
          config: {
            editing: false,
            markdown: `### Como Máquinas Aprendem?
Uma **Rede Neural Artificial** ajusta pesos sinápticos a cada época via *Backpropagation* e otimização *Adam* para minimizar a função de perda (**Loss**).

- **Espiral**: exige fronteira não-linear profunda (\`tanh\`)
- **XOR**: problema clássico que provou o limite do Perceptron simples
- **Tokenização**: como LLMs dividem linguagem humana em subpalavras`,
          },
        },
        {
          id: 'lab_nn1',
          type: 'neural',
          title: '◎ Rede Neural 1 — Problema XOR',
          x: 480,
          y: 60,
          width: 390,
          config: { dataset: 'xor', activation: 'tanh', learningRate: 0.05, neurons: 8, running: false },
        },
        {
          id: 'lab_nn2',
          type: 'neural',
          title: '◎ Rede Neural 2 — Círculos Concêntricos',
          x: 940,
          y: 60,
          width: 390,
          config: { dataset: 'circle', activation: 'relu', learningRate: 0.04, neurons: 8, running: false },
        },
        {
          id: 'lab_chart',
          type: 'chart',
          title: '◩ Evolução do Loss (XOR)',
          x: 480,
          y: 470,
          width: 390,
          config: { chartType: 'line' },
        },
        {
          id: 'lab_nlp',
          type: 'nlp',
          title: '❖ Inspetor de Tokens & Semântica',
          x: 60,
          y: 470,
          width: 370,
          config: { tab: 'tokens', sampleText: '' },
        },
        {
          id: 'lab_ai',
          type: 'ai',
          title: '✧ Gerador de Flashcards IA',
          x: 940,
          y: 470,
          width: 390,
          config: {
            provider: 'local',
            localMode: 'flashcards',
            endpoint: 'http://localhost:11434/api/generate',
            model: 'llama3.2',
            apiKey: '',
            prompt: 'Crie perguntas de revisão para consolidar os conceitos conectados.',
            lastOutput: '',
            showSettings: false,
          },
        },
      ],
      edges: [
        { id: 'le1', from: 'lab_nn1', to: 'lab_chart' },
        { id: 'le2', from: 'lab_concept', to: 'lab_nlp' },
        { id: 'le3', from: 'lab_concept', to: 'lab_ai' },
      ],
      scenes: [
        { id: 'ls1', name: '1. Conceitos & Tokens', x: 100, y: 40, zoom: 0.85 },
        { id: 'ls2', name: '2. Duelo de Redes Neurais', x: -340, y: 30, zoom: 0.85 },
        { id: 'ls3', name: '3. Flashcards & Síntese', x: -720, y: -320, zoom: 0.96 },
      ],
    }),
  },

  data_studio: {
    id: 'data_studio',
    name: 'Estúdio de Dados & Simulação Financeira',
    description: 'CSV editável, pipeline JavaScript de crescimento, gráficos duplos e resumo executivo automático.',
    data: () => ({
      id: 'data-studio',
      name: 'Estúdio de Dados Reativo',
      nodes: [
        {
          id: 'ds_csv',
          type: 'data',
          title: '◈ Série Histórica (CSV)',
          x: 70,
          y: 120,
          width: 360,
          config: {
            mode: 'table',
            rawData: 'Trimestre,Receita,Custos\nQ1,120,75\nQ2,148,82\nQ3,192,94\nQ4,245,108\nQ5,310,122',
            sliders: [],
          },
        },
        {
          id: 'ds_code',
          type: 'code',
          title: '⌘ Cálculo de Margem & Lucro',
          x: 500,
          y: 120,
          width: 390,
          config: {
            code: `return rows.map(r => {
  const lucro = (r.Receita || 0) - (r.Custos || 0);
  return {
    periodo: r.Trimestre,
    receita: r.Receita,
    lucro
  };
});`,
          },
        },
        {
          id: 'ds_bar',
          type: 'chart',
          title: '◩ Receita vs Lucro (Barras)',
          x: 960,
          y: 60,
          width: 400,
          config: { chartType: 'bar' },
        },
        {
          id: 'ds_line',
          type: 'chart',
          title: '◩ Curva de Crescimento',
          x: 960,
          y: 380,
          width: 400,
          config: { chartType: 'line' },
        },
        {
          id: 'ds_report',
          type: 'note',
          title: '✦ Relatório Executivo Vivo',
          x: 500,
          y: 470,
          width: 390,
          config: {
            editing: false,
            markdown: `### Resumo Automático
- **Períodos analisados:** {{count}} trimestres
- **Soma do indicador principal:** {{sum}}
- **Média por período:** {{avg}}

> Edite qualquer número na tabela CSV à esquerda e observe este documento e os dois gráficos se atualizarem instantaneamente!`,
          },
        },
      ],
      edges: [
        { id: 'de1', from: 'ds_csv', to: 'ds_code' },
        { id: 'de2', from: 'ds_code', to: 'ds_bar' },
        { id: 'de3', from: 'ds_code', to: 'ds_line' },
        { id: 'de4', from: 'ds_code', to: 'ds_report' },
      ],
      scenes: [
        { id: 'dss1', name: '1. Dados & Transformação', x: 60, y: 40, zoom: 0.84 },
        { id: 'dss2', name: '2. Painel Visual', x: -640, y: 20, zoom: 0.9 },
      ],
    }),
  },

  blank: {
    id: 'blank',
    name: 'Tela Infinita em Branco',
    description: 'Comece do zero com um bloco de Foco & Pomodoro e liberdade espacial total.',
    data: () => ({
      id: `workspace-${Date.now().toString(36)}`,
      name: 'Novo Universo',
      nodes: [
        {
          id: 'b_task',
          type: 'task',
          title: '☑ Foco da Sessão',
          x: 240,
          y: 160,
          width: 340,
          config: {
            tasks: [
              { id: 'bt1', text: 'Pressionar Ctrl+K para adicionar blocos', done: false },
              { id: 'bt2', text: 'Conectar ideias e criar um fluxo vivo', done: false },
            ],
            pomodoroSeconds: 25 * 60,
            pomodoroMode: 'focus',
          },
        },
      ],
      edges: [],
      scenes: [],
    }),
  },
};
