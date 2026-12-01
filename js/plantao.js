import { $, choice, download, element, exerciseTitle, labels, metric, pressed, readSaved, save, sourceLink } from "./interface.js";

const storageKey = "plantao-v1";
const size = 6;

function shuffled(values) {
  const list = [...values];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function setupShift(cases, editions, openEdit) {
  const questions = new Map();
  for (const c of cases) {
    const edition = editions[c.id];
    for (const v of edition.variantes) {
      questions.set(c.id + "/" + v.id, {c, v, title: exerciseTitle(edition, v)});
    }
  }

  function newDeck() {
    const [a, b, c, d] = shuffled(Object.keys(labels));
    const pairs = [[a,b], [c,d], [a,c]];
    const keys = shuffled(cases).slice(0, 3).flatMap((item, i) => pairs[i].map(label => {
      const v = editions[item.id].variantes.find(option => option.rotulo === label);
      return item.id + "/" + v.id;
    }));
    return shuffled(keys);
  }

  function valid(s) {
    return Array.isArray(s?.deck) && s.deck.length === size && new Set(s.deck).size === size &&
      s.deck.every(key => questions.has(key)) && Array.isArray(s.answers) &&
      Number.isInteger(s.index) && s.index >= 0 && s.index <= size &&
      s.answers.length >= s.index && s.answers.length <= Math.min(s.index + 1, size) &&
      s.answers.every(ans => ans && Object.hasOwn(labels, ans.label) && Number.isInteger(ans.confidence) &&
        ans.confidence >= 25 && ans.confidence <= 100 && ans.confidence % 5 === 0);
  }

  let session = readSaved(storageKey);
  if (!valid(session)) session = null;
  let draft;
  function persist() {
    if (!save(storageKey, session)) $("turno-aviso").textContent = "O armazenamento do navegador está indisponível. Esta rodada ficará apenas nesta aba.";
  }
  function start() {
    session = {deck:newDeck(), index:0, answers:[]};
    draft = null;
    persist();
    render();
    $("turno-titulo").focus();
  }

  function decisions() {
    return session.answers.map((answer, i) => {
      const question = questions.get(session.deck[i]);
      return {...question, ...answer, hit: answer.label === question.v.rotulo};
    });
  }

  function totals(rows) {
    const hits = rows.filter(r => r.hit).length;
    const accuracy = Math.round(100 * hits / rows.length);
    const confidence = Math.round(rows.reduce((sum, r) => sum + r.confidence, 0) / rows.length);
    return {hits, accuracy, confidence};
  }

  function finish() {
    const rows = decisions();
    const {hits, accuracy, confidence} = totals(rows);
    $("turno-placar").replaceChildren(metric(hits + "/" + size, "Vereditos coincidentes"),
      metric(accuracy + "%", "Taxa de acerto"), metric(confidence + "%", "Confiança média declarada"));
    const miss = rows.filter(r => !r.hit).sort((a, b) => b.confidence - a.confidence)[0];
    const review = miss || [...rows].sort((a, b) => a.confidence - b.confidence)[0];
    const revisit = element("button", "Reabrir esta variação na Mesa →");
    revisit.onclick = () => openEdit(review.c.id, review.v.id);
    $("turno-aposta").replaceChildren(
      element("strong", miss ? "Seu erro com maior confiança" : "Seu acerto com menor confiança"),
      element("p", review.title), element("p", "Você marcou “" + labels[review.label] + "” com " + review.confidence + "% de confiança. " + review.v.motivo), revisit);
    $("turno-revisao").replaceChildren(...rows.map(r => {
      const item = element("li", "");
      item.append(element("strong", r.title), element("p", "Seu voto · " + labels[r.label] + " (" + r.confidence + "% de confiança)"),
        element("p", "Gabarito · " + labels[r.v.rotulo] + ". " + r.v.motivo));
      return item;
    }));
  }

  function render() {
    const active = session && session.index < size;
    $("turno-inicio").hidden = !!session;
    $("turno-questao").hidden = !active;
    $("turno-fecho").hidden = !session || !!active;
    if (!session) return;
    if (!active) { finish(); return; }
    const {c, v, title} = questions.get(session.deck[session.index]);
    const answer = session.answers[session.index];
    $("turno-contagem").textContent = "Pauta " + (session.index + 1) + " de " + size;
    $("turno-progresso").value = session.answers.length;
    $("turno-titulo").textContent = title;
    const blindEvidence = editions[c.id].evidenciasCegas || {};
    $("turno-evidencias").replaceChildren(...c.evidencias.map((text, i) =>
      element("li", answer ? text : (blindEvidence[i + 1] ?? text))));
    pressed($("turno-escolhas"), answer?.label || draft);
    $("turno-palpites").disabled = !!answer;
    $("confianca").disabled = !!answer;
    $("confianca").value = answer?.confidence ?? 50;
    $("confianca-valor").textContent = $("confianca").value + "%";
    $("confirmar").hidden = !!answer;
    $("confirmar").disabled = !draft || !!answer;
    $("turno-feedback").hidden = !answer;
    $("avancar").hidden = !answer;
    if (answer) {
      const source = element("a", "");
      sourceLink(source, c.fonte, c.instituicao);
      $("turno-feedback").replaceChildren(element("strong", (answer.label === v.rotulo ? "Coincide" : "Diverge") + " · Gabarito: " + labels[v.rotulo]),
        element("p", v.motivo), element("p", "Evidência " + v.ev + " · " + c.evidencias[v.ev - 1]), source);
      $("avancar").textContent = session.index === size - 1 ? "Ver fechamento →" : "Próxima pauta →";
    } else $("turno-feedback").replaceChildren();
  }

  for (const [key, label] of Object.entries(labels)) {
    $("turno-escolhas").append(choice(label, key, value => {
      draft = value;
      pressed($("turno-escolhas"), draft);
      $("confirmar").disabled = false;
    }));
  }
  $("iniciar").onclick = start;
  $("novo-turno").onclick = start;
  $("confianca").oninput = () => { $("confianca-valor").textContent = $("confianca").value + "%"; };
  $("confirmar").onclick = () => {
    if (!draft || session.answers.length !== session.index) return;
    session.answers.push({label:draft, confidence:Number($("confianca").value)});
    persist();
    render();
    $("avancar").focus();
  };
  $("avancar").onclick = () => {
    if (session.answers.length !== session.index + 1) return;
    session.index++;
    draft = null;
    persist();
    render();
    (session.index === size ? $("turno-fecho").querySelector("h2") : $("turno-titulo")).focus();
  };
  $("baixar-dossie").onclick = () => {
    const rows = decisions();
    const {hits, accuracy, confidence} = totals(rows);
    const lines = ["# Contraprova · Parecer do plantão", "", "Títulos de exercício elaborados a partir das fichas publicadas.", "",
      "Acertos: " + hits + "/" + size + " (" + accuracy + "%). Confiança média declarada: " + confidence + "%."];
    for (const [i, r] of rows.entries()) {
      lines.push("", "## " + (i + 1) + ". " + r.title, "", "Seu voto: " + labels[r.label] + " · Confiança: " + r.confidence + "%.",
        "Gabarito editorial: " + labels[r.v.rotulo] + ".", "", r.v.motivo, "",
        "Evidência " + r.v.ev + ": " + r.c.evidencias[r.v.ev - 1], "", "Fonte: " + r.c.fonte, "Publicação de origem: " + r.c.noticia);
    }
    download("parecer-contraprova.md", lines.join("\n") + "\n", "text/markdown");
  };
  render();
}
