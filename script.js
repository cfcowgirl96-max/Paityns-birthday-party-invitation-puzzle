
(() => {
  const rows = 3, cols = 3;
  const board = document.getElementById('board');
  const tray = document.getElementById('tray');
  const audio = document.getElementById('inviteAudio');
  const overlay = document.getElementById('doneOverlay');
  const replayBtn = document.getElementById('replayBtn');
  const confettiCanvas = document.getElementById('confetti');
  const ctx = confettiCanvas.getContext('2d');

  let primed = false;
  let placed = 0;
  const total = rows * cols;

  // Build grid cells
  const cells = [];
  for (let r = 0; r < rows; r++){
    for (let c = 0; c < cols; c++){
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.r = r;
      cell.dataset.c = c;
      board.appendChild(cell);
      cells.push(cell);
    }
  }

  function primeAudioOnce(){
    if (primed) return;
    primed = true;
    // iOS: a user gesture is required. We'll "unlock" the audio on first tap.
    try{
      audio.muted = true;
      const p = audio.play();
      if (p && p.then){
        p.then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = false;
        }).catch(() => {
          // If it fails, we'll still try again on completion
          audio.muted = false;
        });
      } else {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
      }
    }catch(e){
      // ignore
    }
  }

  // Prime audio on first interaction anywhere
  window.addEventListener('pointerdown', primeAudioOnce, { once: true, passive: true });

  function setBoardVars(){
    // Keep it big but not too tall on small phones
    const vw = Math.min(window.innerWidth, 980);
    const vh = window.innerHeight;
    const size = Math.min(vw * 0.86, 520, vh * 0.48); // tuned for iPhone
    document.documentElement.style.setProperty('--board', `${Math.max(280, size)}px`);
  }
  setBoardVars();
  window.addEventListener('resize', setBoardVars);

  // Create pieces
  const pieces = [];
  for (let r = 0; r < rows; r++){
    for (let c = 0; c < cols; c++){
      const p = document.createElement('div');
      p.className = 'piece';
      p.dataset.r = r;
      p.dataset.c = c;
      // background-position is set with CSS vars: board is divided into 3x3
      p.style.backgroundPosition = `${(-c * 100/ (cols-1 || 1))}% ${(-r * 100/ (rows-1 || 1))}%`;
      tray.appendChild(p);
      pieces.push(p);
    }
  }

  function randomizeTrayPositions(){
    const rect = tray.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--board')) || 360;
    const pw = size / cols;
    const ph = size / rows;

    pieces.forEach((p, i) => {
      if (p.classList.contains('locked')) return;
      const pad = 10;
      const maxX = Math.max(pad, rect.width - pw - pad);
      const maxY = Math.max(pad, rect.height - ph - pad);
      const x = pad + Math.random() * (maxX - pad);
      const y = pad + Math.random() * (maxY - pad);
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      p.style.zIndex = `${10 + i}`;
    });
  }
  randomizeTrayPositions();
  window.addEventListener('resize', () => setTimeout(randomizeTrayPositions, 80));

  let drag = null;

  function onDown(e){
    const target = e.currentTarget;
    if (target.classList.contains('locked')) return;

    primeAudioOnce(); // in case user starts by dragging

    const rect = target.getBoundingClientRect();
    const trayRect = tray.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;

    drag = {
      el: target,
      pointerId: e.pointerId,
      startX, startY,
      origLeft: parseFloat(target.style.left || '0'),
      origTop: parseFloat(target.style.top || '0'),
      offsetX: startX - rect.left,
      offsetY: startY - rect.top,
      trayRect
    };

    target.setPointerCapture(e.pointerId);
    target.style.zIndex = '999';
  }

  function onMove(e){
    if (!drag || e.pointerId !== drag.pointerId) return;
    const trayRect = drag.trayRect;
    const x = e.clientX - trayRect.left - drag.offsetX;
    const y = e.clientY - trayRect.top - drag.offsetY;
    drag.el.style.left = `${x}px`;
    drag.el.style.top = `${y}px`;
  }

  function cellFromPoint(x, y){
    // Find which board cell the pointer is over
    for (const cell of cells){
      const r = cell.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom){
        return cell;
      }
    }
    return null;
  }

  function onUp(e){
    if (!drag || e.pointerId !== drag.pointerId) return;
    const el = drag.el;

    const cell = cellFromPoint(e.clientX, e.clientY);
    if (cell && !cell.classList.contains('filled')){
      const cr = parseInt(cell.dataset.r, 10);
      const cc = parseInt(cell.dataset.c, 10);
      const pr = parseInt(el.dataset.r, 10);
      const pc = parseInt(el.dataset.c, 10);

      if (cr === pr && cc === pc){
        // lock in
        cell.classList.add('filled');
        el.classList.add('locked');
        el.style.left = '0px';
        el.style.top = '0px';
        el.style.zIndex = '1';
        cell.appendChild(el);
        placed += 1;

        if (placed === total){
          onComplete();
        }
        cleanupDrag();
        return;
      }
    }

    // Not correct: gently snap back to a new random spot in tray
    const rect = tray.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--board')) || 360;
    const pw = size / cols;
    const ph = size / rows;
    const pad = 10;
    const maxX = Math.max(pad, rect.width - pw - pad);
    const maxY = Math.max(pad, rect.height - ph - pad);
    const x = pad + Math.random() * (maxX - pad);
    const y = pad + Math.random() * (maxY - pad);

    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.zIndex = `${100 + Math.floor(Math.random()*50)}`;

    cleanupDrag();
  }

  function cleanupDrag(){
    if (!drag) return;
    try{ drag.el.releasePointerCapture(drag.pointerId); } catch {}
    drag = null;
  }

  pieces.forEach(p => {
    p.addEventListener('pointerdown', onDown);
  });
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);

  // Confetti (lightweight)
  let confetti = [];
  function resizeCanvas(){
    confettiCanvas.width = window.innerWidth * devicePixelRatio;
    confettiCanvas.height = window.innerHeight * devicePixelRatio;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  function startConfetti(){
    confetti = [];
    const W = confettiCanvas.width, H = confettiCanvas.height;
    const count = 180;
    for (let i=0;i<count;i++){
      confetti.push({
        x: Math.random()*W,
        y: -Math.random()*H*0.2,
        vx: (Math.random()-0.5)*2.2*devicePixelRatio,
        vy: (2.2 + Math.random()*4.2)*devicePixelRatio,
        r: (3 + Math.random()*5)*devicePixelRatio,
        a: Math.random()*Math.PI*2,
        va: (Math.random()-0.5)*0.22,
      });
    }
    let t0 = performance.now();

    function tick(t){
      const dt = Math.min(32, t - t0);
      t0 = t;

      ctx.clearRect(0,0,confettiCanvas.width, confettiCanvas.height);
      for (const p of confetti){
        p.x += p.vx * (dt/16);
        p.y += p.vy * (dt/16);
        p.a += p.va * (dt/16);
        p.vy += 0.02*devicePixelRatio*(dt/16);

        // simple palette without hardcoding a single color: vary by angle using HSL
        const hue = (p.x / confettiCanvas.width) * 360;
        ctx.fillStyle = `hsla(${hue}, 90%, 60%, 0.95)`;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.fillRect(-p.r, -p.r*0.55, p.r*2, p.r*1.1);
        ctx.restore();
      }

      if (confetti.some(p => p.y < confettiCanvas.height + 50*devicePixelRatio)){
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0,0,confettiCanvas.width, confettiCanvas.height);
      }
    }
    requestAnimationFrame(tick);
  }

  function onComplete(){
    overlay.classList.add('show');
    overlay.setAttribute('aria-hidden', 'false');
    startConfetti();

    // Play audio (will work reliably if primed by first drag/tap)
    try{
      audio.currentTime = 0;
      const p = audio.play();
      if (p && p.catch){
        p.catch(() => {
          // If autoplay is still blocked somehow, user can tap replay button (user gesture)
        });
      }
    }catch(e){}
  }

  replayBtn.addEventListener('click', () => {
    try{
      audio.currentTime = 0;
      audio.play();
    }catch(e){}
  });

})();
