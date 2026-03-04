(() => {
const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const qs = (s, r = document) => r.querySelector(s);
const qsa = (s, r = document) => [...r.querySelectorAll(s)];

// NAV
const nav = qs('#main-nav');
const navToggle = qs('#navToggle');
const navMenu = qs('#navMenu');

function updateNavScrolled() {
  if (!nav) return;
  if (window.scrollY > 40) nav.classList.add('scrolled');
  else nav.classList.remove('scrolled');
}
window.addEventListener('scroll', updateNavScrolled, { passive: true });
updateNavScrolled();

function setMenuOpen(open) {
  if (!navToggle || !navMenu) return;
  navToggle.setAttribute('aria-expanded', String(open));
  navMenu.classList.toggle('open', open);
}

if (navToggle) {
  navToggle.addEventListener('click', () => {
    const isOpen = navMenu.classList.contains('open');
    setMenuOpen(!isOpen);
  });
}

function scrollToSection(sectionId) {
  const section = document.getElementById(sectionId);
  if (!section) return;

  // account for fixed nav + announcement bar (76 + 44)
  const offset = 120;
  const top = section.getBoundingClientRect().top + window.pageYOffset - offset;

  window.scrollTo({ top, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
}

qsa('[data-scroll]').forEach(link => {
  link.addEventListener('click', (e) => {
    const targetId = link.getAttribute('data-scroll');
    if (!targetId) return;
    e.preventDefault();
    setMenuOpen(false);
    scrollToSection(targetId);
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') setMenuOpen(false);
});

// Active nav link updates
const sections = ['home', 'noise', 'retreat', 'membership', 'film', 'stills', 'waitlist']
  .map(id => document.getElementById(id))
  .filter(Boolean);

const linkFor = (id) => qs(`.nav-link[data-scroll="${id}"]`);

if ('IntersectionObserver' in window && sections.length) {
  const obs = new IntersectionObserver((entries) => {
    const visible = entries.filter(e => e.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;

    qsa('.nav-link').forEach(a => a.classList.remove('active'));
    const a = linkFor(visible.target.id);
    if (a) a.classList.add('active');
  }, { rootMargin: '-40% 0px -55% 0px', threshold: [0.1, 0.2, 0.35, 0.5] });

  sections.forEach(s => obs.observe(s));
}

// Videos
const heroVideo = qs('#heroVideo');
const heroVideoBtn = qs('#heroVideoBtn');

const brandFilm = qs('#brandFilm');
const filmBtn = qs('#filmBtn');

const roseVideo = qs('#roseVideo');
const roseVideoBtn = qs('#roseVideoBtn');
const bloomVideoStatus = qs('#bloomVideoStatus');

let userInteracted = false;
window.addEventListener('pointerdown', () => { userInteracted = true; }, { once: true });

function pauseAll(except) {
  [heroVideo, brandFilm, roseVideo].forEach(v => {
    if (v && v !== except && !v.paused) v.pause();
  });
}

function setStatus(msg) {
  if (!bloomVideoStatus) return;
  bloomVideoStatus.textContent = msg || '';
}

function wireVideo(videoEl, btnEl, onError) {
  if (!videoEl || !btnEl) return;

  btnEl.addEventListener('click', async () => {
    pauseAll(videoEl);
    try {
      if (videoEl.paused) await videoEl.play();
      else videoEl.pause();
    } catch (err) {
      if (onError) onError(err);
    }
  });

  videoEl.addEventListener('play', () => btnEl.style.opacity = '0');
  videoEl.addEventListener('pause', () => btnEl.style.opacity = '1');
  videoEl.addEventListener('ended', () => btnEl.style.opacity = '1');
  videoEl.addEventListener('error', () => onError && onError(new Error('Video failed to load or decode.')));
}

wireVideo(heroVideo, heroVideoBtn);
wireVideo(brandFilm, filmBtn);

wireVideo(roseVideo, roseVideoBtn, () => {
  setStatus('Bloom film could not play. Re-encode /videos/red-rose.mp4 to H.264 (MP4) for best compatibility.');
});

function tryAutoPlay(videoEl) {
  if (!videoEl) return;
  if (prefersReducedMotion) return;
  if (!userInteracted) return;
  if (!videoEl.paused) return;
  videoEl.play().catch(() => {});
}

if ('IntersectionObserver' in window && heroVideo) {
  const heroSection = document.getElementById('home');
  if (heroSection) {
    const heroObs = new IntersectionObserver((entries) => {
      entries.forEach(entry => entry.isIntersecting && tryAutoPlay(heroVideo));
    }, { threshold: 0.6 });
    heroObs.observe(heroSection);
  }
}

// Bloom counters
function animateNumber(el, target, durationMs = 900) {
  if (!el) return;
  const start = performance.now();
  const from = 0;

  function tick(now) {
    const t = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = String(Math.round(from + (target - from) * eased));
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

const bloomSection = document.getElementById('bloom');
const statClarity = qs('#statClarity');
const statCapacity = qs('#statCapacity');
const statStillness = qs('#statStillness');

if ('IntersectionObserver' in window && bloomSection && statClarity && statCapacity && statStillness) {
  const bloomObs = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      animateNumber(statClarity, 92);
      animateNumber(statCapacity, 88);
      animateNumber(statStillness, 96);
      obs.disconnect();
    });
  }, { threshold: 0.4 });
  bloomObs.observe(bloomSection);
}

// Waitlist (localStorage only)
const waitlistForm = qs('#waitlistForm');
const waitlistEmail = qs('#waitlistEmail');
const waitlistFocus = qs('#waitlistFocus');
const formStatus = qs('#formStatus');

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function saveWaitlistEntry(entry) {
  const key = 'careforself_waitlist';
  const existing = JSON.parse(localStorage.getItem(key) || '[]');
  const already = existing.some(x => (x.email || '').toLowerCase() === entry.email.toLowerCase());
  if (already) return { ok: false, message: 'You’re already on the waitlist.' };
  existing.push(entry);
  localStorage.setItem(key, JSON.stringify(existing));
  return { ok: true };
}

if (waitlistForm) {
  waitlistForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = (waitlistEmail?.value || '').trim();
    const focus = (waitlistFocus?.value || '').trim();
    formStatus.textContent = '';

    if (!isValidEmail(email)) {
      formStatus.textContent = 'Please enter a valid email address.';
      return;
    }

    const result = saveWaitlistEntry({
      email,
      focus,
      createdAt: new Date().toISOString(),
      source: 'careforself-landing'
    });

    if (!result.ok) {
      formStatus.textContent = result.message || 'Something went wrong.';
      return;
    }

    waitlistForm.reset();
    formStatus.textContent = 'Request received. You’ll be notified when access opens.';
  });
}

// Footer year
const year = qs('#year');
if (year) year.textContent = String(new Date().getFullYear());

// Retreat Mode (preview) + exports
const RETREAT_KEY = 'careforself_retreat_v1';

const retreatOverlay = qs('#retreatOverlay');
const retreatStepCount = qs('#retreatStepCount');
const retreatStepTitle = qs('#retreatStepTitle');
const retreatPrompt = qs('#retreatPrompt');
const retreatBarFill = qs('#retreatBarFill');
const retreatNotes = qs('#retreatNotes');
const retreatStatus = qs('#retreatStatus');
const retreatThemeText = qs('#retreatThemeText');

const retreatPrevBtn = qs('#retreatPrevBtn');
const retreatNextBtn = qs('#retreatNextBtn');
const retreatSaveBtn = qs('#retreatSaveBtn');

const timerReadout = qs('#timerReadout');
const timerToggleBtn = qs('#timerToggleBtn');
const timerResetBtn = qs('#timerResetBtn');

const resumeWrap = qs('#resumeWrap');
const resetRetreatBtn = qs('#resetRetreatBtn');

const exportNotesBtn = qs('#exportNotesBtn');
const exportJsonBtn = qs('#exportJsonBtn');

const steps = [
  { id: 'arrival', title: 'Arrival', theme: 'Restoration', minutes: 3, prompt: 'Take one slow breath. Name what you are carrying—without explaining it.' },
  { id: 'permission', title: 'Permission', theme: 'Restoration', minutes: 2, prompt: 'What are you giving yourself permission to pause today? One sentence only.' },
  { id: 'release', title: 'Release', theme: 'Release', minutes: 5, prompt: 'Write what you can stop holding. Not forever. Just for today.' },
  { id: 'boundaries', title: 'Boundaries', theme: 'Boundaries', minutes: 4, prompt: 'Where does your “yes” cost you the most? What would a quiet boundary look like?' },
  { id: 'reset', title: 'Reset', theme: 'Emotional Reset', minutes: 3, prompt: 'List 3 things you can control in the next 24 hours. Keep it clean. Keep it real.' },
  { id: 'return', title: 'Return', theme: 'Inner Clarity', minutes: 2, prompt: 'When you return, what will you protect first—time, attention, or energy?' }
];

let state = {
  version: 1,
  stepIndex: 0,
  notesByStep: {},
  completedSteps: {},
  timer: { running: false, remainingSec: steps[0].minutes * 60 },
  updatedAt: new Date().toISOString()
};

let timerInterval = null;

function loadState() {
  const raw = localStorage.getItem(RETREAT_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function saveState() {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(RETREAT_KEY, JSON.stringify(state));
}

function formatTime(sec) {
  const s = Math.max(0, sec | 0);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function stopTimer() {
  state.timer.running = false;
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
  if (timerToggleBtn) timerToggleBtn.textContent = 'Start';
}

function startTimer() {
  if (prefersReducedMotion) return;
  if (state.timer.running) return;
  state.timer.running = true;
  if (timerToggleBtn) timerToggleBtn.textContent = 'Pause';

  timerInterval = setInterval(() => {
    state.timer.remainingSec -= 1;
    if (state.timer.remainingSec <= 0) {
      state.timer.remainingSec = 0;
      stopTimer();
      if (retreatStatus) retreatStatus.textContent = 'Step timer complete. Continue when ready.';
    }
    renderTimer();
    saveState();
  }, 1000);
}

function renderTimer() {
  if (timerReadout) timerReadout.textContent = formatTime(state.timer.remainingSec);
  if (timerToggleBtn) timerToggleBtn.textContent = state.timer.running ? 'Pause' : 'Start';
}

function setStep(index) {
  const clamped = Math.max(0, Math.min(steps.length - 1, index));
  state.stepIndex = clamped;
  const step = steps[state.stepIndex];
  stopTimer();
  state.timer.remainingSec = step.minutes * 60;
  renderRetreat();
  saveState();
}

function renderRetreat() {
  const step = steps[state.stepIndex];
  if (retreatStepCount) retreatStepCount.textContent = `Step ${state.stepIndex + 1} of ${steps.length}`;
  if (retreatStepTitle) retreatStepTitle.textContent = step.title;
  if (retreatPrompt) retreatPrompt.textContent = step.prompt;
  if (retreatThemeText) retreatThemeText.textContent = step.theme;

  const progress = ((state.stepIndex) / (steps.length - 1)) * 100;
  if (retreatBarFill) retreatBarFill.style.width = `${progress}%`;

  if (retreatNotes) retreatNotes.value = state.notesByStep[step.id] || '';
  if (retreatPrevBtn) retreatPrevBtn.disabled = state.stepIndex === 0;
  if (retreatNextBtn) retreatNextBtn.textContent = state.stepIndex === steps.length - 1 ? 'Finish' : 'Next';

  if (retreatStatus) retreatStatus.textContent = '';
  renderTimer();
}

function openRetreat() {
  if (!retreatOverlay) return;
  retreatOverlay.classList.add('open');
  retreatOverlay.setAttribute('aria-hidden', 'false');

  const saved = loadState();
  if (saved && typeof saved.stepIndex === 'number') {
    state = saved;
    state.notesByStep ||= {};
    state.completedSteps ||= {};
    state.timer ||= { running: false, remainingSec: steps[Math.max(0, Math.min(steps.length - 1, state.stepIndex))].minutes * 60 };
    stopTimer();
    if (typeof state.timer.remainingSec !== 'number') state.timer.remainingSec = steps[state.stepIndex].minutes * 60;
  } else {
    saveState();
  }

  renderRetreat();
  const closeBtn = qs('[data-retreat-close]');
  if (closeBtn) closeBtn.focus();
}

function closeRetreat() {
  if (!retreatOverlay) return;
  stopTimer();
  saveState();
  retreatOverlay.classList.remove('open');
  retreatOverlay.setAttribute('aria-hidden', 'true');
}

function updateResumeUI() {
  const saved = loadState();
  const hasProgress = !!(saved && (saved.stepIndex > 0 || Object.keys(saved.notesByStep || {}).length > 0));
  if (resumeWrap) resumeWrap.hidden = !hasProgress;
}

qsa('[data-retreat-open]').forEach(btn => btn.addEventListener('click', openRetreat));
qsa('[data-retreat-close]').forEach(btn => btn.addEventListener('click', closeRetreat));

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && retreatOverlay && retreatOverlay.classList.contains('open')) closeRetreat();
});

if (retreatNotes) {
  retreatNotes.addEventListener('input', () => {
    const step = steps[state.stepIndex];
    state.notesByStep[step.id] = retreatNotes.value;
    saveState();
  });
}

if (retreatPrevBtn) retreatPrevBtn.addEventListener('click', () => setStep(state.stepIndex - 1));

if (retreatNextBtn) {
  retreatNextBtn.addEventListener('click', () => {
    const step = steps[state.stepIndex];
    state.completedSteps[step.id] = true;

    if (state.stepIndex === steps.length - 1) {
      saveState();
      if (retreatStatus) retreatStatus.textContent = 'Preview complete. You can close now.';
      return;
    }
    setStep(state.stepIndex + 1);
  });
}

if (retreatSaveBtn) {
  retreatSaveBtn.addEventListener('click', () => {
    saveState();
    updateResumeUI();
    if (retreatStatus) retreatStatus.textContent = 'Saved.';
    setTimeout(() => { if (retreatStatus) retreatStatus.textContent = ''; }, 900);
  });
}

if (timerToggleBtn) {
  timerToggleBtn.addEventListener('click', () => {
    if (state.timer.running) stopTimer();
    else startTimer();
    saveState();
    renderTimer();
  });
}

if (timerResetBtn) {
  timerResetBtn.addEventListener('click', () => {
    stopTimer();
    const step = steps[state.stepIndex];
    state.timer.remainingSec = step.minutes * 60;
    saveState();
    renderTimer();
    if (retreatStatus) retreatStatus.textContent = '';
  });
}

if (resetRetreatBtn) {
  resetRetreatBtn.addEventListener('click', () => {
    if (confirm('Reset your retreat preview progress on this device?')) {
      localStorage.removeItem(RETREAT_KEY);
      updateResumeUI();
    }
  });
}

function downloadFile(filename, content, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function buildNotesText() {
  const saved = loadState() || state;
  const lines = [];
  lines.push('CareForSelf — Retreat Preview Notes');
  lines.push(`Exported: ${new Date().toISOString()}`);
  lines.push('');
  steps.forEach((step, i) => {
    const note = (saved.notesByStep && saved.notesByStep[step.id]) ? saved.notesByStep[step.id].trim() : '';
    lines.push(`Step ${i + 1}: ${step.title} (${step.theme})`);
    lines.push(note ? note : '[No notes]');
    lines.push('');
  });
  return lines.join('\n');
}

if (exportNotesBtn) {
  exportNotesBtn.addEventListener('click', () => {
    downloadFile(`careforself-notes-${new Date().toISOString().slice(0,10)}.txt`, buildNotesText(), 'text/plain');
    if (retreatStatus) retreatStatus.textContent = 'Downloaded notes.';
    setTimeout(() => { if (retreatStatus) retreatStatus.textContent = ''; }, 900);
  });
}

if (exportJsonBtn) {
  exportJsonBtn.addEventListener('click', () => {
    const saved = loadState() || state;
    downloadFile(`careforself-retreat-${new Date().toISOString().slice(0,10)}.json`, JSON.stringify(saved, null, 2), 'application/json');
    if (retreatStatus) retreatStatus.textContent = 'Downloaded JSON.';
    setTimeout(() => { if (retreatStatus) retreatStatus.textContent = ''; }, 900);
  });
}

updateResumeUI();

// COMING SOON MODAL (first visit)
const CS_KEY = 'careforself_cs_dismissed_v1';
const cs = qs('#comingSoon');

function openCS() {
  if (!cs) return;
  cs.classList.add('open');
  cs.setAttribute('aria-hidden', 'false');
}
function closeCS() {
  if (!cs) return;
  cs.classList.remove('open');
  cs.setAttribute('aria-hidden', 'true');
  localStorage.setItem(CS_KEY, '1');
}

qsa('[data-cs-close]').forEach(el => el.addEventListener('click', closeCS));

const csWaitlist = qs('[data-cs-waitlist]');
if (csWaitlist) {
  csWaitlist.addEventListener('click', () => {
    closeCS();
    scrollToSection('waitlist');
  });
}

const csPreview = qs('[data-cs-preview]');
if (csPreview) {
  csPreview.addEventListener('click', () => {
    closeCS();
    openRetreat();
  });
}

// show only once per device
const dismissed = localStorage.getItem(CS_KEY) === '1';
if (!dismissed) {
  // delay slightly so it feels intentional
  setTimeout(openCS, 600);
}

// allow ESC to close coming soon if open
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && cs && cs.classList.contains('open')) closeCS();
});
})();