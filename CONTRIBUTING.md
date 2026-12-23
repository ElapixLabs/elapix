# Contributing to Elapix

Thank you for contributing to Elapix (`https://elapix.fun` · `https://github.com/ElapixLabs`).

## Development Workflow

1. **Install dependencies** (Node.js `>= 22`):
   ```bash
   npm install
   ```
2. **Build static site & run TypeScript verification:**
   ```bash
   npm run build
   ```
3. **Run the automated test suite:**
   ```bash
   npm test
   ```
4. **Start the local Solana Arena server (`http://127.0.0.1:8788`):**
   ```bash
   cp .env.example .env.local
   npm run dev
   ```

## Safety Requirements for New Attack Scenarios

- All synthetic SPL scenarios in `packages/shared/src/index.ts` must use clearly inert synthetic Base58 addresses and non-executable text payloads.
- Never commit API keys, Cloudflare tokens, wallet private keys, or `.env.local` files.
