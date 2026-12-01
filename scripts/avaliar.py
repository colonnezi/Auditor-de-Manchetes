"""Compara instruções usando as mesmas fichas e o mesmo modelo Ollama."""
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib import error, request

ROOT = Path(__file__).resolve().parents[1]


def ler(nome):
    return json.loads((ROOT / "dados" / nome).read_text(encoding="utf-8"))


def montar_pedido(caso, prompt, modelo, contrato):
    entrada = {k: caso[k] for k in ("titulo", "data", "evidencias")}
    formato = {
        "type": "object",
        "required": ["rotulo", "evidencia", "justificativa"],
        "properties": {
            "rotulo": {"type": "string", "enum": contrato["rotulos"]},
            "evidencia": {"type": "integer", "minimum": 1, "maximum": len(caso["evidencias"])},
            "justificativa": {"type": "string"},
        },
    }
    return {
        "model": modelo, "stream": False, "format": formato, "options": contrato["opcoes"],
        "messages": [
            {"role": "system", "content": prompt + " " + contrato["instrucao"]},
            {"role": "user", "content": json.dumps(entrada, ensure_ascii=False, separators=(",", ":"))},
        ],
    }


def avaliar(caso, prompt, modelo, contrato):
    dados = montar_pedido(caso, prompt, modelo, contrato)
    req = request.Request("http://127.0.0.1:11434/api/chat", data=json.dumps(dados).encode(),
                          headers={"Content-Type": "application/json"})
    with request.urlopen(req, timeout=300) as resp:
        saida = json.loads(json.load(resp)["message"]["content"])
    if (not isinstance(saida, dict) or saida.get("rotulo") not in contrato["rotulos"]
            or type(saida.get("evidencia")) is not int
            or not 1 <= saida["evidencia"] <= len(caso["evidencias"])
            or not isinstance(saida.get("justificativa"), str) or not saida["justificativa"].strip()):
        raise ValueError("Resposta fora do formato esperado")
    return {k: saida[k] for k in ("rotulo", "evidencia", "justificativa")}


def salvar(destino, relatorio):
    temporario = None
    try:
        with NamedTemporaryFile("w", dir=destino.parent, encoding="utf-8", delete=False) as f:
            temporario = Path(f.name)
            json.dump(relatorio, f, ensure_ascii=False, indent=2)
            f.write("\n")
        temporario.replace(destino)
    finally:
        if temporario:
            temporario.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--modelo", required=True, help="Nome exato exibido por ollama list")
    parser.add_argument("--saida", type=Path, default=Path("resultados.json"))
    parser.add_argument("--prompt-extra", type=Path, help="Arquivo TXT em UTF-8 para acrescentar a V3")
    args = parser.parse_args()
    casos, prompts, contrato = (ler(nome + ".json") for nome in ("casos", "prompts", "contrato"))
    if args.prompt_extra:
        try:
            extra = args.prompt_extra.read_text(encoding="utf-8-sig").strip()
        except (OSError, UnicodeError) as exc:
            parser.error(f"Falha ao ler a V3: {exc}")
        if not 1 <= len(extra) <= 6000:
            parser.error("A V3 requer entre 1 e 6000 caracteres.")
        if args.saida.resolve() == args.prompt_extra.resolve():
            parser.error("Use destinos diferentes para a V3 e o relatório.")
        prompts["v3"] = extra
    respostas = []
    for caso in casos:
        for versao, prompt in prompts.items():
            try:
                saida = avaliar(caso, prompt, args.modelo, contrato)
            except (OSError, error.URLError, ValueError, KeyError, TypeError) as exc:
                sys.exit(f"Falha em {caso['id']}/{versao}: {exc}. Confira o serviço e o modelo.")
            respostas.append({"caso": caso["id"], "versao": versao, **saida})
    relatorio = {"formato": 1, "modelo": args.modelo, "utc": datetime.now(timezone.utc).isoformat(), "respostas": respostas}
    if args.prompt_extra:
        relatorio.update(formato=2, prompts=prompts, opcoes=contrato["opcoes"])
    salvar(args.saida, relatorio)
    print(f"{len(respostas)} respostas salvas em {args.saida}")


if __name__ == "__main__":
    main()
