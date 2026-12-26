"""Python di GOLD su iPhone: programmi interi e console con le variabili che restano."""
import ast
import builtins
import codeop
import sys
import types

from racconto_dentro import NOSTRI, racconta, ricorda

NOSTRI.add((lambda: 0).__code__.co_filename)
_compilatore = codeop.CommandCompiler()
_righe: list[str] = []
_numero = 0
_uscito = False


def _niente_input(domanda=""):
    raise RuntimeError("Su iPhone input() non si può usare: scrivi il valore direttamente nel programma.")


builtins.input = _niente_input


def _nuovo_principale() -> dict:
    principale = types.ModuleType("__main__")
    principale.__dict__["__builtins__"] = builtins
    sys.modules["__main__"] = principale
    return principale.__dict__


_nomi = _nuovo_principale()


def _scola() -> None:
    for flusso in (sys.stdout, sys.stderr):
        try:
            flusso.flush()
        except (OSError, ValueError, AttributeError):
            pass  # il codice l'ha chiuso o sostituito


def _errore(testo: str) -> None:
    _scola()
    sys.__stderr__.write(testo)
    sys.__stderr__.flush()


def _esegui(pezzi: list) -> int | None:
    """None se è andato tutto bene, altrimenti il codice di uscita."""
    global _uscito
    try:
        for pezzo in pezzi:
            exec(pezzo, _nomi)
        return None
    except SystemExit as e:
        _uscito = True
        if e.code is not None and not isinstance(e.code, int):
            _errore(f"{e.code}\n")
            return 1
        return e.code or 0
    except BaseException as e:  # noqa: BLE001 - ogni errore del programma si racconta a chi l'ha scritto
        _errore(racconta(e))
        return 1
    finally:
        _scola()


def programma(codice: str) -> int:
    ricorda("<programma>", codice)
    try:
        pezzi = [compile(codice, "<programma>", "exec")]
    except (SyntaxError, ValueError, OverflowError, RecursionError, MemoryError) as e:
        _errore(racconta(e))
        return 1
    return _esegui(pezzi) or 0


def _compila(sorgente: str, nome: str, intero: bool) -> list | None:
    if intero:
        try:
            albero = ast.parse(sorgente, nome)
        except SyntaxError:
            codice = _compilatore(sorgente, nome, "exec")
            return None if codice is None else [codice]
        return [_compilatore.compiler(ast.Interactive([nodo]), nome, "single") for nodo in albero.body]
    codice = _compilatore(sorgente, nome, "single")
    return None if codice is None else [codice]


def prendi(testo: str) -> int:
    """0 pronto, 1 il blocco continua, -1 il proprietario ha chiuso con exit()."""
    global _righe, _numero
    testo = testo.replace("\r\n", "\n").removesuffix("\n")
    _righe.append(testo)
    sorgente = "\n".join(_righe)
    _numero += 1
    nome = f"<console {_numero}>"
    try:
        pezzi = _compila(sorgente, nome, "\n" in testo)
    except (SyntaxError, ValueError, OverflowError, RecursionError, MemoryError) as e:
        _righe = []
        _errore(racconta(e))
        return 0
    if pezzi is None:
        return 1
    _righe = []
    ricorda(nome, sorgente)
    _esegui(pezzi)
    return -1 if _uscito else 0
