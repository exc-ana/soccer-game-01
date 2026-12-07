// input.js — keyboard and mouse, kept in one place so the game never reads the DOM twice.
// Move: WASD or arrows. Sprint: hold Shift. Pass: Space or K, or left-click toward the
// cursor. Shoot: J or L, or Shift+click at the cursor. R restarts after full time.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    justPressed: new Set(), // edge-triggered actions, seen even if key up came within one frame
    mouseX: 0, mouseY: 0,
    mouseDown: false,
    clicked: null,      // {x, y, shoot} consumed once by the game loop
    anyKeyPressed: false,
    used: false,        // true once the human has driven the game at all
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    Space: 'pass', KeyK: 'pass',
    KeyJ: 'shoot', KeyL: 'shoot',
    KeyR: 'restart', Enter: 'restart',
  };

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'pass'].includes(action)) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(action);
      input.justPressed.add(action);
      input.anyKeyPressed = true;
      input.used = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(e);
    input.mouseX = p.x; input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPos(e);
    input.mouseDown = true;
    input.used = true;
    input.clicked = { x: p.x, y: p.y, shoot: input.keys.has('sprint') || e.button === 2 };
    input.mouseX = p.x; input.mouseY = p.y;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

/** The movement direction the keys ask for right now, or null when still. */
export function moveDirection(input) {
  let dx = 0, dy = 0;
  if (input.keys.has('left')) dx -= 1;
  if (input.keys.has('right')) dx += 1;
  if (input.keys.has('up')) dy -= 1;
  if (input.keys.has('down')) dy += 1;
  if (dx === 0 && dy === 0) return null;
  return { dx, dy };
}

export function pressed(input, action) {
  // Held keys count, and so does a tap that landed between two frames.
  return input.keys.has(action) || input.justPressed.has(action);
}

/** Clear the edge-triggered taps once the frame has read them. */
export function clearJustPressed(input) {
  input.justPressed.clear();
}

/** Take and clear the pending click, if the player clicked since the last frame. */
export function takeClick(input) {
  const c = input.clicked;
  input.clicked = null;
  return c;
}
