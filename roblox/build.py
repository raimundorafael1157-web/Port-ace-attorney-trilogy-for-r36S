#!/usr/bin/env python3
"""Gera RockstarRiseOfTheBand.rbxlx a partir de src/ (mesma estrutura de um projeto Rojo).

  src/shared  -> ReplicatedStorage.Shared       (ModuleScripts)
  src/server  -> ServerScriptService.Server     (*.server.luau = Script, resto = ModuleScript)
  src/client  -> StarterPlayer.StarterPlayerScripts.Client (*.client.luau = LocalScript)

Uso: python3 build.py   (não precisa de nada além do Python 3)
"""
import os
import sys
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "RockstarRiseOfTheBand.rbxlx")
_ref = [0]


def ref():
    _ref[0] += 1
    return "RBX%08X" % _ref[0]


def item(cls, name, children="", extra=""):
    return (
        '<Item class="%s" referent="%s"><Properties><string name="Name">%s</string>%s</Properties>%s</Item>\n'
        % (cls, ref(), escape(name), extra, children)
    )


def script_items(folder):
    out = []
    for fn in sorted(os.listdir(folder)):
        if not fn.endswith(".luau"):
            continue
        path = os.path.join(folder, fn)
        with open(path, encoding="utf-8") as f:
            src = f.read()
        if "]]>" in src:
            sys.exit("ERRO: %s contém ']]>' e quebraria o CDATA" % path)
        if fn.endswith(".server.luau"):
            cls, name = "Script", fn[: -len(".server.luau")]
        elif fn.endswith(".client.luau"):
            cls, name = "LocalScript", fn[: -len(".client.luau")]
        else:
            cls, name = "ModuleScript", fn[: -len(".luau")]
        extra = '<ProtectedString name="Source"><![CDATA[%s]]></ProtectedString>' % src
        out.append(item(cls, name, extra=extra))
    return "".join(out)


def main():
    src = os.path.join(ROOT, "src")
    shared = item("Folder", "Shared", script_items(os.path.join(src, "shared")))
    server = item("Folder", "Server", script_items(os.path.join(src, "server")))
    client = item("Folder", "Client", script_items(os.path.join(src, "client")))
    body = (
        item("Workspace", "Workspace")
        + item("ReplicatedStorage", "ReplicatedStorage", shared)
        + item("ServerScriptService", "ServerScriptService", server)
        + item("StarterPlayer", "StarterPlayer", item("StarterPlayerScripts", "StarterPlayerScripts", client))
    )
    xml = '<roblox version="4">\n' + body + "</roblox>\n"
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(xml)
    print("Gerado:", OUT, "(%d KB)" % (len(xml.encode("utf-8")) // 1024))


if __name__ == "__main__":
    main()
