import { GameState } from './gameState.js';
import { ChessBoardUI } from './board.js';
import { Lc0Engine, PRESET_NETS, readWeightFile } from './engine.js';
import { getPieceImage } from './pieces.js';
import { pickContextualQuote } from './quotes.js';

const NODE_PRESETS = [1, 16, 64, 200, 500, 1000];

const GOTHAM_PERSONAS = {
  easy: {
    key: 'easy',
    name: 'Blindfold Gotham',
    avatar: 'images/main-imgs/blindfold-gotham.png',
    netKey: 'tinygyal-8',
    nodesIndex: 1, // 16 nodes
    quip: "I can't even see the board.",
  },
  medium: {
    key: 'medium',
    name: 'Neutral Gotham',
    avatar: 'images/main-imgs/neutral-gotham.png',
    netKey: 'goodgyal-5',
    nodesIndex: 2, // 64 nodes
    quip: "Let's think about this.",
  },
  hard: {
    key: 'hard',
    name: 'Evil Gotham',
    avatar: 'images/main-imgs/evil-gotham.png',
    netKey: 'evilgyal-6',
    nodesIndex: 2, // 64 nodes
    quip: 'I HAVE A PLAN.',
  },
  extreme: {
    key: 'extreme',
    name: 'Mitten-Licker Gotham',
    avatar: 'images/main-imgs/mitten-licker-gotham.png',
    netKey: 'evilgyal-6',
    nodesIndex: 4, // 500 nodes
    quip: 'THE CAT HAS CALCULATED.',
  },
};

const urlMode = new URLSearchParams(window.location.search).get('mode');
const activePersona = GOTHAM_PERSONAS[urlMode] || GOTHAM_PERSONAS.hard;

const els = {
  chessboard: document.getElementById('chessboard'),
  engineStatusPill: document.getElementById('engineStatusPill'),
  engineStatusText: document.getElementById('engineStatusText'),
  heroStatusBadge: document.getElementById('heroStatusBadge'),
  envWarning: document.getElementById('envWarning'),
  evalFill: document.getElementById('evalFill'),
  evalScore: document.getElementById('evalScore'),
  turnBadge: document.getElementById('turnBadge'),
  modeSelect: document.getElementById('modeSelect'),
  sideSelect: document.getElementById('sideSelect'),
  netSelect: document.getElementById('netSelect'),
  customNetRow: document.getElementById('customNetRow'),
  customNetInput: document.getElementById('customNetInput'),
  nodesRange: document.getElementById('nodesRange'),
  nodesValue: document.getElementById('nodesValue'),
  newGameBtn: document.getElementById('newGameBtn'),
  undoBtn: document.getElementById('undoBtn'),
  flipBtn: document.getElementById('flipBtn'),
  hintBtn: document.getElementById('hintBtn'),
  pvBox: document.getElementById('pvBox'),
  engineStats: document.getElementById('engineStats'),
  movesList: document.getElementById('movesList'),
  copyFenBtn: document.getElementById('copyFenBtn'),
  topPlayerBar: document.getElementById('topPlayerBar'),
  bottomPlayerBar: document.getElementById('bottomPlayerBar'),
  topPlayerName: document.getElementById('topPlayerName'),
  bottomPlayerName: document.getElementById('bottomPlayerName'),
  topAvatar: document.getElementById('topAvatar'),
  bottomAvatar: document.getElementById('bottomAvatar'),
  topAvatarImg: document.getElementById('topAvatarImg'),
  bottomAvatarImg: document.getElementById('bottomAvatarImg'),
  topTag: document.getElementById('topTag'),
  bottomTag: document.getElementById('bottomTag'),
  topTraits: document.getElementById('topTraits'),
  bottomTraits: document.getElementById('bottomTraits'),
  topQuip: document.getElementById('topQuip'),
  bottomQuip: document.getElementById('bottomQuip'),
  topCaptured: document.getElementById('topCaptured'),
  bottomCaptured: document.getElementById('bottomCaptured'),
  topAdvantage: document.getElementById('topAdvantage'),
  bottomAdvantage: document.getElementById('bottomAdvantage'),
  promotionModal: document.getElementById('promotionModal'),
  promotionChoices: document.getElementById('promotionChoices'),
  gameOverModal: document.getElementById('gameOverModal'),
  gameOverTitle: document.getElementById('gameOverTitle'),
  gameOverSubtitle: document.getElementById('gameOverSubtitle'),
  playAgainBtn: document.getElementById('playAgainBtn'),
  closeGameOverBtn: document.getElementById('closeGameOverBtn'),
};

