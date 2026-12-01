export const labels = {
  sustentada: "Sustentada",
  escopo_ampliado: "Escopo ampliado",
  evidencia_insuficiente: "Evidência insuficiente",
  contradita: "Contradita"
};

export const $ = id => document.getElementById(id);

export function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function sourceLink(node, url, title) {
  node.href = url;
  node.textContent = title + " ↗";
  node.target = "_blank";
  node.rel = "noopener noreferrer";
}

export function choice(text, value, select) {
  const node = element("button", text);
  node.type = "button";
  node.dataset.value = value;
  node.setAttribute("aria-pressed", "false");
  node.addEventListener("click", () => select(value));
  return node;
}

export function pressed(container, value) {
  for (const button of container.children) {
    button.setAttribute("aria-pressed", String(button.dataset.value === value));
  }
}

export function metric(value, caption) {
  const tile = element("div", "", "metric");
  tile.append(element("strong", value), element("span", caption));
  return tile;
}

export function download(name, content, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], {type: type + ";charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readSaved(key) {
  try { return JSON.parse(localStorage.getItem("contraprova:" + key)); }
  catch { return null; }
}

export function save(key, value) {
  try { localStorage.setItem("contraprova:" + key, JSON.stringify(value)); return true; }
  catch { return false; }
}

export function exerciseTitle(edition, variant) {
  return edition.inicio + variant.trecho + edition.fim;
}
