# Contributing

Thanks for taking the time to improve `dsh-long-chat-lite`.

The initial `v0.1.0` release was generated and published in a DeepSeek Harness
(DSH) AI-assisted session, as disclosed in the README. Human review and
contributions are welcome; do not assume AI-generated changes have been
independently audited.

## Reporting an issue

Please include:

- DSH Desktop/Web version, browser version, and operating system;
- other installed DSH plugins that may affect chat rendering or scrolling;
- what you expected, what happened, and the smallest reproducible steps;
- whether the problem disappears with `enabled: false`;
- for performance reports, rough session size (messages/DOM nodes/formulas)
  and whether the affected content was old history or the live reply.

Do not paste API keys, credentials, full session exports, or private course
content. Small synthetic reproductions are preferred.

For security-sensitive reports, follow [SECURITY.md](SECURITY.md) instead of
opening a public issue with exploit details.

## Pull requests

1. Keep the change focused and describe the user-visible effect.
2. Run the existing tests before submitting:

   ```sh
   node --test tests/unit.test.mjs
   ```

3. Add or update a test when changing config handling, height math, row
   selection, observer lifecycle, or cleanup.
4. Keep the plugin isolated: do not replace chat/assistant/tool renderers,
   patch prototypes, import another plugin's internals, or rely on its CSS
   class names. Prefer stable DSH data attributes and capabilities.
5. Preserve the fail-open behavior. Missing browser capabilities or an
   unexpected DOM shape must disable optimization, not break the host UI.
6. Update README/CHANGELOG when behavior, configuration, or compatibility
   changes. Do not add runtime dependencies without a clear reason.

By contributing, you agree that your contribution is licensed under the
repository's [MIT License](LICENSE) on an inbound-equals-outbound basis.
