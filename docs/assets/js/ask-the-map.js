/* "Ask the map". Default mode is code-only: the tested answering code (assistant/ask.py v0.5) runs
   in the browser with Pyodide. No model, no server, nothing logged. Files are in docs/assistant/files/.
   Optional AI mode (bring your own key): for gap, lookup, scenario and method questions only, the
   request built by ask.py is sent from the visitor's browser directly to the visitor's chosen model
   provider with the visitor's own API key. The key is held in page memory only (never stored, never
   sent to Metagov). The model's answer is then checked by ask.finish(); if it fails any check, the
   code-built template answer is shown instead. Counts, lists, refusals and definitions never use a model. */
(function () {
  const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
  const EXAMPLES = [
    "How many cases have a traced status of Scaled?",
    "Which cases have outcome evidence or stronger?",
    "Tell me about MCV-02.",
    "Is there any evidence on climate and natural assets?",
    "What does operational data mean?",
    "How were the cases coded?",
  ];
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function inline(s) {
    let t = esc(s);
    t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, a, u) => `<a href="${u}" target="_blank" rel="noopener">${a}</a>`);
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    return t;
  }
  function md(text) {
    const lines = text.split("\n").filter((l) => !l.startsWith("**Question:**"));
    let html = "", list = 0;
    const close = (to) => { while (list > to) { html += "</ul>"; list--; } };
    for (const raw of lines) {
      const m = raw.match(/^(\s*)- (.*)$/);
      if (m) {
        const depth = m[1].length >= 2 && list >= 1 ? 2 : 1;
        while (list < depth) { html += "<ul>"; list++; }
        close(depth);
        html += `<li>${inline(m[2])}</li>`;
        continue;
      }
      close(0);
      if (!raw.trim()) continue;
      if (/^Route: /.test(raw) || /^Check note: /.test(raw)) html += `<p class="atm-meta">${inline(raw)}</p>`;
      else html += `<p>${inline(raw)}</p>`;
    }
    close(0);
    return html;
  }
  function el(tag, cls, html) { const n = document.createElement(tag); if (cls) n.className = cls; if (html !== undefined) n.innerHTML = html; return n; }

  let ready = null;
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("load " + src)); document.head.append(s); });
  }
  async function boot(base) {
    if (!window.loadPyodide) await loadScript(PYODIDE + "pyodide.js");
    const py = await window.loadPyodide({ indexURL: PYODIDE });
    py.FS.mkdirTree("/atm/corpus");
    for (const f of ["ask.py", "corpus/map.json", "corpus/chunks.jsonl", "corpus/manifest.json"]) {
      const r = await fetch(base + f, { cache: "no-store" });
      if (!r.ok) throw new Error(f + " " + r.status);
      py.FS.writeFile("/atm/" + f, await r.text());
    }
    // System prompt and answer schema are published so that the optional AI mode can send them.
    py.FS.mkdirTree("/atm/prompts");
    // The prompt is served as .txt so the site builder does not turn it into a page.
    for (const [src, dst] of [["prompts/system_v0.2.txt", "prompts/system_v0.2.md"], ["answer_schema_v0.2.json", "answer_schema_v0.2.json"]]) {
      const r = await fetch(base + src, { cache: "no-store" });
      if (!r.ok) throw new Error(src + " " + r.status);
      py.FS.writeFile("/atm/" + dst, await r.text());
    }
    py.runPython("import sys\nsys.path.insert(0, '/atm')\nimport ask");
    return py;
  }
  function answer(py, q) {
    py.globals.set("atm_q", q);
    return py.runPython("p = ask.prepare(atm_q)\nask.finish(p, None)[0] if p['model_needed'] else p['answer']");
  }

  // ---------------------------------------------------------------- optional AI mode (your own key)
  const PROVIDERS = {
    openai: { label: "OpenAI", url: "https://api.openai.com/v1/chat/completions", hint: "Model ID from your OpenAI account" },
    anthropic: { label: "Anthropic", url: "https://api.anthropic.com/v1/messages", hint: "Model ID from your Anthropic account" },
    openrouter: { label: "OpenRouter", url: "https://openrouter.ai/api/v1/chat/completions", hint: "Model ID as listed on OpenRouter" },
  };
  const byok = { on: false, provider: "openai", model: "", key: "" };  // page memory only

  function parseJSON(text) {
    if (!text) throw new Error("empty model reply");
    const m = text.match(/\{[\s\S]*\}/);
    return JSON.parse(m ? m[0] : text);
  }
  async function callModel(req) {
    const P = PROVIDERS[byok.provider];
    const schemaNote = " Return only one JSON object that matches this JSON schema, with no other text: " + JSON.stringify(req.output_schema);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    try {
      let r, j;
      if (byok.provider === "anthropic") {
        r = await fetch(P.url, { method: "POST", signal: ctrl.signal, headers: {
            "content-type": "application/json", "x-api-key": byok.key, "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true" },
          body: JSON.stringify({ model: byok.model, max_tokens: 1200, temperature: 0,
            system: req.instruction + schemaNote, messages: [{ role: "user", content: req.text }] }) });
        j = await r.json();
        if (!r.ok) throw new Error((j.error && j.error.message) || ("HTTP " + r.status));
        return parseJSON((j.content || []).map((c) => c.text || "").join(""));
      }
      r = await fetch(P.url, { method: "POST", signal: ctrl.signal, headers: {
          "content-type": "application/json", "authorization": "Bearer " + byok.key },
        body: JSON.stringify({ model: byok.model, temperature: 0,
          messages: [{ role: "system", content: req.instruction + schemaNote }, { role: "user", content: req.text }],
          response_format: { type: "json_object" } }) });
      j = await r.json();
      if (!r.ok) throw new Error((j.error && j.error.message) || ("HTTP " + r.status));
      return parseJSON(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content);
    } finally { clearTimeout(timer); }
  }
  async function answerAI(py, q) {
    py.globals.set("atm_q", q);
    const needed = py.runPython("p = ask.prepare(atm_q)\np['model_needed']");
    if (!needed) return { text: py.runPython("p['answer']"), via: "code" };
    const req = JSON.parse(py.runPython("import json\njson.dumps(p['request'])"));
    let resp = null, err = null;
    try { resp = await callModel(req); } catch (e) { err = e; }
    if (!resp) {
      const t = py.runPython("ask.finish(p, None)[0]");
      return { text: t, via: "fallback", note: "Your model call did not complete (" + String(err && err.message || err).slice(0, 160) + "). The code-built answer is shown." };
    }
    py.globals.set("atm_r", JSON.stringify(resp));
    const out = py.runPython("import json\n_a, _p = ask.finish(p, json.loads(atm_r))\njson.dumps([_a, _p])");
    const [text, probs] = JSON.parse(out);
    return probs.length ? { text, via: "fallback" } : { text, via: "model" };
  }

  function byokPanel() {
    const d = el("details", "atm-byok");
    const opts = Object.entries(PROVIDERS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("");
    d.innerHTML = '<summary>Optional: use your own AI model (bring your own key)</summary>' +
      '<p class="atm-byok-note">Gap, case, scenario and method answers can be written by a model you choose, using your own API key. ' +
      'Your browser sends the question and the retrieved map records straight to your provider; nothing passes through Metagov. ' +
      'The key stays in this page\'s memory and is forgotten when you close or reload the page. Your provider bills you for each question. ' +
      'Every model answer is checked by code (citations, numbers, banned phrasing, length); if it fails, the code-built answer is shown. ' +
      'Counts, lists, definitions and refusals never use a model.</p>' +
      '<div class="atm-byok-grid">' +
      `<label>Provider<select class="atm-byok-provider">${opts}</select></label>` +
      '<label>Model ID<input class="atm-byok-model" type="text" autocomplete="off" spellcheck="false"></label>' +
      '<label>API key<input class="atm-byok-key" type="password" autocomplete="off" spellcheck="false"></label>' +
      '</div>' +
      '<label class="atm-byok-toggle"><input class="atm-byok-on" type="checkbox"> Use my model for answers</label>' +
      '<button type="button" class="atm-byok-clear md-button">Forget key</button>';
    const prov = d.querySelector(".atm-byok-provider"), model = d.querySelector(".atm-byok-model"),
      key = d.querySelector(".atm-byok-key"), on = d.querySelector(".atm-byok-on");
    const sync = () => {
      byok.provider = prov.value; byok.model = model.value.trim(); byok.key = key.value.trim();
      model.placeholder = PROVIDERS[prov.value].hint;
      byok.on = on.checked && !!byok.model && !!byok.key;
    };
    [prov, model, key, on].forEach((n) => n.addEventListener("input", sync));
    on.addEventListener("change", () => { sync(); if (on.checked && !byok.on) { on.checked = false; alert("Enter a model ID and an API key first."); } });
    d.querySelector(".atm-byok-clear").addEventListener("click", () => { key.value = ""; on.checked = false; sync(); });
    sync();
    return d;
  }

  function init(root) {
    if (root.dataset.ready) return;
    root.dataset.ready = "1";
    const base = root.dataset.base || "files/";
    const form = el("form", "atm-form");
    form.innerHTML = '<label class="atm-label" for="atm-q">Your question</label>' +
      '<div class="atm-row"><input id="atm-q" class="atm-input" type="text" maxlength="500" autocomplete="off" placeholder="For example: which cases are in Kenya?">' +
      '<button class="atm-btn md-button md-button--primary" type="submit">Ask</button></div>';
    const chips = el("div", "atm-chips");
    chips.append(el("span", "atm-chips-label", "Try:"));
    for (const ex of EXAMPLES) {
      const b = el("button", "atm-chip"); b.type = "button"; b.textContent = ex;
      b.addEventListener("click", () => { input.value = ex; form.requestSubmit(); });
      chips.append(b);
    }
    const status = el("p", "atm-status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    const log = el("div", "atm-log"); log.setAttribute("aria-live", "polite");
    root.append(form, chips, byokPanel(), status, log);
    const input = form.querySelector("input"), btn = form.querySelector("button");
    root.atmAsk = async (q) => { if (!ready) ready = boot(base); return answer(await ready, q); };  // used by the parity test

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) { input.focus(); return; }
      btn.disabled = true;
      try {
        if (!ready) { status.textContent = "Loading the answering code (first question only, a few seconds)…"; ready = boot(base); }
        const py = await ready;
        let res;
        if (byok.on) {
          status.textContent = "Asking your model (" + PROVIDERS[byok.provider].label + ")…";
          res = await answerAI(py, q);
        } else res = { text: answer(py, q), via: "code" };
        status.textContent = "";
        const item = el("article", "atm-item");
        item.append(el("p", "atm-q", "<strong>Q:</strong> " + esc(q)));
        const badge = { code: "Answered by code (no AI model).",
          model: "Written by your model (" + esc(PROVIDERS[byok.provider].label + ", " + byok.model) + ") from retrieved map records, and passed the code checks.",
          fallback: "Code-built answer shown (your model's answer was not used)." }[res.via];
        item.append(el("p", "atm-mode atm-mode-" + res.via, badge + (res.note ? " " + esc(res.note) : "")));
        item.append(el("div", "atm-a", md(res.text)));
        log.prepend(item);
        input.value = "";
      } catch (err) {
        ready = null;
        status.textContent = "The answering code could not be loaded. Check your connection and try again.";
        console.error(err);
      } finally { btn.disabled = false; input.focus(); }
    });
  }
  const start = () => document.querySelectorAll("#atm").forEach(init);
  if (window.document$ && window.document$.subscribe) window.document$.subscribe(start);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
