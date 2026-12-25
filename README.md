<div align="center">

<img src="favicon.svg" width="96" alt="">

# FlashForge

**Design flashcards, study them at the right time, and print them.**

<img alt="Runs in: your browser" src="https://img.shields.io/badge/Runs_in-your_browser-ffb000?style=flat-square"> <img alt="Account: not needed" src="https://img.shields.io/badge/Account-not_needed-0b6e59?style=flat-square"> <img alt="Languages: English and Bangla" src="https://img.shields.io/badge/Languages-English_and_Bangla-14161a?style=flat-square"> <img alt="Schedule: SM-2" src="https://img.shields.io/badge/Schedule-SM--2-2456d6?style=flat-square">

### [Open the app](https://saifkhancse.github.io/flashforge/)

<a href="https://saifkhancse.github.io/flashforge/"><img src="docs/home.png" alt="The FlashForge home page with a fan of cards and three sample decks" width="900"></a>

</div>

There are no accounts and no server. Your cards stay in your browser.

## What you can do

<table>
<tr>
<td width="50%" valign="top"><img src="docs/design.png" alt="The card designer with eight looks and a green Bangla card"><br><b>Design</b><br>Start from eight looks, then move, resize and restyle anything on the card.</td>
<td width="50%" valign="top"><img src="docs/study.png" alt="A studied card with the buttons Again, Hard, Good and Easy"><br><b>Study</b><br>Rate each card, and it comes back just before you are likely to forget it.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/print.png" alt="The print page with sheets of card fronts and backs"><br><b>Print</b><br>Fronts and backs line up for two-sided printing, with cutting marks.</td>
<td width="50%" valign="top"><br><b>And also</b><ul><li>Picture, definition and fill-in-the-blank cards</li><li>Your streak, and which cards need work</li><li>Import and export as CSV or Anki text</li><li>A full backup file</li><li>Three starter decks to try</li><li>Keyboard keys for fast study</li></ul></td>
</tr>
</table>

## How the schedule works

1. Look at the front and try to answer.
2. Turn the card.
3. Say how it went:

| Button | What happens |
|:---|:---|
| **Again** | You see the card once more in the same session |
| **Hard**, **Good** or **Easy** | The card comes back on a later day, and the wait grows as you know it better |

FlashForge uses SM-2, a well-known spaced repetition method. The browser version was checked against the project's original Python version over 22,443 review steps, and every result was the same.

## Run it on your computer

There is nothing to install or build. The app does need a small web server, because browsers block parts of it when the file is opened directly.

```bash
git clone https://github.com/saifkhancse/flashforge.git
cd flashforge
python -m http.server 8000
```

Then open http://localhost:8000.

<details>
<summary><b>Put your own copy online</b></summary>

Upload the whole folder as it is. There is no build command and no server code.

- **GitHub Pages:** Settings, Pages, Deploy from a branch, then the root folder.
- **Netlify:** drag the folder onto the deploy page, or connect the repository and leave the build command empty.
- **Cloudflare Pages:** connect the repository with no build command and `/` as the output folder.

</details>

## Your data

Cards and progress are saved in this browser on this device. Clearing the browser's data deletes them, and they do not move to other devices on their own. Save a backup file from the app if your cards matter to you.

## Limits

- It cannot open Anki `.apkg` files. Export the deck from Anki as text first.
- Decks cannot be shared online. Send the exported file instead.
- Long text is made smaller to fit its box, so keep small printed cards short.

## Inside the project

Plain HTML, CSS and JavaScript, with no outside code libraries.

| File | What it does |
|:---|:---|
| `engine.js` | Schedule, streaks, file reading, fill-in-the-blank text |
| `designs.js` | The card looks and the starter decks |
| `app.js` | The pages |

Built by [Saif Khan](https://github.com/saifkhancse). Font licences are in [THIRD_PARTY.md](THIRD_PARTY.md).
