"""Racconta un errore Python come farebbe Python, senza le righe che appartengono a GOLD."""
from __future__ import annotations

import linecache
import traceback

NOSTRI = {(lambda: 0).__code__.co_filename}


def ricorda(nome: str, codice: str) -> None:
    """Così negli errori si vede il testo della riga, anche se il codice non sta in un file."""
    linecache.cache[nome] = (len(codice), None, codice.splitlines(True), nome)


def racconta(e: BaseException) -> str:
    racconto = traceback.TracebackException.from_exception(e)
    da_pulire, visti = [racconto], set()
    while da_pulire:
        t = da_pulire.pop()
        if t is None or id(t) in visti:
            continue
        visti.add(id(t))
        t.stack[:] = [f for f in t.stack if f.filename not in NOSTRI]
        da_pulire += [t.__cause__, t.__context__, *(t.exceptions or [])]
    return "".join(racconto.format())
