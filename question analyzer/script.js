'use strict';

/* ---------- Text cleaning ---------- */
const STOP = new Set(('a about above after again all also an and any are as at be been before being between both but by can could did do does each for from had has have how i if in into is it its just may me more most must no not of on one only or other our out over same should so some such than that the their them then there these they this those through to too under up use used uses using very was we were what when where which while who whom why will with without would you your ' +
  'define explain write describe discuss state list give differentiate distinguish compare illustrate draw show find calculate compute determine derive prove mention briefly short note notes example examples program programs following given marks mark question questions answer different various working work advantage disadvantage feature application difference importance purpose role concept brief detail step suitable diagram neat section part unit').split(' '));
const SHORT_OK = new Set(['c', 'os', 'ip', 'ai', 'ml', 'db', 'io', 'ui']);
const NUM = /^\s*(?:q(?:uestion)?\.?\s*\d+\s*[.):-]?|\d+\s*[.)]|\(\d+\)|\(?[a-z]\)|\([ivx]+\))\s+/i;
const HEAD = /^(?:(?:section|part|unit|module|paper)\s*[-:]?\s*(?:[a-d]|\d{1,2}|[ivx]{1,4})\b[^?]{0,40}|(?:max(?:imum)?\.?\s*marks|total marks|time allowed|duration|instructions?)\b[^?]{0,50}|(?:[a-z]+[\s\/,-]+){0,2}(?:19|20)\d\d(?:\s*[-\/]\s*\d{2,4})?)$/i;

