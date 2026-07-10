// Minimap disabled for survival mode
const Minimap = (() => {
  const canvas = document.getElementById('minimap-canvas');
  canvas.style.display = 'none';

  function render() {}
  function setVisible() {}
  function isVisible() { return false; }

  return { render, setVisible, isVisible };
})();
