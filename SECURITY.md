# Security policy

Review the latest tagged source and its lockfiles. No independent audit is implied.
Report sensitive findings privately [via GitHub](https://github.com/elenakhripkova1185-ops/raywink-tools/security/advisories/new).
If unavailable, open a public issue requesting a private contact without disclosing the finding.
Include the commit, network, affected component and a minimal reproduction using synthetic data.
Never send wallet secrets, RPC credentials, private keys or live funds.

The repository maintainer triages reports and coordinates fixes. The initial
acknowledgement target is three business days, subject to availability. Send
a minimal synthetic example through the private channel above. See the
[site security disclosure](https://raywink.fun/security) for known limits.
Install the locked dependency tree with lifecycle scripts disabled. Do not
enable native bigint-buffer bindings or load untrusted TOML configuration.
