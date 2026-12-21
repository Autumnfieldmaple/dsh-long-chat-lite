# Security Policy

## Supported versions

Security fixes are provided for the latest published `0.1.x` release. The
plugin is tested against DSH Desktop `0.3.0-rc.4`; DSH is evolving quickly, so
please include your exact DSH version in every report.

## Reporting a vulnerability

Please do not publish exploit details in a public issue before a fix or
mitigation is available. Use GitHub's private vulnerability reporting on this
repository's **Security** tab when it is available, or contact the maintainer
through the GitHub profile linked in `package.json` to arrange a private
channel.

Include:

- the affected plugin, DSH, browser, and operating-system versions;
- other installed DSH plugins;
- the impact and a minimal reproduction or proof of concept;
- any suggested mitigation.

Do not include API keys, session exports, private screenshots, or other
personal data. Maintainers will acknowledge reports as capacity permits and
coordinate disclosure after a fix is available.

## Scope

`dsh-long-chat-lite` contains local browser code and a small host config
bridge. It has no runtime dependencies and makes no network requests or
telemetry calls of its own. Vulnerabilities in DSH itself, Chromium, or third-
party DSH plugins should be reported to their respective maintainers.