const game = new GameState();
const engine = new Lc0Engine();

let gameEpoch = 0;
let engineReady = false;
let engineBusy = false;

const boardUI = new ChessBoardUI(els.chessboard, {
  onMoveAttempt: handleHumanMove,
  onRequestPromotion: promptPromotion,
});

function getMode() {
  return els.modeSelect.value;
}

function getHumanSide() {
  return els.sideSelect.value;
}

function getNetKey() {
  return els.netSelect.value === 'custom'
    ? els.netSelect.dataset.customKey || 'evilgyal-6'
    : els.netSelect.value;
}

function getNodes() {
  return NODE_PRESETS[Number(els.nodesRange.value)] ?? 64;
}

function setEnginePill(state, text) {
  if (els.engineStatusPill && els.engineStatusText) {
    els.engineStatusPill.dataset.state = state;
    els.engineStatusText.textContent = text;
  }
  if (els.heroStatusBadge) {
    els.heroStatusBadge.textContent =
      state === 'ready' ? 'ONLINE' : state === 'thinking' ? 'THINKING' : state === 'error' ? 'OFFLINE' : 'LOADING';
  }
}

function promptPromotion(color) {
  return new Promise((resolve) => {
    els.promotionChoices.innerHTML = '';
    for (const type of ['q', 'r', 'b', 'n']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'promo-btn';
      const img = document.createElement('img');
      img.src = getPieceImage(color, type);
      img.alt = type.toUpperCase();
      btn.appendChild(img);
      btn.addEventListener('click', () => {
        els.promotionModal.classList.add('hidden');
        resolve(type);
      });
      els.promotionChoices.appendChild(btn);
    }
    els.promotionModal.classList.remove('hidden');
  });
}

function updateEvalBar(whiteCp) {
  if (Number.isNaN(whiteCp) || whiteCp === undefined) return;
  let display = '0.0';
  let pct = 50;

  if (Math.abs(whiteCp) >= 9000) {
    display = whiteCp > 0 ? '+M' : '-M';
    pct = whiteCp > 0 ? 98 : 2;
  } else {
    const pawns = whiteCp / 100;
    display = `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`;
    // Sigmoid mapping of centipawns to [5%, 95%]
    pct = Math.max(5, Math.min(95, 50 + 50 * (2 / (1 + Math.exp(-0.004 * whiteCp)) - 1)));
  }

  els.evalScore.textContent = display;
  els.evalFill.style.height = `${pct.toFixed(1)}%`;
}

function renderPvLines(lines, turnColor) {
  const latest = lines?.[lines.length - 1];
  if (!latest || latest.length === 0) {
    els.pvBox.textContent = 'No principal variation returned.';
    return;
  }

  els.pvBox.innerHTML = '';
  for (const line of latest) {
    if (!line?.moves?.length) continue;
    const whiteCp = turnColor === 'w' ? line.score : -line.score;
    const row = document.createElement('div');
    row.className = 'pv-line';

    const scoreSpan = document.createElement('span');
    scoreSpan.className = 'pv-score';
    if (Math.abs(whiteCp) >= 9000) {
      scoreSpan.textContent = whiteCp > 0 ? '+M' : '-M';
    } else if (!Number.isNaN(whiteCp)) {
      const p = whiteCp / 100;
      scoreSpan.textContent = `${p >= 0 ? '+' : ''}${p.toFixed(2)}`;
    } else {
      scoreSpan.textContent = '—';
    }

    const movesSpan = document.createElement('span');
    movesSpan.textContent = line.moves.slice(0, 6).join(' ');

    row.append(scoreSpan, movesSpan);
    els.pvBox.appendChild(row);
  }
}

let currentQuip = activePersona.quip;
let lastBotCp = null;
let botMoveCount = 0;

