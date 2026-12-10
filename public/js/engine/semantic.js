// Local Semantic Vector Engine (TF-IDF + Cosine Similarity), NLP Analyzer & Local Smart Agent

const STOPWORDS = new Set([
  'a', 'o', 'e', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
  'um', 'uma', 'uns', 'umas', 'para', 'por', 'com', 'sem', 'sob', 'sobre', 'entre',
  'que', 'quem', 'qual', 'quais', 'como', 'onde', 'quando', 'porque', 'se', 'mas',
  'mais', 'menos', 'muito', 'muita', 'tambem', 'ja', 'ainda', 'ate', 'so', 'nao',
  'sim', 'ser', 'estar', 'ter', 'fazer', 'ir', 'pode', 'podem', 'sao', 'foi', 'era',
  'este', 'esta', 'isso', 'isto', 'aquele', 'aquela', 'seu', 'sua', 'seus', 'suas',
  'meu', 'minha', 'nosso', 'nossa', 'ao', 'aos', 'pelo', 'pela', 'pelos', 'pelas',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have',
  'has', 'had', 'not', 'but', 'you', 'your', 'can', 'will', 'all', 'into', 'out',
]);

const POSITIVE_WORDS = new Set([
  'bom', 'boa', 'otimo', 'otima', 'excelente', 'incrivel', 'inovador', 'inovadora',
  'revolucionario', 'revolucionaria', 'rapido', 'eficiente', 'sucesso', 'crescimento',
  'melhor', 'melhoria', 'positivo', 'positiva', 'claro', 'clara', 'forte', 'ganho',
  'lucro', 'oportunidade', 'brilhante', 'solucao', 'progresso', 'avanco', 'alta',
  'alto', 'qualidade', 'inteligente', 'seguro', 'poderoso', 'criativo', 'surpreendente',
  'great', 'good', 'best', 'fast', 'smart', 'innovative', 'growth', 'success', 'amazing',
]);

const NEGATIVE_WORDS = new Set([
  'ruim', 'pessimo', 'pessima', 'erro', 'falha', 'problema', 'risco', 'lento', 'lenta',
  'dificil', 'critico', 'critica', 'perda', 'queda', 'baixo', 'baixa', 'negativo',
  'negativa', 'bloqueio', 'atraso', 'bug', 'complexo', 'caro', 'custo', 'fragil',
  'ameaca', 'incerteza', 'quebra', 'instavel', 'bad', 'worst', 'slow', 'error', 'fail', 'risk',
]);

const NEGATIONS = new Set(['nao', 'nunca', 'jamais', 'sem', 'nem', 'not', 'never', 'no']);

