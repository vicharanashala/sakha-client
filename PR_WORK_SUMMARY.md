# PR Work Summary

## Overview
This PR adds three main capabilities to Sakha/LibreChat fork integration:

1. Gemini compatibility fallback for environment key naming.
2. FAQ ingestion plus retrieval-first grounding behavior.
3. Per-response translation UI and backend API.

## Functional Changes

### 1) Gemini API key compatibility
- Updated endpoint config loading to accept `GOOGLE_API_KEY` as a fallback for `GOOGLE_KEY`.
- File: `api/server/services/Config/EndpointService.js`

### 2) FAQ ingestion and retrieval-first behavior
- Added a FAQ seeding script that parses `visakha/faq.md` and upserts entries into Mongo collection `faq_entries`.
- Added npm script `seed-faq`.
- Added retrieval service that fetches best FAQ matches, builds retrieval context, and applies web fallback context when FAQ match is insufficient.
- Injected retrieval context into non-Agents endpoint initialization path.
- Files:
  - `config/seed-faq.js`
  - `package.json`
  - `api/server/services/faqRetrievalService.js`
  - `api/server/services/Endpoints/agents/initialize.js`

### 3) Translation feature (response-level)
- Added backend route `POST /api/messages/translate` using Gemini model API.
- Added translation controls below assistant responses in both message render paths.
- Added robust handling for auth header and non-JSON error payloads in UI fetch flow.
- Files:
  - `api/server/routes/messages.js`
  - `client/src/components/Chat/Messages/ui/MessageRender.tsx`
  - `client/src/components/Messages/ContentRender.tsx`

## Notes
- Local runtime fixes (ports/containers/roles in DB) were operational actions and are not included as code changes in this PR.
