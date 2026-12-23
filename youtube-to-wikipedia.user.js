// ==UserScript==
// @name         YouTube to Wikipedia
// @namespace    yt-to-wiki
// @version      1.24
// @description  Replaces recommended YouTube videos with Wikipedia previews
// @match        https://www.youtube.com/*
// @noframes
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_info
// @grant        GM_setClipboard
// @connect      en.wikipedia.org
// ==/UserScript==

(function () {
  'use strict';

  // Where recommended videos appear: the home page and the watch page sidebar
  const SPOTS = [
    'ytd-browse[page-subtype="home"] ytd-rich-item-renderer',
    // "YouTube featured" rows on the home page (podcasts, shows and movies)
    'ytd-browse[page-subtype="home"] ytd-brand-video-shelf-renderer yt-lockup-view-model',
    'ytd-browse[page-subtype="home"] ytd-brand-video-shelf-renderer ytd-rich-grid-media',
    'ytd-watch-next-secondary-results-renderer yt-lockup-view-model',
    'ytd-watch-next-secondary-results-renderer ytd-compact-video-renderer',
    // Shorts in the sidebar (new and old YouTube layouts)
    'ytd-watch-next-secondary-results-renderer ytm-shorts-lockup-view-model',
    'ytd-watch-next-secondary-results-renderer ytd-reel-item-renderer',
  ];

  // Words that do not help find an article
  const SKIP = new Set(('a an the and or but of to in on at for with from by is are was were be been ' +
    'i my me we our you your he she it its they this that these those how why what when who where ' +
    'do does did can will just so very really actually most best worst every ever never not no ' +
    'video official full episode ep part vs ft feat hd 4k live new shorts tutorial explained ' +
    'reaction review vlog trailer music lyrics audio now everything original').split(' '));

  GM_addStyle(`
    [data-wiki-title] > :not(.wiki-card) { display: none !important; }
    yt-lockup-view-model[data-wiki-title] { display: block !important; }
    /* Sidebar Shorts: stack them in a list, the same size as other cards */
    ytd-watch-next-secondary-results-renderer ytd-reel-shelf-renderer :is(#scroll-container, #items) {
      display: block !important; width: auto !important; height: auto !important;
      overflow: visible !important; transform: none !important;
    }
    ytd-watch-next-secondary-results-renderer ytd-reel-shelf-renderer :is(#left-arrow, #right-arrow) {
      display: none !important;
    }
    /* Home page Shorts: same width as the regular home page cards */
    ytd-browse[page-subtype="home"] ytd-rich-shelf-renderer ytd-rich-item-renderer[data-wiki-title] {
      width: var(--wiki-home-width, 400px) !important; max-width: none !important;
      margin-left: var(--wiki-home-gap, 8px) !important;
      margin-right: var(--wiki-home-gap, 8px) !important;
    }
    /* "YouTube featured" rows: also the same width */
    ytd-brand-video-shelf-renderer :is(yt-lockup-view-model, ytd-rich-grid-media)[data-wiki-title] {
      display: block !important; flex: none !important; box-sizing: border-box !important;
      width: var(--wiki-home-width, 400px) !important; max-width: 100% !important;
    }
    ytm-shorts-lockup-view-model[data-wiki-title],
    ytm-shorts-lockup-view-model-v2:has([data-wiki-title]),
    ytd-reel-item-renderer[data-wiki-title] {
      display: block !important; box-sizing: border-box !important;
      width: 100% !important; max-width: none !important; height: auto !important;
      margin: 0 !important; padding: 0 !important;
    }
    .ytp-endscreen-content, .ytp-fullscreen-grid { display: none !important; }
    .wiki-card {
      --paper: #fff; --ink: #202122; --line: #a2a9b1; --box: #f8f9fa; --box-line: #c8ccd1;
      display: block; width: 100%; margin-bottom: 16px;
      text-decoration: none !important; font-family: Arial, Helvetica, sans-serif;
    }
    /* Wikipedia's dark colors, used when YouTube is in dark mode */
    html[dark] .wiki-card {
      --paper: #101418; --ink: #eaecf0; --line: #54595d; --box: #202122; --box-line: #54595d;
    }
    /* The original video title and channel name, above the box */
    .wiki-video {
      display: flex; gap: 4px; margin-bottom: 5px; font-size: 12px; line-height: 1.4; font-style: italic;
      color: var(--yt-spec-text-secondary, #888); white-space: nowrap;
    }
    .wiki-video > div { overflow: hidden; text-overflow: ellipsis; }
    /* A long title is cut before the channel name is */
    .wiki-channel { flex: none; max-width: 45%; }
    .wiki-box {
      position: relative; box-sizing: border-box; height: 280px; overflow: hidden;
      background: var(--paper); color: var(--ink);
      border: 1px solid var(--box-line); border-radius: 2px;
    }
    .wiki-card:hover .wiki-box { border-color: #36c; }
    /* Fades out the text at the bottom edge */
    .wiki-box::after {
      content: ''; position: absolute; left: 0; right: 14px; bottom: 0; height: 32px;
      background: linear-gradient(transparent, var(--paper)); pointer-events: none;
    }
    .wiki-page {
      box-sizing: border-box; height: 100%; padding: 14px 8px 28px 16px;
      overflow: hidden; scrollbar-width: thin; scrollbar-gutter: stable;
    }
    .wiki-open .wiki-page { overflow-y: auto; }
    .wiki-name, .wiki-h2 {
      font-family: 'Linux Libertine', Georgia, Times, 'Source Serif 4', serif;
      font-weight: 400; line-height: 1.25;
      padding-bottom: 3px; border-bottom: 1px solid var(--line);
    }
    .wiki-name { font-size: 24px; overflow-wrap: break-word; }
    /* Small "?" circle in the top right corner of a guessed article */
    .wiki-guess {
      float: right; box-sizing: border-box; width: 16px; height: 16px;
      margin: 7px 0 0 8px; border: 1px solid currentColor; border-radius: 50%;
      font: 700 11px/14px Arial, Helvetica, sans-serif; text-align: center;
      opacity: .65;
    }
    /* Words from the video title found in a guessed article */
    /* Invisible normally, fully visible while the mouse is on the "?" */
    .wiki-hit {
      text-decoration: underline 2px transparent;
      text-underline-offset: 3px;
    }
    .wiki-page:has(.wiki-guess:hover) .wiki-hit { text-decoration-color: currentColor; }
    .wiki-h2 { font-size: 20px; margin: 16px 0 6px; }
    .wiki-h3 { font-size: 15px; font-weight: 700; margin: 12px 0 4px; }
    .wiki-figure {
      float: right; box-sizing: border-box; width: 42%;
      margin: 10px 0 8px 12px; padding: 4px;
      background: var(--box); border: 1px solid var(--box-line);
    }
    .wiki-figure img { display: block; width: 100%; max-height: 170px; object-fit: contain; }
    .wiki-caption { padding: 5px 2px 1px; font-size: 12px; line-height: 1.4; overflow-wrap: break-word; }
    .wiki-text { font-size: 14px; line-height: 1.6; margin-top: 8px; }
    .wiki-p { margin-bottom: 8px; }
  `);

  // ---------- Report button: copies everything needed to find problems ----------

  // Remembers how each video title was matched since the page was loaded
  const results = new Map();
  const VERSION = GM_info.script.version;

  // Counts repeated values, such as "400px x24, 234px x10"
  function countEach(values) {
    const counts = new Map();
    for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
    return [...counts].map(([v, n]) => `${v} x${n}`).join(', ') || 'none';
  }

  function describeArea(spot) {
    const lines = ['', '--- ' + spot];
    const videos = [...document.querySelectorAll(spot)];
    const pairs = videos
      .map(video => ({ video, card: video.querySelector(':scope > .wiki-card') }))
      .filter(p => p.card);
    lines.push(`found ${videos.length}, replaced ${pairs.length}`);
    if (!pairs.length) return lines;
    // YouTube keeps the last page in memory, so its cards may still exist unseen
    if (!pairs.some(p => p.card.offsetWidth)) return [...lines, 'on a page that is not showing, details skipped'];

    const cards = pairs.map(p => p.card);
    const isShort = video => !!video.querySelector('a[href*="/shorts/"]');
    const boxSize = card => {
      const size = card.querySelector('.wiki-box').getBoundingClientRect();
      return `${Math.round(size.width)}x${Math.round(size.height)}px`;
    };
    lines.push('regular card sizes: ' + countEach(pairs.filter(p => !isShort(p.video)).map(p => boxSize(p.card))));
    lines.push('Shorts card sizes: ' + countEach(pairs.filter(p => isShort(p.video)).map(p => boxSize(p.card))));
    lines.push('not looked up yet: ' + cards.filter(c => c.dataset.state === 'waiting').length);
    lines.push('with picture: ' + cards.filter(c => c.querySelector('.wiki-figure')).length);
    const figures = cards.map(c => c.querySelector('.wiki-figure')).filter(Boolean);
    lines.push('captions: ' + countEach(figures.map(f => f.dataset.note || 'still loading')));
    for (const f of figures) {
      const caption = f.querySelector('.wiki-caption');
      if (caption) lines.push(`  ${f.closest('.wiki-card').wikiArticle}: ${caption.textContent}`);
    }
    lines.push('full article loaded: ' + cards.filter(c => c.wikiLoaded).length);

    const guesses = cards.filter(c => c.querySelector('.wiki-guess'));
    const plain = guesses.filter(c => !c.querySelector('.wiki-hit'));
    lines.push(`guessed: ${guesses.length}, without underlines: ${plain.length}`);
    for (const c of plain) lines.push('  no underline: ' + c.dataset.search);
    const hit = guesses.map(c => c.querySelector('.wiki-hit')).find(Boolean);
    if (hit) {
      const style = getComputedStyle(hit);
      lines.push(`underline style: ${style.textDecorationLine} ${style.textDecorationThickness} ${style.textDecorationColor}`);
    }

    const noChannel = pairs.filter(p => !p.card.dataset.channel);
    lines.push('no channel name: ' + noChannel.length);
    for (const p of noChannel) lines.push(`  ${isShort(p.video) ? 'Short' : 'VIDEO'}: ${p.card.dataset.search}`);

    // How YouTube labels each piece of text, for one regular video and one Short
    for (const short of [false, true]) {
      const example = pairs.find(p => isShort(p.video) === short);
      if (!example) continue;
      lines.push(`example ${short ? 'Short' : 'video'}, channel shown: ${example.card.dataset.channel || '(none)'}`);
      for (const node of getTexts(example.video)) {
        const parent = node.parentElement;
        if (parent.closest('.wiki-card')) continue;
        lines.push(`  "${node.data.trim()}" in ${parent.localName}.${parent.getAttribute('class') || ''}`);
      }
    }
    return lines;
  }

  // Videos on the home page or sidebar that the script did not replace
  function describeMissed() {
    const missed = [];
    for (const area of ['ytd-browse[page-subtype="home"]', 'ytd-watch-next-secondary-results-renderer']) {
      for (const link of document.querySelectorAll(`${area} a[href*="/watch?v="], ${area} a[href*="/shorts/"]`)) {
        if (link.closest('[data-wiki-title]')) continue;
        const path = [];
        for (let el = link.parentElement; el && path.length < 4; el = el.parentElement) {
          if (el.localName.includes('-')) path.push(el.localName);
        }
        const isAd = link.closest('ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer');
        missed.push((isAd ? '[ad] ' : '[NOT AN AD] ') + path.join(' < '));
      }
    }
    return [...new Set(missed)];
  }

  // Tries every feature on the cards now on the page
  async function runChecks() {
    const checks = [];
    // "problems" is a list; an empty list means the check passed
    const check = (name, tested, problems) => checks.push({
      name, tested, problems, result: problems.length ? 'FAIL' : tested ? 'PASS' : 'SKIP',
    });
    const cards = [...document.querySelectorAll('.wiki-card')].filter(c => c.offsetWidth);
    const label = card => card.dataset.search;
    const part = (card, name) => card.querySelector('.' + name);
    const isShort = card => !!card.parentElement.querySelector('a[href*="/shorts/"]');
    const found = cards.filter(c => c.wikiArticle);
    const guesses = cards.filter(c => part(c, 'wiki-guess'));
    const figures = found.map(c => part(c, 'wiki-figure')).filter(Boolean);
    const shorts = cards.filter(isShort);
    const regular = cards.filter(c => !isShort(c));

    check('videos are replaced', cards.length, describeMissed().filter(m => !m.startsWith('[ad]')));
    check('Wikipedia answers', results.size,
      [...results].filter(([, m]) => m.how === 'failed').map(([title, m]) => `${title}: ${m.details}`));
    check('cards link to Wikipedia', found.length,
      found.filter(c => !c.href.startsWith('https://en.wikipedia.org/')).map(label));

    const sizes = list => list.map(c => part(c, 'wiki-box').getBoundingClientRect());
    const uneven = list => {
      const all = sizes(list);
      const spread = key => Math.max(...all.map(b => b[key])) - Math.min(...all.map(b => b[key]));
      return list.length && (spread('width') > 4 || spread('height') > 4)
        ? ['sizes: ' + countEach(all.map(b => `${Math.round(b.width)}x${Math.round(b.height)}`))] : [];
    };
    check('regular cards are one size', regular.length, uneven(regular));
    check('Shorts match regular cards', shorts.length && regular.length,
      shorts.length && regular.length ? uneven(cards) : []);

    check('video title is above each card', cards.length,
      cards.filter(c => part(c, 'wiki-video-title')?.textContent !== c.dataset.search).map(label));
    check('channel name on regular videos', regular.length, regular.filter(c => !c.dataset.channel).map(label));
    check('channel name has no views or age', cards.filter(c => c.dataset.channel).length,
      cards.filter(c => /\d\s*[kmb]?\s*(views|watching)|\d+\s*\w+ ago/i.test(c.dataset.channel)).map(c => c.dataset.channel));
    check('article names are not cut off', found.length,
      found.filter(c => part(c, 'wiki-name').scrollWidth > part(c, 'wiki-name').clientWidth + 1).map(c => c.wikiArticle));

    check('"?" is in the top right corner', guesses.length, guesses.filter(c => {
      if (part(c, 'wiki-page').scrollTop) return false;
      const box = part(c, 'wiki-box').getBoundingClientRect();
      const icon = part(c, 'wiki-guess').getBoundingClientRect();
      return box.right - icon.right > 50 || icon.top - box.top > 40;
    }).map(label));
    check('"?" has hover text', guesses.length,
      guesses.filter(c => !part(c, 'wiki-guess').title.startsWith('Guessed from: ')).map(label));
    const hits = guesses.filter(c => !c.matches(':hover')).map(c => part(c, 'wiki-hit')).filter(Boolean);
    check('underlines are hidden until hover', hits.length,
      [...new Set(hits.map(h => getComputedStyle(h).textDecorationColor))]
        .filter(color => !/[,/]\s*0\)$|^transparent$/.test(color)));

    check('pictures load', figures.length,
      figures.map(f => f.querySelector('img')).filter(i => i.complete && !i.naturalWidth).map(i => i.src));
    check('captions work', figures.filter(f => f.dataset.note).length,
      figures.filter(f => f.dataset.note?.startsWith('failed')).map(f => f.dataset.note));

    // Open one card for real, scroll it, then put it back
    const sample = found.find(c => !c.matches(':hover'));
    const scrollProblems = [];
    if (sample) {
      const inside = part(sample, 'wiki-page');
      const before = part(sample, 'wiki-text').textContent.length;
      const wasLoaded = sample.wikiLoaded;
      await loadFullArticle(sample);
      if (!sample.wikiLoaded) scrollProblems.push('full article did not load');
      else if (!wasLoaded && part(sample, 'wiki-text').textContent.length < before) scrollProblems.push('full article is shorter than the summary');
      const oldTop = inside.scrollTop;
      sample.classList.add('wiki-open');
      if (inside.scrollHeight > inside.clientHeight) {
        inside.scrollTop = oldTop + 40;
        if (inside.scrollTop === oldTop) scrollProblems.push('card did not scroll');
      }
      inside.scrollTop = oldTop;
      sample.classList.remove('wiki-open');
      if (scrollProblems.length) scrollProblems.push('tested on: ' + sample.wikiArticle);
    }
    check('full article loads and scrolls', sample ? 1 : 0, scrollProblems);
    check('scrolling choice is saved', 1,
      GM_getValue('cardScrolling', true) === scrollOn ? [] : ['saved choice differs, maybe changed in another tab']);

    const endGrids = [...document.querySelectorAll('.ytp-endscreen-content, .ytp-fullscreen-grid')];
    check('end-of-video grid is hidden', endGrids.length,
      endGrids.filter(g => getComputedStyle(g).display !== 'none').map(g => g.className));
    return checks;
  }

  GM_registerMenuCommand(`Copy full report (v${VERSION})`, async () => {
    let checks;
    try {
      checks = await runChecks();
    } catch (e) {
      checks = [{ name: 'the checks themselves', tested: 0, problems: [String(e)], result: 'FAIL' }];
    }
    const totals = countEach(checks.map(c => c.result));
    const matches = [...results].map(([title, result]) => ({ title, ...result }));
    const lines = [
      `YouTube to Wikipedia v${VERSION}`,
      `page: ${location.pathname}`,
      `window: ${innerWidth}x${innerHeight}`,
      `dark mode: ${document.documentElement.hasAttribute('dark') ? 'yes' : 'no'}`,
      `card scrolling: ${scrollOn ? 'on' : 'off'}`,
      `lookups running: ${running}, in line: ${waiting.length}`,
      `requests sent: ${speed.sent}, average time: ${Math.round(speed.totalTime / (speed.finished || 1))} ms, refused: ${speed.refused}, in line: ${requests.length}`,
      `matches from memory: ${speed.fromMemory}, stored: ${memory.size}`,
      '',
      `=== CHECKS (${totals}) ===`,
      ...checks.flatMap(c => [
        `${c.result}  ${c.name} (tested ${c.tested})`,
        ...c.problems.slice(0, 10).map(p => '      ' + p),
        ...(c.problems.length > 10 ? [`      and ${c.problems.length - 10} more`] : []),
      ]),
      'Check by eye: underlines appear when the mouse is on the "?"',
      '',
      `=== MATCHES (${matches.length}) ===`,
      'totals: ' + countEach(matches.map(m => m.how)),
      ...matches.map(m => `${m.title} => ${m.article} [${m.how}${m.details ? ': ' + m.details : ''}]`),
      '',
      '=== LAYOUT ===',
      ...SPOTS.flatMap(describeArea),
      '',
      '=== NOT REPLACED ===',
      ...describeMissed(),
    ];
    GM_setClipboard(lines.join('\n'), 'text');
    alert(`Copied the full report (v${VERSION}).\nChecks: ${totals}`);
  });

  // ---------- Menu switch: scrolling inside cards ----------

  // Tampermonkey remembers this choice after a refresh
  let scrollOn = GM_getValue('cardScrolling', true);
  let scrollButton;

  function showScrollButton() {
    if (scrollButton !== undefined) GM_unregisterMenuCommand(scrollButton);
    scrollButton = GM_registerMenuCommand(`Card scrolling: ${scrollOn ? 'ON' : 'OFF'} (click to switch)`, () => {
      scrollOn = !scrollOn;
      GM_setValue('cardScrolling', scrollOn);
      if (!scrollOn) {
        document.querySelectorAll('.wiki-open').forEach(card => card.classList.remove('wiki-open'));
        document.querySelectorAll('.wiki-page').forEach(page => { page.scrollTop = 0; });
      }
      showScrollButton();
    });
  }
  showScrollButton();

  // ---------- Finding the article ----------

  function getKeywords(title) {
    const words = title
      .toLowerCase()
      .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
      .replace(/['’]s\b/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
      .split(' ')
      .filter(w => w.length > 1);
    const useful = words.filter(w => !SKIP.has(w));
    return [...new Set(useful.length ? useful : words)].slice(0, 8);
  }

  // Groups of 2 to 4 neighboring words that could be a name, longest first
  function getPhrases(title) {
    const clean = text => text
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
      .replace(/['’]s$/i, '');
    const phrases = [];
    for (const part of title.split(/[|()[\]{}<>#【】"“”—]|\s[-–]+\s/)) {
      const words = part.trim().split(/\s+/);
      for (let start = 0; start < words.length; start++) {
        for (let size = 2; size <= 4 && start + size <= words.length; size++) {
          const first = clean(words[start]).toLowerCase();
          const last = clean(words[start + size - 1]).toLowerCase();
          // "New" may start a name, such as New York City
          if (!first || !last || SKIP.has(last) || (SKIP.has(first) && first !== 'new')) continue;
          phrases.push({ size, text: clean(words.slice(start, start + size).join(' ')) });
        }
      }
    }
    // Longest first; for equal lengths, phrases starting with a number go last
    const startsWithNumber = p => /^\p{N}/u.test(p.text);
    return phrases
      .sort((a, b) => b.size - a.size || startsWithNumber(a) - startsWithNumber(b))
      .map(p => p.text);
  }

  // Every request to Wikipedia waits in this one line, 3 at a time.
  // If Wikipedia says "too many requests", the whole line pauses, then tries again.
  const requests = [];
  const speed = { sent: 0, finished: 0, totalTime: 0, refused: 0, fromMemory: 0 };
  let activeRequests = 0;
  let pausedUntil = 0;
  let pauseTimer = null;

  // "canWait" puts less important requests, such as captions, at the end of the line
  function askWikipedia(options, canWait = false) {
    const url = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', ...options,
    });
    return new Promise((resolve, reject) => {
      const job = { url, resolve, reject, canWait, tries: 0 };
      const firstWaiting = canWait ? -1 : requests.findIndex(other => other.canWait);
      if (firstWaiting < 0) requests.push(job);
      else requests.splice(firstWaiting, 0, job);
      sendRequests();
    });
  }

  function sendRequests() {
    const pause = pausedUntil - Date.now();
    if (pause > 60000) {
      // Too long to leave cards hanging
      const minutes = Math.ceil(pause / 60000);
      for (const job of requests.splice(0)) {
        job.reject(new Error(`Wikipedia asked for a ${minutes} minute break`));
      }
      return;
    }
    if (pause > 0) {
      pauseTimer ??= setTimeout(() => { pauseTimer = null; sendRequests(); }, pause + 50);
      return;
    }
    while (activeRequests < 3 && requests.length) sendOne(requests.shift());
  }

  function sendOne(job) {
    const started = Date.now();
    activeRequests++;
    speed.sent++;
    const finish = action => {
      activeRequests--;
      speed.finished++;
      speed.totalTime += Date.now() - started;
      action();
      sendRequests();
    };
    GM_xmlhttpRequest({
      method: 'GET', url: job.url, anonymous: true, timeout: 15000,
      onload: r => finish(() => {
        if (r.status === 429 || r.status === 503) {
          speed.refused++;
          job.tries++;
          const asked = Number(/^retry-after:\s*(\d+)/im.exec(r.responseHeaders || '')?.[1]) || 0;
          const seconds = Math.max(asked, 3 * 2 ** job.tries); // 6, 12, then 24 seconds
          pausedUntil = Math.max(pausedUntil, Date.now() + seconds * 1000);
          if (job.tries > 3) job.reject(new Error('Wikipedia error ' + r.status));
          else requests.unshift(job);
          return;
        }
        try {
          if (r.status !== 200) throw new Error('Wikipedia error ' + r.status);
          const data = JSON.parse(r.responseText);
          job.resolve(data.query || data.parse || {});
        } catch (e) { job.reject(e); }
      }),
      onerror: () => finish(() => job.reject(new Error('connection problem'))),
      ontimeout: () => finish(() => job.reject(new Error('timeout'))),
    });
  }

  // What to ask for: the image, title, summary and daily views of each article found
  const PREVIEW = {
    prop: 'extracts|pageimages|info|pageprops|pageviews', pvipdays: '7', inprop: 'url', ppprop: 'disambiguation',
    exintro: '1', explaintext: '1', exsentences: '6', exlimit: 'max',
    piprop: 'thumbnail|name', pithumbsize: '500', pilimit: 'max',
  };

  async function getPreviews(options) {
    const answer = await askWikipedia({ ...PREVIEW, ...options });
    return addViews(answer.pages || []);
  }

  // Average daily views over the last week; 0 when Wikipedia does not say
  function addViews(pages) {
    for (const page of pages) {
      const days = Object.values(page.pageviews || {}).filter(n => typeof n === 'number');
      page.views = days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : 0;
    }
    return pages;
  }

  // Ask Wikipedia for 5 articles, then pick the one closest to the video title
  async function searchArticle(search, title) {
    const pages = await getPreviews({
      generator: 'search', gsrsearch: search, gsrlimit: '5', gsrnamespace: '0',
    });
    if (!pages.length) return null;
    pages.sort((a, b) => a.index - b.index); // Wikipedia's own order

    const getRoots = text => new Set(
      (text.match(/[\p{L}\p{N}]+/gu) || []).filter(w => !SKIP.has(w.toLowerCase())).map(getRoot)
    );
    const clues = [...new Set(getKeywords(title).map(getRoot))];
    const titleRoots = getRoots(title);
    // Unsure = no article name found is fully in the video title
    const unsure = !pages.some(p => isNamedIn(p.title, title));
    const getScore = (page, position) => {
      const name = page.title.replace(/\([^)]*\)/g, ' ');
      const nameRoots = [...getRoots(name)];
      const allRoots = getRoots(name + ' ' + (page.extract || ''));
      // How many of the video's words are in the article name or summary (0 to 1)
      const cluesFound = clues.filter(c => allRoots.has(c)).length / clues.length;
      // How much of the article name is in the video title (0 to 1)
      const nameFound = nameRoots.length
        ? nameRoots.filter(n => titleRoots.has(n)).length / nameRoots.length : 0;
      // Popular articles gain up to 0.6, but only when unsure (10,000 views a day = the maximum)
      const popularity = unsure ? 0.6 * Math.min(1, Math.log10(1 + page.views) / 4) : 0;
      // Later results lose a little, because Wikipedia ranked them lower
      return cluesFound + nameFound + popularity - position * 0.05;
    };
    const scores = pages.map(getScore);
    const best = scores.indexOf(Math.max(...scores));
    const page = pages[best];
    page.pick = best === 0
      ? `kept #1 of ${pages.length}`
      : `picked #${best + 1} of ${pages.length} over "${pages[0].title}"`;
    return page;
  }

  // Turn a piece of Wikipedia's page code into plain text
  function toPlainText(code) {
    const symbols = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
    return code
      .replace(/<style[\s\S]*?<\/style>|<sup[^>]*class="[^"]*reference[\s\S]*?<\/sup>/g, '')
      .replace(/<br[^>]*>/g, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&(amp|lt|gt|quot|nbsp);/g, (_, name) => symbols[name])
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Find the caption under the article's main picture; gives '' if there is none
  async function getCaption(page) {
    try {
      const answer = await askWikipedia({
        action: 'parse', page: page.title, section: '0',
        prop: 'text', disablelimitreport: '1', disableeditsection: '1',
      }, true);
      const code = answer.text || '';
      const wanted = page.pageimage.replace(/ /g, '_');
      const pictures = [...code.matchAll(/href="[^"]*\/File:([^"]+)"/g)]
        .map(m => ({ at: m.index, name: decodeURIComponent(toPlainText(m[1])) }));
      const start = pictures.find(p => p.name === wanted);
      if (!start) {
        page.captionNote = 'picture not in the intro';
        return '';
      }
      // Stop at the next picture, so its caption is not used by mistake
      const next = pictures.find(p => p.at > start.at && p.name !== wanted);
      const caption = code.slice(start.at, next?.at).match(
        /<figcaption[^>]*>([\s\S]*?)<\/figcaption>|<div[^>]*class="[^"]*(?:infobox-caption|thumbcaption)[^"]*"[^>]*>([\s\S]*?)<\/div>/
      );
      const text = caption ? toPlainText(caption[1] ?? caption[2]) : '';
      page.captionNote = text ? 'shown' : 'none on Wikipedia';
      return text;
    } catch (e) {
      page.captionNote = 'failed: ' + (e instanceof Error ? e.message : 'connection problem or timeout');
      return ''; // A missing caption should never break the card
    }
  }

  // Look for an article whose name appears word for word in the video title
  async function findExactName(title) {
    const phrases = getPhrases(title);
    if (!phrases.length) return null;
    // Wikipedia accepts up to 50 names per request
    const names = [...new Set([...phrases, ...phrases.map(p => p.toLowerCase())])].slice(0, 50);
    // The summaries come along in the same request, which saves a second one
    const answer = await askWikipedia({ ...PREVIEW, titles: names.join('|'), redirects: '1' });
    // Wikipedia may forward a name to another one, such as a nickname to a full name
    const forward = new Map(
      [...(answer.normalized || []), ...(answer.redirects || [])].map(x => [x.from, x.to])
    );
    // Keep real articles only, not missing pages or "may refer to" lists
    const real = new Map(addViews(answer.pages || [])
      .filter(p => p.ns === 0 && !p.missing && !p.pageprops)
      .map(p => [p.title, p]));
    // Collect the matches that share the longest length
    const matches = [];
    let longest = 0;
    for (const phrase of phrases) {
      const size = phrase.split(/\s+/).length;
      if (size < longest) break;
      for (let name of [phrase, phrase.toLowerCase()]) {
        for (let i = 0; i < 3 && forward.has(name); i++) name = forward.get(name);
        // Ordinary lowercase words such as "don't play" are not the song "Don't Play"
        const ordinaryWords = /^\p{Ll}+[\s'’]/u.test(phrase) && /\s\p{Lu}/u.test(name);
        if (!real.has(name) || ordinaryWords) continue;
        longest = size;
        matches.push({
          page: real.get(name),
          isProper: /\s\p{Lu}/u.test(name.replace(/\([^)]*\)/g, '')),
        });
        break;
      }
    }
    // A proper name such as "Avengers: Doomsday" beats a general topic such as
    // "Character animation"; after that, the more popular article wins
    matches.sort((a, b) => b.isProper - a.isProper || b.page.views - a.page.views);
    return matches[0]?.page || null;
  }

  // True when every word of the article name is in the video title
  function isNamedIn(articleName, title) {
    const split = text => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const titleWords = new Set(split(title));
    return split(articleName.replace(/\([^)]*\)/g, ' ')).every(w => titleWords.has(w));
  }

  async function findArticle(title) {
    // Best clue: a full name such as "Mark Rober" or "Mario Kart 8"
    let named = await findExactName(title);
    if (named) {
      // Rarely, Wikipedia leaves out the summary when many names match
      if (!named.extract) named = { ...named, ...(await getPreviews({ titles: named.title }))[0] };
      named.how = 'exact name';
      return named;
    }

    const words = getKeywords(title);
    if (!words.length) return null;
    // Short titles: try to match every word first
    let page = null;
    if (words.length <= 4) page = await searchArticle(words.join(' '), title);
    // Otherwise: accept the best article matching any of the words
    if (!page && words.length > 1) page = await searchArticle(words.join(' OR '), title);
    if (page) {
      page.isGuess = !isNamedIn(page.title, title);
      page.how = page.isGuess ? 'guess' : 'search';
      page.words = words;
    }
    return page;
  }

  // ---------- Request line: 3 at a time, with saved answers ----------

  // Matches are remembered for 14 days, so a refresh does not ask Wikipedia again.
  // Raise MATCH_RULES whenever the way articles are chosen changes: that clears the memory.
  const MATCH_RULES = 2;
  const MEMORY_DAYS = 14;
  const MEMORY_SIZE = 500;
  let memory = readMemory();
  let memoryTimer = null;

  function readMemory() {
    const stored = GM_getValue('memory', null);
    if (stored?.rules !== MATCH_RULES) return new Map();
    const oldest = Date.now() - MEMORY_DAYS * 24 * 60 * 60 * 1000;
    return new Map(stored.items.filter(([, item]) => item.time > oldest));
  }

  function remember(title, page) {
    const { title: name, extract, thumbnail, fullurl, pageimage, how, words, pick, views, isGuess, captionText, captionNote } = page;
    memory.delete(title); // Puts it last, so the oldest ones are dropped first
    memory.set(title, {
      time: Date.now(),
      page: { title: name, extract, thumbnail, fullurl, pageimage, how, words, pick, views, isGuess, captionText, captionNote },
    });
    // Save a few seconds later, so many matches are written at once
    memoryTimer ??= setTimeout(() => {
      memoryTimer = null;
      memory = new Map([...readMemory(), ...memory]); // Keep what other tabs saved
      GM_setValue('memory', { rules: MATCH_RULES, items: [...memory].slice(-MEMORY_SIZE) });
    }, 3000);
  }

  const saved = new Map();
  const waiting = [];
  let running = 0;

  function describeMatch(page) {
    if (!page) return { article: 'none', how: 'no match' };
    return {
      article: page.title, how: page.how,
      details: (page.words ? `${page.words.join(', ')}; ${page.pick}; ` : '') + `${page.views} views a day`,
    };
  }

  function getArticle(title) {
    if (!saved.has(title) && memory.has(title)) {
      const { page } = memory.get(title);
      speed.fromMemory++;
      results.set(title, describeMatch(page));
      saved.set(title, Promise.resolve(page));
    }
    if (!saved.has(title)) {
      const answer = new Promise((resolve, reject) => waiting.push({ title, resolve, reject }));
      saved.set(title, answer);
      answer.then(
        page => {
          results.set(title, describeMatch(page));
          if (page) remember(title, page);
        },
        error => {
          saved.delete(title);
          const reason = error instanceof Error ? error.message : 'connection problem or timeout';
          results.set(title, { article: 'none', how: 'failed', details: reason });
        }
      );
      runNext();
    }
    return saved.get(title);
  }

  function runNext() {
    while (running < 3 && waiting.length) {
      const job = waiting.shift();
      running++;
      findArticle(job.title)
        .then(job.resolve, job.reject)
        .finally(() => { running--; runNext(); });
    }
  }

  // ---------- Drawing the preview ----------

  // Shorten a word so that "letters" and "letter" count as the same word
  function getRoot(word) {
    const root = word.toLowerCase().replace(/s$/, '').replace(/(ing|ed|e)$/, '');
    return root.length > 2 ? root : word.toLowerCase();
  }

  // "roots" is only given for guessed articles; those words get underlined
  function addDiv(parent, className, text, roots) {
    const div = document.createElement('div');
    div.className = className;
    if (roots) {
      for (const piece of text.split(/([\p{L}\p{N}]+)/u)) {
        if (piece && roots.has(getRoot(piece))) {
          const hit = document.createElement('span');
          hit.className = 'wiki-hit';
          hit.textContent = piece;
          div.append(hit);
        } else {
          div.append(piece);
        }
      }
      div.normalize();
    } else {
      div.textContent = text;
    }
    parent.append(div);
  }

  // Every separate piece of text inside a part of the page
  function getTexts(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) {
      if (walker.currentNode.data.trim()) texts.push(walker.currentNode);
    }
    return texts;
  }

  // YouTube stores the channel name in different places, so try each one
  function getChannel(video) {
    const places = [
      'ytd-channel-name #text',
      '[class*="metadata-row"], [class*="MetadataRow"]',
      'a[href^="/@"], a[href^="/channel/"]',
    ];
    // Text such as "1.2M views", "300 watching" or "2 days ago" is not a channel
    const notChannel = /^[•·]$|^(no|[\d.,]+\s?[kmb]?)\s+(views?|watching)\b|^(streamed\s+)?\d+\s+\w+\s+ago$/i;
    for (const place of places) {
      for (const el of video.querySelectorAll(place)) {
        // Only the first piece of text, because views and age can follow the name
        const name = getTexts(el)[0]?.data.trim();
        if (name && !notChannel.test(name)) return name;
      }
    }
    return '';
  }

  function showChannel(card, channel) {
    card.dataset.channel = channel;
    card.querySelector('.wiki-channel').textContent = channel ? '· ' + channel : '';
    card.title = card.dataset.search + (channel ? ' · ' + channel : '');
  }

  function fillCard(card, name, text, page) {
    card.replaceChildren();
    const label = document.createElement('div');
    label.className = 'wiki-video';
    addDiv(label, 'wiki-video-title', card.dataset.search);
    addDiv(label, 'wiki-channel', '');
    card.append(label);
    showChannel(card, card.dataset.channel);
    const box = document.createElement('div');
    box.className = 'wiki-box';
    const inside = document.createElement('div');
    inside.className = 'wiki-page';
    const roots = page?.isGuess ? new Set(page.words.map(getRoot)) : null;
    card.wikiRoots = roots;
    addDiv(inside, 'wiki-name', name, roots);
    if (page?.isGuess) {
      const icon = document.createElement('span');
      icon.className = 'wiki-guess';
      icon.textContent = '?';
      icon.title = 'Guessed from: ' + page.words.join(', ');
      // Placed before the name so the name wraps around it
      inside.querySelector('.wiki-name').prepend(icon);
    }
    // The picture goes before the text so the text wraps around it
    if (page?.thumbnail) {
      const figure = document.createElement('div');
      figure.className = 'wiki-figure';
      const img = document.createElement('img');
      img.src = page.thumbnail.source;
      img.alt = '';
      figure.append(img);
      inside.append(figure);
      // The caption arrives a moment later, so the card does not wait for it
      page.caption ??= page.captionText !== undefined
        ? Promise.resolve(page.captionText)
        : getCaption(page).then(text => {
          if (!page.captionNote.startsWith('failed')) {
            page.captionText = text;
            remember(card.dataset.search, page);
          }
          return text;
        });
      page.caption.then(caption => {
        if (caption) addDiv(figure, 'wiki-caption', caption);
        figure.dataset.note = page.captionNote;
      });
    }
    addDiv(inside, 'wiki-text', text, roots);
    box.append(inside);
    card.append(box);
    if (page) {
      card.href = page.fullurl;
      card.wikiArticle = page.title;
    }
  }

  // Swap the short summary for the whole article, the first time a card is used
  async function loadFullArticle(card) {
    if (!card.wikiArticle || card.wikiLoaded) return;
    card.wikiLoaded = true;
    try {
      const answer = await askWikipedia({
        titles: card.wikiArticle, prop: 'extracts',
        explaintext: '1', exsectionformat: 'wiki',
      });
      const article = answer.pages?.[0]?.extract;
      if (!article) return;
      const full = document.createElement('div');
      let headings = [];
      for (const line of article.split('\n')) {
        const text = line.trim();
        if (!text) continue;
        const heading = text.match(/^(={2,6})\s*(.+?)\s*\1$/);
        if (heading) {
          const level = heading[1].length;
          if (/^(see also|notes|references|citations|further reading|external links)$/i.test(heading[2])) break;
          // Forget earlier headings that turned out to have no text under them
          headings = headings.filter(h => h.level < level);
          headings.push({ level, text: heading[2] });
          continue;
        }
        for (const h of headings) addDiv(full, h.level === 2 ? 'wiki-h2' : 'wiki-h3', h.text, card.wikiRoots);
        headings = [];
        addDiv(full, 'wiki-p', text, card.wikiRoots);
      }
      card.querySelector('.wiki-text').replaceChildren(...full.childNodes);
    } catch (e) {
      card.wikiLoaded = false; // Try again the next time the mouse rests here
    }
  }

  // Cards scroll only after the mouse rests on them, so they do not block page scrolling
  function openOnHover(card) {
    let timer;
    card.addEventListener('mouseenter', () => {
      timer = setTimeout(() => {
        if (!scrollOn) return;
        card.classList.add('wiki-open');
        loadFullArticle(card);
      }, 400);
    });
    card.addEventListener('mouseleave', () => {
      clearTimeout(timer);
      card.classList.remove('wiki-open');
    });
  }

  // Only look up articles for videos close to the visible screen
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const card = entry.target;
      watcher.unobserve(card);
      card.dataset.state = 'looked up';
      getArticle(card.dataset.search).then(
        page => page
          ? fillCard(card, page.title, page.extract || 'Open the article to read more.', page)
          : fillCard(card, 'No matching article', 'Wikipedia has no result for this title.'),
        error => fillCard(card, 'Wikipedia did not respond', `${error.message}. Refresh the page later to try again.`)
      );
    }
  }, { rootMargin: '400px' });

  function replaceVideo(video) {
    const titleEl = video.querySelector('h3, #video-title');
    const title = titleEl?.textContent.trim();
    if (!title) return;

    const oldCard = video.querySelector(':scope > .wiki-card');
    if (oldCard && video.dataset.wikiTitle === title) {
      // The channel name can load later than the title
      if (!oldCard.dataset.channel) {
        const lateChannel = getChannel(video);
        if (lateChannel) showChannel(oldCard, lateChannel);
      }
      return;
    }
    const channel = getChannel(video);
    if (oldCard) {
      watcher.unobserve(oldCard);
      oldCard.remove();
    }

    const card = document.createElement('a');
    card.className = 'wiki-card';
    card.target = '_blank';
    card.rel = 'noopener';
    card.dataset.search = title;
    card.addEventListener('click', e => e.stopPropagation());
    card.dataset.channel = channel;
    card.dataset.state = 'waiting';
    openOnHover(card);
    fillCard(card, 'Finding article…', '');

    video.dataset.wikiTitle = title;
    video.append(card);
    watcher.observe(card);
  }

  // Measure a regular home page card so that Shorts can copy its width
  function matchHomeWidth() {
    const regular = [...document.querySelectorAll(
      'ytd-browse[page-subtype="home"] ytd-rich-item-renderer[data-wiki-title]'
    )].find(v => v.offsetWidth && !v.closest('ytd-rich-shelf-renderer'));
    if (!regular) return;
    const root = document.documentElement.style;
    const width = regular.getBoundingClientRect().width + 'px';
    if (root.getPropertyValue('--wiki-home-width') === width) return;
    root.setProperty('--wiki-home-width', width);
    root.setProperty('--wiki-home-gap', getComputedStyle(regular).marginRight);
  }

  // YouTube keeps loading more videos, so check again regularly
  setInterval(() => {
    document.querySelectorAll(SPOTS.join(',')).forEach(replaceVideo);
    matchHomeWidth();
  }, 700);
})();
