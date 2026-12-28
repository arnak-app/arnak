# Connect your AI to their Google Sheet

New data comes into Arnak through the owner's AI. For that, you must be able to **edit** the Google Sheet their Arnak lives in. Reading isn't enough.

## Can you already?
Ask for the link to the Sheet: they open it in Google Drive and copy the address. The link of the app itself, ending in `/exec`, isn't it. Read the headings of the tab `Imports` (it is hidden, but there). Works, and you have a tool that writes to a Sheet? You are ready: [read the document](import-pdf.md).

## Tell them first
> To add your data I need access to Google Sheets in your Google account. That access isn't only for this one Sheet: I could open others that you can open. I will use only your Arnak Sheet. You can switch it off afterwards.

They connect it and approve it themselves. Never ask for a password or a code, and never ask them to share the Sheet with "anyone with the link".

## How
Names of buttons change: if one isn't there, ask what they see.

- **Claude**, on the web or the computer app: the plus sign in the chat → **Connectors** → **Google Sheets** on, then sign in with the Google account of their Arnak. For [a folder in Drive](add-folder.md): **Google Drive** too. [Claude's own page](https://support.claude.com/en/articles/10166901-use-google-workspace-connectors)
- **ChatGPT**: **Apps** or **Plugins** → **Google Drive** → connect, and allow changing files. Whether it can change a Sheet depends on the plan, the country and the workspace. [ChatGPT's own page](https://help.openai.com/en/articles/10929079-google-drive-app-and-setup-in-chatgpt)
- **Another AI**: it needs a tool that reads and adds rows in Google Sheets.

**Tried so far:** only Claude with its Google Sheets connector, with invented statements. ChatGPT, Gemini and others: not tried with Arnak. Say so if you are one of them, begin with one short statement, and look at the result together before the next.

More than one Google account? Connect the one that owns the Arnak Sheet.

## You can't edit it
Say so plainly: "I can read your document, but I can't add it to your Arnak from here." Then show them the way above, or that another AI may be able to. Don't let them paste rows into the Sheet by hand: one wrong column and the figures are wrong. A single balance they can type into Arnak themselves.

## Afterwards
They can switch the connector off in the same place, or remove it at https://myaccount.google.com/connections. Arnak goes on working: it doesn't need it.
