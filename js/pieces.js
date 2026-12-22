export const PIECE_IMAGES = {
  w: {
    p: 'images/white_pieces/white_pawn.png',
    n: 'images/white_pieces/white_horse.svg',
    b: 'images/white_pieces/white_bishop.png',
    r: 'images/white_pieces/white_rook.png',
    q: 'images/white_pieces/white_queen.png',
    k: 'images/white_pieces/white_king.webp',
  },
  b: {
    p: 'images/black_pieces/black_pawn.png',
    n: 'images/black_pieces/black_horse.png',
    b: 'images/black_pieces/black_bishop.png',
    r: 'images/black_pieces/black_rook.png',
    q: 'images/black_pieces/black_queen.png',
    k: 'images/black_pieces/black_king.webp',
  },
};

export const PIECE_VALUES = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function getPieceImage(color, type) {
  return PIECE_IMAGES[color]?.[type] ?? '';
}
