---
hide:
  - toc
---

# Ask the map

<div class="atm-pilot-notice" markdown="0"><strong>Pilot version:</strong> Ask the Map currently answers questions from the pilot evidence only, in a limited way. A full-scale query tool will follow as the Evidence Map grows.</div>

Ask about the 30 pilot cases: counts and lists, a case by ID or name, evidence gaps, what each step of the [evidence spectrum](../map/index.md#the-evidence-spectrum) means, or how the pilot was run. You can use the plain names, such as "operational data" or "proven impact", or the protocol codes L1 to L5. Answers are built by code from the [published map data](../map/index.md), codebook, protocol, Purpose and Use Memo and one-pager, and every answer cites its sources.

!!! info "Two ways to ask: code-only (default) or your own AI model"
    **Code-only (default).** No AI model and no server are used. The answering code runs in your browser; your questions are not sent to or stored by us. The first question loads a Python runtime (about 10 MB) from the jsDelivr CDN, which takes a few seconds. Answers about the method are given as the most relevant cited passages rather than a written summary.

    **Your own AI model (optional).** Open "Use your own AI model" below the question box, choose OpenAI, Anthropic or OpenRouter, and enter a model ID and your own API key. For questions about gaps, a case, a scenario or the method, your browser then sends the question, the retrieved map records and the [published rules](files/prompts/system_v0.2.txt) straight to your provider, which bills you. The key stays in this page's memory only and is never sent to us. Code checks every model answer (citations, numbers, banned phrasing, length) and shows the code-built answer if a check fails. Counts, lists, definitions and refusals are always answered by code. Each answer is labelled with how it was produced.

<div id="atm" class="atm" data-base="files/"></div>

!!! warning "What the assistant will not do"
    It does not rank cases or portfolios, recommend what to fund, give a new evidence grade, or show restricted material. Evidence levels describe the type of evidence found in public sources, not the quality of a project. Where the two coders differed on country, region, year, blockchain functions or implementation model, the field is blank for the pilot (see the [map's filter-gap note](../map/index.md)).

## Use the evidence with your own assistant

Download the [evidence pack](files/evidence-pack.zip) (zip, about 0.3 MB): the map data, cited document passages, source manifest, codebook, the assistant's rules and answer schema, and a ready-to-paste instruction for any AI assistant. Answers written this way are not checked by the map's code.

## Testing

The assistant passed the frozen 35-question test set in code-only mode on 19 October 2026 (35 of 35; counts checked against independent counts). Version 0.5 (19 October 2026) answers with the plain evidence names, gives the protocol code in brackets, and understands questions in either form; it passed the same test set again (35 of 35). The test set covers code-only mode. Answers written by a model you choose are not part of the test; they are checked one by one by code as described above, and the model's answer is never used when a check fails.
