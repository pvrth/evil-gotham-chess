import { GameState } from './gameState.js';
import { ChessBoardUI } from './board.js';
import { Lc0Engine } from './engine.js';
import { getPieceImage } from './pieces.js';
import { pickContextualQuote } from './quotes.js';

const PERSONAS = {
  easy: {
    key: 'easy',
    name: 'Blindfold Gotham',
    badge: 'EASY',
    avatar: 'images/main-imgs/blindfold-gotham.png',
    netKey: 'tinygyal-8',
    nodes: 16,
    quip: "I can't even see the board.",
  },
  medium: {
    key: 'medium',
    name: 'Neutral Gotham',
    badge: 'MEDIUM',
    avatar: 'images/main-imgs/neutral-gotham.png',
    netKey: 'goodgyal-5',
    nodes: 64,
    quip: "Let's think about this.",
  },
  hard: {
    key: 'hard',
    name: 'Evil Gotham',
    badge: 'HARD',
    avatar: 'images/main-imgs/evil-gotham.png',
    netKey: 'evilgyal-6',
    nodes: 200,
    quip: 'I HAVE A PLAN.',
  },
  extreme: {
    key: 'extreme',
    name: 'Mitten-Licker Gotham',
    badge: 'EXTREME',
    avatar: 'images/main-imgs/mitten-licker-gotham.png',
    netKey: 'evilgyal-6',
    nodes: 500,
    quip: 'THE CAT HAS CALCULATED.',
  },
};

const els = {
  chessboard: document.getElementById('chessboard'),
  engineStatusPill: document.getElementById('engineStatusPill'),
  engineStatusText: document.getElementById('engineStatusText'),
  envWarning: document.getElementById('envWarning'),
  turnBadge: document.getElementById('turnBadge'),
  personaPicker: document.getElementById('personaPicker'),
  sideSelect: document.getElementById('sideSelect'),
  timeSelect: document.getElementById('timeSelect'),
  startMatchBtn: document.getElementById('startMatchBtn'),
  flipBtn: document.getElementById('flipBtn'),
  resignBtn: document.getElementById('resignBtn'),
  inspectBoardBtn: document.getElementById('inspectBoardBtn'),
  movesList: document.getElementById('movesList'),
  topPlayerBar: document.getElementById('topPlayerBar'),
  bottomPlayerBar: document.getElementById('bottomPlayerBar'),
  topPlayerName: document.getElementById('topPlayerName'),
  bottomPlayerName: document.getElementById('bottomPlayerName'),
  topAvatarImg: document.getElementById('topAvatarImg'),
  bottomAvatarImg: document.getElementById('bottomAvatarImg'),
  topAvatar: document.getElementById('topAvatar'),
  bottomAvatar: document.getElementById('bottomAvatar'),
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
  topClock: document.getElementById('topClock'),
  bottomClock: document.getElementById('bottomClock'),
  promotionModal: document.getElementById('promotionModal'),
  promotionChoices: document.getElementById('promotionChoices'),
  gameOverModal: document.getElementById('gameOverModal'),
  gameOverImg: document.getElementById('gameOverImg'),
  gameOverTitle: document.getElementById('gameOverTitle'),
  gameOverSubtitle: document.getElementById('gameOverSubtitle'),
  playAgainBtn: document.getElementById('playAgainBtn'),
  closeGameOverBtn: document.getElementById('closeGameOverBtn'),
};

const game = new GameState();
const engine = new Lc0Engine();

const initialMode = new URLSearchParams(window.location.search).get('mode');
let selectedPersonaKey = PERSONAS[initialMode] ? initialMode : 'hard';
let humanSide = 'w';
let gameEpoch = 0;
let engineReady = false;
let engineBusy = false;
let matchActive = true;
let currentQuip = PERSONAS[selectedPersonaKey].quip;
let lastBotCp = null;
let botMoveCount = 0;

// Clock state in milliseconds (null = untimed)
let clocks = { w: null, b: null };
let clockTimer = null;
let lastTickAt = null;

const boardUI = new ChessBoardUI(els.chessboard, {
  onMoveAttempt: handleHumanMove,
  onRequestPromotion: promptPromotion,
});

function getPersona() {
  return PERSONAS[selectedPersonaKey];
}

function setEnginePill(state, text) {
  if (!els.engineStatusPill || !els.engineStatusText) return;
  els.engineStatusPill.dataset.state = state;
  els.engineStatusText.textContent = text;
}

