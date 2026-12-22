"""
Stub HTTP do worker de try-on (sem GPU).
Devolve a face de entrada como "resultado" para validar o contrato.

  pip install flask requests
  python server.py
  # VISAGISMO_TRYON_URL=http://127.0.0.1:8091/try-on
"""

from __future__ import annotations

import os
from flask import Flask, jsonify, request

app = Flask(__name__)
SECRET = os.environ.get("VISAGISMO_TRYON_SECRET", "").strip()


@app.post("/try-on")
def try_on():
    if SECRET:
        auth = request.headers.get("Authorization", "")
        if auth != f"Bearer {SECRET}":
            return jsonify(error="Não autorizado."), 401

    body = request.get_json(silent=True) or {}
    face = body.get("faceImageUrl")
    ref = body.get("referenceImageUrl")
    if not face or not ref:
        return jsonify(error="faceImageUrl e referenceImageUrl obrigatórios."), 400

    # Stub: ecoa a face. Troque por HairFastGAN / Stable-Hair.
    return jsonify(resultImageUrl=face, externalJobId=None)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8091"))
    app.run(host="0.0.0.0", port=port)
