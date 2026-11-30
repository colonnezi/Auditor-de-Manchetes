"""Compara prompts no mesmo modelo Ollama e salva as respostas observadas."""
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib import error, request

ROOT = Path(__file__).resolve().parents[1]
ROTULOS = ["sustentada", "escopo_ampliado", "evidencia_insuficiente", "contradita"]
FORMATO = {"type": "object", "required": ["rotulo", "evidencia", "justificativa"],
           "properties": {"rotulo": {"type": "string", "enum": ROTULOS},
                          "evidencia": {"type": "integer", "minimum": 1, "maximum": 2},
                          "justificativa": {"type": "string"}}}


def ler(nome):
    return json.loads((ROOT / "dados" / nome).read_text(encoding="utf-8"))


def avaliar(caso, prompt, modelo):
    entrada = {k: caso[k] for k in ("titulo", "data", "evidencias")}
    instrucao = (" Use exclusivamente as evidências numeradas na ordem apresentada, começando em 1. "
                 "Devolva JSON com rotulo (" + ", ".join(ROTULOS) + "), evidencia (número do item mais relevante) "
                 "e justificativa (até três frases em português).")
    dados = {"model": modelo, "stream": False, "format": FORMATO,
             "options": {"temperature": 0, "seed": 42},
             "messages": [{"role": "system", "content": prompt + instrucao},
                          {"role": "user", "content": json.dumps(entrada, ensure_ascii=False)}]}
    req = request.Request("http://127.0.0.1:11434/api/chat", data=json.dumps(dados).encode(),
                          headers={"Content-Type": "application/json"})
    with request.urlopen(req, timeout=300) as resp:
        resultado = json.loads(json.load(resp)["message"]["content"])
    if (resultado["rotulo"] not in ROTULOS or type(resultado["evidencia"]) is not int
            or not 1 <= resultado["evidencia"] <= len(entrada["evidencias"])
            or not isinstance(resultado["justificativa"], str) or not resultado["justificativa"].strip()):
        raise ValueError("Resposta fora do formato esperado")
    return resultado


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--modelo", required=True, help="Nome exato exibido por ollama list")
    parser.add_argument("--saida", type=Path, default=Path("resultados.json"))
    args = parser.parse_args()
    respostas = []
    for caso in ler("casos.json"):
        for versao, prompt in ler("prompts.json").items():
            try:
                saida = avaliar(caso, prompt, args.modelo)
            except (OSError, error.URLError, ValueError, KeyError, TypeError) as exc:
                sys.exit(f"Falha em {caso['id']}/{versao}: {exc}. Confira o serviço e o modelo.")
            respostas.append({"caso": caso["id"], "versao": versao, **saida})
    relatorio = {"formato": 1, "modelo": args.modelo, "utc": datetime.now(timezone.utc).isoformat(),
                 "respostas": respostas}
    args.saida.write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(respostas)} respostas salvas em {args.saida}")


if __name__ == "__main__":
    main()
