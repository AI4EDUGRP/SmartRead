# SmartRead (AcademiQ)

An AI reading assistant for academic papers. You upload a PDF and read it next to a chat that answers questions from the paper, with citations, at a "simple" or "deep" level. The app keeps a **cognitive map** of the paper's topics and scores your mastery of each from your questions and answers. It uses that map to recommend what to ask next.

Stack: Next.js 15 (App Router), React 19, next-auth 5, Prisma + Postgres, antd, LangChain with any OpenAI-compatible LLM, Pinecone for retrieval, ECharts for the map.

## Running it

Requirements: Node 20+, pnpm, a Postgres database, a Pinecone index, and an OpenAI-compatible LLM key (NVIDIA build.nvidia.com is what this copy is configured for).

```bash
pnpm install
cp .env.example .env        # fill in the values
pnpm exec prisma generate
pnpm exec prisma db push    # first run only: creates the tables
pnpm dev                    # or: pnpm build && pnpm start
```

Open http://localhost:3000, then create an account at `/login/create-user`.

Uploaded PDFs go to `uploads/`. Chat sessions and reading logs go to `storage/`. Both live on local disk, so a host needs a persistent volume.

## Layout

| Path | What it is |
|------|------------|
| `src/app/` | Pages (`/dashboard`, `/Q&A`, `/cognitive-map`, `/login`) and API routes (`src/app/api`) |
| `src/app/api/qa` | Retrieval-augmented answering, streamed |
| `src/app/api/cia/*` | Cognitive Inference Agent: topic extraction, question→topic mapping, answer assessment |
| `src/app/api/qga/*` | Question Generation Agent: recommended next questions |
| `src/lib/agents/` | The CIA and QGA agent classes, plus PDF processing and chunking |
| `src/lib/ai/ai-config.ts` | LLM, embedding and Pinecone clients |
| `src/contexts/` | Chat, reading-progress and session state for the Q&A page |
| `src/ui/` | Components |
| `src/types/` | Shared types (see the note below) |
| `prisma/schema.prisma` | Database schema |
| `recovery/` | How this source was recovered from the build cache (see `recovery/README.md`) |

## Where this source came from

The original source code was not available. Only a compiled deployment was. This repository was **recovered from that build's webpack cache** (`.next/cache/webpack`), which stores every module's transformed source. The method is in `recovery/README.md`. In summary:

- **Recovered exactly:** all program logic, every page, API route, component, agent and context, plus the comments, which include the original Chinese comments.
- **Reconstructed:**
  - **TypeScript types.** The compiler strips types, so they were rewritten from how each value is used. `src/types/*` (chat, cognitive map, paper list, next-auth session) are new files standing in for the original type-only modules, which never reach a build. The project passes `tsc --strict` and `next build` with type checking on.
  - **JSX.** It was converted back from compiled `jsx()` calls, then formatted with Prettier. Formatting therefore differs from the original.
  - **`src/app/globals.css`.** The custom CSS was recovered from the compiled stylesheet, so any `@apply` the original used appears expanded into plain CSS.
  - **Config files** (`next.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`). These are written to match the original build's behaviour.
- **Changed from the original:** `src/lib/ai/ai-config.ts` sends NVIDIA's required `input_type` (`passage` for indexing, `query` for search) on embedding requests. Set `EMBEDDING_INPUT_TYPE=off` to restore the original SiliconFlow behaviour.

## Fixes made after recovery

- **Faster recommendations.** The agents' background JSON calls can use a separate fast model (`SILICONFLOW_MODEL_FAST`), while chat answers keep `SILICONFLOW_MODEL_CHAT`. An answer plus recommendations went from about 4 minutes to about 30 seconds. Topic IDs that a smaller model returns are mapped back to topic names.
- **Fewer saves.** The chat session is saved to the server once a reply finishes, not on every streamed chunk (about 130 requests → 2 per answer).
- **Chats and reading logs survive restarts.** `storage/` is persisted the same way as uploads (see below). Fixed the original chat save reading a stale copy of the state, which could overwrite a finished reply with the older message list.
- **PDFs survive restarts.** When the `AWS_*` storage variables are set (Neon Object Storage, bucket `uploads`), every upload is also stored in the bucket. A PDF missing from disk is downloaded back on first use. `scripts/backfill-uploads.mjs <dir>` copies an existing `uploads/` or `storage/` folder into the bucket. `/api/files` now only serves files under `uploads/`. The original served any file in the app folder.
- **No hydration warning.** Read-history dates are formatted after hydration in the browser's locale, which removes React warning #418.
