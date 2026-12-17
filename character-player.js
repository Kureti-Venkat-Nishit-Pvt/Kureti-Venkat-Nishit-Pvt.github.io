/*
 * GitSkins character player: a portfolio character that reacts to visitors.
 *
 *   GitSkinsCharacter.mount(box, {
 *     poses: {                       // image URLs, all with identical framing
 *       center, left, right, 'slight-left', 'slight-right',
 *       up, down, 'up-left', 'up-right', 'down-left', 'down-right',
 *       blink, wave, think,
 *     },
 *     alt: 'Maya, drawn as a 3D character',
 *     faceX: 0.48, faceY: 0.24,      // where the face is inside the box (0-1)
 *   }) → controller { set(pose, ms?), destroy() }
 *
 * Gaze: the cursor picks one of 11 head poses on a 5 x 3 grid (missing poses
 * fall back to the nearest one), and the whole character also leans a few
 * degrees toward the cursor continuously, so movement between poses reads as
 * one smooth turn instead of steps.
 * Reactions: elements with data-character="wave|think|<pose>" set that pose
 * while hovered (pointer) or while centred in the viewport (touch). Clicking
 * the character waves. It blinks every few seconds.
 * prefers-reduced-motion: center pose only, no lean.
 */
(() => {
  const GAZE = [
    ['up-left', 'up-left', 'up', 'up-right', 'up-right'],
    ['left', 'slight-left', 'center', 'slight-right', 'right'],
    ['down-left', 'down-left', 'down', 'down-right', 'down-right'],
  ];
  const FALLBACK = {
    'slight-left': 'left', 'slight-right': 'right',
    'up-left': 'left', 'up-right': 'right', 'down-left': 'left', 'down-right': 'right',
    up: 'center', down: 'center',
  };

  function mount(box, options) {
    const poses = options.poses || {};
    if (!box || !poses.center) return null;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.classList.add('gs-character');
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', options.alt || 'Portfolio character');

    const stage = document.createElement('div');
    stage.className = 'gs-character__stage';
    stage.style.cssText = 'position:absolute;inset:0;transform-origin:50% 85%;transition:transform .35s cubic-bezier(.2,.8,.2,1);will-change:transform;';
    box.appendChild(stage);

    const layers = {};
    for (const [name, src] of Object.entries(poses)) {
      if (!src || (reduce && name !== 'center')) continue;
      const img = new Image();
      img.src = src;
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      img.className = 'gs-character__pose';
      img.dataset.pose = name;
      img.style.opacity = name === 'center' ? '1' : '0';
      stage.appendChild(img);
      layers[name] = img;
    }
    const has = (name) => Boolean(layers[name]);
    const resolve = (name) => (has(name) ? name : has(FALLBACK[name]) ? FALLBACK[name] : 'center');

    let current = 'center';
    let gaze = 'center';
    let hold = null;
    let holdTimer = 0;
    let blinkTimer = 0;
    let blinking = false;
    let z = 1;
    let hideTimer = 0;

    // New pose fades in on top; the old one is hidden after the fade, so the
    // page never shows through mid cross-fade.
    function show(name) {
      const target = resolve(name);
      if (target === current) return;
      const next = layers[target];
      next.style.zIndex = String(++z);
      next.style.opacity = '1';
      current = target;
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        for (const [key, img] of Object.entries(layers)) if (key !== current) img.style.opacity = '0';
      }, 170);
    }
    function render() { show(blinking ? 'blink' : hold || gaze); }
    function set(pose, ms) {
      clearTimeout(holdTimer);
      hold = !pose || pose === 'center' ? null : pose;
      if (ms && hold) holdTimer = setTimeout(() => { hold = null; render(); }, ms);
      render();
    }
    if (reduce) return { set() {}, destroy() { box.replaceChildren(); } };

    function onMove(event) {
      const rect = box.getBoundingClientRect();
      const fx = rect.left + rect.width * (options.faceX ?? 0.48);
      const fy = rect.top + rect.height * (options.faceY ?? 0.24);
      const dx = event.clientX - fx;
      const dy = event.clientY - fy;
      const reachX = Math.max(window.innerWidth * 0.42, 240);
      const reachY = Math.max(window.innerHeight * 0.38, 200);
      const nx = Math.max(-1, Math.min(1, dx / reachX));
      const ny = Math.max(-1, Math.min(1, dy / reachY));
      // 5 columns, 3 rows, with a calm dead zone in the middle.
      const col = Math.abs(nx) < 0.12 ? 2 : nx < 0 ? (nx < -0.5 ? 0 : 1) : (nx > 0.5 ? 4 : 3);
      const row = ny < -0.22 ? 0 : ny > 0.3 ? 2 : 1;
      gaze = GAZE[row][col];
      // Continuous lean between the discrete poses.
      stage.style.transform = `perspective(900px) rotateY(${(nx * 5).toFixed(2)}deg) rotateX(${(-ny * 3).toFixed(2)}deg) translate(${(nx * 6).toFixed(1)}px, ${(ny * 3).toFixed(1)}px)`;
      if (!hold) render();
    }
    function onLeave() { gaze = 'center'; stage.style.transform = ''; if (!hold) render(); }

    function scheduleBlink() {
      blinkTimer = setTimeout(() => {
        if (!hold && has('blink') && (current === 'center' || current.startsWith('slight'))) {
          blinking = true; render();
          setTimeout(() => { blinking = false; render(); scheduleBlink(); }, 140);
        } else scheduleBlink();
      }, 2800 + Math.random() * 3200);
    }

    const marked = Array.from(document.querySelectorAll('[data-character]'));
    const enter = (event) => set(event.currentTarget.dataset.character);
    const leave = () => set('center');
    for (const el of marked) { el.addEventListener('pointerenter', enter); el.addEventListener('pointerleave', leave); }

    let observer = null;
    const coarse = window.matchMedia && window.matchMedia('(hover: none)').matches;
    if (coarse && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver((entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (seen) set(seen.target.dataset.character);
      }, { rootMargin: '-35% 0px -35% 0px', threshold: [0, 0.5, 1] });
      for (const el of marked) observer.observe(el);
    }

    const onClick = () => set('wave', 1400);
    box.addEventListener('click', onClick);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    scheduleBlink();
    if (options.greet !== false) set('wave', 1600);

    return {
      set,
      destroy() {
        clearTimeout(blinkTimer); clearTimeout(holdTimer); clearTimeout(hideTimer);
        window.removeEventListener('pointermove', onMove);
        document.documentElement.removeEventListener('pointerleave', onLeave);
        box.removeEventListener('click', onClick);
        for (const el of marked) { el.removeEventListener('pointerenter', enter); el.removeEventListener('pointerleave', leave); }
        observer?.disconnect();
        box.replaceChildren();
      },
    };
  }

  const NAMES = ['center', 'left', 'right', 'slight-left', 'slight-right', 'up', 'down', 'up-left', 'up-right', 'down-left', 'down-right', 'blink', 'wave', 'think'];
  const samplePoses = () => Object.fromEntries(NAMES.map((p) => [p, `/media/character/sample/${p}.webp`]));

  /**
   * What a template needs from the URL: `?character=<id>` (poses made at
   * /character) and `?username=<github login>` (profile data). Either may be
   * missing; the template then keeps its sample character and copy.
   * Resolves to { poses, custom, profile } where profile is normalised:
   * { name, login, bio, location, avatar, blog, email, followers, stars,
   *   repoCount, contributions, languages[], repos[{ name, description, url,
   *   stars, language }], weeks[[0-4 levels]] } or null.
   */
  async function load() {
    const params = new URLSearchParams(location.search);
    const id = (params.get('character') || '').toLowerCase();
    const login = (params.get('username') || window.gitskinsProfile?.username || '').replace(/^@/, '').trim();
    // An exported copy carries its character inline (see src/lib/character-bundle.ts).
    const inline = window.gitskinsCharacterManifest;
    const manifestFor = (key) => (inline?.poses?.center ? Promise.resolve(inline) : /^[a-f0-9]{16}$/.test(key || '')
      ? fetch(`/media/character/${key}/manifest.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      : Promise.resolve(null));
    const posesTask = manifestFor(id || (inline ? 'inline' : ''));
    const context = new URLSearchParams();
    for (const key of ['buildId', 'publishedSlug']) if (params.get(key)) context.set(key, params.get(key));
    const profileTask = login && /^[A-Za-z0-9-]{1,39}$/.test(login)
      ? (window.gitskinsProfile?.login ? Promise.resolve(window.gitskinsProfile)
        : fetch(`/api/portfolio-profile?username=${encodeURIComponent(login)}${context.toString() ? `&${context}` : ''}`).then((r) => (r.ok ? r.json() : null)).then((j) => j?.profile ?? j).catch(() => null))
      : Promise.resolve(null);
    let [manifest, raw] = await Promise.all([posesTask, profileTask]);
    // An exported folder re-reads gitskins.json when served, so edits to its
    // "content" show on reload (inline data is the offline fallback).
    if (window.gitskinsBundle && location.protocol.startsWith('http')) {
      const file = await fetch('gitskins.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (file?.profile) raw = withContent({ ...file.profile, login }, file.content || {}, login);
    }
    // A saved portfolio carries its character in the build's content.
    if (!manifest && raw?.gitskins?.content?.characterId) manifest = await manifestFor(raw.gitskins.content.characterId);
    const custom = Boolean(manifest?.poses?.center);
    const poses = custom ? manifest.poses : samplePoses();
    // A free preview (not yet unlocked) has only its base pose and carries a badge.
    if (custom && manifest.preview) {
      const badge = document.createElement('a');
      badge.href = 'https://gitskins.com/character?utm_source=character_preview';
      badge.target = '_blank';
      badge.rel = 'noreferrer';
      badge.textContent = 'Character preview · Made with GitSkins';
      badge.style.cssText = 'position:fixed;z-index:2147483646;right:12px;bottom:12px;padding:8px 14px;border-radius:999px;background:rgba(10,12,10,.86);color:#fff;font:600 12px/1.2 system-ui,sans-serif;text-decoration:none;letter-spacing:.02em;box-shadow:0 8px 24px rgba(0,0,0,.25)';
      document.body.appendChild(badge);
    }
    // Saved look (and accent) from the build, with the builder preview's unsaved choices on top.
    const content = raw?.gitskins?.content || {};
    let draft = {};
    try { draft = JSON.parse(params.get('look') || '{}'); } catch { draft = {}; }
    const look = cleanLook({ ...content.look, accent: content.accent, ...draft });
    return { poses, custom, preview: Boolean(custom && manifest.preview), look, profile: raw ? normalise(raw, login) : null };
  }

  // Look settings from the builder; mirrors CHARACTER_LOOK_OPTIONS in src/lib/portfolio-content.ts.
  const LOOK_OPTIONS = { desk: ['walnut', 'white', 'black'], wall: ['cream', 'sage', 'sky', 'blush'], pet: ['cat', 'dog', 'plant', 'none'], frame: ['gold', 'silver', 'black'], paper: ['cream', 'white', 'ink'] };
  function cleanLook(value) {
    const look = {};
    if (!value || typeof value !== 'object') return look;
    for (const [key, allowed] of Object.entries(LOOK_OPTIONS)) if (allowed.includes(value[key])) look[key] = value[key];
    if (typeof value.sign === 'string') { const sign = value.sign.replace(/[<>{}\[\]\\`"]/g, '').trim().slice(0, 20); if (sign) look.sign = sign; }
    if (typeof value.accent === 'string' && /^#[0-9a-f]{6}$/i.test(value.accent)) look.accent = value.accent;
    return look;
  }

  // Same mapping as applyPortfolioContentToSnapshot (src/lib/portfolio-content.ts).
  function withContent(profile, content, login) {
    const gitskins = { ...(profile.gitskins || {}), content: { ...((profile.gitskins || {}).content || {}), ...content } };
    const next = { ...profile, gitskins };
    if (typeof content.shortBio === 'string') next.bio = content.shortBio;
    const repos = [...(profile.pinnedRepos || []), ...(profile.featuredRepos || [])];
    if (Array.isArray(content.projects) && content.projects.length) {
      const picked = content.projects.map((p) => {
        const repo = repos.find((r) => r.name === p.repoName) || {};
        return { ...repo, name: p.repoName, description: p.summary ?? repo.description, url: repo.url || `https://github.com/${login}/${p.repoName}` };
      }).filter((r) => r.name);
      if (picked.length) { next.pinnedRepos = picked; next.featuredRepos = picked; }
    }
    return next;
  }

  const NOT_A_ROLE = /^(Jupyter Notebook|HTML|CSS|SCSS|Less|Dockerfile|Makefile|Shell|PowerShell|Batchfile|Procfile|TeX|Markdown|MDX)$/i;

  function normalise(p, login) {
    const repos = (p.pinnedRepos?.length ? p.pinnedRepos : p.featuredRepos || p.repos || [])
      .filter((r) => r && r.name)
      .map((r) => ({ name: r.name, description: r.description || '', url: r.url || `https://github.com/${login}/${r.name}`, stars: r.stars ?? r.stargazerCount ?? 0, language: typeof r.language === 'string' ? r.language : r.language?.name || r.primaryLanguage?.name || '' }));
    const weeks = (p.contributionCalendar?.weeks || p.contributions?.weeks || p.weeks || [])
      .map((w) => (w.contributionDays || w.days || w).map?.((d) => { const c = d.contributionCount ?? d.count ?? 0; return c === 0 ? 0 : c < 3 ? 1 : c < 7 ? 2 : c < 12 ? 3 : 4; }))
      .filter(Boolean);
    return {
      name: p.name || login,
      login,
      bio: p.bio || '',
      location: p.location || '',
      avatar: p.avatarUrl || `https://github.com/${login}.png`,
      blog: p.blog ? (/^https?:/.test(p.blog) ? p.blog : `https://${p.blog}`) : '',
      email: p.email || '',
      followers: p.followers || 0,
      stars: p.totalStars || 0,
      repoCount: p.totalRepos || p.publicRepos || 0,
      contributions: p.totalContributions ?? p.contributionCalendar?.totalContributions ?? null,
      // Notebooks and markup come last, so the role reads "TypeScript developer", not "Jupyter Notebook developer".
      languages: (p.languages || []).map((l) => (typeof l === 'string' ? l : l.name)).filter(Boolean)
        .sort((a, b) => Number(NOT_A_ROLE.test(a)) - Number(NOT_A_ROLE.test(b))).slice(0, 8),
      repos,
      weeks,
      url: `https://github.com/${login}`,
    };
  }

  const compact = (n) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0);
  const escape = (v) => String(v ?? '').replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]);

  window.GitSkinsCharacter = { mount, load, compact, escape, samplePoses };
})();
