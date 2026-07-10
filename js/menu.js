const Menu = (() => {
  let open = false;
  let cursor = 0;

  const items = [
    { label: 'PALETTE',  action: togglePalette, desc: 'Invert colors' },
    { label: 'ZOOM',     action: cycleZoom,     desc: '' },
    { label: 'SPEED',    action: toggleSpeed,   desc: '' },
    { label: 'MAP',      action: toggleMap,     desc: '' },
    { label: 'TILT',     action: cycleTilt,     desc: '' },
    { label: 'SAVE',     action: saveGame,      desc: '' },
    { label: 'LOAD',     action: loadGame,      desc: '' },
    { label: 'CLOSE',    action: closeMenu,     desc: '' },
  ];

  function updateDescs() {
    items[0].desc = Renderer.getInvert() ? 'Inverted' : 'Normal';
    items[1].desc = Renderer.getZoom() + 'x';
    items[2].desc = Player.state.speed === 1 ? 'Walk' : 'Run';
    items[3].desc = Minimap.isVisible() ? 'On' : 'Off';

    items[4].desc = currentTilt + 'deg';
  }

  let currentTilt = 12;

  function togglePalette() {
    Renderer.setInvert(!Renderer.getInvert());
  }

  function cycleZoom() {
    const z = Renderer.getZoom();
    if (z === 2) Renderer.setZoom(3);
    else if (z === 3) Renderer.setZoom(4);
    else Renderer.setZoom(2);
  }

  function toggleSpeed() {
    Player.state.speed = Player.state.speed === 1 ? 2 : 1;
  }

  function toggleMap() {
    Minimap.setVisible(!Minimap.isVisible());
  }

  function cycleTilt() {
    const el = document.getElementById('game-container');
    if (currentTilt === 12) currentTilt = 20;
    else if (currentTilt === 20) currentTilt = 0;
    else currentTilt = 12;
    el.style.transform = `perspective(900px) rotateX(${currentTilt}deg)`;
  }

  function saveGame() {
    const data = {
      tileX: Player.state.tileX,
      tileY: Player.state.tileY,
      dir: Player.state.dir,
      zoom: Renderer.getZoom(),
      invert: Renderer.getInvert(),
      speed: Player.state.speed,
      minimap: Minimap.isVisible(),
      tilt: currentTilt,
    };
    localStorage.setItem('walker_save', JSON.stringify(data));
    flashMsg = 'SAVED!';
    flashTimer = 60;
  }

  function loadGame() {
    const raw = localStorage.getItem('walker_save');
    if (!raw) {
      flashMsg = 'NO DATA';
      flashTimer = 60;
      return;
    }
    const data = JSON.parse(raw);
    Player.setPosition(data.tileX, data.tileY);
    Player.state.dir = data.dir || 'down';
    if (data.zoom) Renderer.setZoom(data.zoom);
    if (data.invert !== undefined) Renderer.setInvert(data.invert);
    if (data.speed) Player.state.speed = data.speed;
    if (data.minimap !== undefined) Minimap.setVisible(data.minimap);
    if (data.tilt !== undefined) {
      currentTilt = data.tilt;
      document.getElementById('game-container').style.transform =
        `perspective(900px) rotateX(${currentTilt}deg)`;
    }
    flashMsg = 'LOADED!';
    flashTimer = 60;
    closeMenu();
  }

  function closeMenu() {
    open = false;
    cursor = 0;
  }

  let flashMsg = '';
  let flashTimer = 0;

  function toggle() {
    open = !open;
    cursor = 0;
  }

  function isOpen() { return open; }

  function update() {
    if (!open) return;

    if (Input.wasPressed('ArrowUp')) {
      cursor = (cursor - 1 + items.length) % items.length;
    }
    if (Input.wasPressed('ArrowDown')) {
      cursor = (cursor + 1) % items.length;
    }
    if (Input.wasPressed('z') || Input.wasPressed('Z') || Input.wasPressed('Enter')) {
      items[cursor].action();
      updateDescs();
    }
    if (Input.wasPressed('Escape')) {
      closeMenu();
    }
  }

  function render(ctx, viewW, viewH) {
    updateDescs();

    if (flashTimer > 0) flashTimer--;
    if (flashTimer > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      const fw = 80;
      const fh = 14;
      const fx = (viewW - fw) / 2;
      const fy = viewH - 24;
      ctx.fillRect(fx, fy, fw, fh);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.strokeRect(fx, fy, fw, fh);
      ctx.fillStyle = '#fff';
      ctx.font = '5px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(flashMsg, viewW / 2, fy + 10);
      ctx.textAlign = 'left';
    }

    if (!open) return;

    const zone = Player.getZone();
    const palette = GameMap.getPalette(zone);
    const primary = Renderer.getInvert() ? palette.secondary : palette.primary;
    const secondary = Renderer.getInvert() ? palette.primary : palette.secondary;

    const menuW = 90;
    const lineH = 12;
    const menuH = items.length * lineH + 14;
    const mx = viewW - menuW - 8;
    const my = 8;

    // Background
    ctx.fillStyle = secondary;
    ctx.fillRect(mx, my, menuW, menuH);

    // Border (double-line Pokemon style)
    ctx.strokeStyle = primary;
    ctx.lineWidth = 1;
    ctx.strokeRect(mx, my, menuW, menuH);
    ctx.strokeRect(mx + 2, my + 2, menuW - 4, menuH - 4);

    // Items
    ctx.font = '5px "Press Start 2P", monospace';
    ctx.textBaseline = 'top';

    for (let i = 0; i < items.length; i++) {
      const ix = mx + 14;
      const iy = my + 7 + i * lineH;

      if (i === cursor) {
        ctx.fillStyle = primary;
        ctx.fillText('\u25B6', mx + 5, iy);
      }

      ctx.fillStyle = primary;
      ctx.fillText(items[i].label, ix, iy);

      if (items[i].desc) {
        ctx.fillStyle = primary;
        ctx.globalAlpha = 0.5;
        const descX = mx + menuW - 6;
        ctx.textAlign = 'right';
        ctx.fillText(items[i].desc, descX, iy);
        ctx.textAlign = 'left';
        ctx.globalAlpha = 1;
      }
    }
  }

  return { toggle, isOpen, update, render, closeMenu };
})();
