/* A JavaScript version of the date parser, so you can try it here. It follows the same grammar as the Python package. */
(function () {
  const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const LONG = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const PHRASES = {
    'the day after tomorrow': [2, 'day'], 'day after tomorrow': [2, 'day'], 'the day before yesterday': [-2, 'day'], 'day before yesterday': [-2, 'day'],
    'the week after next': [2, 'week'], 'week after next': [2, 'week'], 'the week before last': [-2, 'week'], 'week before last': [-2, 'week'],
    'next week': [1, 'week'], 'last week': [-1, 'week'], 'next month': [1, 'month'], 'last month': [-1, 'month'], 'next year': [1, 'year'], 'last year': [-1, 'year'],
  };
  const fail = (why) => { throw new Error(why); };
  const mod = (a, n) => ((a % n) + n) % n;
  const make = (y, m, d) => { const t = new Date(Date.UTC(2000, 0, 1)); t.setUTCFullYear(y, m - 1, d); if (y < 1 || y > 9999 || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) fail("That date doesn't exist."); return t; };
  const shift = (t, days) => { const r = new Date(t); r.setUTCDate(r.getUTCDate() + days); if (r.getUTCFullYear() < 1 || r.getUTCFullYear() > 9999) fail('That year is out of range.'); return r; };
  const monthDays = (y, m) => { const t = new Date(Date.UTC(2000, 0, 1)); t.setUTCFullYear(y, m, 0); return t.getUTCDate(); };
  const weekday = (t) => mod(t.getUTCDay() - 1, 7);

  function add(t, n, unit) {
    if (unit === 'day') return shift(t, n);
    if (unit === 'week') return shift(t, n * 7);
    const at = t.getUTCMonth() + (unit === 'month' ? n : 0), y = t.getUTCFullYear() + Math.floor(at / 12) + (unit === 'year' ? n : 0), m = mod(at, 12) + 1;
    return make(y, m, Math.min(t.getUTCDate(), monthDays(y, m)));
  }
  function number(token) {
    if (/^\d+$/.test(token)) return +token;
    const w = token.replace(/-/g, ' ').split(/\s+/).filter(Boolean);
    const one = (x) => (x === 'a' || x === 'an' ? 1 : ONES.indexOf(x)), ten = (x) => TENS.indexOf(x);
    if (w.length === 1) { if (one(w[0]) >= 0) return one(w[0]); if (ten(w[0]) >= 0) return (ten(w[0]) + 2) * 10; }
    if (w.length === 2 && ten(w[0]) >= 0 && one(w[1]) >= 0 && one(w[1]) < 10) return (ten(w[0]) + 2) * 10 + one(w[1]);
    return fail(`I don't know the number "${token}".`);
  }
  function offsets(s) {
    const parts = s.split(/\s*(?:,|and)\s*/).map((p) => p.trim()).filter(Boolean);
    if (!parts.length) fail("I can't read that amount of time.");
    return parts.map((p) => { const m = p.match(/^(.+?)\s+(day|week|month|year)s?$/) || fail(`I can't read "${p}" as an amount of time.`); return [number(m[1]), m[2]]; });
  }
  const month = (name) => { const i = name === 'sept' ? 8 : Math.max(MONTHS.indexOf(name), LONG.indexOf(name)); return i < 0 ? fail(`"${name}" isn't a month I know.`) : i + 1; };
  const day = (name) => { const i = DAYS.indexOf(name); return i < 0 ? fail(`"${name}" isn't a weekday I know.`) : i; };
  const walk = (t, list, sign) => list.reduce((r, [n, unit]) => add(r, n * sign, unit), t);

  /** Returns [date, the rule that matched]. */
  function read(s, today) {
    if (['today', 'tonight', 'now'].includes(s)) return [today, 'today'];
    if (s === 'tomorrow') return [shift(today, 1), 'one day after today'];
    if (s === 'yesterday') return [shift(today, -1), 'one day before today'];
    if (Object.hasOwn(PHRASES, s)) return [add(today, ...PHRASES[s]), 'a fixed phrase'];
    let m;
    if ((m = s.match(/^(next|last|this)\s+([a-z]+)$/))) {
      const gap = day(m[2]) - weekday(today);
      if (m[1] === 'next') return [shift(today, mod(gap, 7) || 7), 'the next one after today'];
      if (m[1] === 'last') return [shift(today, -(mod(-gap, 7) || 7)), 'the last one before today'];
      return [shift(today, gap), 'the one in this week'];
    }
    if (DAYS.includes(s)) return [shift(today, mod(day(s) - weekday(today), 7)), 'today or the next one'];
    if ((m = s.match(/^(.+?)\s+(before|after|from)\s+(.+)$/))) return [walk(read(m[3], today)[0], offsets(m[1]), m[2] === 'before' ? -1 : 1), `an offset ${m[2]} "${m[3]}"`];
    if ((m = s.match(/^(in|after|before)\s+(.+)$/))) return [walk(today, offsets(m[2]), m[1] === 'before' ? -1 : 1), 'an offset from today'];
    if ((m = s.match(/^(.+)\s+(ago|later)$/))) return [walk(today, offsets(m[1]), m[2] === 'ago' ? -1 : 1), 'an offset from today'];
    if ((m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/))) return [make(+m[1], +m[2], +m[3]), 'a written date'];
    if ((m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/))) return [make(+m[3], +m[1], +m[2]), 'a written date'];
    if ((m = s.match(/^([a-z]+)\s+(\d{1,2})(?:\s*,\s*|\s+)(\d{4})$/))) return [make(+m[3], month(m[1]), +m[2]), 'a written date'];
    if ((m = s.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/))) return [make(+m[3], month(m[2]), +m[1]), 'a written date'];
    return fail("I can't read that one yet.");
  }
  function parse(text, today) {
    const s = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\b(\d{1,2})(st|nd|rd|th)\b/g, '$1').replace(/\b([a-z]+)\.(?=\s|$)/g, '$1').replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ').trim();
    return s ? read(s, today) : fail('Type a date, like "in two weeks".');
  }

  const TRY = ['next Tuesday', '1 month and 5 days ago', 'two weeks from tomorrow', 'the day after tomorrow', '5 days before June 12th, 2027'];
  window.Sims.add('nldate', {
    parse,
    mount(el) {
      const box = el.querySelector('.sim-stage') || el, now = new Date(), today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
      box.classList.add('term', 'nl');
      box.innerHTML = `
        <label class="nl-in"><i>&gt;</i><input type="text" value="${TRY[0]}" aria-label="A date in plain English" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <p class="nl-out" aria-live="polite"></p>
        <p class="nl-why"></p>
        <div class="sim-row">${TRY.map((t) => `<button type="button">${t}</button>`).join('')}</div>`;
      const input = box.querySelector('input'), out = box.querySelector('.nl-out'), why = box.querySelector('.nl-why'), chips = [...box.querySelectorAll('button')];
      const show = () => {
        try {
          const [t, rule] = parse(input.value, today);
          out.textContent = t.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
          why.textContent = `Read as ${rule}.`; box.dataset.ok = 'yes';
        } catch (err) { out.textContent = '?'; why.textContent = err.message; box.dataset.ok = 'no'; }
        chips.forEach((b) => b.setAttribute('aria-pressed', b.textContent === input.value));
      };
      input.addEventListener('input', show);
      box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { input.value = b.textContent; show(); } });
      show();
      return { parse };
    },
  });
})();