function pickEvilQuip({ actor, move, botCp }) {
  const mat = game.getMaterialSummary();
  const botColor = getHumanSide() === 'w' ? 'b' : 'w';
  const botMaterialDiff = botColor === 'w' ? mat.diff : -mat.diff;
  currentQuip = pickContextualQuote({
    personaKey: activePersona.key,
    actor,
    move,
    isCheck: game.inCheck(),
    isCheckmate: game.chess.isCheckmate(),
    ply: game.getSanHistory().length,
    botCp,
    prevBotCp: lastBotCp,
    botMaterialDiff,
    lastQuote: currentQuip,
  });
  if (botCp !== null && botCp !== undefined) {
    lastBotCp = botCp;
  }
}

function renderPlayerBars() {
  const topColor = boardUI.orientation === 'w' ? 'b' : 'w';
  const bottomColor = boardUI.orientation;
  const isBot = getMode() === 'bot';
  const humanSide = getHumanSide();

  const applyStrip = (color, nameEl, avatarSpan, avatarImg, quipEl, barEl) => {
    const colorName = color === 'w' ? 'White' : 'Black';
    const isEvilGotham = isBot && color !== humanSide;
    nameEl.textContent = isEvilGotham ? `${activePersona.name} (${colorName})` : (isBot ? `You (${colorName})` : `Player (${colorName})`);
    avatarImg.src = activePersona.avatar;
    avatarImg.classList.toggle('hidden', !isEvilGotham);
    avatarSpan.classList.toggle('hidden', isEvilGotham);
    avatarSpan.textContent = color === 'w' ? '♔' : '♚';
    if (isEvilGotham) {
      barEl.dataset.persona = activePersona.key;
      if (botMoveCount < 2) {
        quipEl.classList.add('hidden');
      } else if (engineBusy) {
        quipEl.classList.remove('hidden');
        if (!quipEl.querySelector('.thinking-dots')) {
          quipEl.innerHTML = '<span class="thinking-dots" aria-label="Thinking"><span></span><span></span><span></span></span>';
        }
      } else {
        quipEl.classList.remove('hidden');
        const nextText = `“${currentQuip}”`;
        if (quipEl.textContent !== nextText || quipEl.querySelector('.thinking-dots')) {
          quipEl.textContent = nextText;
          quipEl.style.animation = 'none';
          void quipEl.offsetWidth;
          quipEl.style.animation = '';
        }
      }
    } else {
      quipEl.classList.add('hidden');
      delete barEl.dataset.persona;
    }
    barEl.classList.toggle('is-thinking', isEvilGotham && engineBusy);
  };

  applyStrip(topColor, els.topPlayerName, els.topAvatar, els.topAvatarImg, els.topQuip, els.topPlayerBar);
  applyStrip(bottomColor, els.bottomPlayerName, els.bottomAvatar, els.bottomAvatarImg, els.bottomQuip, els.bottomPlayerBar);

  const { capturedByWhite, capturedByBlack, diff } = game.getMaterialSummary();
  const renderCaps = (el, list) => {
    el.innerHTML = '';
    for (const p of list) {
      const img = document.createElement('img');
      img.src = getPieceImage(p.color, p.type);
      img.alt = p.type;
      el.appendChild(img);
    }
  };

  renderCaps(els.topCaptured, topColor === 'w' ? capturedByWhite : capturedByBlack);
  renderCaps(els.bottomCaptured, bottomColor === 'w' ? capturedByWhite : capturedByBlack);

  const topAdv = topColor === 'w' ? diff : -diff;
  const bottomAdv = bottomColor === 'w' ? diff : -diff;
  els.topAdvantage.textContent = topAdv > 0 ? `+${topAdv}` : '';
  els.bottomAdvantage.textContent = bottomAdv > 0 ? `+${bottomAdv}` : '';
}

function renderMoveHistory() {
  const history = game.getSanHistory();
  if (history.length === 0) {
    els.movesList.innerHTML = '<div class="empty-moves">No moves played yet.</div>';
    return;
  }

  els.movesList.innerHTML = '';
  for (let i = 0; i < history.length; i += 2) {
    const row = document.createElement('div');
    row.className = 'move-row';
    const num = document.createElement('span');
    num.className = 'move-num';
    num.textContent = `${i / 2 + 1}.`;

    const wMove = document.createElement('span');
    wMove.textContent = history[i] ?? '';

    const bMove = document.createElement('span');
    bMove.textContent = history[i + 1] ?? '';

    row.append(num, wMove, bMove);
    els.movesList.appendChild(row);
  }
  els.movesList.scrollTop = els.movesList.scrollHeight;
}

