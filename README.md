# Pocket Elephant

[Open the live demo](https://forcewake.github.io/pocket-elephant/)

Try **noisy CI failures**. The project that groups test breakages never uses those words. PostgreSQL full-text search misses it. A small embedding model can put it first.

![An elephant in a laptop holding an unplugged network cable](public/elephant.webp)

## Three experiments

1. **[Search](https://forcewake.github.io/pocket-elephant/#search)** compares PostgreSQL full-text search with the closest three vectors in pgvector. Once the results appear, switch DevTools → Network to Offline and try “already paid a supplier”. Keep the page open. Reloading still needs the site.
2. **[SQL reports](https://forcewake.github.io/pocket-elephant/#reports)** counts active projects. Select the orange bar for Engineering. Only the three flagged active projects should appear. Both retired projects have a review flag, so leaving out the status filter changes the answer.
3. **[Ask Qwen](https://forcewake.github.io/pocket-elephant/#ask)** runs an optional language model on your GPU. It picks a report by name. A small model can pick the wrong report, so you can inspect the SQL and the records. The model never writes executable SQL here.

All fourteen examples are fictional. [Read the entire dataset](src/data.js).

## Where things run

A Web Worker creates an in-memory PostgreSQL database using [PGlite](https://pglite.dev/) and pgvector. On the first semantic search, [Transformers.js](https://huggingface.co/docs/transformers.js) loads a quantised [MiniLM encoder](https://huggingface.co/Xenova/all-MiniLM-L6-v2) and embeds the projects in the browser. The browser fetches about 24 MB of model files plus the runtime from the same site. No GPU is required for search or reports.

The optional [WebLLM](https://webllm.mlc.ai/) feature requires WebGPU with shader-f16. The first click on **Load Qwen & ask** fetches about 300 MB of model assets from Hugging Face and GitHub. Browser caches may retain those files. Use a recent desktop Chromium browser for this experiment.

The app has no analytics, accounts or query API. It sends no search terms, prompts or database rows to a model service. Static and model hosts receive ordinary file requests. Anyone with the site can read all the data it contains. Keep your examples fictional too.

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run preview
```

Open the URL Vite prints, including `/pocket-elephant/`. The build downloads and verifies four model files against pinned SHA-256 digests. Later builds reuse those files. For development, run `npm run dev`.

## Read the code

- [Database, pgvector and the report queries](src/db.js)
- [Worker and search messages](src/worker.js)
- [Encoder and mean pooling](src/encoder.js)
- [Optional report selection with WebLLM](src/llm.js)
- [Fixture tests](test/db.test.js)

The [deployment workflow](.github/workflows/pages.yml) publishes only the Vite build to GitHub Pages. To host a fork under another path, update `base` in [vite.config.js](vite.config.js) and the project links.

The unmodified quantised MiniLM files are distributed under [Apache 2.0](https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9). The build includes the encoder licence and credits. The optional [Qwen model](https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f16_1-MLC) is fetched on demand. The elephant illustration was generated for this example.
