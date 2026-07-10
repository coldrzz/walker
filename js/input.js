const Input = (() => {
  const keys = {};
  const justPressed = {};

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','x','X','z','Z','Enter','Escape',' ','Backspace'].includes(e.key)) {
      e.preventDefault();
    }
    if (!keys[e.key]) {
      justPressed[e.key] = true;
    }
    keys[e.key] = true;
  });

  window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
  });

  function isDown(key) {
    return !!keys[key];
  }

  function wasPressed(key) {
    if (justPressed[key]) {
      justPressed[key] = false;
      return true;
    }
    return false;
  }

  function clearFrame() {
    for (const k in justPressed) {
      justPressed[k] = false;
    }
  }

  function simulateKey(key, pressed) {
    if (pressed) {
      if (!keys[key]) justPressed[key] = true;
      keys[key] = true;
    } else {
      keys[key] = false;
    }
  }

  return { isDown, wasPressed, clearFrame, simulateKey };
})();
