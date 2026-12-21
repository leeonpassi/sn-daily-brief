# Local feed brief

Build a short reading list from RSS 2.0 snapshots without a scheduler, email account or cloud key. This is a fresh implementation of the reading-list exercise. The earlier workspace used [ai-daily-content-collector](https://github.com/markmishaev76/ai-daily-content-collector). No upstream code or personal configuration is included.

## Try it

```sh
python3 -m unittest
python3 brief.py sample.xml
python3 brief.py sample.xml --topic retrieval
```

The fixture contains three entries. Two point to the same page with different fragments. The full run prints two links and filtering for retrieval prints one. Replace the sample with trusted local RSS files. Only HTTPS links are retained. URL fragments are removed and the first matching entry wins. Input order determines the first 20 items.

For optional headline grouping, run a local Ollama server with a downloaded model and pass `--model llama3.2`. Only titles go to loopback. Compare the generated text with the numbered references. The tool cannot verify the articles or send email. The offline tests exercise selection and deduplication.
