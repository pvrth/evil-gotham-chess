const GUIDE_CONTENT = {
  play: {
    title: 'Playing Against Evil Gotham',
    steps: [
      'Click <strong>Play Evil Gotham</strong> to open the board arena.',
      'Pick White or Black, then click or drag any piece to make your move.',
      'Adjust the <strong>Search Nodes</strong> slider to control how deep Evil Gotham thinks.',
      'Use <strong>Ask Hint</strong> anytime to highlight the best move and top continuations.',
    ],
  },
  brains: {
    title: 'Switching Personalities',
    steps: [
      'Open the <strong>Gotham Brain</strong> dropdown inside Match Setup.',
      'Choose <strong>Evil Gyal v6</strong> for aggressive, sacrificial attacking chess.',
      'Choose <strong>Good Gyal v5</strong> for solid positional play, or <strong>Tiny Gyal v8</strong> for near-instant replies.',
      'You can switch personalities at any point—even mid-game.',
    ],
  },
  custom: {
    title: 'Loading Custom Brains',
    steps: [
      'Select <strong>Custom Weights (.pb / .pb.gz)…</strong> from the Gotham Brain menu.',
      'Pick any small CPU-friendly weight file from your device.',
      'Compressed <code>.pb.gz</code> files are unpacked automatically in your browser.',
      'Start playing right away against your custom neural brain.',
    ],
  },
  hints: {
    title: 'Hints, Undo & Board Controls',
    steps: [
      'Click <strong>Ask Hint</strong> to highlight the strongest move and view the top 3 lines.',
      'Use <strong>Undo</strong> to take back your last move and try a different idea.',
      'Click <strong>Flip Board</strong> to view the position from the other side.',
      'Click <strong>Copy FEN</strong> anytime to share or analyze the current board state.',
    ],
  },
};

document.getElementById('closeAnnouncementBtn')?.addEventListener('click', () => {
  document.getElementById('announcementBar')?.classList.add('hidden');
});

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

function playLaserReveal() {
  const hero = document.getElementById('hero');
  const words = [
    document.getElementById('heroWord0'),
    document.getElementById('heroWord1'),
    document.getElementById('heroWord2'),
    document.getElementById('heroWord3'),
  ].filter(Boolean);
  const eyeLeft = document.getElementById('eyeLeft');
  const eyeRight = document.getElementById('eyeRight');
  const overlay = document.getElementById('laserOverlay');
  const leftGlow = document.getElementById('laserLeftGlow');
  const leftCore = document.getElementById('laserLeftCore');
  const rightGlow = document.getElementById('laserRightGlow');
  const rightCore = document.getElementById('laserRightCore');
  const impact = document.getElementById('laserImpact');

  if (!hero || words.length !== 4 || !eyeLeft || !eyeRight || !overlay) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    words.forEach((w) => w.classList.add('is-revealed'));
    return;
  }

  const aimAtWord = (wordEl) => {
    const heroRect = hero.getBoundingClientRect();
    const lRect = eyeLeft.getBoundingClientRect();
    const rRect = eyeRight.getBoundingClientRect();
    const wRect = wordEl.getBoundingClientRect();

    const lx = lRect.left + lRect.width / 2 - heroRect.left;
    const ly = lRect.top + lRect.height / 2 - heroRect.top;
    const rx = rRect.left + rRect.width / 2 - heroRect.left;
    const ry = rRect.top + rRect.height / 2 - heroRect.top;
    const tx = wRect.left + wRect.width * 0.5 - heroRect.left;
    const ty = wRect.top + wRect.height * 0.52 - heroRect.top;

    for (const line of [leftGlow, leftCore]) {
      line?.setAttribute('x1', lx);
      line?.setAttribute('y1', ly);
      line?.setAttribute('x2', tx);
      line?.setAttribute('y2', ty);
    }
    for (const line of [rightGlow, rightCore]) {
      line?.setAttribute('x1', rx);
      line?.setAttribute('y1', ry);
      line?.setAttribute('x2', tx);
      line?.setAttribute('y2', ty);
    }
    impact?.setAttribute('cx', tx);
    impact?.setAttribute('cy', ty);
    impact?.setAttribute('r', '20');
  };

  // 4 rapid laser strikes across 1.5s, revealing each word as the laser hits it
  const strikeTimes = [100, 460, 820, 1180];

  strikeTimes.forEach((t, idx) => {
    setTimeout(() => {
      eyeLeft.classList.add('is-active');
      eyeRight.classList.add('is-active');
      aimAtWord(words[idx]);
      overlay.classList.add('is-firing');
      words[idx].classList.add('is-revealed');
    }, t);

    setTimeout(() => {
      overlay.classList.remove('is-firing');
    }, t + 210);
  });

  // Turn off eye glow right as the 1.5s sequence finishes
  setTimeout(() => {
    overlay.classList.remove('is-firing');
    eyeLeft.classList.remove('is-active');
    eyeRight.classList.remove('is-active');
  }, 1500);
}

window.addEventListener('load', () => {
  requestAnimationFrame(() => playLaserReveal());
});
