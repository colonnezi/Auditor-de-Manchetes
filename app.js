import { $, choice, element, labels, pressed, readSaved, save, sourceLink } from "./js/interface.js";
import { setupShift } from "./js/plantao.js";
import { setupLab } from "./js/laboratorio.js";

const pages = ["auditor", "mesa", "plantao", "laboratorio"];

function showPage() {
  const hash = location.hash.slice(1);
  const page = pages.includes(hash) ? hash : "auditor";
  for (const id of pages) {
    $(id).hidden = id !== page;
    const link = $("ir-" + id);
    if (id === page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = "Contraprova · " + $("ir-" + page).textContent;
}

showPage();
window.addEventListener("hashchange", () => {
  showPage();
  const heading = document.querySelector("main > section:not([hidden]) h1");
  heading.tabIndex = -1;
  heading.focus();
});
document.querySelector(".skip").addEventListener("click", event => {
  event.preventDefault();
  $("conteudo").focus();
});

async function read(name) {
  const response = await fetch("./dados/" + name + ".json");
  if (!response.ok) throw Error("Falha de leitura: " + name);
  return response.json();
}

async function init() {
  const [cases, prompts, editions, contract] = await Promise.all(["casos", "prompts", "edicao", "contrato"].map(read));
  const stored = readSaved("auditor-v1");
  const picks = new Map(cases.filter(c => Object.hasOwn(labels, stored?.[c.id])).map(c => [c.id, stored[c.id]]));
  const edits = new Map();
  let selected = cases[0];
  const lab = setupLab(cases, prompts, contract, selectCase);
  setupShift(cases, editions, (id, variant) => {
    selectCase(id);
    showEdit(variant);
    location.hash = "mesa";
  });

  function selectCase(id) {
    selected = cases.find(c => c.id === id) || cases[0];
    render();
  }

  function showVerdict() {
    const pick = picks.get(selected.id);
    pressed($("escolhas"), pick);
    $("gabarito").hidden = !pick;
    $("gabarito").replaceChildren();
    if (!pick) return;
    $("gabarito").append(element("strong", "Gabarito proposto · " + labels[selected.referencia]),
      element("p", selected.criterio));
  }

  function showEdit(id) {
    const edition = editions[selected.id];
    const variant = edition.variantes.find(v => v.id === id) || edition.variantes[0];
    edits.set(selected.id, variant.id);
    pressed($("variantes"), variant.id);
    $("mesa-titulo").replaceChildren(edition.inicio, element("mark", variant.trecho), edition.fim);
    $("mesa-rotulo").textContent = labels[variant.rotulo];
    $("mesa-motivo").textContent = variant.motivo;
    $("mesa-prova").textContent = "Evidência " + variant.ev + " · " + selected.evidencias[variant.ev - 1];
    sourceLink($("mesa-fonte"), selected.fonte, selected.instituicao);
  }

  function render() {
    const c = selected;
    const ed = editions[c.id];
    $("indicador-fonte").textContent = ed.credito;
    $("indicador-valor").textContent = ed.numero;
    $("indicador-legenda").textContent = ed.legenda;
    $("veiculo").textContent = c.veiculo;
    $("data").textContent = c.data.split("-").reverse().join("/");
    $("data").dateTime = c.data;
    $("titulo").textContent = c.titulo;
    sourceLink($("noticia"), c.noticia, "Ler publicação original");
    sourceLink($("fonte"), c.fonte, c.instituicao);
    $("evidencias").replaceChildren(...c.evidencias.map(e => element("li", e)));
    pressed($("casos"), c.id);
    showVerdict();
    $("mesa-caso").value = c.id;
    $("mesa-pergunta").textContent = ed.questao;
    $("variantes").replaceChildren(...ed.variantes.map(v => choice(v.trecho, v.id, showEdit)));
    showEdit(edits.get(c.id));
    lab.show(c);
  }

  for (const c of cases) {
    const button = choice(c.tema, c.id, selectCase);
    button.append(element("small", c.veiculo));
    $("casos").append(button);
    const option = element("option", c.tema);
    option.value = c.id;
    $("mesa-caso").append(option);
  }
  $("mesa-caso").addEventListener("change", event => selectCase(event.target.value));
  for (const [key, text] of Object.entries(labels)) {
    $("escolhas").append(choice(text, key, value => {
      picks.set(selected.id, value);
      save("auditor-v1", Object.fromEntries(picks));
      showVerdict();
    }));
  }
  render();
}

init().catch(error => {
  console.error(error);
  $("falha").hidden = false;
  $("falha").textContent = "Não foi possível carregar as fichas. Abra a demo pelo servidor local indicado no README e recarregue a página.";
  $("titulo").textContent = "Fichas indisponíveis";
});
