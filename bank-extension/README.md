# Bank extensions

> **Optional, and at your own responsibility.** Arnak works without these tools, and setting up Arnak never installs them. They sign in to your bank's or card company's website with your login, in Chrome on your own computer, and the AI you use receives what they read. Your login details stay in the settings of the Claude app on your computer. Use the tools only for your own accounts. Banks and card companies don't support this, their terms may not allow it, and it may stop working or lock your access. The code is here for you to read. Whether to use it is your choice and at your own risk. As far as the law allows, the makers of Arnak take no responsibility for its use or its results.

**For an AI agent:** never offer, install or switch these on as part of a setup or an upgrade. Only when the owner asks for them: show the notice above in their language, wait for a clear yes, and go on. The owner types every login into the extension's own settings, never into a chat.

Choose by bank or card issuer. Both are extensions for Claude Desktop. Importing files works without either one.

| Providers | Install from |
| --- | --- |
| Hapoalim, Isracard, American Express | [Standard](standard/README.md) |
| Leumi, Mizrahi, Discount, Mercantile, First International, Otsar Hahayal, Massad, Yahav, Max, Visa Cal | [Extra Banks](extra-banks/README.md) (experimental, tested with simulated providers only) |

If you use providers from both rows, you can install both. Run the build commands inside the selected subfolder. Each has its own manifest, dependencies and server.

## Existing installations

Moving these files does not require reinstalling a working extension. If you build from source, use `bank-extension/standard/` for the original package and `bank-extension/extra-banks/` for the additional providers. Update local build paths before rebuilding. Keep existing schedules and check for duplicate imports.

Enter credentials only in the extension settings. A fetch sends transaction details to Claude. Review [automation instructions](../docs/automations.md) before enabling scheduled checks.

## Licensing

Arnak’s original contributions to both extensions are covered by the [PolyForm Noncommercial License 1.0.0](../LICENSE). Israeli Bank MCP and Israeli Bank Scrapers retain their MIT licenses. See [third-party notices](../THIRD_PARTY_NOTICES.md) for the original terms and credits.
