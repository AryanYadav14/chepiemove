/* ============================================================================
 * ChepieMove — Discreet Secret Star Portal & Two-Door Security Gate
 * - Renders ONLY a tiny low-profile Star (★) at the very bottom of ChepieMove
 * - Zero changes to any ChepieMove game, bot, review, or CSS behavior
 * - Clicking ★ checks for a valid 4-day signed token:
 *     - Valid token -> opens vault/assistant.html immediately (zero re-entry!)
 *     - Missing / expired (> 4 days) -> Door 1 -> Door 2 PBKDF2-SHA256 modal
 * ============================================================================ */
(function () {
  'use strict';

  const Auth = window.ChepieVaultAuth;
  if (!Auth) return;

  // Inject isolated scoped CSS for the discreet Star trigger and 2-door modal
  const style = document.createElement('style');
  style.textContent = `
    .cm-star-footer {
      width: 100%;
      display: flex;
      justify-content: flex-end;
      align-items: center;
      padding: 6px 14px 10px;
      margin-top: 8px;
      pointer-events: none;
    }
    .cm-star-btn {
      pointer-events: auto;
      appearance: none;
      background: transparent;
      border: none;
      color: rgba(255, 255, 255, 0.16);
      font-size: 13px;
      line-height: 1;
      padding: 6px 8px;
      border-radius: 6px;
      cursor: default;
      transition: color 0.25s ease, transform 0.2s ease, opacity 0.25s ease;
      user-select: none;
    }
    .cm-star-btn:hover {
      color: rgba(245, 180, 65, 0.72);
      cursor: pointer;
      transform: scale(1.12);
    }
    .cm-star-btn:focus-visible {
      outline: 1px solid rgba(245, 180, 65, 0.45);
      color: rgba(245, 180, 65, 0.8);
    }

    .cm-gate-backdrop {
      position: fixed;
      inset: 0;
      z-index: 99999;
      background: rgba(7, 10, 16, 0.84);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .cm-gate-backdrop[hidden] { display: none !important; }

    .cm-gate-dialog {
      width: 100%;
      max-width: 370px;
      background: #141923;
      border: 1px solid #263146;
      border-radius: 14px;
      padding: 24px 22px 20px;
      color: #e6edf7;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .cm-gate-dialog.shake {
      animation: cmGateShake 0.34s ease;
    }
    @keyframes cmGateShake {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-8px); }
      45% { transform: translateX(8px); }
      70% { transform: translateX(-5px); }
    }
    .cm-gate-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .cm-gate-steps {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #8b98b0;
    }
    .cm-gate-pill {
      padding: 3px 9px;
      border-radius: 999px;
      background: #1c2434;
      border: 1px solid #2c3850;
    }
    .cm-gate-pill.active {
      background: rgba(59, 130, 246, 0.2);
      border-color: #3b82f6;
      color: #93c5fd;
    }
    .cm-gate-pill.done {
      background: rgba(16, 185, 129, 0.16);
      border-color: rgba(16, 185, 129, 0.5);
      color: #34d399;
    }
    .cm-gate-close {
      appearance: none;
      background: transparent;
      border: none;
      color: #8b98b0;
      font-size: 18px;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 6px;
    }
    .cm-gate-close:hover { color: #fff; background: rgba(255,255,255,0.08); }
    .cm-gate-title {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 700;
    }
    .cm-gate-sub {
      margin: 0;
      font-size: 0.82rem;
      color: #8b98b0;
    }
    .cm-gate-input {
      width: 100%;
      background: #0b0f17;
      border: 1px solid #2c3850;
      border-radius: 9px;
      color: #fff;
      font-size: 1.25rem;
      letter-spacing: 0.35em;
      text-align: center;
      padding: 11px 14px;
      outline: none;
    }
    .cm-gate-input:focus {
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.22);
    }
    .cm-gate-err {
      min-height: 18px;
      font-size: 0.79rem;
      color: #fca5a5;
      text-align: center;
    }
    .cm-gate-submit {
      width: 100%;
      appearance: none;
      border: 1px solid #3b82f6;
      background: #3b82f6;
      color: #fff;
      font-size: 0.88rem;
      font-weight: 700;
      padding: 10px 14px;
      border-radius: 8px;
      cursor: pointer;
    }
    .cm-gate-submit:hover:not(:disabled) { background: #2563eb; }
    .cm-gate-submit:disabled { opacity: 0.55; cursor: not-allowed; }
  `;
  document.head.appendChild(style);

  const starBtn = document.getElementById('cmStarPortal');
  if (!starBtn) return;

  // Build 2-door modal dynamically so ChepieMove's HTML stays ultra-clean
  const backdrop = document.createElement('div');
  backdrop.className = 'cm-gate-backdrop';
  backdrop.hidden = true;
  backdrop.innerHTML = `
    <div class="cm-gate-dialog" id="cmGateDialog" role="dialog" aria-modal="true" aria-label="Gate">
      <div class="cm-gate-top">
        <div class="cm-gate-steps">
          <span class="cm-gate-pill active" id="cmGateStep1">Door 1</span>
          <span>→</span>
          <span class="cm-gate-pill" id="cmGateStep2">Door 2</span>
        </div>
        <button type="button" class="cm-gate-close" id="cmGateCloseBtn" aria-label="Close">✕</button>
      </div>
      <h3 class="cm-gate-title" id="cmGateTitle">Security Door 1 of 2</h3>
      <p class="cm-gate-sub" id="cmGateSub">Enter the first passcode to proceed to Door 2.</p>
      <form id="cmGateForm" autocomplete="off" style="display:flex;flex-direction:column;gap:11px;">
        <input
          id="cmGateInput"
          class="cm-gate-input"
          type="password"
          inputmode="numeric"
          maxlength="12"
          placeholder="••••"
          autocomplete="off"
          required
        />
        <div class="cm-gate-err" id="cmGateErr"></div>
        <button type="submit" class="cm-gate-submit" id="cmGateSubmit">Continue</button>
      </form>
    </div>
  `;
  document.body.appendChild(backdrop);

  const dialog = document.getElementById('cmGateDialog');
  const step1El = document.getElementById('cmGateStep1');
  const step2El = document.getElementById('cmGateStep2');
  const titleEl = document.getElementById('cmGateTitle');
  const subEl = document.getElementById('cmGateSub');
  const formEl = document.getElementById('cmGateForm');
  const inputEl = document.getElementById('cmGateInput');
  const errEl = document.getElementById('cmGateErr');
  const submitBtn = document.getElementById('cmGateSubmit');
  const closeBtn = document.getElementById('cmGateCloseBtn');

  let stage = 1;

  function setStage(s) {
    stage = s;
    inputEl.value = '';
    errEl.textContent = '';
    if (s === 1) {
      Auth.startGateSession();
      step1El.className = 'cm-gate-pill active';
      step1El.textContent = 'Door 1';
      step2El.className = 'cm-gate-pill';
      step2El.textContent = 'Door 2';
      titleEl.textContent = 'Security Door 1 of 2';
      subEl.textContent = 'Enter the first passcode to proceed to Door 2.';
      submitBtn.textContent = 'Continue';
    } else {
      step1El.className = 'cm-gate-pill done';
      step1El.textContent = '✓ Door 1';
      step2El.className = 'cm-gate-pill active';
      step2El.textContent = 'Door 2';
      titleEl.textContent = 'Security Door 2 of 2';
      subEl.textContent = 'Door 1 unlocked. Enter the second passcode.';
      submitBtn.textContent = 'Unlock';
    }
    setTimeout(() => inputEl.focus(), 40);
  }

  function shake(msg) {
    errEl.textContent = msg;
    dialog.classList.remove('shake');
    void dialog.offsetWidth;
    dialog.classList.add('shake');
    inputEl.select();
  }

  function closeModal() {
    Auth.startGateSession();
    backdrop.hidden = true;
    inputEl.value = '';
    errEl.textContent = '';
  }

  closeBtn.addEventListener('click', closeModal);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !backdrop.hidden) closeModal();
  });

  starBtn.addEventListener('click', async () => {
    // Check 4-day cryptographic token first -> instant entry if still valid!
    const session = await Auth.validateSession();
    if (session.valid) {
      window.location.href = 'vault/assistant.html';
      return;
    }
    backdrop.hidden = false;
    setStage(1);
  });

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = inputEl.value.trim();
    if (!code) return;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Verifying…';
    try {
      if (stage === 1) {
        const res = await Auth.verifyDoor1(code);
        if (res.ok) {
          setStage(2);
        } else if (res.locked) {
          shake(`Locked for ${res.retryAfterSec}s due to repeated failures.`);
        } else {
          shake('Access denied — Door 1.');
        }
      } else {
        const res = await Auth.verifyDoor2(code);
        if (res.ok) {
          window.location.href = 'vault/assistant.html';
          return;
        }
        if (res.needsDoor1) {
          setStage(1);
          shake('Door 1 expired — enter Door 1 again.');
        } else if (res.locked) {
          shake(`Locked for ${res.retryAfterSec}s due to repeated failures.`);
        } else {
          shake('Access denied — Door 2.');
        }
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = stage === 1 ? 'Continue' : 'Unlock';
    }
  });
})();