export function normalizeWord(w) {
  return w
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function extractWords(text) {
  if (!text) return [];
  return String(text)
    .split(/[\s,.;:!?()[\]{}"'\/\\|<>+=*~`@#%^&]+/)
    .map(normalizeWord)
    .filter((w) => w.length >= 2);
}

// Visual BPE-like subword tokenizer for inspection
export function tokenizeVisual(text) {
  if (!text) return [];
  const rawChunks = String(text).match(/[A-Za-zÀ-ÿ]+|\d+|[^\sA-Za-zÀ-ÿ\d]+|\s+/g) || [];
  const tokens = [];
  for (const chunk of rawChunks) {
    if (/^\s+$/.test(chunk)) {
      if (chunk.includes('\n')) tokens.push('↵');
      continue;
    }
    if (chunk.length > 7 && /^[A-Za-zÀ-ÿ]+$/.test(chunk)) {
      // Split long words into realistic subword pieces
      const cut = Math.ceil(chunk.length * 0.6);
      tokens.push(chunk.slice(0, cut));
      tokens.push('##' + chunk.slice(cut));
    } else {
      tokens.push(chunk);
    }
  }
  return tokens;
}

export function analyzeText(text) {
  const clean = String(text || '').trim();
  if (!clean) {
    return {
      words: 0,
      chars: 0,
      sentences: 0,
      readingMinutes: 0,
      tokens: [],
      tokenCount: 0,
      sentiment: { score: 0, label: 'Neutro', positive: 0, negative: 0 },
      keywords: [],
      summary: 'Conecte um nó de texto ou digite conteúdo para analisar.',
      readability: 0,
    };
  }

  const allWords = extractWords(clean);
  const contentWords = allWords.filter((w) => !STOPWORDS.has(w) && w.length > 2);
  const sentences = clean
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);

  // Word frequency / keyword salience
  const freq = new Map();
  for (const w of contentWords) {
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  const keywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({
      word,
      count,
      weight: Number((count / Math.max(1, contentWords.length)).toFixed(3)),
    }));

function matchesLexicon(word, set) {
  if (set.has(word)) return true;
  if (word.endsWith('s') && set.has(word.slice(0, -1))) return true;
  if (word.endsWith('as') && set.has(word.slice(0, -2) + 'o')) return true;
  if (word.endsWith('os') && set.has(word.slice(0, -1))) return true;
  if (word.endsWith('a') && set.has(word.slice(0, -1) + 'o')) return true;
  return false;
}

  // Sentiment with negation window
  let pos = 0;
  let neg = 0;
  for (let i = 0; i < allWords.length; i++) {
    const w = allWords[i];
    const negated = i > 0 && NEGATIONS.has(allWords[i - 1]);
    if (matchesLexicon(w, POSITIVE_WORDS)) {
      if (negated) neg++;
      else pos++;
    } else if (matchesLexicon(w, NEGATIVE_WORDS)) {
      if (negated) pos++;
      else neg++;
    }
  }
  const totalSent = pos + neg;
  const score = totalSent === 0 ? 0 : Number(((pos - neg) / Math.max(2, totalSent)).toFixed(2));
  const label = score > 0.18 ? 'Positivo' : score < -0.18 ? 'Crítico' : 'Neutro';

  // Extractive summary (top 2 sentences by keyword overlap)
  let summary = clean.slice(0, 220);
  if (sentences.length > 1) {
    const scored = sentences.map((s, idx) => {
      const ws = extractWords(s).filter((w) => !STOPWORDS.has(w));
      const kwScore = ws.reduce((acc, w) => acc + (freq.get(w) || 0), 0) / Math.max(1, ws.length);
      const posBoost = idx === 0 ? 1.25 : 1.0;
      return { s, idx, score: kwScore * posBoost };
    });
    const top = scored
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.min(2, sentences.length))
      .sort((a, b) => a.idx - b.idx)
      .map((x) => x.s);
    summary = top.join(' ');
  }

  const tokens = tokenizeVisual(clean);
  const avgWordLen =
    allWords.reduce((acc, w) => acc + w.length, 0) / Math.max(1, allWords.length);
  const avgSentLen = allWords.length / Math.max(1, sentences.length);
  const readability = Math.max(
    10,
    Math.min(100, Math.round(115 - avgSentLen * 1.4 - avgWordLen * 6.5))
  );

  return {
    words: allWords.length,
    chars: clean.length,
    sentences: Math.max(1, sentences.length),
    readingMinutes: Math.max(1, Math.ceil(allWords.length / 200)),
    tokens: tokens.slice(0, 64),
    tokenCount: tokens.length,
    sentiment: { score, label, positive: pos, negative: neg },
    keywords,
    summary,
    readability,
  };
}

// Compute TF-IDF vectors across all nodes & discover hidden semantic links
export function discoverSynapses(nodes, existingEdges = [], threshold = 0.16) {
  const docs = nodes.map((n) => {
    const raw = [
      n.title || '',
      n.config?.markdown || '',
      n.config?.prompt || '',
      n.config?.lastOutput || '',
      n.config?.rawData || '',
      ...(n.config?.tasks || []).map((t) => t.text),
    ].join(' ');
    const words = extractWords(raw).filter((w) => !STOPWORDS.has(w) && w.length > 2);
    return { id: n.id, words };
  });

  const df = new Map();
  for (const doc of docs) {
    const uniq = new Set(doc.words);
    for (const w of uniq) df.set(w, (df.get(w) || 0) + 1);
  }

  const N = Math.max(1, docs.length);
  const vectors = docs.map((doc) => {
    const tf = new Map();
    for (const w of doc.words) tf.set(w, (tf.get(w) || 0) + 1);
    const vec = new Map();
    let normSq = 0;
    for (const [w, count] of tf.entries()) {
      const idf = Math.log((N + 1) / ((df.get(w) || 1) + 1)) + 1;
      const val = (count / Math.max(1, doc.words.length)) * idf;
      vec.set(w, val);
      normSq += val * val;
    }
    return { id: doc.id, vec, norm: Math.sqrt(normSq) };
  });

  const edgeSet = new Set(
    existingEdges.flatMap((e) => [`${e.from}->${e.to}`, `${e.to}->${e.from}`])
  );

  const synapses = [];
  for (let i = 0; i < vectors.length; i++) {
    for (let j = i + 1; j < vectors.length; j++) {
      const A = vectors[i];
      const B = vectors[j];
      if (!A.norm || !B.norm) continue;
      if (edgeSet.has(`${A.id}->${B.id}`)) continue;

      let dot = 0;
      const shared = [];
      for (const [w, valA] of A.vec.entries()) {
        const valB = B.vec.get(w);
        if (valB) {
          dot += valA * valB;
          shared.push({ w, score: valA * valB });
        }
      }
      const sim = dot / (A.norm * B.norm);
      if (sim >= threshold) {
        shared.sort((a, b) => b.score - a.score);
        synapses.push({
          from: A.id,
          to: B.id,
          similarity: Number(sim.toFixed(2)),
          sharedTerms: shared.slice(0, 3).map((s) => s.w),
        });
      }
    }
  }

  return synapses.sort((a, b) => b.similarity - a.similarity).slice(0, 12);
}

// Semantic search ranking for Ctrl+K Command Palette
export function semanticSearchNodes(query, nodes) {
  const qWords = extractWords(query);
  if (!qWords.length) return nodes.map((n) => ({ node: n, score: 1 }));
  const qLower = query.toLowerCase();

  return nodes
    .map((n) => {
      const hay = [
        n.title || '',
        n.type || '',
        n.config?.markdown || '',
        n.config?.prompt || '',
        n.config?.rawData || '',
      ]
        .join(' ')
        .toLowerCase();
      let score = 0;
      if ((n.title || '').toLowerCase().includes(qLower)) score += 5;
      if (hay.includes(qLower)) score += 2.5;
      for (const qw of qWords) {
        if (hay.includes(qw)) score += 1.2;
      }
      return { node: n, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
}

// Local deterministic AI Agent fallback (works 100% offline with zero API keys)
export function runLocalAgent({ mode = 'synthesize', prompt = '', inputText = '' }) {
  const combined = [inputText, prompt].filter(Boolean).join('\n\n').trim();
  const analysis = analyzeText(combined);

  if (!combined) {
    return 'Conecte um nó de entrada ou escreva um contexto para o Agente processar.';
  }

  const topKws = analysis.keywords.slice(0, 5).map((k) => k.word);
  const kwLine = topKws.length ? topKws.map((k) => `\`${k}\``).join(' · ') : 'conceitos gerais';

  if (mode === 'flashcards') {
    const cards = topKws.slice(0, 3).map((kw, i) => {
      const sentences = combined
        .split(/(?<=[.!?])\s+|\n+/)
        .filter((s) => normalizeWord(s).includes(kw));
      const answer = sentences[0] || analysis.summary;
      return `**Q${i + 1}. Qual o papel de "${kw}" neste contexto?**\n> ${answer.trim()}`;
    });
    return `### Flashcards Gerados (Motor Local)\n\n${cards.join('\n\n') || `**Q1.** Resuma a ideia central.\n> ${analysis.summary}`}`;
  }

  if (mode === 'action-plan') {
    const steps = [
      `1. **Mapear núcleo**: aprofundar os pilares ${kwLine}.`,
      `2. **Validar hipótese**: conectar dados reais ou experimentos ao fluxo.`,
      `3. **Prototipar rápido**: transformar o resumo em entregável mensurável.`,
      `4. **Apresentar e iterar**: usar o modo Cena para validar com a audiência.`,
    ];
    return `### Plano de Ação Sugerido\n**Foco detectado:** ${kwLine}\n\n${steps.join('\n')}\n\n**Síntese base:** ${analysis.summary}`;
  }

  if (mode === 'critique') {
    return [
      `### Análise Crítica & Diagnóstico`,
      `- **Tom detectado:** ${analysis.sentiment.label} (score ${analysis.sentiment.score})`,
      `- **Clareza / Legibilidade:** ${analysis.readability}/100 (${analysis.words} palavras, ~${analysis.tokenCount} tokens)`,
      `- **Conceitos dominantes:** ${kwLine}`,
      `- **Ponto de melhoria:** ${analysis.words < 25 ? 'Adicione exemplos concretos ou métricas para sustentar o argumento.' : 'Considere dividir em blocos acionáveis ou conectar uma visualização gráfica.'}`,
    ].join('\n');
  }

  // Default: synthesize
  return [
    `### Síntese Inteligente (Modo Local)`,
    `${analysis.summary}`,
    ``,
    `**Conceitos-chave:** ${kwLine}`,
    `**Sentimento:** ${analysis.sentiment.label} • **Tokens:** ${analysis.tokenCount} • **Legibilidade:** ${analysis.readability}/100`,
  ].join('\n');
}