function formatClock(ms) {
  if (ms === null) return '--:--';
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function stopClock() {
  if (clockTimer) {
    clearInterval(clockTimer);
    clockTimer = null;
  }
  lastTickAt = null;
}

function startClockIfTimed() {
  stopClock();
  if (clocks.w === null || clocks.b === null || !matchActive) return;
  lastTickAt = performance.now();
  clockTimer = setInterval(() => {
    if (!matchActive || game.getGameOutcome()) {
      stopClock();
      return;
    }
    const now = performance.now();
    const dt = now - lastTickAt;
    lastTickAt = now;
    const turn = game.turn();
    clocks[turn] = Math.max(0, clocks[turn] - dt);
    renderClocks();

    if (clocks[turn] <= 0) {
      matchActive = false;
      stopClock();
      const winner = turn === 'w' ? 'Black' : 'White';
      endMatch('Time Out', `${winner} wins on time.`);
    }
  }, 200);
}

function renderClocks() {
  const topColor = boardUI.orientation === 'w' ? 'b' : 'w';
  const bottomColor = boardUI.orientation;
  const activeTurn = matchActive && !game.getGameOutcome() ? game.turn() : null;

  els.topClock.textContent = formatClock(clocks[topColor]);
  els.bottomClock.textContent = formatClock(clocks[bottomColor]);
  els.topClock.classList.toggle('is-active', activeTurn === topColor && clocks[topColor] !== null);
  els.bottomClock.classList.toggle('is-active', activeTurn === bottomColor && clocks[bottomColor] !== null);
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

function renderPlayerBars() {
  const persona = getPersona();
  const topColor = boardUI.orientation === 'w' ? 'b' : 'w';
  const bottomColor = boardUI.orientation;

  const applyStrip = (color, nameEl, avatarSpan, avatarImg, quipEl, barEl) => {
    const colorName = color === 'w' ? 'White' : 'Black';
    const isBot = color !== humanSide;
    nameEl.textContent = isBot ? `${persona.name} (${colorName})` : `You (${colorName})`;
    avatarImg.src = persona.avatar;
    avatarImg.classList.toggle('hidden', !isBot);
    avatarSpan.classList.toggle('hidden', isBot);
    avatarSpan.textContent = color === 'w' ? '♔' : '♚';
    if (isBot) {
      barEl.dataset.persona = persona.key;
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
    barEl.classList.toggle('is-thinking', isBot && engineBusy);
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
  renderClocks();
}

function renderMoveHistory() {
  const history = game.getSanHistory();
  if (history.length === 0) {
    els.movesList.innerHTML = '<div class="empty-moves">Make a move to start the match.</div>';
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

function refreshUI() {
  const outcome = game.getGameOutcome();
  const turnText = game.turn() === 'w' ? 'White to move' : 'Black to move';
  els.turnBadge.textContent = !matchActive ? 'Match Over' : outcome ? outcome.title : turnText;

  const isBotTurn = game.turn() !== humanSide;
  const gameOver = Boolean(outcome);
  const canExitOrSwitch = !matchActive || gameOver;

  boardUI.setInteractive(matchActive && !gameOver && !isBotTurn && !engineBusy);
  els.resignBtn.disabled = !matchActive || gameOver;
  els.startMatchBtn.disabled = !canExitOrSwitch;
  if (els.inspectBoardBtn) {
    els.inspectBoardBtn.disabled = !canExitOrSwitch;
  }
  els.sideSelect.disabled = !canExitOrSwitch;
  els.timeSelect.disabled = !canExitOrSwitch;
  els.personaPicker.querySelectorAll('.persona-chip').forEach((btn) => {
    btn.disabled = !canExitOrSwitch;
  });

  renderPlayerBars();
  renderMoveHistory();
  boardUI.render(game);
}

function endMatch(title, subtitle) {
  matchActive = false;
  stopClock();
  els.gameOverImg.src = getPersona().avatar;
  els.gameOverTitle.textContent = title;
  els.gameOverSubtitle.textContent = subtitle;
  els.gameOverModal.classList.remove('hidden');
  refreshUI();
}

function checkOutcome() {
  const outcome = game.getGameOutcome();
  if (!outcome) return false;
  endMatch(outcome.title, outcome.subtitle);
  return true;
}

async function runBotMove() {
  if (!engineReady || !matchActive || game.turn() === humanSide || game.getGameOutcome()) return;
  const myEpoch = gameEpoch;
  const persona = getPersona();

  engineBusy = true;
  refreshUI();
  setEnginePill('thinking', `${persona.name} is thinking…`);

  try {
    const result = await engine.analyze({
      moves: game.getUciHistory(),
      netKey: persona.netKey,
      nodes: persona.nodes,
      multipv: 1,
    });

    if (myEpoch !== gameEpoch || !matchActive) return;

    if (result.bestmove && result.bestmove !== '(none)') {
      const botMove = game.makeUciMove(result.bestmove);
      botMoveCount++;
      const latestLine = result.lines?.[result.lines.length - 1]?.[0];
      const botCp = latestLine && !Number.isNaN(latestLine.score) ? latestLine.score : null;
      const mat = game.getMaterialSummary();
      const botColor = humanSide === 'w' ? 'b' : 'w';
      const botMaterialDiff = botColor === 'w' ? mat.diff : -mat.diff;

      const isUrgentEvent = game.chess.isCheckmate() || game.inCheck() || botMove?.captured === 'r';
      if (isUrgentEvent || botMoveCount % 2 === 0) {
        currentQuip = pickContextualQuote({
          personaKey: persona.key,
          actor: 'bot',
          move: botMove,
          isCheck: game.inCheck(),
          isCheckmate: game.chess.isCheckmate(),
          ply: game.getSanHistory().length,
          botCp,
          prevBotCp: lastBotCp,
          botMaterialDiff,
          lastQuote: currentQuip,
        });
      }
      if (botCp !== null) lastBotCp = botCp;
    }
    setEnginePill('ready', `Live vs ${persona.name}`);
  } catch (err) {
    console.error('Match engine error:', err);
    setEnginePill('error', `Engine error: ${err.message}`);
  } finally {
    engineBusy = false;
    refreshUI();
    checkOutcome();
  }
}

function handleHumanMove(moveSpec) {
  if (!matchActive) return;
  const moved = game.makeMove(moveSpec);
  if (!moved) return;
  if (botMoveCount >= 2 && (game.inCheck() || moved.captured || moved.flags?.includes('e') || moved.promotion)) {
    currentQuip = pickContextualQuote({
      personaKey: selectedPersonaKey,
      actor: 'human',
      move: moved,
      isCheck: game.inCheck(),
      isCheckmate: game.chess.isCheckmate(),
      ply: game.getSanHistory().length,
      botCp: null,
      prevBotCp: lastBotCp,
      lastQuote: currentQuip,
    });
  }
  if (!clockTimer && clocks.w !== null) {
    startClockIfTimed();
  }
  refreshUI();
  if (!checkOutcome()) {
    runBotMove();
  }
}

function startNewMatch() {
  gameEpoch++;
  engine.stop();
  engine.reset();
  game.reset();
  boardUI.clearSelection();

  humanSide = els.sideSelect.value;
  boardUI.setOrientation(humanSide);

  const minutes = Number(els.timeSelect.value);
  clocks = minutes > 0 ? { w: minutes * 60 * 1000, b: minutes * 60 * 1000 } : { w: null, b: null };
  stopClock();

  matchActive = true;
  lastBotCp = null;
  botMoveCount = 0;
  currentQuip = getPersona().quip;
  els.gameOverModal.classList.add('hidden');
  refreshUI();

  if (engineReady) {
    setEnginePill('ready', `Live vs ${getPersona().name}`);
  }

  if (humanSide === 'b') {
    if (clocks.w !== null) startClockIfTimed();
    runBotMove();
  }
}

function renderPersonaPicker() {
  const buttons = els.personaPicker.querySelectorAll('.persona-chip');
  buttons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.persona === selectedPersonaKey);
  });
}

function bindEvents() {
  els.personaPicker.querySelectorAll('.persona-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (matchActive && !game.getGameOutcome()) return;
      selectedPersonaKey = btn.dataset.persona;
      renderPersonaPicker();
      startNewMatch();
    });
  });

  els.startMatchBtn.addEventListener('click', () => {
    if (matchActive && !game.getGameOutcome()) return;
    startNewMatch();
  });
  els.playAgainBtn.addEventListener('click', startNewMatch);
  els.closeGameOverBtn.addEventListener('click', () => els.gameOverModal.classList.add('hidden'));

  els.flipBtn.addEventListener('click', () => {
    boardUI.flip();
    refreshUI();
  });

  els.resignBtn.addEventListener('click', () => {
    if (!matchActive || game.getGameOutcome()) return;
    endMatch('You Resigned', `${getPersona().name} wins by resignation.`);
  });

  els.inspectBoardBtn?.addEventListener('click', () => {
    if (matchActive && !game.getGameOutcome()) return;
    els.gameOverModal.classList.add('hidden');
    const params = new URLSearchParams({ mode: selectedPersonaKey });
    const history = game.getUciHistory();
    if (history.length > 0) {
      params.set('moves', history.join(','));
    }
    window.location.href = `test.html?${params.toString()}`;
  });
}

async function bootstrap() {
  renderPersonaPicker();
  bindEvents();
  boardUI.setOrientation(humanSide);
  refreshUI();

  const envCheck = Lc0Engine.checkEnvironment();
  if (!envCheck.ok) {
    els.envWarning.textContent = envCheck.reason;
    els.envWarning.classList.remove('hidden');
    setEnginePill('error', 'COOP/COEP required');
    return;
  }

  try {
    setEnginePill('thinking', 'Connecting to Gotham Arena…');
    await Promise.all([engine.init(), engine.preloadNet(getPersona().netKey)]);
    engineReady = true;
    setEnginePill('ready', `Live vs ${getPersona().name}`);
    refreshUI();
  } catch (err) {
    console.error('Failed to initialize match:', err);
    setEnginePill('error', `Failed to load: ${err.message}`);
  }
}

bootstrap();
