import { getPieceImage } from './pieces.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export class ChessBoardUI {
  constructor(container, { onMoveAttempt, onRequestPromotion }) {
    this.container = container;
    this.onMoveAttempt = onMoveAttempt;
    this.onRequestPromotion = onRequestPromotion;
    this.orientation = 'w';
    this.selectedSquare = null;
    this.legalTargets = new Map();
    this.hintMove = null;
    this.interactive = true;
  }

  setOrientation(color) {
    this.orientation = color;
  }

  flip() {
    this.orientation = this.orientation === 'w' ? 'b' : 'w';
  }

  setInteractive(enabled) {
    this.interactive = enabled;
  }

  setHint(uciMove) {
    if (!uciMove || uciMove.length < 4) {
      this.hintMove = null;
    } else {
      this.hintMove = {
        from: uciMove.slice(0, 2),
        to: uciMove.slice(2, 4),
      };
    }
  }

  clearSelection() {
    this.selectedSquare = null;
    this.legalTargets.clear();
  }

  render(gameState) {
    const grid = gameState.board();
    const checkedSquare = gameState.getCheckedKingSquare();
    const lastMove = gameState.lastMove;
    const ranks = this.orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
    const cols = this.orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

    this.container.innerHTML = '';

    for (let visualRow = 0; visualRow < 8; visualRow++) {
      const r = ranks[visualRow];
      for (let visualCol = 0; visualCol < 8; visualCol++) {
        const c = cols[visualCol];
        const sqName = `${FILES[c]}${8 - r}`;
        const isLight = (r + c) % 2 === 0;
        const piece = grid[r][c];

        const sqEl = document.createElement('div');
        sqEl.className = `square ${isLight ? 'a' : 'b'}`;
        sqEl.dataset.square = sqName;

        if (lastMove && (lastMove.from === sqName || lastMove.to === sqName)) {
          sqEl.classList.add('last-move');
        }
        if (this.selectedSquare === sqName) {
          sqEl.classList.add('selected');
        }
        if (this.hintMove && (this.hintMove.from === sqName || this.hintMove.to === sqName)) {
          sqEl.classList.add('hint-square');
        }
        if (checkedSquare === sqName) {
          sqEl.classList.add('in-check');
        }
        if (this.legalTargets.has(sqName)) {
          sqEl.classList.add(piece ? 'legal-capture' : 'legal-dot');
        }

        if (visualCol === 0) {
          const rankLabel = document.createElement('span');
          rankLabel.className = 'coord-rank';
          rankLabel.textContent = String(8 - r);
          sqEl.appendChild(rankLabel);
        }
        if (visualRow === 7) {
          const fileLabel = document.createElement('span');
          fileLabel.className = 'coord-file';
          fileLabel.textContent = FILES[c];
          sqEl.appendChild(fileLabel);
        }

        if (piece) {
          const img = document.createElement('img');
          img.className = `piece-img ${piece.color === 'w' ? 'white_p' : 'black_p'}`;
          img.src = getPieceImage(piece.color, piece.type);
          img.alt = `${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}`;
          img.draggable = this.interactive && piece.color === gameState.turn();
          img.addEventListener('dragstart', (e) => {
            if (!this.interactive || piece.color !== gameState.turn()) {
              e.preventDefault();
              return;
            }
            this.selectSquare(sqName, gameState);
            e.dataTransfer?.setData('text/plain', sqName);
          });
          sqEl.appendChild(img);
        }

        sqEl.addEventListener('dragover', (e) => {
          if (this.interactive && this.legalTargets.has(sqName)) {
            e.preventDefault();
          }
        });

        sqEl.addEventListener('drop', (e) => {
          e.preventDefault();
          const fromSq = e.dataTransfer?.getData('text/plain') || this.selectedSquare;
          if (!this.interactive || !fromSq || fromSq === sqName) return;
          this.tryMove(fromSq, sqName, gameState);
        });

        sqEl.addEventListener('click', () => {
          this.handleSquareClick(sqName, gameState);
        });

        this.container.appendChild(sqEl);
      }
    }
  }

  selectSquare(sqName, gameState) {
    const piece = gameState.getPiece(sqName);
    if (!piece || piece.color !== gameState.turn()) return false;
    this.selectedSquare = sqName;
    this.legalTargets.clear();
    for (const move of gameState.getLegalMovesFrom(sqName)) {
      this.legalTargets.set(move.to, move);
    }
    return true;
  }

  async handleSquareClick(sqName, gameState) {
    if (!this.interactive) return;

    if (this.selectedSquare && this.legalTargets.has(sqName)) {
      const from = this.selectedSquare;
      await this.tryMove(from, sqName, gameState);
      return;
    }

    if (this.selectedSquare === sqName) {
      this.clearSelection();
      this.render(gameState);
      return;
    }

    if (this.selectSquare(sqName, gameState)) {
      this.render(gameState);
    } else {
      this.clearSelection();
      this.render(gameState);
    }
  }

  async tryMove(from, to, gameState) {
    if (!this.legalTargets.has(to)) return;
    let promotion;
    if (gameState.isPromotionMove(from, to)) {
      promotion = await this.onRequestPromotion(gameState.turn());
      if (!promotion) return;
    }
    this.clearSelection();
    this.hintMove = null;
    this.onMoveAttempt({ from, to, promotion });
  }
}
