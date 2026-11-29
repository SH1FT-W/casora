"""Write built JSON with one entry per line (#263, #265).

A built file on one line conflicts as a whole whenever two branches change it, even in different entries. Here every
top-level key starts a line, and a dict or list value puts each of its entries on its own line, each still compact.
json.loads() of the result equals the object.
"""
import json


def _c(v):
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


def dumps(obj):
    lines = []
    keys = list(obj.items())
    for i, (k, v) in enumerate(keys):
        tail = "," if i < len(keys) - 1 else ""
        if isinstance(v, dict) and v:
            items = list(v.items())
            lines.append(_c(k) + ":{")
            lines += [_c(kk) + ":" + _c(vv) + ("," if j < len(items) - 1 else "") for j, (kk, vv) in enumerate(items)]
            lines.append("}" + tail)
        elif isinstance(v, list) and v:
            lines.append(_c(k) + ":[")
            lines += [_c(x) + ("," if j < len(v) - 1 else "") for j, x in enumerate(v)]
            lines.append("]" + tail)
        else:
            lines.append(_c(k) + ":" + _c(v) + tail)
    return "{\n" + "\n".join(lines) + "\n}\n"
