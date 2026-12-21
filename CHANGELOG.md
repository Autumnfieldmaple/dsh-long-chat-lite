# Changelog

All notable changes are documented here. The project follows semantic
versioning; releases before `1.0.0` may still make incompatible adjustments.

## [0.1.0] - 2026-12-21

### Added

- First public release of the conservative offscreen-history governor for DSH.
- Hibernation of measured, offscreen, non-live top-level message rows using
  `content-visibility: auto` with a real last-measured height fallback.
- Early wake-up around the actual scroll container, live-turn protection,
  width/typography cache rebuilds, and a full cleanup path.
- Host-validated profile config with a complete `enabled: false` kill switch.
- Nine unit tests and isolated real-browser regressions covering full history,
  scroll anchoring, formula restoration, layout changes, live streaming, and
  the disabled path.
- Verified on DSH Desktop `0.3.0-rc.4` with the current
  `dsh-smooth-stream`/`dsh-claude-slider`/`dsh-whale-widget` plugin set.
- Public AI provenance disclosure: the initial release's code, documentation,
  tests, commits, and GitHub publication were generated/operated by an AI
  assistant inside DeepSeek Harness under human direction and authorization.

### Known limits

- The current visible reply's first KaTeX layout and the smoothing plugin's
  frame-by-frame commits are intentionally left unchanged.
- Upstream DSH `:has()` invalidation and future plugin-API changes may reduce
  compatibility; the plugin is designed to disable itself safely.
