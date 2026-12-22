import { Chess } from '../node_modules/chess.js/dist/esm/chess.js';
import { PIECE_VALUES } from './pieces.js';

export class GameState {
  constructor() {
    this.chess = new Chess();
    this.uciMoves = [];
    this.lastMove = null;
  }

  reset() {
    this.chess.reset();
    this.uciMoves = [];
    this.lastMove = null;
  }

  turn() {
    return this.chess.turn();
  }

  fen() {
    return this.chess.fen();
  }

  board() {
    return this.chess.board();
  }

  getPiece(square) {
    return this.chess.get(square);
  }

  getLegalMovesFrom(square) {
    return this.chess.moves({ square, verbose: true });
  }

  isPromotionMove(from, to) {
    const moves = this.getLegalMovesFrom(from);
    return moves.some((m) => m.to === to && Boolean(m.promotion));
  }

  makeMove({ from, to, promotion }) {
    const move = this.chess.move({ from, to, promotion });
    if (!move) return null;
    this.uciMoves.push(`${move.from}${move.to}${move.promotion || ''}`);
    this.lastMove = { from: move.from, to: move.to };
    return move;
  }

  makeUciMove(uci) {
    if (!uci || uci.length < 4) return null;
    let from = uci.slice(0, 2);
    let to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;

    // Normalize Chess960 king-captures-rook castling notation (e.g. e8h8 -> e8g8)
    const castle960Map = {
      e1h1: 'g1',
      e1a1: 'c1',
      e8h8: 'g8',
      e8a8: 'c8',
    };
    const piece = this.chess.get(from);
    if (piece?.type === 'k' && castle960Map[`${from}${to}`]) {
      to = castle960Map[`${from}${to}`];
    }

    return this.makeMove({ from, to, promotion });
  }

  undo() {
    const undone = this.chess.undo();
    if (!undone) return null;
    this.uciMoves.pop();
    const history = this.chess.history({ verbose: true });
    const prev = history[history.length - 1];
    this.lastMove = prev ? { from: prev.from, to: prev.to } : null;
    return undone;
  }

  getUciHistory() {
    return [...this.uciMoves];
  }

  getSanHistory() {
    return this.chess.history();
  }

  inCheck() {
    return this.chess.inCheck();
  }

  getCheckedKingSquare() {
    if (!this.chess.inCheck()) return null;
    const turnColor = this.chess.turn();
    const grid = this.chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = grid[r][c];
        if (piece && piece.color === turnColor && piece.type === 'k') {
          return piece.square;
        }
      }
    }
    return null;
  }

  getGameOutcome() {
    if (!this.chess.isGameOver()) return null;
    if (this.chess.isCheckmate()) {
      const winner = this.chess.turn() === 'w' ? 'Black' : 'White';
      return {
        title: 'Checkmate!',
        subtitle: `${winner} wins the game.`,
      };
    }
    if (this.chess.isStalemate()) {
      return { title: 'Draw — Stalemate', subtitle: 'No legal moves remaining.' };
    }
    if (this.chess.isThreefoldRepetition()) {
      return { title: 'Draw — Repetition', subtitle: 'Position repeated three times.' };
    }
    if (this.chess.isInsufficientMaterial()) {
      return { title: 'Draw — Insufficient Material', subtitle: 'Neither side can force checkmate.' };
    }
    return { title: 'Draw', subtitle: '50-move rule or drawn position.' };
  }

  getMaterialSummary() {
    const startCounts = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const current = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    };

    for (const row of this.chess.board()) {
      for (const sq of row) {
        if (sq && sq.type !== 'k') {
          current[sq.color][sq.type]++;
        }
      }
    }

    // Pieces captured BY White are missing Black pieces, and vice versa
    const capturedByWhite = [];
    const capturedByBlack = [];
    let whiteScore = 0;
    let blackScore = 0;

    for (const type of ['q', 'r', 'b', 'n', 'p']) {
      whiteScore += current.w[type] * PIECE_VALUES[type];
      blackScore += current.b[type] * PIECE_VALUES[type];

      const missingBlack = Math.max(0, startCounts[type] - current.b[type]);
      for (let i = 0; i < missingBlack; i++) capturedByWhite.push({ color: 'b', type });

      const missingWhite = Math.max(0, startCounts[type] - current.w[type]);
      for (let i = 0; i < missingWhite; i++) capturedByBlack.push({ color: 'w', type });
    }

    return {
      capturedByWhite,
      capturedByBlack,
      diff: whiteScore - blackScore,
    };
  }
}
