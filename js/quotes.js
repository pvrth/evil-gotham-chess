export const PERSONA_TRAITS = {
  easy: 'Chill • Forgiving • Casual',
  medium: 'Calm • Calculated • Positional',
  hard: 'Aggressive • Tactical • Ruthless',
  extreme: 'Unhinged • Chaotic • Disrespectful',
};

export const PERSONA_QUOTES = {
  easy: {
    opening: [
      "I can't even see the board.",
      "We'll figure it out.",
      'Take your time, buddy.',
      "I'm playing on vibes.",
    ],
    checkmate: ['Even I saw that coming.', "We'll figure it out."],
    checkForBot: ['Even I saw that coming.', "I'm playing on vibes."],
    checkAgainstBot: ["I'm literally blindfolded.", 'Interesting choice...', 'A little mistake, no worries.'],
    humanBlunder: ['You had one job.', 'Even I saw that coming.', 'A little mistake, no worries.'],
    botBehind: ["I'm literally blindfolded.", "I'm playing on vibes.", 'A little mistake, no worries.'],
    capture: ["Let's keep it simple.", 'Interesting choice...', "We'll figure it out."],
    special: ['Interesting choice...', "I'm literally blindfolded."],
    general: [
      "I can't even see the board.",
      "We'll figure it out.",
      'Take your time, buddy.',
      'Interesting choice...',
      "I'm literally blindfolded.",
      'You had one job.',
      'A little mistake, no worries.',
      "Let's keep it simple.",
      'Even I saw that coming.',
      "I'm playing on vibes.",
    ],
  },
  medium: {
    opening: [
      "Let's think about this.",
      'One move at a time.',
      "I see what you're trying to do.",
    ],
    checkmate: ['Patience wins games.', 'Small inaccuracies add up.'],
    checkForBot: ['Your king looks uncomfortable.', 'Patience wins games.'],
    checkAgainstBot: ["Let's think about this.", 'This position is interesting.'],
    humanBlunder: ["That's not quite right.", 'There is a better move.', 'Small inaccuracies add up.'],
    botBehind: ["Let's think about this.", 'One move at a time.', 'Patience wins games.'],
    capture: ["Let's simplify.", "I see what you're trying to do."],
    special: ['This position is interesting.', "I see what you're trying to do."],
    general: [
      "Let's think about this.",
      "That's not quite right.",
      'There is a better move.',
      'Patience wins games.',
      "I see what you're trying to do.",
      'This position is interesting.',
      'One move at a time.',
      'Your king looks uncomfortable.',
      'Small inaccuracies add up.',
      "Let's simplify.",
    ],
  },
  hard: {
    opening: ['I HAVE A PLAN.', 'THIS WAS ALL PREP.', "YOU'RE WALKING INTO IT."],
    checkmate: ['NO MERCY.', 'THIS WAS ALL PREP.', 'YOUR POSITION IS COLLAPSING.'],
    checkForBot: ['THE KING IS EXPOSED.', 'NO MERCY.', 'CALCULATE AGAIN.'],
    checkAgainstBot: ['CALCULATE AGAIN.', 'I HAVE A PLAN.', 'THIS WAS ALL PREP.'],
    humanBlunder: ['YOU FOOL.', "THAT'S A FREE PIECE.", "YOU'RE WALKING INTO IT.", 'YOUR POSITION IS COLLAPSING.'],
    botBehind: ['I SACRIFICED EVERYTHING.', 'THIS WAS ALL PREP.', 'I HAVE A PLAN.'],
    capture: ["THAT'S A FREE PIECE.", 'NO MERCY.'],
    special: ['THIS WAS ALL PREP.', 'CALCULATE AGAIN.'],
    general: [
      'YOU FOOL.',
      'THE KING IS EXPOSED.',
      'I HAVE A PLAN.',
      "THAT'S A FREE PIECE.",
      "YOU'RE WALKING INTO IT.",
      'NO MERCY.',
      'CALCULATE AGAIN.',
      'YOUR POSITION IS COLLAPSING.',
      'I SACRIFICED EVERYTHING.',
      'THIS WAS ALL PREP.',
    ],
  },
  extreme: {
    opening: ['THE CAT HAS CALCULATED.', "I'M PLAYING 4D CHESS.", 'THE MITTEN KNOWS.'],
    checkmate: ['MEOW. CHECKMATE.', 'YOU CANNOT ESCAPE.'],
    checkForBot: ['YOU CANNOT ESCAPE.', 'MEOW. CHECKMATE.', 'THE CAT HAS CALCULATED.'],
    checkAgainstBot: ['WHAT IS HAPPENING?', 'CHAT, IS THIS LEGAL?', 'THIS IS BEYOND CHESS.'],
    botCapturedRook: ['YOUR ROOK IS MY SNACK.', 'THE MITTEN KNOWS.'],
    humanBlunder: ['WHAT DID I JUST WITNESS?', 'YOU CANNOT ESCAPE.', "I'M NOT EVEN HUMAN."],
    botBehind: ['WHAT IS HAPPENING?', "I'M PLAYING 4D CHESS.", 'I HAVE NO WEAKNESSES.'],
    capture: ['YOUR ROOK IS MY SNACK.', 'WHAT DID I JUST WITNESS?', 'THE MITTEN KNOWS.'],
    special: ['CHAT, IS THIS LEGAL?', 'THIS IS BEYOND CHESS.'],
    general: [
      'WHAT IS HAPPENING?',
      'CHAT, IS THIS LEGAL?',
      "I'M NOT EVEN HUMAN.",
      'THE CAT HAS CALCULATED.',
      'YOU CANNOT ESCAPE.',
      'WHAT DID I JUST WITNESS?',
      'THIS IS BEYOND CHESS.',
      "I'M PLAYING 4D CHESS.",
      'THE MITTEN KNOWS.',
      'YOUR ROOK IS MY SNACK.',
      'I HAVE NO WEAKNESSES.',
      'MEOW. CHECKMATE.',
    ],
  },
};

