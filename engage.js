/* Engagement page. Four tabs, each with its own questions. The message is built from the answers as they are
   typed; once the visitor edits the message themselves, we stop rewriting it and offer "Refill from my answers".
   Nothing is stored in the browser (no cookies, no localStorage). The one network call is the send, to the inbox
   endpoint in engage-config.js.

   How a message is made: an opening about the person and the company, a sentence for the tab, a short paragraph
   that never depends on answers (so the message reads well even with three answers), then one section per group of
   questions (a section with no answers is left out), then a closing list of what they would like to hear back. */
(function () {
  'use strict';

  var CFG = window.SLY_ENGAGE || {};
  var endpoint = String(CFG.endpoint || '').replace(/\/$/, '');
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {        // dev override, only ever honoured on localhost
    var q = new URLSearchParams(location.search).get('api');
    if (q) endpoint = q.replace(/\/$/, '');
  }
  var loadedAt = Date.now();

  /* ───────── shared questions: asked once, used by every tab ───────── */
  var SH = {
    name:     { id: 'name', label: 'Your name', required: true, autocomplete: 'name', g: 'About you' },
    role:     { id: 'role', label: 'Your role', ph: 'e.g. CTO, head of engineering', autocomplete: 'organization-title', g: 'About you' },
    company:  { id: 'company', label: 'Company', required: true, autocomplete: 'organization', g: 'Your company' },
    website:  { id: 'website', label: 'Website', ph: 'company.com', g: 'Your company', autocomplete: 'url' },
    industry: { id: 'industry', label: 'Industry', type: 'select', g: 'Your company', options: [
      ['Fintech or banking', 'fintech or banking'], ['Healthcare', 'healthcare'], ['E-commerce or retail', 'e-commerce or retail'],
      ['Software or SaaS', 'software'], ['Government or public sector', 'the public sector'], ['Education', 'education'],
      ['Media or gaming', 'media or gaming'], ['Manufacturing or logistics', 'manufacturing or logistics'], ['Something else', '']] },
    size:     { id: 'size', label: 'Company size', type: 'select', g: 'Your company', options: [
      ['Just me', 'one person'], ['2 to 10 people', '2 to 10 people'], ['11 to 50 people', '11 to 50 people'],
      ['51 to 200 people', '51 to 200 people'], ['201 to 1,000 people', '201 to 1,000 people'], ['More than 1,000', 'more than 1,000 people']] },
    does:     { id: 'does', label: 'What does your company do?', ph: 'One line is enough', g: 'Your company' },
    tz:       { id: 'tz', label: 'Best time to talk', ph: 'e.g. weekdays after 4pm IST', g: 'How to reach you' }
  };
  var SHARED_ORDER = ['name', 'role', 'company', 'website', 'industry', 'size', 'does'];

  /* ───────── questions that appear in more than one tab ───────── */
  function at(f, g, k) { return Object.assign({}, f, { g: g, k: k || f.k }); }
  var STANDARD = { id: 'standard', k: 'Standard or contract behind this', label: 'Is a standard or a contract behind this?', type: 'select', options: [
    ['SOC 2', 'SOC 2'], ['ISO 27001', 'ISO 27001'], ['PCI DSS', 'PCI DSS'], ['HIPAA', 'HIPAA'], ['GDPR', 'GDPR'],
    ['No, we want to know where we stand', 'no formal standard, we want to know where we stand'],
    ['Something else', 'a requirement we can describe later']] };
  var NDA = { id: 'nda', k: 'NDA', label: 'Do you need an NDA first?', type: 'select', options: [
    ['Yes, signed before we share anything', 'we need an NDA signed before we share anything'],
    ['Not needed', 'not needed'], ['Either way is fine', 'either way is fine with us']] };
  var WHEN = { id: 'when', g: 'Timing and budget', k: 'Start', label: 'When do you want to start?', type: 'select', options: [
    ['As soon as possible', 'as soon as possible'], ['Within a month', 'within the next month'],
    ['This quarter', 'this quarter'], ['Just exploring for now', 'no fixed date yet']] };
  var DEADLINE = { id: 'deadline', g: 'Timing and budget', k: 'Hard deadline', label: 'Is there a hard deadline?', ph: 'e.g. a customer audit on 15 March' };
  var BUDGET = { id: 'budget', g: 'Timing and budget', k: 'Rough budget', label: 'Rough budget, in US dollars', type: 'select', options: [
    ['Not set yet', 'not set yet'], ['Under $2,000', 'under $2,000'], ['$2,000 to $5,000', '$2,000 to $5,000'],
    ['$5,000 to $15,000', '$5,000 to $15,000'], ['More than $15,000', 'more than $15,000'],
    ['I would rather talk about it', 'we would rather talk about it on a call']] };
  var NOTES = { id: 'notes', g: 'Anything else', label: 'Anything else we should know?', type: 'textarea', para: true, hint: 'Optional. It goes at the end of the message.' };
  var TAIL = [WHEN, DEADLINE, BUDGET, NOTES];

  /* ───────── the four tabs ─────────
     Select options are [label shown, phrase used in the message]. A phrase of '' means "leave it out".
     k is the bullet label in the message. skip: the answer is used in the opening sentence, not as a bullet. */
  var TABS = [
    { id: 'defense', name: 'Defense', color: '#5b9bff', subject: 'Defense engagement',
      blurb: 'Review and harden what you already run, before someone else tests it.',
      lead: function (p) { return "We're interested in a defense audit: " + p.goal + '.'; },
      prose: ['We want to know where we are exposed and what to fix first. A clear, prioritized list we can act on is worth more to us than a long generic checklist.'],
      asks: ['how you would approach this, and what you would need from us to start,', 'what the process and the timeline would look like,',
        'how the work is priced, and', 'what the final report would contain?'],
      fields: [
        { id: 'goal', g: 'What you need', skip: true, required: true, short: 'what brings you here', label: 'What brings you here?', type: 'select', options: [
          ['We want our defenses reviewed and hardened', 'we want our defenses reviewed and hardened'],
          ['A customer or auditor wants proof of our security', 'a customer or auditor is asking us for proof of our security'],
          ['We had an incident and need help afterwards', 'we had a security incident and need help afterwards'],
          ['We are building something new and want security in from the start', 'we are building something new and want security in from the start']] },
        { id: 'protect', g: 'What you need', k: 'Most important to protect', label: 'What matters most to protect?', type: 'select', options: [
          ['Customer or user data', 'customer and user data'], ['Payments and money movement', 'payments and money movement'],
          ['Source code and intellectual property', 'source code and intellectual property'], ['Uptime and availability', 'uptime and availability'],
          ['Employee accounts and internal systems', 'employee accounts and internal systems'], ['Not sure yet', 'we are not sure yet']] },
        { id: 'deliver', g: 'What you need', k: 'What we want at the end', label: 'What do you want at the end?', type: 'select', options: [
          ['A report with a prioritized fix list', 'a report with a prioritized fix list'],
          ['A report and a call to walk our team through it', 'a report and a call to walk our team through it'],
          ['Hands-on help fixing what you find', 'hands-on help fixing what you find'], ['Not sure yet', 'not sure yet']] },
        { id: 'stack', g: 'What you run', k: 'Built with', label: 'What do you build and run?', ph: 'e.g. a React app, a Node API, Postgres' },
        { id: 'hosting', g: 'What you run', k: 'Hosting', label: 'Where does it run?', type: 'select', options: [
          ['AWS', 'AWS'], ['Google Cloud', 'Google Cloud'], ['Microsoft Azure', 'Microsoft Azure'], ['Our own servers', 'our own servers'],
          ['A mix', 'a mix of providers'], ['Something else', '']] },
        { id: 'existing', g: 'What you run', k: 'Already in place', label: 'What do you already have in place?', ph: 'e.g. MFA, SSO, a WAF, central logging, an incident plan' },
        { id: 'owner', g: 'Where you are today', k: 'Who owns security today', label: 'Who owns security today?', type: 'select', options: [
          ['No one in particular', 'no one in particular'], ['A developer, next to their normal work', 'a developer, next to their normal work'],
          ['One dedicated person', 'one dedicated person'], ['A small security team', 'a small security team']] },
        { id: 'history', g: 'Where you are today', k: 'Past reviews or incidents', label: 'Have you had a review or an incident before?', type: 'select', options: [
          ['Neither', 'none so far'], ['A pentest or review', 'a pentest or review'], ['An incident', 'a security incident'], ['Both', 'both a review and an incident']] },
        at(STANDARD, 'Where you are today')
      ].concat(TAIL) },

    { id: 'pentesting', name: 'Pentesting', color: '#ff4d4f', subject: 'Pentest request',
      blurb: 'Hand testing against something that ships, the way an attacker would come at it.',
      lead: function (p) { return "We'd like to have " + p.kind + ' tested.'; },
      prose: ['We understand that testing starts only after a signed scope and written authorization, and that nothing happens before that. We would rather agree the rules properly than rush.'],
      asks: ['what you would need from us to scope this,', 'how the testing would run, and how you would tell us about anything critical right away,',
        'what it would cost and how long it would take, and', 'what the report and the retest would look like?'],
      fields: [
        { id: 'kind', g: 'What should be tested', skip: true, required: true, short: 'what should be tested', label: 'What should be tested?', type: 'select', options: [
          ['A web application', 'a web application'], ['An API', 'an API'], ['A mobile app (Android or iOS)', 'a mobile app'],
          ['Cloud or network infrastructure', 'our cloud or network infrastructure'],
          ['More than one of these', 'more than one part of our product'], ['Not sure yet', 'something we have not fully scoped yet']] },
        { id: 'target', g: 'What should be tested', k: 'Target', label: 'Name it', ph: 'App or product name, or its domain', hint: 'Never put passwords or keys here. Access is agreed in the signed scope.' },
        { id: 'scope', g: 'What should be tested', k: 'Size', label: 'How big is it?', type: 'select', options: [
          ['A few pages or screens', 'a few pages or screens'], ['A typical product (a few dozen screens, one API)', 'a typical product, a few dozen screens and one API'],
          ['A large product (many apps or services)', 'a large product with many apps or services'], ['Not sure', 'we are not sure yet']] },
        { id: 'stack', g: 'What should be tested', k: 'Built with', label: 'What is it built with?', ph: 'e.g. React, Node, Postgres, AWS' },
        { id: 'login', g: 'What should be tested', k: 'Sign-in', label: 'How do users sign in?', type: 'select', options: [
          ['Email and password', 'email and password'], ['Single sign-on or social login', 'single sign-on or social login'], ['Both', 'both email and password and single sign-on'],
          ['There is no sign-in', 'there is no sign-in'], ['Not sure', '']] },
        { id: 'roles', g: 'What should be tested', k: 'User roles', label: 'How many user roles does it have?', type: 'select', options: [
          ['One', 'a single role'], ['2 or 3', '2 or 3 roles'], ['4 or more', '4 or more roles'],
          ['Multi-tenant: customers must never see each other\'s data', 'multi-tenant, so customers must never see each other\'s data']] },
        { id: 'data', g: 'What should be tested', k: 'Sensitive data it handles', label: 'What sensitive data does it handle?', type: 'select', options: [
          ['Personal data', 'personal data'], ['Payment card or banking data', 'payment card or banking data'], ['Health data', 'health data'],
          ['Business-confidential data', 'business-confidential data'], ['Very little', 'very little']] },
        { id: 'env', g: 'How it is set up', k: 'Environment', label: 'Where does it run?', type: 'select', options: [
          ['In production', 'production'], ['In a staging or test copy', 'a staging or test copy'], ['It is not built yet', 'not built yet']] },
        { id: 'auth', g: 'How it is set up', k: 'Authorization', label: 'Can you authorize testing?', type: 'select', options: [
          ['Yes, we own it', 'we own it and can authorize testing'],
          ['It is hosted by a third party and we need their approval', 'it is hosted by a third party and we would need their approval'],
          ['Not sure', 'we are not sure yet who has to approve testing']] },
        { id: 'accounts', g: 'How it is set up', k: 'Test accounts', label: 'Can you give us test accounts?', type: 'select', options: [
          ['Yes, one for each role', 'we can provide one for each role'], ['We can create them on request', 'we can create them on request'],
          ['No, test from the outside only', 'none, test from the outside only']] },
        { id: 'offlimits', g: 'How it is set up', k: 'Off limits', label: 'Is anything off limits?', ph: 'e.g. live payments, a partner API, the admin panel' },
        { id: 'limits', g: 'How it is set up', k: 'Testing windows and limits', label: 'Any testing windows or rate limits?', ph: 'e.g. weekends only, at most 5 requests a second' },
        { id: 'history', g: 'How it is set up', k: 'Tested before', label: 'Has it been tested before?', type: 'select', options: [
          ['Never', 'never'], ['Yes, more than a year ago', 'yes, more than a year ago'], ['Yes, within the last year', 'yes, within the last year']] },
        { id: 'deliver', g: 'What we want at the end', k: 'Deliverable', label: 'What do you want at the end?', type: 'select', options: [
          ['A report with steps to reproduce each issue', 'a report with steps to reproduce each issue'],
          ['A report and a retest once we have fixed things', 'a report and a retest once we have fixed things'],
          ['A heads-up on anything critical right away, then the report', 'a heads-up on anything critical right away, then the report']] }
      ].concat(TAIL) },

    { id: 'auditing', name: 'Auditing', color: '#4fd6a4', subject: 'Audit request',
      blurb: 'A close read of code, configuration or design, with findings you can act on.',
      lead: function (p) { return "We'd like to book " + p.what + '.'; },
      prose: ['We are looking for a careful read by a person, with findings that explain the problem, its impact and the fix, rather than the output of an automated scan.'],
      asks: ['what you would need from us to start,', 'how the audit would run and how long it would take,',
        'what it would cost, and', 'how the findings would be delivered?'],
      fields: [
        { id: 'what', g: 'What should be audited', skip: true, required: true, short: 'what should be audited', label: 'What should be audited?', type: 'select', options: [
          ['Source code', 'a review of our source code'], ['Cloud and infrastructure configuration', 'a review of our cloud and infrastructure configuration'],
          ['Architecture and design', 'a review of our architecture and design'], ['A retest after a fix or an earlier report', 'a retest after a fix or an earlier report'],
          ['A mix of these', 'a mix of code, configuration and design review']] },
        { id: 'areas', g: 'What should be audited', k: 'Parts we worry about most', label: 'Which parts worry you most?', ph: 'e.g. sign-in, payments, file uploads' },
        { id: 'deliver', g: 'What should be audited', k: 'What we want at the end', label: 'What do you want at the end?', type: 'select', options: [
          ['A written report with severity ratings', 'a written report with severity ratings'], ['A report and a walkthrough call', 'a report and a walkthrough call'],
          ['A report and a review of our fixes', 'a report and a review of our fixes'], ['Not sure yet', 'not sure yet']] },
        { id: 'stack', g: 'What you have', k: 'Built with', label: 'What is it built with?', ph: 'e.g. Go and Postgres' },
        { id: 'size', g: 'What you have', k: 'Size', label: 'How big is it?', type: 'select', options: [
          ['Under 10,000 lines', 'under 10,000 lines'], ['10,000 to 100,000 lines', '10,000 to 100,000 lines'], ['100,000 to 500,000 lines', '100,000 to 500,000 lines'],
          ['More than 500,000 lines', 'more than 500,000 lines'], ['It is configuration or design, not code', 'configuration or design rather than code']] },
        { id: 'access', g: 'What you have', k: 'How we would share it', label: 'How would you share it?', type: 'select', options: [
          ['Read-only repository access', 'read-only repository access'], ['A zip or archive', 'a zip or archive'],
          ['Screen share on a call only', 'a screen share on a call only'], ['Not decided', 'not decided yet']] },
        at(NDA, 'What you have'),
        at(STANDARD, 'What you have'),
        { id: 'history', g: 'What you have', k: 'Audited before', label: 'Has it been audited before?', type: 'select', options: [
          ['Never', 'never'], ['Yes, internally', 'yes, by our own team'], ['Yes, by an outside firm', 'yes, by an outside firm']] }
      ].concat(TAIL) },

    { id: 'other', name: 'Other', color: '#ffb627', subject: 'Engagement',
      blurb: 'Research against your stack, disclosure help, or something that fits none of the others.',
      lead: function () { return 'We have a security need that does not fit the usual lanes, so I am writing to ask whether you can help.'; },
      prose: [],
      asks: ['whether this is something you take on,', 'how you would go about it, and', 'what it would cost and how long it would take?'],
      fields: [
        { id: 'topic', g: 'What you need', k: 'Topic', label: 'What is it closest to?', type: 'select', options: [
          ['Vulnerability research against our stack', 'vulnerability research against our stack'], ['Help with a vulnerability report we received', 'help with a vulnerability report we received'],
          ['Setting up a disclosure or bug bounty program', 'setting up a disclosure or bug bounty program'], ['A security talk or training', 'a security talk or training'],
          ['Something else', '']] },
        { id: 'need', g: 'What you need', required: true, para: true, short: 'what you need', label: 'What do you need?', type: 'textarea', rows: 6, ph: 'Say it the way you would to a colleague. A few sentences are enough.' },
        at(NDA, 'What you need')
      ].concat(TAIL) }
  ];

  var METHODS = [
    { v: 'Email', ph: 'you@company.com', type: 'email', mode: 'email', ac: 'email' },
    { v: 'Phone', ph: '+91 98765 43210', type: 'tel', mode: 'tel', ac: 'tel' },
    { v: 'WhatsApp', ph: '+91 98765 43210', type: 'tel', mode: 'tel', ac: 'tel' },
    { v: 'Telegram', ph: '@yourhandle', type: 'text', mode: 'text', ac: 'off' },
    { v: 'LinkedIn', ph: 'linkedin.com/in/you', type: 'text', mode: 'url', ac: 'off' }
  ];
  var RX = {
    Email: /^[^\s@<>"'(),;:\[\]\\]{1,64}@[^\s@<>"'(),;:\[\]\\]{1,200}\.[^\s@<>"'(),;:\[\]\\.]{2,}$/,
    Phone: /^\+?[0-9 ()\-]{7,22}$/, WhatsApp: /^\+?[0-9 ()\-]{7,22}$/,
    Telegram: /^@?[A-Za-z0-9_]{4,32}$/, LinkedIn: /^(https?:\/\/)?([a-z0-9-]+\.)?linkedin\.com\/[^\s]{2,180}$/i
  };
  var BAD_CONTACT = { Email: 'That email does not look right.', Phone: 'Use digits, with the country code if you can.',
    WhatsApp: 'Use digits, with the country code if you can.', Telegram: 'Use your @handle (4 to 32 letters, digits or _).',
    LinkedIn: 'Paste your linkedin.com profile address.' };

  /* ───────── state ───────── */
  var cur = TABS[0];
  var shared = { method: 'Email', contact: '' };
  Object.keys(SH).forEach(function (k) { shared[k] = ''; });
  var answers = {};                    // answers[tabId][fieldId]
  var drafts = {};                     // drafts[tabId] = { body, subject, bodyDirty, subjectDirty }
  TABS.forEach(function (t) { answers[t.id] = {}; drafts[t.id] = { body: '', subject: '', bodyDirty: false, subjectDirty: false }; });
  var placeholders = [];               // the [bracketed] stand-ins used in the current message

  var $ = function (s) { return document.querySelector(s); };
  var fieldsEl = $('#fields'), bodyEl = $('#body'), subjEl = $('#subject'), stateEl = $('#state'), refillBtn = $('#refill');

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  /* ───────── left side: build the questions ───────── */
  function fieldNode(f, val, id) {
    var wrap = el('div', 'fld');
    var lab = el('label', 'lab', f.label); lab.setAttribute('for', id);
    if (f.required) { var r = el('span', 'req', '*'); r.setAttribute('aria-hidden', 'true'); lab.appendChild(r); }
    wrap.appendChild(lab);
    if (f.hint) { var h = el('span', 'hint', f.hint); h.id = id + '-hint'; wrap.appendChild(h); }
    var inp;
    if (f.type === 'select') {
      inp = el('select');
      inp.appendChild(Object.assign(el('option', '', 'Choose one'), { value: '' }));
      f.options.forEach(function (o) { inp.appendChild(Object.assign(el('option', '', o[0]), { value: o[0] })); });
    } else if (f.type === 'textarea') {
      inp = el('textarea'); inp.rows = f.rows || 3; inp.maxLength = 1000;
    } else {
      inp = el('input'); inp.type = 'text'; inp.maxLength = 160;
    }
    inp.id = id; inp.value = val || '';
    if (f.ph) inp.placeholder = f.ph;
    if (f.hint) inp.setAttribute('aria-describedby', id + '-hint');
    if (f.autocomplete) inp.autocomplete = f.autocomplete;
    wrap.appendChild(inp);
    var e = el('span', 'err-msg'); e.id = id + '-err'; wrap.appendChild(e);
    return wrap;
  }

  function group(title) { var g = el('div', 'grp'); g.appendChild(el('p', 'label grp-h', title)); return g; }

  function buildFields() {
    fieldsEl.textContent = '';
    var groups = {}, order = [];
    function put(f, val, id) {
      if (!groups[f.g]) { groups[f.g] = group(f.g); order.push(f.g); }
      groups[f.g].appendChild(fieldNode(f, val, id));
    }
    SHARED_ORDER.forEach(function (k) { put(SH[k], shared[k], 's-' + k); });
    cur.fields.forEach(function (f) { put(f, answers[cur.id][f.id], 'a-' + f.id); });

    // contact: a method and a value, then the optional best time
    var gc = group('How to reach you'); groups['How to reach you'] = gc; order.push('How to reach you');
    var wrap = el('div', 'fld');
    var lab = el('label', 'lab', 'Best way to reach you'); lab.setAttribute('for', 's-contact');
    var rq = el('span', 'req', '*'); rq.setAttribute('aria-hidden', 'true'); lab.appendChild(rq); wrap.appendChild(lab);
    var row = el('div', 'in-row');
    var sel = el('select'); sel.id = 's-method'; sel.setAttribute('aria-label', 'Contact method');
    METHODS.forEach(function (m) { sel.appendChild(Object.assign(el('option', '', m.v), { value: m.v })); });
    sel.value = shared.method;
    var inp = el('input'); inp.id = 's-contact'; inp.maxLength = 200; inp.value = shared.contact;
    row.appendChild(sel); row.appendChild(inp); wrap.appendChild(row);
    var e = el('span', 'err-msg'); e.id = 's-contact-err'; wrap.appendChild(e);
    gc.appendChild(wrap);
    gc.appendChild(fieldNode(SH.tz, shared.tz, 's-tz'));

    order.forEach(function (t) { fieldsEl.appendChild(groups[t]); });
    applyMethod();
  }

  function applyMethod() {
    var m = METHODS.filter(function (x) { return x.v === shared.method; })[0] || METHODS[0];
    var inp = $('#s-contact');
    inp.type = m.type; inp.placeholder = m.ph; inp.setAttribute('inputmode', m.mode); inp.autocomplete = m.ac;
  }

  /* ───────── right side: build the message from the answers ───────── */
  function phraseOf(f, v) {
    if (f.type !== 'select' || !v) return v || '';
    var o = f.options.filter(function (x) { return x[0] === v; })[0];
    return o ? o[1] : v;
  }
  function sentence(s) { s = (s || '').trim(); return s && !/[.!?]$/.test(s) ? s + '.' : s; }

  function build() {
    placeholders = [];
    function need(text) { placeholders.push(text); return text; }

    var name = shared.name.trim() || need('[your name]');
    var company = shared.company.trim() || need('[your company]');
    var role = shared.role.trim(), site = shared.website.trim();
    var ind = phraseOf(SH.industry, shared.industry), size = phraseOf(SH.size, shared.size);

    var a = answers[cur.id], v = {}, p = {};
    cur.fields.forEach(function (f) {
      var val = (a[f.id] || '').trim();
      if (f.required && !val) { val = need('[' + f.short + ']'); v[f.id] = val; p[f.id] = val; return; }
      v[f.id] = val;
      p[f.id] = f.type === 'select' ? phraseOf(f, val) : val;
    });

    var out = ['Hey Aditya,', ''];

    // who we are
    var me = "I'm " + name + (role ? ', ' + role : '') + ' at ' + company + (site ? ' (' + site + ')' : '') + '.';
    var about = ind ? company + ' is in ' + ind + (size ? ', with ' + size : '') + '.' : (size ? company + ' has ' + size + '.' : '');
    out.push([me, about, sentence(shared.does)].filter(Boolean).join(' '));
    out.push('', cur.lead(p));
    cur.prose.forEach(function (t) { out.push('', t); });

    // one section per group of questions; a group with no answers is left out
    var order = [], byGroup = {};
    cur.fields.forEach(function (f) { if (!byGroup[f.g]) { byGroup[f.g] = []; order.push(f.g); } byGroup[f.g].push(f); });
    order.forEach(function (g) {
      var bullets = [], paras = [];
      byGroup[g].forEach(function (f) {
        if (f.skip) return;
        if (f.para) { if (v[f.id]) paras.push(v[f.id]); }
        else if (p[f.id]) bullets.push('- ' + f.k + ': ' + p[f.id]);
      });
      if (!bullets.length && !paras.length) return;
      out.push('', g);
      bullets.forEach(function (b) { out.push(b); });
      paras.forEach(function (t, i) { if (bullets.length || i) out.push(''); out.push(t); });
    });

    // what we would like to hear back
    out.push('', 'Could you tell us:');
    cur.asks.forEach(function (t) { out.push('- ' + t); });

    // signature
    var contact = shared.contact.trim() || need('[your ' + shared.method.toLowerCase() + ']');
    out.push('', 'Thanks,', name, (role ? role + ', ' : '') + company, shared.method + ': ' + contact);
    if (shared.tz.trim()) out.push('Best time to talk: ' + shared.tz.trim());

    return { text: out.join('\n').replace(/\n{3,}/g, '\n\n'), subject: cur.subject + ': ' + company };
  }

  function refresh(force) {
    var d = drafts[cur.id], b = build();
    if (force) { d.bodyDirty = false; d.subjectDirty = false; }
    if (!d.bodyDirty) d.body = b.text;
    if (!d.subjectDirty) d.subject = b.subject;
    bodyEl.value = d.body;
    subjEl.value = d.subject;
    showState();
  }

  function showState() {
    var d = drafts[cur.id];
    refillBtn.hidden = !d.bodyDirty;
    if (stateEl.classList.contains('bad')) return;
    stateEl.textContent = d.bodyDirty ? 'You edited the message, so your answers no longer rewrite it.' : 'The message fills in as you answer.';
  }
  function say(msg, bad) { stateEl.textContent = msg; stateEl.classList.toggle('bad', !!bad); }
  function fallback(on) { $('#fallback').hidden = !on; }
  $('#copy').addEventListener('click', function () {
    var b = $('#copy'), text = subjEl.value.trim() + '\n\n' + bodyEl.value.trim();
    var ok = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy message'; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () { bodyEl.focus(); bodyEl.select(); });
    else { bodyEl.focus(); bodyEl.select(); }
  });

  /* ───────── tabs ───────── */
  function pick(id, focus) {
    cur = TABS.filter(function (t) { return t.id === id; })[0] || TABS[0];
    var main = $('main.eng'); main.style.setProperty('--c', cur.color);
    [].forEach.call(document.querySelectorAll('.tabs button'), function (b) {
      var on = b.dataset.tab === cur.id;
      b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    $('#work').setAttribute('aria-labelledby', 'tab-' + cur.id);
    $('#blurb').textContent = cur.blurb;
    stateEl.classList.remove('bad');
    fallback(false);
    buildFields();
    refresh(false);
    if (location.hash !== '#' + cur.id && history.replaceState) history.replaceState(null, '', '#' + cur.id);
  }

  [].forEach.call(document.querySelectorAll('.tabs button'), function (b, i, all) {
    b.addEventListener('click', function () { pick(b.dataset.tab, false); });
    b.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight') n = all[(i + 1) % all.length];
      else if (e.key === 'ArrowLeft') n = all[(i - 1 + all.length) % all.length];
      else if (e.key === 'Home') n = all[0];
      else if (e.key === 'End') n = all[all.length - 1];
      if (n) { e.preventDefault(); pick(n.dataset.tab, true); }
    });
  });

  /* ───────── typing ───────── */
  function onField(e) {
    var t = e.target, id = t.id || '';
    if (id === 's-method') { shared.method = t.value; applyMethod(); $('#s-contact-err').textContent = ''; }
    else if (id.indexOf('s-') === 0) shared[id.slice(2)] = t.value;
    else if (id.indexOf('a-') === 0) answers[cur.id][id.slice(2)] = t.value;
    else return;
    if (t.getAttribute('aria-invalid')) { t.removeAttribute('aria-invalid'); var er = $('#' + id + '-err'); if (er) er.textContent = ''; }
    stateEl.classList.remove('bad');
    refresh(false);
  }
  fieldsEl.addEventListener('input', onField);
  fieldsEl.addEventListener('change', onField);

  bodyEl.addEventListener('input', function () {
    var d = drafts[cur.id]; d.body = bodyEl.value; d.bodyDirty = d.body !== build().text; showState();
  });
  subjEl.addEventListener('input', function () {
    var d = drafts[cur.id]; d.subject = subjEl.value; d.subjectDirty = d.subject !== build().subject;
  });
  refillBtn.addEventListener('click', function () { stateEl.classList.remove('bad'); refresh(true); });

  /* ───────── send ───────── */
  function fail(id, msg) {
    var inp = $('#' + id), er = $('#' + id + '-err');
    if (inp) inp.setAttribute('aria-invalid', 'true');
    if (er) er.textContent = msg;
    return inp;
  }

  function check() {
    var first = null;
    function note(n) { if (!first) first = n; }
    if (!shared.name.trim()) note(fail('s-name', 'Tell us who you are.'));
    if (!shared.company.trim()) note(fail('s-company', 'Tell us the company.'));
    cur.fields.forEach(function (f) {
      if (f.required && !(answers[cur.id][f.id] || '').trim()) note(fail('a-' + f.id, 'Please answer this one.'));
    });
    if (!shared.contact.trim()) note(fail('s-contact', 'We need a way to reach you.'));
    else if (!RX[shared.method].test(shared.contact.trim())) note(fail('s-contact', BAD_CONTACT[shared.method]));
    return first;
  }

  $('#eng').addEventListener('submit', function (e) {
    e.preventDefault();
    [].forEach.call(document.querySelectorAll('.err-msg'), function (n) { n.textContent = ''; });
    [].forEach.call(document.querySelectorAll('[aria-invalid]'), function (n) { n.removeAttribute('aria-invalid'); });
    var bad = check();
    if (bad) { say('A few answers are missing. They are marked on the left.', true); bad.focus(); return; }
    var body = bodyEl.value.trim(), subject = subjEl.value.trim();
    build();                                                          // refresh the placeholder list
    var left = placeholders.filter(function (s) { return body.indexOf(s) !== -1; });
    if (left.length) { say('The message still has ' + left[0] + ' in it. Fill the answer in, or edit that part.', true); bodyEl.focus(); return; }
    if (body.length < 20) { say('The message is too short.', true); bodyEl.focus(); return; }
    if (!subject) { say('Add a subject.', true); subjEl.focus(); return; }
    if (!endpoint) { say('Sending is not switched on yet, so nothing was sent. Your message is still here.', true); fallback(true); return; }

    var a = {};
    SHARED_ORDER.concat(['tz']).forEach(function (k) {
      if (k === 'name' || k === 'company' || k === 'role') return;
      var val = (shared[k] || '').trim(); if (val) a[SH[k].label] = val;
    });
    cur.fields.forEach(function (f) { var val = (answers[cur.id][f.id] || '').trim(); if (val) a[f.label] = val; });
    var payload = {
      tab: cur.id, name: shared.name.trim(), company: shared.company.trim(), role: shared.role.trim(),
      contactMethod: shared.method, contact: shared.contact.trim(), subject: subject, body: body, answers: a,
      hp: $('#hp').value, t: Date.now() - loadedAt
    };
    var btn = $('#send'); btn.disabled = true; btn.textContent = 'Sending'; say('Sending.', false);
    fetch(endpoint + '/api/engage', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (res) {
        if (res.status === 200 && res.j.ok) return done(res.j.ref);
        if (res.status >= 500) fallback(true);
        if (res.status === 429) say('Too many messages from here right now. Try again in an hour.', true);
        else say((res.j && res.j.error ? capital(res.j.error) + '. ' : 'It did not go through. ') + 'Your message is still here.', true);
      })
      .catch(function () { say('Could not reach the inbox. Your message is still here.', true); fallback(true); })
      .then(function () { btn.disabled = false; btn.textContent = 'Send message'; });
  });

  function capital(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function done(ref) {
    $('#eng').hidden = true;
    $('.tabs').hidden = true; $('#blurb').hidden = true;
    $('#sentmsg').textContent = 'Reference ' + ref + '. We read it and reply within a business day, by ' + shared.method.toLowerCase() + ', to the contact you gave.';
    var s = $('#sent'); s.hidden = false; s.focus();
    // wipe what was typed: nothing lingers in the page after a send
    TABS.forEach(function (t) { answers[t.id] = {}; drafts[t.id] = { body: '', subject: '', bodyDirty: false, subjectDirty: false }; });
    Object.keys(SH).forEach(function (k) { shared[k] = ''; }); shared.contact = '';
    bodyEl.value = ''; $('#hp').value = '';
  }

  $('#another').addEventListener('click', function () {
    $('#sent').hidden = true; $('#eng').hidden = false; $('.tabs').hidden = false; $('#blurb').hidden = false;
    loadedAt = Date.now(); say('', false); fallback(false); pick(cur.id, false);
  });

  /* ───────── go ─────────
     A link from the home page can carry ?for=web (and so on): open that tab with the matching answer already chosen. */
  var PRESETS = {
    web:      ['pentesting', 'kind',  'A web application'],
    api:      ['pentesting', 'kind',  'An API'],
    mobile:   ['pentesting', 'kind',  'A mobile app (Android or iOS)'],
    review:   ['auditing',   'what',  'Source code'],
    retest:   ['auditing',   'what',  'A retest after a fix or an earlier report'],
    research: ['other',      'topic', 'Vulnerability research against our stack']
  };
  var preset = PRESETS[new URLSearchParams(location.search).get('for')];
  if (preset) answers[preset[0]][preset[1]] = preset[2];
  var start = preset ? preset[0] : (location.hash || '').slice(1);
  pick(TABS.some(function (t) { return t.id === start; }) ? start : TABS[0].id, false);
  window.addEventListener('hashchange', function () {
    var h = location.hash.slice(1);
    if (h !== cur.id && TABS.some(function (t) { return t.id === h; })) pick(h, false);
  });
})();
