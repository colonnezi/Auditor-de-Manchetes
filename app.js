const labels = {sustentada:"Sustentada", escopo_ampliado:"Escopo ampliado", evidencia_insuficiente:"Evidência insuficiente", contradita:"Contradita"};
const $ = id => document.getElementById(id);
function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function link(id, url, label) {
  const node = $(id);
  node.href = url;
  node.textContent = label;
  node.target = "_blank";
  node.rel = "noopener noreferrer";
}
async function read(name) {
  const response = await fetch("./dados/" + name + ".json");
  if (!response.ok) throw new Error("Arquivo de dados indisponível");
  return response.json();
}
function showPage() {
  const current = location.hash === "#laboratorio" ? "laboratorio" : "auditor";
  for (const id of ["auditor", "laboratorio"]) {
    const active = id === current;
    $(id).hidden = !active;
    const link = $("ir-" + id);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = "Contraprova · " + $("ir-" + current).textContent;
}
showPage();
window.addEventListener("hashchange", showPage);

async function init() {
  const [cases, prompts] = await Promise.all([read("casos"), read("prompts")]);
  const picks = new Map();
  let selected = cases[0];
  let run;
  function showRun() {
    $("comparacao").replaceChildren();
    $("resultado-caso").hidden = !run;
    if (!run) return;
    $("criterio-lab").textContent = "Gabarito proposto · " + labels[selected.referencia] + ". " + selected.criterio;
    for (const version of Object.keys(prompts)) {
      const answer = run.respostas.find(r => r.caso === selected.id && r.versao === version);
      const card = element("div", "");
      card.className = "card";
      card.append(element("h3", version.toUpperCase() + " · " + labels[answer.rotulo]), element("p", answer.justificativa),
        element("small", "Evidência " + answer.evidencia + " · " + selected.evidencias[answer.evidencia - 1]),
        element("small", (answer.rotulo === selected.referencia ? "Coincide com o gabarito" : "Diverge do gabarito")));
      $("comparacao").append(card);
    }
  }
  function render() {
    const c = selected;
    $("caso-lab").value = c.id;
    $("veiculo").textContent = c.veiculo;
    $("data").textContent = c.data.split("-").reverse().join("/");
    $("data").dateTime = c.data;
    $("titulo").textContent = c.titulo;
    link("noticia", c.noticia, "Ler publicação original ↗");
    link("fonte", c.fonte, c.instituicao + " ↗");
    $("evidencias").replaceChildren(...c.evidencias.map(e => element("li", e)));
    for (const b of $("casos").children) b.setAttribute("aria-pressed", b.dataset.id === c.id);
    for (const b of $("escolhas").children) b.setAttribute("aria-pressed", b.dataset.label === picks.get(c.id));
    $("gabarito").hidden = !picks.has(c.id);
    $("gabarito").replaceChildren(element("strong", "Gabarito proposto · " + labels[c.referencia]), element("p", c.criterio));
    showRun();
  }
  for (const c of cases) {
    const b = element("button", c.tema);
    b.dataset.id = c.id;
    b.onclick = () => { selected = c; render(); };
    $("casos").append(b);
    const option = element("option", c.titulo);
    option.value = c.id;
    $("caso-lab").append(option);
  }
  $("caso-lab").onchange = event => {
    selected = cases.find(c => c.id === event.target.value);
    render();
  };
  for (const [key, label] of Object.entries(labels)) {
    const b = element("button", label);
    b.dataset.label = key;
    b.onclick = () => { picks.set(selected.id, key); render(); };
    $("escolhas").append(b);
  }
  for (const [version, instruction] of Object.entries(prompts)) {
    const card = element("div", "");
    card.className = "card";
    card.append(element("h3", version === "v1" ? "V1 · Instrução direta" : "V2 · Auditoria por alegação"), element("p", instruction));
    $("prompts").append(card);
  }
  $("arquivo").onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const report = JSON.parse(await file.text());
      if (report.formato !== 1 || typeof report.modelo !== "string" || !Array.isArray(report.respostas) ||
          report.respostas.length !== cases.length * Object.keys(prompts).length) throw Error();
      for (const c of cases) for (const v of Object.keys(prompts)) {
        const matches = report.respostas.filter(r => r?.caso === c.id && r.versao === v);
        const r = matches[0];
        if (matches.length !== 1 || !Object.hasOwn(labels, r.rotulo) || typeof r.justificativa !== "string" ||
            !r.justificativa.trim() || !Number.isInteger(r.evidencia) || r.evidencia < 1 || r.evidencia > c.evidencias.length) throw Error();
      }
      run = report;
      const scores = Object.keys(prompts).map(v => {
        const hits = cases.filter(c => run.respostas.some(r => r.caso === c.id && r.versao === v && r.rotulo === c.referencia)).length;
        return v.toUpperCase() + " " + hits + "/" + cases.length;
      });
      $("status").textContent = "Modelo " + run.modelo + " · Acertos de rótulo no piloto · " + scores.join(" · ");
    } catch {
      run = undefined;
      $("status").textContent = "Arquivo inválido. Selecione o JSON completo produzido pelo avaliador.";
    }
    showRun();
  };
  render();
}
init().catch(() => {
  const message = "Falha ao carregar os dados. Abra o projeto pelo servidor local indicado no README.";
  $("titulo").textContent = message;
  $("status").textContent = message;
});
