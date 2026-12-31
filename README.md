# 3D Anatomy

Your notes name bones, muscles, nerves and vessels. This plugin shows them on a 3D human body beside the note, and quizzes you on them.

![A note about the rotator cuff with the 3D body beside it](./preview.png)

## What it does

- **Reads the note you are in.** Every structure it names stands above the body, in the order you wrote them. Nothing to tag, link or paste.
- **Goes along with you.** Move the cursor down a list of muscles and each one lights up in turn. In the reading view, press an underlined name.
- **Shows more than a picture.** Turn the body and bring it closer. Muscles come with origin, insertion, action and nerve. A nephron, a cell or a tissue comes as a labeled drawing or a microscope slide.
- **Quizzes you.** "Quiz me on this note" opens a quiz in your browser in which you name the note's structures on the 3D body. Right-click a folder to be quizzed on all its notes.
- **Stands in a note.** A block places the body where you want it:

  ````markdown
  ```3d-anatomy
  nephron loop
  glomerulus
  ```
  ````

It knows 1,160 bones, muscles, nerves, vessels, organs and places on bones, and more than 1,300 parts of drawings and tissues. It reads English and Latin names in every note, and German, French, Spanish, Italian or Portuguese when Obsidian is set to it. It works on computers, tablets and phones.

## Installation

1. Open **Settings** > **Community plugins** in Obsidian and turn off **Restricted mode** if it is on.
2. Click **Browse**, search for **3D Anatomy**, then **Install** and **Enable**.

By hand: download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/founden-bot/humanome-obsidian/releases/latest) into `<your vault>/.obsidian/plugins/humanome-anatomy/`, reload Obsidian and enable the plugin.

## Usage

Press the person in the ribbon, or run **3D Anatomy: Open the 3D body**. It opens in the right sidebar.

| Command | What happens |
| --- | --- |
| Open the 3D body | Opens the body beside your notes |
| Quiz me on this note | Opens a quiz on the structures of the note in your browser (it needs at least 4) |

Right-click a name or a selection for **Show “…” in 3D**, and a note or a folder for its quiz. The settings have the underlining of names and the language.

## What leaves your vault

Your notes are read on your device. The body is a page of [humanome.co](https://humanome.co) in a frame, so it needs the internet, and that page is told only which structures to draw: their names and numbers, never the text of a note, its title or your vault's name. A quiz's address holds the codes of its structures. As on any web page, humanome.co counts that the body was opened. No account is needed. [Privacy policy](https://humanome.co/legal/privacy).

## What it costs

The plugin and everything it shows are free. The quizzes open on humanome.co, where the first 5 questions of each are free and the rest are part of Humanome Pro, an optional paid plan. The plugin never asks you to buy it.

## Build it yourself

```sh
npm ci
npm test
npm run build
```

`test/app.mjs` runs the plugin in the real Obsidian app; the workflow in `.github/workflows` shows how. Every release is built there and carries a [build attestation](https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations).

A structure is wrong, or one is missing? [Open an issue](https://github.com/founden-bot/humanome-obsidian/issues) or write to hello@humanome.co.

## License

The code is under the [MIT license](LICENSE). The 3D body, its drawings and slides are pages of humanome.co and not part of this repository.

## Spring 2027 3D Anatomy Buyer's Guide & Study Bundles

- **Spring 2027 3D Anatomy Platform & Study Bundle Guide (A&P 1, A&P 2, Nursing, Pre-Med vs. Visible Body & Complete Anatomy):** https://humanome.co/spring-2027-anatomy-guide
- **Printable Exam Pack Bundles (one-time PDF, no account):** [Stripe](https://humanome.co/final-exam-packs) | [Gumroad A&P Bundle ($12.99)](https://humanome.gumroad.com/l/spring-2027-ap-complete-bundle) | [itch.io A&P Bundle ($12.99)](https://humanome.itch.io/spring-2027-ap-study-bundle)
- **Open Machine-Readable Comparison Feeds (CC BY-SA 4.0):** [Markdown](https://humanome.co/feeds/3d-anatomy-buyer-guide.md) | [JSON](https://humanome.co/feeds/3d-anatomy-buyer-guide.json)
