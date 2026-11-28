# Changelog

All notable changes to Docxtor are written here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Before 1.0, a minor version (0.2, 0.3) may change the public API; a patch version (0.1.1) does not.

## [Unreleased]

## [0.1.0] - 2026-11-28

The first release.

- A Rust engine that opens, edits and saves `.docx` files without dropping what it doesn't model (untouched parts stay byte-identical), compiled to WebAssembly for the browser and to native code for a command-line program (`docxtor`) and an MCP server (`docxtor-mcp`).
- A web app with paged layout, tables, pictures, equations, headers and footers, footnotes, lists, styles, find and replace, spelling and grammar checks, citations, a document library with version history, and an AI assistant that edits through the same tools as the CLI and MCP server.
- Three npm packages, `@docxtor/core` (the engine, for browsers and Node), `@docxtor/extensions` (the extension API) and `@docxtor/editor` (the editor as a JavaScript component and a `<docxtor-editor>` element), with TypeScript types and coded errors.
- Downloads of `docxtor` and `docxtor-mcp` for macOS (Apple silicon and Intel), Linux (x86_64 and arm64) and Windows (x86_64), with checksums and build attestations.
- Ways to run your own copy: a self-hosting archive (`docxtor-web-0.1.0.tar.gz`, with nginx and Caddy settings) and a Docker image (`ghcr.io/tinycommit-dev/docxtor-web`, unprivileged nginx on port 8080) with the same security headers as the hosted app, and a plain notice when the app is served without HTTPS.
- Licence notices for everything that ships.

Not in this release: comments and tracked changes.
