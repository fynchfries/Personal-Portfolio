'use strict';

(() => {
  const dialog = document.getElementById('typing-dialog');
  const input = document.getElementById('typing-input');
  const wordsElement = document.getElementById('typing-words');
  const keyboard = document.getElementById('typing-keyboard');
  const play = document.getElementById('typing-play');
  const results = document.getElementById('typing-results');
  const confirmation = document.getElementById('typing-confirmation');
  const status = document.getElementById('typing-status');
  const soundButton = document.getElementById('typing-sound');
  const wordBank = 'the and to of a in is you that it for on with as this be are have not from at by we they or an will can one all their do about time there what more when out up who so if into some would make like just people now know good work year only see come your over think also back after use two how our first well way new want because any these give day most us great between need large often small right still world place move help home many take every find under while never same next tell life'.split(' ');
  const caret = document.createElement('span');
  caret.className = 'tt-caret';
  const keys = new Map();
  const flashes = new Map();
  let words = [], answers = [], views = [], wordIndex = 0;
  let startedAt = null, interval = null, resultFrame = null;
  let raw = 0, correctKeystrokes = 0, finished = false, pendingRestart = false;
  let sound = true, audio = null;

  for (const row of ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', ' ']) {
    const element = document.createElement('div');
    element.className = 'tt-krow';
    for (const letter of row) {
      const key = document.createElement('span');
      key.className = `tt-key${letter === ' ' ? ' space' : ''}`;
      key.dataset.key = letter;
      key.textContent = letter === ' ' ? 'space' : letter;
      key.style.setProperty('--key-delay', `${keys.size * 7}ms`);
      keys.set(letter, key);
      element.append(key);
    }
    keyboard.append(element);
  }

  function tone(correct = true) {
    if (!sound) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audio ||= new Audio();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(correct ? 660 : 190, audio.currentTime);
      gain.gain.setValueAtTime(.018, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .025);
      oscillator.connect(gain); gain.connect(audio.destination);
      oscillator.start(); oscillator.stop(audio.currentTime + .03);
    } catch { /* Sound is optional when the browser cannot play audio. */ }
  }

  function flash(letter) {
    const key = keys.get(letter);
    if (!key) return;
    clearTimeout(flashes.get(letter));
    key.classList.add('active');
    flashes.set(letter, setTimeout(() => { key.classList.remove('active'); flashes.delete(letter); }, 110));
  }

  function moveCaret() {
    if (!views.length || !dialog.open) return;
    keys.forEach(key => key.classList.remove('next'));
    if (finished) return;
    const view = views[wordIndex];
    const position = answers[wordIndex].length;
    const current = view.chars[position];
    const last = view.chars.at(-1);
    caret.style.left = `${current ? current.offsetLeft : last.offsetLeft + last.offsetWidth}px`;
    caret.style.top = `${(current || last).offsetTop}px`;
    const next = position < words[wordIndex].length ? words[wordIndex][position] : wordIndex < words.length - 1 ? ' ' : null;
    keys.get(next)?.classList.add('next');
  }

  function paintWord(index) {
    const view = views[index], answer = answers[index], target = words[index];
    const length = Math.max(target.length, answer.length);
    while (view.chars.length > length) view.chars.pop().remove();
    while (view.chars.length < length) {
      const span = document.createElement('span');
      view.chars.push(span); view.element.append(span);
    }
    view.chars.forEach((span, position) => {
      span.textContent = target[position] || answer[position];
      span.className = 'tt-char';
      if (position >= target.length) span.classList.add('extra', 'incorrect');
      else if (position < answer.length) span.classList.add(answer[position] === target[position] ? 'correct' : 'incorrect');
    });
  }

  function statistics() {
    let correct = 0;
    answers.forEach((answer, index) => {
      for (let position = 0; position < answer.length; position++) if (answer[position] === words[index][position]) correct++;
    });
    const elapsed = startedAt === null ? 0 : Math.max(0, performance.now() - startedAt);
    return {
      elapsed,
      wpm: elapsed ? Math.round(correct * 12_000 / elapsed) : 0,
      raw: elapsed ? Math.round(raw * 12_000 / elapsed) : 0,
      accuracy: raw ? Math.round(correctKeystrokes / raw * 100) : 100
    };
  }

  function renderStats(stats = statistics()) {
    document.getElementById('typing-wpm').textContent = String(stats.wpm);
    document.getElementById('typing-accuracy').textContent = String(stats.accuracy);
    document.getElementById('typing-time').textContent = String(Math.floor(stats.elapsed / 1000));
  }

  function setConfirm(visible) {
    pendingRestart = visible;
    confirmation.hidden = !visible;
    if (visible) {
      status.textContent = 'Restart this test? Enter confirms; Escape cancels.';
      document.getElementById('typing-confirm').focus();
    } else if (dialog.open && !finished) input.focus();
  }

  function reset() {
    clearInterval(interval); interval = null;
    cancelAnimationFrame(resultFrame); resultFrame = null;
    flashes.forEach(clearTimeout); flashes.clear();
    keys.forEach(key => key.classList.remove('active', 'next'));
    words = Array.from({length:26}, () => wordBank[Math.floor(Math.random() * wordBank.length)]);
    answers = words.map(() => '');
    views = words.map(() => ({element:document.createElement('span'),chars:[]}));
    wordIndex = raw = correctKeystrokes = 0;
    startedAt = null; finished = pendingRestart = false;
    play.hidden = false; results.hidden = confirmation.hidden = true;
    input.value = ''; input.readOnly = false;
    wordsElement.replaceChildren();
    views.forEach((view, index) => {
      view.element.className = 'tt-word';
      wordsElement.append(view.element);
      paintWord(index);
    });
    wordsElement.append(caret);
    document.getElementById('typing-source').textContent = words.join(' ');
    renderStats(); moveCaret();
    status.textContent = 'Ready. Start typing the 26 words to begin.';
    if (dialog.open) input.focus();
  }

  function finish() {
    const stats = statistics();
    finished = true;
    clearInterval(interval); interval = null;
    input.readOnly = true;
    renderStats(stats);
    play.hidden = true; results.hidden = false;
    keys.forEach(key => key.classList.remove('next'));
    document.getElementById('typing-result-accuracy').textContent = String(stats.accuracy);
    document.getElementById('typing-result-raw').textContent = String(stats.raw);
    document.getElementById('typing-result-time').textContent = (stats.elapsed / 1000).toFixed(1);
    const verdict = document.getElementById('typing-verdict');
    verdict.textContent = stats.wpm >= 140 ? '✓ 140 wpm challenge complete' : '140 wpm challenge · keep practicing';
    verdict.classList.toggle('beat', stats.wpm >= 140);
    const value = document.getElementById('typing-result-wpm');
    const start = performance.now();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animate = () => {
      const progress = reduce ? 1 : Math.min(1, Math.max(0, performance.now() - start) / 750);
      value.textContent = String(Math.round(stats.wpm * (1 - (1 - progress) ** 3)));
      if (progress < 1) resultFrame = requestAnimationFrame(animate);
    };
    animate();
    status.textContent = `Test complete. ${stats.wpm} WPM, ${stats.accuracy}% accuracy, ${(stats.elapsed / 1000).toFixed(1)} seconds.`;
    document.getElementById('typing-again').focus();
  }

  function accept(letter) {
    if (finished || pendingRestart || !dialog.open) return false;
    if (letter === ' ') {
      if (startedAt !== null && wordIndex < words.length - 1) wordIndex++;
      flash(' '); moveCaret(); return true;
    }
    if (!/^[a-z]$/.test(letter) || answers[wordIndex].length >= words[wordIndex].length + 8) return false;
    if (startedAt === null) {
      startedAt = performance.now();
      interval = setInterval(() => renderStats(), 250);
      status.textContent = 'Test in progress.';
    }
    const correct = letter === words[wordIndex][answers[wordIndex].length];
    answers[wordIndex] += letter;
    raw++; if (correct) correctKeystrokes++;
    paintWord(wordIndex); flash(letter); moveCaret(); renderStats();
    if (wordIndex === words.length - 1 && answers[wordIndex].length >= words[wordIndex].length) finish();
    return correct;
  }

  function backspace() {
    if (finished || pendingRestart) return;
    if (answers[wordIndex].length) {
      answers[wordIndex] = answers[wordIndex].slice(0, -1);
      paintWord(wordIndex);
    } else if (wordIndex > 0) wordIndex--;
    moveCaret(); renderStats(); tone();
  }

  function consumeInput() {
    const text = input.value.toLowerCase();
    input.value = '';
    if (finished || pendingRestart || !dialog.open) return;
    let correct = true;
    for (const letter of text) correct = accept(letter);
    if (text) tone(correct);
  }

  function requestRestart() {
    if (startedAt !== null && !finished) setConfirm(true);
    else reset();
  }

  input.addEventListener('input', event => { if (!event.isComposing) consumeInput(); });
  input.addEventListener('compositionend', () => setTimeout(() => { if (input.value) consumeInput(); }, 0));
  input.addEventListener('beforeinput', event => {
    if (event.inputType === 'deleteContentBackward') { event.preventDefault(); backspace(); }
    if (event.inputType === 'insertFromPaste' || event.inputType === 'insertFromDrop') event.preventDefault();
  });
  for (const type of ['paste', 'drop']) input.addEventListener(type, event => event.preventDefault());
  input.addEventListener('keydown', event => {
    if (event.key === 'Backspace' && !event.isComposing) { event.preventDefault(); backspace(); }
  });
  dialog.addEventListener('keydown', event => {
    if (event.metaKey || event.altKey || event.ctrlKey) return;
    if (event.key === 'Tab' && !event.shiftKey && (event.target === input || finished)) {
      event.preventDefault(); requestRestart();
    } else if (event.key === 'Enter' && (pendingRestart || finished) && event.target === input) {
      event.preventDefault(); reset();
    }
  });
  dialog.addEventListener('cancel', event => {
    if (pendingRestart) { event.preventDefault(); setConfirm(false); }
  });
  wordsElement.parentElement.addEventListener('click', () => input.focus());
  document.getElementById('typing-restart').addEventListener('click', requestRestart);
  document.getElementById('typing-confirm').addEventListener('click', reset);
  document.getElementById('typing-cancel').addEventListener('click', () => setConfirm(false));
  document.getElementById('typing-again').addEventListener('click', reset);
  soundButton.addEventListener('click', () => {
    sound = !sound;
    soundButton.setAttribute('aria-pressed', String(sound));
    soundButton.textContent = sound ? 'sound on' : 'sound off';
    if (!finished) input.focus();
  });
  dialog.addEventListener('extras:open', reset);
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    clearInterval(interval); cancelAnimationFrame(resultFrame);
    flashes.forEach(clearTimeout); flashes.clear();
    if (audio?.state === 'running') audio.suspend().catch(() => {});
  });
  window.addEventListener('resize', moveCaret);
})();
