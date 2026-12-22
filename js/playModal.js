const MODAL_ID = 'playLiveModal';

const OPTIONS = [
  {
    mode: 'easy',
    name: 'Blindfold Gotham',
    badge: 'EASY',
    badgeClass: 'diff-easy',
    img: 'images/main-imgs/blindfold-gotham.png',
    desc: 'Forgiving & blindfolded',
  },
  {
    mode: 'medium',
    name: 'Neutral Gotham',
    badge: 'MEDIUM',
    badgeClass: 'diff-medium',
    img: 'images/main-imgs/neutral-gotham.png',
    desc: 'Balanced positional play',
  },
  {
    mode: 'hard',
    name: 'Evil Gotham',
    badge: 'HARD',
    badgeClass: 'diff-hard',
    img: 'images/main-imgs/evil-gotham.png',
    desc: 'Chaotic sacrifices',
  },
  {
    mode: 'extreme',
    name: 'Mitten-Licker Gotham',
    badge: 'EXTREME',
    badgeClass: 'diff-extreme',
    img: 'images/main-imgs/mitten-licker-gotham.png',
    desc: 'Unhinged deep search',
  },
];

function ensurePlayLiveModal() {
  let modal = document.getElementById(MODAL_ID);
  if (modal) return modal;

  modal = document.createElement('div');
  modal.id = MODAL_ID;
  modal.className = 'modal-backdrop hidden';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Choose Play Live opponent');

  modal.innerHTML = `
    <div class="modal-card play-modal-card">
      <div class="play-modal-head">
        <div>
          <div class="eyebrow" style="margin-bottom: 4px;">PLAY LIVE</div>
          <h3>Choose Your Opponent</h3>
        </div>
        <button type="button" class="announcement-close" id="closePlayModalBtn" aria-label="Close">&times;</button>
      </div>
      <div class="play-modal-grid">
        ${OPTIONS.map(
          (opt) => `
          <a href="play.html?mode=${opt.mode}" class="play-modal-option">
            <img src="${opt.img}" alt="${opt.name}" />
            <div class="play-modal-meta">
              <div class="play-modal-top">
                <strong>${opt.name}</strong>
                <span class="diff-badge-inline ${opt.badgeClass}">${opt.badge}</span>
              </div>
              <span>${opt.desc}</span>
            </div>
          </a>
        `
        ).join('')}
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector('#closePlayModalBtn')?.addEventListener('click', () => {
    modal.classList.add('hidden');
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      modal.classList.add('hidden');
    }
  });

  return modal;
}

export function initPlayLiveTriggers() {
  const triggers = document.querySelectorAll('a[href="play.html"]');
  if (triggers.length === 0) return;

  const modal = ensurePlayLiveModal();
  triggers.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      modal.classList.remove('hidden');
    });
  });
}

initPlayLiveTriggers();
