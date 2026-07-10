const Menu = (() => {
  let open = false;
  let cursor = 0;

  const items = [
    { label: 'PALETA', action: togglePalette, desc: '' },
    { label: 'ZOOM',   action: cycleZoom,     desc: '' },
    { label: 'ANGULO', action: cycleTilt,     desc: '' },
    { label: 'CERRAR', action: closeMenu,     desc: '' },
  ];

  let currentTilt = 10;

  function updateDescs() {
    items[0].desc = Renderer.getInvert() ? 'Invertida' : 'Normal';
    items[1].desc = Renderer.getZoom() + 'x';
    items[2].desc = currentTilt + 'deg';
  }

  function togglePalette() {
    Renderer.setInvert(!Renderer.getInvert());
  }

  function cycleZoom() {
    const z = Renderer.getZoom();
    if (z === 3) Renderer.setZoom(4);
    else if (z === 4) Renderer.setZoom(5);
    else if (z === 5) Renderer.setZoom(6);
    else Renderer.setZoom(3);
  }

  function cycleTilt() {
    const el = document.getElementById('game-container');
    if (currentTilt === 10) currentTilt = 18;
    else if (currentTilt === 18) currentTilt = 0;
    else currentTilt = 10;
    el.style.transform = `perspective(900px) rotateX(${currentTilt}deg)`;
  }

  function closeMenu() {
    open = false;
    cursor = 0;
  }

  function toggle() {
    open = !open;
    cursor = 0;
  }

  function isOpen() { return open; }

  let lastMenuLayout = null;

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

  function handleClick(canvasX, canvasY) {
    if (!open || !lastMenuLayout) return false;
    const { mx, my, menuW, lineH } = lastMenuLayout;
    for (let i = 0; i < items.length; i++) {
      const iy = my + 4 + i * lineH;
      if (canvasX >= mx && canvasX <= mx + menuW && canvasY >= iy && canvasY <= iy + lineH) {
        cursor = i;
        items[i].action();
        updateDescs();
        return true;
      }
    }
    return false;
  }

  function render(ctx, viewW, viewH) {
    if (!open) return;
    updateDescs();

    const palette = GameMap.getPalette(Player.state.tileY);
    const primary = Renderer.getInvert() ? palette.secondary : palette.primary;
    const secondary = Renderer.getInvert() ? palette.primary : palette.secondary;

    const menuW = 120;
    const lineH = 16;
    const menuH = items.length * lineH + 16;
    const mx = viewW - menuW - 8;
    const my = 8;

    lastMenuLayout = { mx, my, menuW, menuH, lineH };

    ctx.fillStyle = secondary;
    ctx.fillRect(mx, my, menuW, menuH);

    ctx.strokeStyle = primary;
    ctx.lineWidth = 1;
    ctx.strokeRect(mx, my, menuW, menuH);
    ctx.strokeRect(mx + 2, my + 2, menuW - 4, menuH - 4);

    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textBaseline = 'top';

    for (let i = 0; i < items.length; i++) {
      const ix = mx + 16;
      const iy = my + 8 + i * lineH;

      if (i === cursor) {
        ctx.fillStyle = primary;
        ctx.fillText('\u25B6', mx + 6, iy);
      }

      ctx.fillStyle = primary;
      ctx.fillText(items[i].label, ix, iy);

      if (items[i].desc) {
        ctx.globalAlpha = 0.5;
        ctx.textAlign = 'right';
        ctx.fillText(items[i].desc, mx + menuW - 8, iy);
        ctx.textAlign = 'left';
        ctx.globalAlpha = 1;
      }
    }
  }

  return { toggle, isOpen, update, render, closeMenu, handleClick };
})();
