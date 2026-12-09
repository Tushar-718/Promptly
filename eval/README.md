# Document Q&A answer key

A small test set that scores the document Q&A feature, so a change to chunking, prompts or the model can be judged by numbers.

- `acme-handbook.pdf`: an 8-page fictional engineering handbook (source: `handbook.html`). It holds facts no model can know, one topic per page.
- `acme-questions.json`: 18 questions (lookup, reworded, multi-part, table, not in the document).
- `acme-hard-questions.json`: 10 harder ones (no shared words with the text, similar facts, answers collected from a table).
- `eval-documents.mjs`: signs in, uploads the PDF, waits until it is ready, asks every question, checks the answer for the expected facts (regular expressions) and for a source from the right page, prints a score by question type, then deletes the document.

## Run it

```bash
# local API on :4000 (default base URL)
PASSWORD='your-password' node eval/eval-documents.mjs \
  --email you@example.com --file eval/acme-handbook.pdf --questions eval/acme-questions.json

# the live site: use a throwaway account, and delete it afterwards
PASSWORD='...' node eval/eval-documents.mjs --email throwaway@example.com \
  --file eval/acme-handbook.pdf --questions eval/acme-questions.json \
  --base https://promptly-liard-eight.vercel.app/api/v1
```

Add `--keep` to leave the uploaded document in place.

## Things to know

- The AI limit is 20 questions per hour per account, so run one question file per account per hour (18 + 10 questions would hit it).
- A pass means the key fact and the right page appeared, not that the wording matched. Answers can change between runs; a drop in the score is the signal.
- The document is small (19 chunks) and easy. A 28 of 28 score shows the pipeline works, not that it is accurate on every document. Add a harder, longer document before trusting it more.
- The patterns in the question files are matched against the answer text, so check any FAIL by reading the printed answer before assuming the system is wrong.