function updateTurnAndControls() {
  const outcome = game.getGameOutcome();
  const turnText = game.turn() === 'w' ? 'White to move' : 'Black to move';
  els.turnBadge.textContent = outcome ? outcome.title : turnText;

  const isBotTurn = getMode() === 'bot' && game.turn() !== getHumanSide() && !outcome;
  boardUI.setInteractive(!outcome && !isBotTurn && !engineBusy);

  els.undoBtn.disabled = game.getSanHistory().length === 0 || engineBusy;
  els.hintBtn.disabled = !engineReady || Boolean(outcome) || engineBusy;
}

function refreshUI() {
  updateTurnAndControls();
  renderPlayerBars();
  renderMoveHistory();
  boardUI.render(game);
}

function showOutcomeIfOver() {
  const outcome = game.getGameOutcome();
  if (!outcome) return false;
  els.gameOverTitle.textContent = outcome.title;
  els.gameOverSubtitle.textContent = outcome.subtitle;
  els.gameOverModal.classList.remove('hidden');
  return true;
}

async function runEngineMove() {
  if (!engineReady || getMode() !== 'bot') return;
  if (game.turn() === getHumanSide()) return;
  if (game.getGameOutcome()) return;

  const myEpoch = gameEpoch;
  const turnBeforeSearch = game.turn();
  const netKey = getNetKey();
  const nodes = getNodes();

  engineBusy = true;
  refreshUI();
  setEnginePill('thinking', `Evil Gotham thinking (${nodes} nodes)…`);

  try {
    const result = await engine.analyze({
      moves: game.getUciHistory(),
      netKey,
      nodes,
      multipv: 1,
    });

    if (myEpoch !== gameEpoch) return;

    const latestLine = result.lines?.[result.lines.length - 1]?.[0];
    if (latestLine && !Number.isNaN(latestLine.score)) {
      const whiteCp = turnBeforeSearch === 'w' ? latestLine.score : -latestLine.score;
      updateEvalBar(whiteCp);
    }
    renderPvLines(result.lines, turnBeforeSearch);
    els.engineStats.textContent = `${nodes} nodes • ${result.elapsedMs} ms`;

    if (result.bestmove && result.bestmove !== '(none)') {
      const botMove = game.makeUciMove(result.bestmove);
      botMoveCount++;
      const botCp = latestLine && !Number.isNaN(latestLine.score) ? latestLine.score : null;
      const isUrgentEvent = game.chess.isCheckmate() || game.inCheck() || botMove?.captured === 'r';
      if (isUrgentEvent || botMoveCount % 2 === 0) {
        pickEvilQuip({ actor: 'bot', move: botMove, botCp });
      } else if (botCp !== null) {
        lastBotCp = botCp;
      }
    }
    setEnginePill('ready', `Evil Gotham Ready (${PRESET_NETS[netKey]?.label || 'Custom'})`);
  } catch (err) {
    console.error('Engine search failed:', err);
    setEnginePill('error', `Engine error: ${err.message}`);
  } finally {
    engineBusy = false;
    refreshUI();
    showOutcomeIfOver();
  }
}

function handleHumanMove(moveSpec) {
  const moved = game.makeMove(moveSpec);
  if (!moved) return;
  if (botMoveCount >= 2 && (game.inCheck() || moved.captured || moved.flags?.includes('e') || moved.promotion)) {
    pickEvilQuip({ actor: 'human', move: moved, botCp: null });
  }
  refreshUI();
  if (!showOutcomeIfOver()) {
    runEngineMove();
  }
}

function startNewGame() {
  gameEpoch++;
  engine.stop();
  engine.reset();
  game.reset();
  lastBotCp = null;
  botMoveCount = 0;
  currentQuip = activePersona.quip;
  boardUI.clearSelection();
  boardUI.setHint(null);
  boardUI.setOrientation(getMode() === 'bot' ? getHumanSide() : 'w');
  els.gameOverModal.classList.add('hidden');
  els.evalScore.textContent = '0.0';
  els.evalFill.style.height = '50%';
  els.pvBox.innerHTML = 'Make a move or click <strong>Ask Hint</strong> to inspect Evil Gotham’s top candidate lines.';
  els.engineStats.textContent = 'Ready';
  refreshUI();

  if (getMode() === 'bot' && getHumanSide() === 'b') {
    runEngineMove();
  }
}

