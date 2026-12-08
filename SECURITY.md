# Security Policy

## Supported Versions

Security fixes are applied to the latest release on the `main` branch.

| Version | Supported |
| --- | --- |
| Latest release (`main`) | Yes |
| Older releases | No |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Instead, report vulnerabilities privately through [GitHub Security Advisories](https://github.com/NK2552003/FolioMD/security/advisories/new).

Please include as much of the following information as possible:

- A clear description of the vulnerability and potential impact
- Steps to reproduce or a proof-of-concept (e.g., sample Markdown payload if XSS-related)
- Affected platform (Web, PWA, or Android APK) and version/tag
- Any suggested fix or mitigation

### What to Expect

- **Acknowledgement**: Within 3–5 business days of your report.
- **Updates**: Status updates while investigating and preparing a fix.
- **Disclosure**: Coordinated disclosure once a patched release is published.

## Security Notes

- **API Keys**: Never commit `.env` or `.env.local` files containing `GEMINI_API_KEY` or other secrets to the repository.
- **Markdown Rendering**: FolioMD renders rich Markdown, HTML, KaTeX, and Mermaid diagrams client-side—issues involving script injection or unsafe HTML rendering are treated as high priority.
