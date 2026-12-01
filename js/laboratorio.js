import { $, download, element, labels, metric, readSaved, save } from "./interface.js";

function validate(report, cases, baseline) {
  const fail = reason => { throw new Error(reason); };
  if (![1, 2].includes(report?.formato) || typeof report.modelo !== "string" || !report.modelo.trim()) {
    fail("O cabeçalho precisa ter formato 1 ou 2 e identificar o modelo.");
  }
  const prompts = report.formato === 1 ? baseline : report.prompts;
  if (!prompts || typeof prompts !== "object" || Array.isArray(prompts) ||
      !Object.hasOwn(prompts, "v1") || !Object.hasOwn(prompts, "v2") ||
      Object.entries(prompts).some(([key, text]) => !["v1", "v2", "v3"].includes(key) || typeof text !== "string" || !text.trim())) {
    fail("Confira as instruções identificadas como v1, v2 e, opcionalmente, v3.");
  }
  const versions = Object.keys(prompts).sort();
  const answers = new Map();
  if (!Array.isArray(report.respostas)) fail("O campo respostas precisa ser uma lista.");
  for (const answer of report.respostas) {
    const c = cases.find(item => item.id === answer?.caso);
    if (!c || !versions.includes(answer.versao)) fail("Há um caso ou versão desconhecida.");
    if (typeof answer.rotulo !== "string" || !Object.hasOwn(labels, answer.rotulo) || !Number.isInteger(answer.evidencia) ||
        answer.evidencia < 1 || answer.evidencia > c.evidencias.length ||
        typeof answer.justificativa !== "string" || !answer.justificativa.trim()) {
      fail("Confira rótulo, evidência e justificativa em " + c.tema + " / " + answer.versao.toUpperCase() + ".");
    }
    const key = c.id + "/" + answer.versao;
    if (answers.has(key)) fail("Resposta duplicada em " + c.tema + " / " + answer.versao.toUpperCase() + ".");
    answers.set(key, answer);
  }
  if (answers.size !== cases.length * versions.length) fail("Faltam respostas para completar todas as combinações de caso e versão.");
  return {model:report.modelo, versions, prompts, answers};
}

export function setupLab(cases, baseline, contract, selectCase) {
  let selected = cases[0];
  let run;
  let request = 0;
  let example = false;
  for (const c of cases) {
    const option = element("option", c.titulo);
    option.value = c.id;
    $("caso-lab").append(option);
    const previewOption = element("option", c.tema);
    previewOption.value = c.id;
    $("preview-caso").append(previewOption);
  }
  $("caso-lab").onchange = event => selectCase(event.target.value);
  $("preview-caso").onchange = event => selectCase(event.target.value);
  for (const [v, prompt] of Object.entries(baseline)) {
    $("prompts").append(element("h3", v === "v1" ? "V1 · Instrução direta" : "V2 · Auditoria por alegação"), element("p", prompt));
  }

  const saved = readSaved("v3");
  $("v3").value = typeof saved === "string" ? saved.slice(0, 6000) : "";
  function preview() {
    const text = $("v3").value.trim();
    $("baixar-prompt").disabled = !text;
    $("preview-caso").value = selected.id;
    const {titulo, data, evidencias} = selected;
    const messages = [{role:"system", content:text + " " + contract.instrucao},
      {role:"user", content:JSON.stringify({titulo, data, evidencias})}];
    $("preview-texto").textContent = text ? JSON.stringify(messages, null, 2) : "Escreva uma instrução para pré-visualizar as mensagens.";
  }
  $("v3").oninput = () => { save("v3", $("v3").value); preview(); };
  $("baixar-prompt").onclick = () => download("prompt-v3.txt", $("v3").value.trim() + "\n");

  function answer(c, v) { return run.answers.get(c.id + "/" + v); }
  function renderScore() {
    const {versions} = run;
    $("lab-placar").replaceChildren(...versions.map(v =>
      metric(cases.filter(c => answer(c, v).rotulo === c.referencia).length + "/" + cases.length, "Acertos · " + v.toUpperCase())));
    const table = document.createElement("table");
    table.append(element("caption", "Onde os prompts divergem"));
    const head = table.createTHead().insertRow();
    for (const name of ["Pauta", ...versions.map(v => v.toUpperCase())]) {
      const th = element("th", name);
      th.scope = "col";
      head.append(th);
    }
    const body = table.createTBody();
    for (const c of cases) {
      const row = body.insertRow();
      const th = element("th", c.tema);
      th.scope = "row";
      row.append(th);
      for (const v of versions) {
        const r = answer(c, v);
        const cell = row.insertCell();
        const hit = r.rotulo === c.referencia;
        cell.append(element("span", (hit ? "✓ " : "× ") + labels[r.rotulo], hit ? "hit" : "miss"));
      }
    }
    $("lab-matriz").replaceChildren(table);
  }
  function show(c) {
    selected = c;
    $("caso-lab").value = c.id;
    preview();
    $("resultado-caso").hidden = !run;
    if (!run) return;
    $("criterio-lab").textContent = "Gabarito proposto · " + labels[c.referencia] + ". " + c.criterio;
    $("comparacao").replaceChildren(...run.versions.map(v => {
      const r = answer(c, v);
      const card = element("article", "", "result-card");
      card.append(element("span", v.toUpperCase() + (example ? " · Exemplo didático" : " · " + run.model), "kicker"),
        element("h3", labels[r.rotulo]), element("p", r.justificativa),
        element("blockquote", "Evidência " + r.evidencia + " · " + c.evidencias[r.evidencia - 1]));
      const details = document.createElement("details");
      details.append(element("summary", "Ver instrução"), element("p", run.prompts[v]));
      card.append(details);
      return card;
    }));
  }

  async function loadReport(getReport, isExample) {
    const current = ++request;
    $("erro-arquivo").hidden = true;
    try {
      const result = validate(await getReport(), cases, baseline);
      if (request !== current) return;
      run = result;
      example = isExample;
      $("status").textContent = example ? "Exemplo didático · Respostas escritas para demonstrar a comparação." : "Relatório importado · Modelo " + run.model;
      renderScore();
      show(selected);
    } catch (error) {
      if (request !== current) return;
      $("erro-arquivo").textContent = "Falha ao abrir. " + (error instanceof SyntaxError ? "O conteúdo não é JSON válido." : error.message);
      $("erro-arquivo").hidden = false;
    }
  }

  $("usar-exemplo").onclick = () => loadReport(async () => {
    const res = await fetch("./dados/exemplo.json");
    if (!res.ok) throw Error("O exemplo editorial está indisponível.");
    return res.json();
  }, true);
  $("arquivo").onchange = event => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = "";
    loadReport(async () => JSON.parse(await file.text()), false);
  };
  return {show};
}