function stem(w) {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && /(ches|shes|sses|xes|zes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}

function parseQuestions(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n').map(l => l.trim()).filter(Boolean);
  const numbered = lines.filter(l => NUM.test(l)).length;
  const chunks = [];
  if (numbered >= 2 && numbered >= lines.length / 2) {
    let cur = null; // numbered paper: lines without a number continue the previous question
    for (const l of lines) {
      if (HEAD.test(l)) { if (cur) chunks.push(cur); cur = null; }
      else if (NUM.test(l) || cur === null) { if (cur) chunks.push(cur); cur = l; }
      else cur += ' ' + l;
    }
    if (cur) chunks.push(cur);
  } else {
    chunks.push(...lines.filter(l => !HEAD.test(l)));
  }
  return chunks.map(c => c.replace(NUM, '').replace(NUM, '').replace(/\s+/g, ' ').trim()).filter(c => c.length > 2);
}

function tokenize(text, surf) {
  const words = text.toLowerCase().replace(/c\+\+/g, 'cpp').replace(/['’]/g, '').match(/[a-z0-9]+/g) || [];
  return words.map(w => {
    const s = stem(w);
    if (/^\d+$/.test(w) || /^q\d+$/.test(w) || STOP.has(w) || STOP.has(s)) return null;
    if (s.length < 3 && !SHORT_OK.has(s)) return null;
    if (surf) { const m = surf.get(s) || new Map(); m.set(w, (m.get(w) || 0) + 1); surf.set(s, m); }
    return s;
  });
}

/* ---------- Mode 1: detect repeated words and phrases ---------- */
function label(term, surf) {
  const name = term.split(' ').map(s => {
    const best = [...surf.get(s)].sort((a, b) => b[1] - a[1])[0][0];
    return best === 'cpp' ? 'C++' : best;
  }).join(' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function analyzeAuto(qs, topN = 5) {
  const surf = new Map(), idx = new Map();
  qs.forEach((q, i) => {
    const t = tokenize(q, surf), seen = new Set();
    t.forEach((w, j) => {
      if (!w) return;
      seen.add(w);
      if (t[j + 1] && t[j + 1] !== w) seen.add(w + ' ' + t[j + 1]); // two-word phrase
    });
    seen.forEach(k => { if (!idx.has(k)) idx.set(k, new Set()); idx.get(k).add(i); });
  });
  const cands = [...idx].filter(([, s]) => s.size >= 2)
    .map(([k, s]) => ({ k, s, score: s.size + (k.includes(' ') ? 0.5 : 0) })) // a phrase wins ties
    .sort((a, b) => b.score - a.score || a.k.localeCompare(b.k));
  const picked = [];
  for (const c of cands) {
    if (picked.length === topN) break;
    const dup = picked.some(p => { // skip terms that mostly repeat an already chosen topic
      let n = 0; c.s.forEach(i => p.s.has(i) && n++);
      return n / Math.min(c.s.size, p.s.size) >= 0.75;
    });
    if (!dup) picked.push(c);
  }
  return picked.map(c => {
    const stems = new Set(c.k.split(' '));
    return { name: label(c.k, surf), idx: [...c.s].sort((a, b) => a - b), mark: t => markStems(t, stems) };
  });
}

/* ---------- Mode 2: your own topic list ---------- */
function kwSrc(k) {
  let b = k.split(/[\s-]+/).map(w => w.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')).join('[\\s-]*');
  const word = /\w$/.test(k);
  b = /y$/.test(k) ? b.slice(0, -1) + '(?:y|ies)' : b + (word ? '(?:s|es)?' : '');
  return (/^\w/.test(k) ? '\\b' : '') + b + (word ? '\\b' : '');
}

function parseTopics(text) {
  return text.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const i = line.indexOf(':'), name = (i < 0 ? line : line.slice(0, i)).trim();
    const kws = (i < 0 ? name : line.slice(i + 1)).split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
    if (!name || !kws.length) return null;
    const src = kws.map(kwSrc).join('|');
    return { name, re: new RegExp(src, 'i'), reg: new RegExp(src, 'gi') };
  }).filter(Boolean);
}

function analyzeTopics(qs, defs, topN = 5) {
  return defs.map(t => ({
    name: t.name,
    idx: qs.map((q, i) => (t.re.test(q) ? i : -1)).filter(i => i >= 0),
    mark: x => markRe(x, t.reg)
  })).filter(r => r.idx.length)
    .sort((a, b) => b.idx.length - a.idx.length || a.name.localeCompare(b.name)).slice(0, topN);
}

/* ---------- Highlighting ---------- */
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function markStems(text, stems) {
  let out = '', last = 0, m;
  const re = /[A-Za-z0-9]+/g;
  while ((m = re.exec(text))) {
    if (!stems.has(stem(m[0].toLowerCase()))) continue;
    out += esc(text.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>';
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}

function markRe(text, re) {
  let out = '', last = 0, m;
  re.lastIndex = 0;
  while ((m = re.exec(text))) {
    if (!m[0]) { re.lastIndex++; continue; }
    out += esc(text.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>';
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}

if (typeof module !== 'undefined') module.exports = { parseQuestions, analyzeAuto, parseTopics, analyzeTopics };

/* ---------- Page wiring ---------- */
if (typeof document !== 'undefined') {
  const PRESETS = {
    c: `Pointers: pointer, address of, null pointer, dereference
Arrays and strings: array, string, matrix, strlen, strcpy
Functions and recursion: function, recursion, recursive, call by value, call by reference
Structures and unions: structure, struct, union, typedef, enum
File handling: file, fopen, fclose, fscanf, fprintf
Dynamic memory: malloc, calloc, realloc, dynamic memory
Control statements: loop, switch, if-else, while, goto
Storage classes and preprocessor: storage class, static, extern, macro, preprocessor, #define`,
    ds: `Stacks: stack, push, pop, infix, postfix, prefix
Queues: queue, enqueue, dequeue, circular queue, deque
Linked lists: linked list, singly, doubly, node
Trees: tree, bst, avl, traversal, inorder, preorder, postorder, heap
Graphs: graph, bfs, dfs, dijkstra, spanning tree, adjacency
Sorting: sort, bubble, insertion, merge sort, quick sort
Searching and hashing: binary search, linear search, hash, collision
Complexity: complexity, big o, asymptotic`,
    dbms: `Normalization: normalization, normal form, bcnf, functional dependency, decomposition
SQL: sql, query, join, subquery, group by, view
ER model: er diagram, entity, cardinality, weak entity, generalization
Transactions: transaction, acid, commit, rollback, serializability
Concurrency control: concurrency, lock, two-phase, deadlock, timestamp
Relational model: relational algebra, tuple, primary key, foreign key, candidate key
Indexing: index, b+ tree, hashing, file organization
Recovery: recovery, log, checkpoint, shadow paging`
  };
  const SAMPLE = `Section A
1. Define a pointer. How is a pointer variable declared in C? [2 marks]
2. What is the difference between call by value and call by reference? [5 marks]
3. Write a program to reverse a string without using library functions. [8 marks]
4. Explain pointer arithmetic with an example. [5 marks]
5. What are the different storage classes in C? [5 marks]
6. Write a program to find the largest element in an array. [6 marks]
Section B
7. Explain dynamic memory allocation using malloc and calloc. [8 marks]
8. Differentiate between structure and union. [5 marks]
9. Write a recursive function to find the factorial of a number. [6 marks]
10. Explain the file handling functions in C with examples. [8 marks]
11. Write a program to multiply two matrices using 2D arrays. [10 marks]
12. What is a null pointer? Where is it used? [2 marks]
13. Write a program to copy one string to another using pointers. [8 marks]
14. Explain the switch statement with a program. [5 marks]
15. What is recursion? Compare it with iteration. [5 marks]
16. Write a program to read data from a file and count the words. [8 marks]
17. Explain the use of typedef and enum. [4 marks]
18. Differentiate between malloc and calloc. [4 marks]
19. What are preprocessor directives? Explain #define and #include. [5 marks]
20. Write a program to sort an array using bubble sort. [8 marks]
21. Explain how an array is passed to a function using pointers. [6 marks]
22. Write a program that stores student details using structures. [10 marks]`;
  const EMPTY = '<p class="message">Paste questions on the left, or load the sample to see how it works.</p>';
  const $ = id => document.getElementById(id);
  const msg = (t, err) => `<p class="message${err ? ' error' : ''}">${esc(t)}</p>`;

  function render(topics, qs, topicMode) {
    const total = qs.length, out = $('results');
    if (total < 2) { out.innerHTML = msg('Paste at least two questions so there is something to compare.', true); return; }
    if (!topics.length) {
      out.innerHTML = msg(topicMode
        ? 'None of your topic keywords appear in these questions. Check the keywords and try again.'
        : 'No word or phrase appears in more than one question. Paste more questions, or switch to your own topic list.', true);
      return;
    }
    const covered = new Set(topics.flatMap(t => t.idx)).size, max = topics[0].idx.length;
    const lead = topics.length === 5 ? 'The top five topics' : `Only ${topics.length} topic${topics.length > 1 ? 's' : ''} repeat`;
    out.innerHTML = `<p class="summary">${total} questions analyzed. ${lead} cover ${covered} of them.</p><ol class="topics">` +
      topics.map((t, n) => `<li class="topic"><span class="rank">${n + 1}</span><div>
        <h3>${esc(t.name)}</h3>
        <p class="count">${t.idx.length} of ${total} questions (${Math.round(t.idx.length / total * 100)}%)</p>
        <div class="bar"><span style="width:${t.idx.length / max * 100}%"></span></div>
        <details><summary>Show these questions</summary><ul class="qs">${t.idx.map(i => `<li>${t.mark(qs[i])}</li>`).join('')}</ul></details>
      </div></li>`).join('') +
      '</ol><button type="button" class="btn" id="copy">Copy summary</button><span id="status" role="status"></span>';
    $('copy').onclick = () => {
      const text = `Top topics from ${total} questions\n` + topics.map((t, n) =>
        `${n + 1}. ${t.name}: ${t.idx.length} questions (${Math.round(t.idx.length / total * 100)}%)`).join('\n');
      const done = ok => { $('status').textContent = ok ? 'Copied.' : 'Could not copy. Select the text and copy it yourself.'; };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); else done(false);
    };
    out.focus();
  }

  function run() {
    const qs = parseQuestions($('input').value), topicMode = $('mode-topics').checked;
    let topics;
    if (topicMode) {
      const defs = parseTopics($('topic-list').value);
      if (!defs.length) { $('results').innerHTML = msg('Add at least one topic, like "Pointers: pointer, address of".', true); return; }
      topics = analyzeTopics(qs, defs);
    } else topics = analyzeAuto(qs);
    render(topics, qs, topicMode);
  }

  $('results').innerHTML = EMPTY;
  $('topic-list').value = PRESETS.c;
  $('run').onclick = run;
  $('sample').onclick = () => { $('input').value = SAMPLE; run(); };
  $('clear').onclick = () => { $('input').value = ''; $('results').innerHTML = EMPTY; $('input').focus(); };
  $('preset').onchange = e => { $('topic-list').value = PRESETS[e.target.value] || ''; };
  document.querySelectorAll('input[name=mode]').forEach(r => r.onchange = () => { $('topic-box').hidden = !$('mode-topics').checked; });
  $('input').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); });
}
