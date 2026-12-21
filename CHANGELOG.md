# Changelog

All notable changes are documented here. The project follows semantic
versioning; releases before `1.0.0` may still make incompatible adjustments.

## [0.1.1] - 2026-12-21

### Fixed

- Scrolling while a reply was still thinking or streaming no longer keeps the
  whole history active. Rows outside the wake buffer may sleep even if they
  belong to the current turn; returning wakes and re-measures them.
- Oversized active replies are split into independently measured direct
  Markdown blocks. Offscreen blocks use `content-visibility: hidden` with an
  exact rendered-height fallback; inner dormancy is retained while the outer
  row sleeps, so scrolling into a 20k+ node row does not lay it all out again.
- A scoped CSS invalidation firewall temporarily retires `:has()` rules that
  currently match nothing in the DOM. It skips interactive-state/structural
  risk selectors, restores all rules before pointer, shortcut, resize and new-row
  activity, and restores everything on dispose. This addresses the 50–150 ms
  restyles caused by unmounted settings/other components during live output.
- Height formatting keeps full micro-pixel precision; blocks with their own
  scroll containers are excluded from containment. Dormant/awake scroll height
  and position match exactly in the tested sessions and widths.

### Changed

- New opt-out `cssInvalidationGate: true` configuration; `false` disables all
  stylesheet gating while retaining DOM row/block hibernation.
- Expanded to ten unit tests plus a 30-case browser matrix (six viewports,
  five scroll/output patterns). The final matrix's 24 streaming cases showed
  median 16.7 ms frames and zero Long Tasks; fresh-process streaming cases
  showed 16.7–16.8 ms p95/p99/max. Repeated long headless runs occasionally
  showed single 33–50 ms vsync-scheduler frames without a Long Task.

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