async function showHint() {
  if (!engineReady || engineBusy || game.getGameOutcome()) return;
  const myEpoch = gameEpoch;
  const turnBeforeSearch = game.turn();
  const netKey = getNetKey();
  const nodes = Math.max(16, getNodes());

  engineBusy = true;
  refreshUI();
  setEnginePill('thinking', `Analyzing top lines (${nodes} nodes)…`);

  try {
    const result = await engine.analyze({
      moves: game.getUciHistory(),
      netKey,
      nodes,
      multipv: 3,
    });
    if (myEpoch !== gameEpoch) return;

    const latestTop = result.lines?.[result.lines.length - 1]?.[0];
    if (latestTop && !Number.isNaN(latestTop.score)) {
      const whiteCp = turnBeforeSearch === 'w' ? latestTop.score : -latestTop.score;
      updateEvalBar(whiteCp);
    }
    renderPvLines(result.lines, turnBeforeSearch);
    boardUI.setHint(result.bestmove);
    els.engineStats.textContent = `Hint • ${nodes} nodes • ${result.elapsedMs} ms`;
    setEnginePill('ready', `Evil Gotham Ready (${PRESET_NETS[netKey]?.label || 'Custom'})`);
  } catch (err) {
    console.error('Hint search failed:', err);
    setEnginePill('error', `Engine error: ${err.message}`);
  } finally {
    engineBusy = false;
    refreshUI();
  }
}

function undoMove() {
  if (engineBusy) return;
  gameEpoch++;
  boardUI.clearSelection();
  boardUI.setHint(null);
  if (getMode() === 'bot') {
    // Undo back to human's turn
    game.undo();
    if (game.turn() !== getHumanSide()) {
      game.undo();
    }
  } else {
    game.undo();
  }
  refreshUI();
}

function bindEvents() {
  els.nodesRange.addEventListener('input', () => {
    els.nodesValue.textContent = String(getNodes());
  });

  els.newGameBtn.addEventListener('click', startNewGame);
  els.playAgainBtn.addEventListener('click', startNewGame);
  els.closeGameOverBtn.addEventListener('click', () => {
    els.gameOverModal.classList.add('hidden');
  });

  els.undoBtn.addEventListener('click', undoMove);

  els.flipBtn.addEventListener('click', () => {
    boardUI.flip();
    refreshUI();
  });

  els.hintBtn.addEventListener('click', showHint);

  els.modeSelect.addEventListener('change', () => {
    els.sideSelect.disabled = getMode() !== 'bot';
    startNewGame();
  });

  els.sideSelect.addEventListener('change', startNewGame);

  els.netSelect.addEventListener('change', async () => {
    const isCustom = els.netSelect.value === 'custom';
    els.customNetRow.classList.toggle('hidden', !isCustom);
    if (!isCustom && engineReady) {
      setEnginePill('thinking', `Loading ${PRESET_NETS[els.netSelect.value].label} weights…`);
      await engine.preloadNet(els.netSelect.value);
      setEnginePill('ready', `Evil Gotham Ready (${PRESET_NETS[els.netSelect.value].label})`);
      renderPlayerBars();
    }
  });

  els.customNetInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setEnginePill('thinking', `Loading ${file.name}…`);
      const bytes = await readWeightFile(file);
      const key = engine.registerCustomNet(file.name, bytes);
      els.netSelect.dataset.customKey = key;
      setEnginePill('ready', `Evil Gotham Ready (${file.name})`);
      renderPlayerBars();
    } catch (err) {
      setEnginePill('error', err.message);
    }
  });

  els.copyFenBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(game.fen());
      els.copyFenBtn.textContent = 'Copied!';
      setTimeout(() => {
        els.copyFenBtn.textContent = 'Copy FEN';
      }, 1500);
    } catch {
      els.copyFenBtn.textContent = 'FEN logged';
      console.info('FEN:', game.fen());
    }
  });
}

