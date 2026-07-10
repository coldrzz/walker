(() => {
  const ctx = Renderer.getCtx();
  const zoneLabel = document.getElementById('zone-label');
  const hudScore = document.getElementById('hud-score');

  let gameState = 'title';
  let finalScore = 0;

  // ── Difficulty ─────────────────────────────
  const DIFF_INTERVAL = 150;
  let diffLevel = 0;

  // ── Void ───────────────────────────────────
  let voidY = 0;
  const VOID_START_OFFSET = 20;
  const VOID_BASE_SPEED = 0.87;
  const VOID_ACCEL = 0.00012;
  let voidSpeed = VOID_BASE_SPEED;
  let frameCount = 0;

  // ── Camera ─────────────────────────────────
  let smoothCamX = 0, smoothCamY = 0;
  const CAM_LERP = 0.15;

  // ── Biome label ────────────────────────────
  let lastBiomeName = '';
  let zoneLabelTimer = 0;

  // ── Game-over state ────────────────────────
  const goState = {
    cursor: 0,
    inputMode: false,
    nameInput: '',
    saved: false,
    saving: false,
    canSave: false,
    refreshTimer: 0,
  };

  Renderer.resize();
  Scores.fetchLeaderboard();

  // ── Mobile touch controls ────────────────
  const btnLeft  = document.getElementById('btn-left');
  const btnRight = document.getElementById('btn-right');
  const btnUp    = document.getElementById('btn-up');
  const gameCanvas = Renderer.getCanvas();

  function bindDpad(btn, key) {
    if (!btn) return;
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); btn.classList.add('pressed'); Input.simulateKey(key, true); }, { passive: false });
    btn.addEventListener('touchend',   (e) => { e.preventDefault(); btn.classList.remove('pressed'); Input.simulateKey(key, false); }, { passive: false });
    btn.addEventListener('touchcancel',()  => { btn.classList.remove('pressed'); Input.simulateKey(key, false); });
    btn.addEventListener('mousedown',  (e) => { e.preventDefault(); btn.classList.add('pressed'); Input.simulateKey(key, true); });
    btn.addEventListener('mouseup',    ()  => { btn.classList.remove('pressed'); Input.simulateKey(key, false); });
    btn.addEventListener('mouseleave', ()  => { btn.classList.remove('pressed'); Input.simulateKey(key, false); });
  }
  bindDpad(btnLeft,  'ArrowLeft');
  bindDpad(btnRight, 'ArrowRight');
  bindDpad(btnUp,    'ArrowUp');

  // ── Touch on canvas → tap to confirm / swipe to navigate ──
  let touchStartY = null;
  gameCanvas.addEventListener('touchstart', (e) => {
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  gameCanvas.addEventListener('touchend', (e) => {
    if (touchStartY === null) return;
    const touch = e.changedTouches[0];
    const dy = touch.clientY - touchStartY;
    touchStartY = null;

    if (gameState === 'playing' && Menu.isOpen()) {
      const { x, y } = canvasToGameCoords(touch.clientX, touch.clientY);
      Menu.handleClick(x, y);
      return;
    }

    if (gameState === 'title') {
      Input.simulateKey('Enter', true);
      requestAnimationFrame(() => Input.simulateKey('Enter', false));
      return;
    }

    if (gameState === 'gameover') {
      if (!goState.inputMode) {
        if (Math.abs(dy) > 30) {
          if (goState.canSave && !goState.saved) {
            goState.cursor = goState.cursor === 0 ? 1 : 0;
          }
        } else {
          Input.simulateKey('Enter', true);
          requestAnimationFrame(() => Input.simulateKey('Enter', false));
        }
      }
      return;
    }
  }, { passive: true });

  // ── Canvas click/tap → confirm or menu interaction ──
  function canvasToGameCoords(clientX, clientY) {
    const rect = gameCanvas.getBoundingClientRect();
    const scaleX = gameCanvas.width / rect.width;
    const scaleY = gameCanvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  gameCanvas.addEventListener('click', (e) => {
    if (gameState === 'playing' && Menu.isOpen()) {
      const { x, y } = canvasToGameCoords(e.clientX, e.clientY);
      Menu.handleClick(x, y);
      return;
    }
    if (gameState === 'title') {
      Input.simulateKey('Enter', true);
      requestAnimationFrame(() => Input.simulateKey('Enter', false));
      return;
    }
    if (gameState === 'gameover' && !goState.inputMode) {
      Input.simulateKey('Enter', true);
      requestAnimationFrame(() => Input.simulateKey('Enter', false));
    }
  });

  let nameKeyHandler = null;

  function updateCanSave() {
    goState.canSave = !goState.saved && !goState.saving && Scores.qualifies(finalScore);
    if (!goState.canSave && goState.cursor === 1) goState.cursor = 0;
  }

  function refreshLeaderboard() {
    return Scores.fetchLeaderboard().then(() => {
      updateCanSave();
    });
  }

  function enableNameInput() {
    if (!goState.canSave || goState.saved) return;

    goState.inputMode = true;
    goState.nameInput = '';
    nameKeyHandler = (e) => {
      if (e.key === 'Enter' && goState.nameInput.length > 0 && !goState.saving) {
        goState.saving = true;
        Scores.submitScore(goState.nameInput.trim(), finalScore)
          .then(() => {
            goState.saved = true;
            goState.saving = false;
            goState.inputMode = false;
            updateCanSave();
            window.removeEventListener('keydown', nameKeyHandler, true);
            nameKeyHandler = null;
          })
          .catch(() => {
            goState.saving = false;
          });
        return;
      }
      if (e.key === 'Backspace') {
        goState.nameInput = goState.nameInput.slice(0, -1);
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.key === 'Escape') {
        goState.inputMode = false;
        window.removeEventListener('keydown', nameKeyHandler, true);
        nameKeyHandler = null;
        return;
      }
      if (e.key.length === 1 && goState.nameInput.length < 8) {
        goState.nameInput += e.key.toUpperCase();
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', nameKeyHandler, true);
  }

  function disableNameInput() {
    if (nameKeyHandler) {
      window.removeEventListener('keydown', nameKeyHandler, true);
      nameKeyHandler = null;
    }
    goState.inputMode = false;
  }

  function startGame() {
    disableNameInput();
    gameState = 'playing';
    GameMap.reset();
    Player.reset();
    Renderer.resetFallingObs();
    Renderer.resetDeathAnim();
    frameCount = 0;
    diffLevel = 0;
    Renderer.setDifficulty(0);
    voidSpeed = VOID_BASE_SPEED;

    const TS = GameMap.TILE_SIZE;
    voidY = (Player.SPAWN_Y + VOID_START_OFFSET) * TS;

    const vw = Renderer.viewW(), vh = Renderer.viewH();
    smoothCamX = Player.state.pixelX - vw / 2 + TS / 2;
    smoothCamY = Player.state.pixelY - vh / 2 + TS / 2;

    lastBiomeName = '';
    zoneLabelTimer = 0;
    zoneLabel.classList.remove('visible');
    hudScore.textContent = '';

    goState.cursor = 0;
    goState.inputMode = false;
    goState.nameInput = '';
    goState.saved = false;
    goState.saving = false;
    goState.canSave = false;
    goState.refreshTimer = 0;
  }

  function triggerDeath() {
    Player.state.alive = false;
    Renderer.startDeathAnim(Player.state.pixelX, Player.state.pixelY);
    gameState = 'dying';
  }

  function finishDeath() {
    finalScore = Player.getScore();
    gameState = 'gameover';
    goState.cursor = 0;
    goState.inputMode = false;
    goState.nameInput = '';
    goState.saved = false;
    goState.saving = false;
    goState.canSave = false;
    goState.refreshTimer = 0;
    refreshLeaderboard();
  }

  function gameLoop() {
    switch (gameState) {
      case 'title':    titleUpdate(); break;
      case 'playing':  playingUpdate(); break;
      case 'dying':    dyingUpdate(); break;
      case 'gameover': gameOverUpdate(); break;
    }
    Input.clearFrame();
    requestAnimationFrame(gameLoop);
  }

  function titleUpdate() {
    hudScore.textContent = '';
    zoneLabel.classList.remove('visible');
    if (Input.wasPressed('Enter') || Input.wasPressed('z') || Input.wasPressed('Z') ||
        Input.wasPressed(' ') || Input.wasPressed('x') || Input.wasPressed('X')) {
      startGame();
      return;
    }
    Renderer.renderTitle();
  }

  function playingUpdate() {
    if (Input.wasPressed('x') || Input.wasPressed('X')) {
      if (Menu.isOpen()) Menu.closeMenu(); else Menu.toggle();
    }
    if (Menu.isOpen()) Menu.update(); else Player.update();

    frameCount++;
    voidSpeed = VOID_BASE_SPEED + frameCount * VOID_ACCEL + diffLevel * 0.12;
    if (!Menu.isOpen()) voidY -= voidSpeed;

    const TS = GameMap.TILE_SIZE;
    const pState = Player.state;
    const currentScore = Player.getScore();

    const newDiff = Math.floor(currentScore / DIFF_INTERVAL);
    if (newDiff > diffLevel) {
      diffLevel = newDiff;
      Renderer.setDifficulty(diffLevel);
      Renderer.triggerDiffFlash(diffLevel);
    }

    Renderer.updateFallingObs(smoothCamY, pState.tileY);

    if (pState.alive && Renderer.checkFallingObsCollision(pState.pixelX, pState.pixelY)) {
      triggerDeath();
      renderFrame();
      return;
    }

    if (pState.pixelY + TS >= voidY) {
      triggerDeath();
      renderFrame();
      return;
    }

    const vw = Renderer.viewW(), vh = Renderer.viewH();
    let targetCamX = pState.pixelX - vw / 2 + TS / 2;
    let targetCamY = pState.pixelY - vh / 2 + TS / 2;
    const maxCamX = GameMap.COLS * TS - vw;
    targetCamX = Math.max(0, Math.min(targetCamX, maxCamX));

    smoothCamX += (targetCamX - smoothCamX) * CAM_LERP;
    smoothCamY += (targetCamY - smoothCamY) * CAM_LERP;
    if (Math.abs(targetCamX - smoothCamX) < 0.5) smoothCamX = targetCamX;
    if (Math.abs(targetCamY - smoothCamY) < 0.5) smoothCamY = targetCamY;

    renderFrame();
    Renderer.renderDiffFlash();

    hudScore.textContent = 'PUNTOS ' + currentScore;

    const biomeName = GameMap.getBiomeName(pState.tileY);
    if (biomeName !== lastBiomeName) {
      lastBiomeName = biomeName;
      const palette = GameMap.getPalette(pState.tileY);
      zoneLabel.textContent = biomeName;
      zoneLabel.style.color = palette.secondary;
      zoneLabel.classList.add('visible');
      zoneLabelTimer = 180;
    }
    if (zoneLabelTimer > 0) {
      zoneLabelTimer--;
      if (zoneLabelTimer === 0) zoneLabel.classList.remove('visible');
    }

    if (frameCount % 300 === 0) GameMap.pruneRows(pState.tileY, 100);
  }

  function dyingUpdate() {
    voidY -= voidSpeed * 0.3;
    const finished = Renderer.updateDeathAnim();
    renderFrame();
    if (finished) finishDeath();
  }

  function gameOverUpdate() {
    goState.refreshTimer++;
    if (goState.refreshTimer % 180 === 0) {
      refreshLeaderboard();
    }

    if (goState.inputMode) {
      Renderer.render(smoothCamX, smoothCamY, voidY);
      Renderer.renderGameOver(finalScore, Scores.getBest(), Scores.getCache(), goState);
      return;
    }

    if (goState.canSave && (Input.wasPressed('ArrowUp') || Input.wasPressed('ArrowDown'))) {
      goState.cursor = goState.cursor === 0 ? 1 : 0;
    }

    if (Input.wasPressed('Enter') || Input.wasPressed('z') || Input.wasPressed('Z') || Input.wasPressed(' ')) {
      if (goState.cursor === 0) {
        startGame();
        return;
      }
      if (goState.cursor === 1 && goState.canSave && !goState.saved) {
        enableNameInput();
      }
    }

    Renderer.render(smoothCamX, smoothCamY, voidY);
    Renderer.renderGameOver(finalScore, Scores.getBest(), Scores.getCache(), goState);
  }

  function renderFrame() {
    Renderer.render(smoothCamX, smoothCamY, voidY);
    Menu.render(ctx, Renderer.viewW(), Renderer.viewH());
  }

  requestAnimationFrame(gameLoop);
})();