function pickNonRepeating(pool, lastQuote) {
  if (!pool || pool.length === 0) return '';
  const filtered = pool.filter((q) => q !== lastQuote);
  const candidates = filtered.length > 0 ? filtered : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function pickContextualQuote({
  personaKey,
  actor,
  move,
  isCheck,
  isCheckmate,
  ply,
  botCp,
  prevBotCp,
  botMaterialDiff,
  lastQuote,
}) {
  const bank = PERSONA_QUOTES[personaKey] || PERSONA_QUOTES.hard;

  if (isCheckmate || (botCp !== null && botCp >= 9000)) {
    return pickNonRepeating(bank.checkmate, lastQuote);
  }

  if (actor === 'bot' && move?.captured === 'r' && bank.botCapturedRook) {
    return pickNonRepeating(bank.botCapturedRook, lastQuote);
  }

  const isSpecial =
    move?.flags?.includes('e') ||
    Boolean(move?.promotion) ||
    move?.flags?.includes('k') ||
    move?.flags?.includes('q');
  if (isSpecial) {
    return pickNonRepeating(bank.special, lastQuote);
  }

  if (isCheck) {
    return pickNonRepeating(actor === 'bot' ? bank.checkForBot : bank.checkAgainstBot, lastQuote);
  }

  const swing = botCp !== null && prevBotCp !== null ? botCp - prevBotCp : 0;
  if ((botCp !== null && botCp >= 200) || swing >= 120) {
    return pickNonRepeating(bank.humanBlunder, lastQuote);
  }

  if ((botCp !== null && botCp <= -150) || (botMaterialDiff !== undefined && botMaterialDiff <= -3)) {
    return pickNonRepeating(bank.botBehind, lastQuote);
  }

  if (move?.captured) {
    return pickNonRepeating(bank.capture, lastQuote);
  }

  if (ply <= 6) {
    return pickNonRepeating(bank.opening, lastQuote);
  }

  return pickNonRepeating(bank.general, lastQuote);
}