const GUIDE_CONTENT = {
  play: {
    title: 'Playing Against Evil Gotham',
    steps: [
      'Scroll to the <strong>Play Evil Gotham Live</strong> board and make a move by clicking or dragging a piece.',
      'Watch the status badge switch to thinking while Lc0 evaluates the position locally in WebAssembly.',
      'Adjust the <strong>Search Nodes</strong> slider (1 to 1,000) to trade speed for deeper MCTS calculation.',
      'Use <strong>Ask Hint</strong> anytime to highlight Leela’s top move and inspect MultiPV lines.',
    ],
  },
  brains: {
    title: 'Switching Lc0 Neural Networks',
    steps: [
      'Open the <strong>Backend Lc0 Brain</strong> dropdown inside Match Setup.',
      'Choose <strong>Evil Gyal v6</strong> for aggressive, sacrificial attacking chess.',
      'Choose <strong>Good Gyal v5</strong> for balanced positional play, or <strong>Tiny Gyal v8</strong> for near-instant moves.',
      'Weights are cached in memory after first load so switching personalities is immediate.',
    ],
  },
  custom: {
    title: 'Loading Custom Open-Source Lc0 Weights',
    steps: [
      'Select <strong>Custom Lc0 Weights (.pb / .pb.gz)…</strong> from the Backend Lc0 Brain menu.',
      'Pick any small CPU-friendly Lc0 weight file (such as Maia or Bad Gyal nets) from your machine.',
      'Gzipped <code>.pb.gz</code> files are decompressed automatically in-browser via <code>DecompressionStream</code>.',
      'Start a game immediately—Evil Gotham will play using your custom neural network.',
    ],
  },
  server: {
    title: 'Running the Local COOP/COEP Server',
    steps: [
      'Install dependencies once with <code>npm install</code> inside the project folder.',
      'Start the static server using <code>npm start</code> (serves on port 3000 by default).',
      'The server automatically sets <code>Cross-Origin-Opener-Policy</code> and <code>Cross-Origin-Embedder-Policy</code> headers.',
      'Open <code>http://127.0.0.1:3000</code> in any modern browser to enable <code>SharedArrayBuffer</code> for Lc0 WASM.',
    ],
  },
};

function bindGuideAndBanner() {
  const closeBtn = document.getElementById('closeAnnouncementBtn');
  const bar = document.getElementById('announcementBar');
  closeBtn?.addEventListener('click', () => bar?.classList.add('hidden'));

  const tabs = document.querySelectorAll('.guide-tab');
  const titleEl = document.getElementById('guideTitle');
  const stepsEl = document.getElementById('guideSteps');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const data = GUIDE_CONTENT[tab.dataset.guide];
      if (!data) return;
      tabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      if (titleEl) titleEl.textContent = data.title;
      if (stepsEl) {
        stepsEl.innerHTML = data.steps
          .map((s, i) => `<li><span class="step-idx">0${i + 1}.</span><span>${s}</span></li>`)
          .join('');
      }
    });
  });
}

async function bootstrap() {
  if (GOTHAM_PERSONAS[urlMode]) {
    els.netSelect.value = activePersona.netKey;
    els.nodesRange.value = String(activePersona.nodesIndex);
  }
  const initialMovesParam = new URLSearchParams(window.location.search).get('moves');
  if (initialMovesParam) {
    for (const uci of initialMovesParam.split(',').filter(Boolean)) {
      game.makeUciMove(uci);
    }
  }
  bindEvents();
  bindGuideAndBanner();
  els.nodesValue.textContent = String(getNodes());
  refreshUI();

  const envCheck = Lc0Engine.checkEnvironment();
  if (!envCheck.ok) {
    els.envWarning.textContent = envCheck.reason;
    els.envWarning.classList.remove('hidden');
    setEnginePill('error', 'COOP/COEP required for WASM');
    return;
  }

  try {
    setEnginePill('thinking', 'Waking Evil Gotham…');
    await Promise.all([engine.init(), engine.preloadNet(getNetKey())]);
    engineReady = true;
    setEnginePill('ready', `Evil Gotham Ready (${PRESET_NETS[getNetKey()].label})`);
    refreshUI();
  } catch (err) {
    console.error('Failed to initialize engine:', err);
    setEnginePill('error', `Failed to load engine: ${err.message}`);
  }
}

bootstrap();
