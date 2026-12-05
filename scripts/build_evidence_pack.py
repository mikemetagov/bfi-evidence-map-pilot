"""Build the "Ask the map" evidence pack (option 4): a zip of the public map data, codebook,
system prompt, answer schema and a ready-to-paste instruction, for use with any AI assistant.
Run after scripts/build.py. Writes docs/assistant/files/evidence-pack.zip."""
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
F = ROOT / "docs" / "assistant" / "files"
FILES = {
    "map.json": F / "corpus" / "map.json",
    "chunks.jsonl": F / "corpus" / "chunks.jsonl",
    "manifest.json": F / "corpus" / "manifest.json",
    "codebook_v1.2.md": ROOT / "docs" / "outputs" / "05_Codebook" / "codebook_v1.2.md",
    "system_prompt_v0.2.md": F / "prompts" / "system_v0.2.txt",
    "answer_schema_v0.2.json": F / "answer_schema_v0.2.json",
}
INSTRUCTION = """How to use this evidence pack with your own AI assistant
==========================================================

1. Upload map.json, chunks.jsonl, manifest.json and codebook_v1.2.md to your assistant.
2. Paste the rules in system_prompt_v0.2.md as the first message (or as the system/project instructions).
3. Then paste the instruction below, followed by your question.

---
Answer only from the uploaded files. map.json holds the 30 pilot cases and their codes; chunks.jsonl
holds cited passages from the protocol, codebook, Purpose and Use Memo and one-pager (each has a chunk ID);
manifest.json lists the source documents. Cite a case ID (for example MCV-02) or chunk ID for every
statement. Copy counts exactly from map.json; if you count records yourself, say so and show the list you
counted. If the files do not answer the question, say so.
---

Notes
- This pack is a convenience copy of public files from https://mikemetagov.github.io/bfi-evidence-map-pilot/.
  Answers your assistant writes are not checked by the map's code. For checked answers, use the
  "Ask the map" page (code-only, or with your own model key).
- Licence: content and data CC BY 4.0; code and prompts MIT.
"""

def main():
    out = F / "evidence-pack.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for name, path in FILES.items():
            z.write(path, "evidence-pack/" + name)
        z.writestr("evidence-pack/README.txt", INSTRUCTION)
    print("wrote", out.relative_to(ROOT))

if __name__ == "__main__":
    main()
