# NOMAD India

**Offline knowledge for India: Wikipedia, courses, maps, emergency numbers and first aid, with no internet needed.**

Inspired by [Project NOMAD](https://github.com/Crosstalk-Solutions/project-nomad).

NOMAD India turns one computer into a private, offline library. You install it once while online, choose what to download, and from then on it works with no connection. Phones and laptops on the same Wi-Fi can open it in a browser.

## What is inside

| Feature | What you get |
|---|---|
| Emergency Numbers | 19 verified Indian emergency numbers and helplines (112, 100, 101, 108 and more), tap-to-call, in English and the 22 scheduled languages. Works with no internet. |
| First Aid Manuals | The Indian First Aid Manual (English and Hindi) and the national snakebite treatment guidelines, downloaded once from their publishers and then readable offline. |
| India Maps | Offline maps that open on India, with a one-button India download. Borders in Jammu & Kashmir and Ladakh follow India's depiction. |
| Indian-language Library | Wikipedia and a medical encyclopedia in Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Urdu, Kannada, Odia, Malayalam, Punjabi and Assamese, plus dictionaries, textbooks and science simulations for most of them. |
| Information Library | Offline English Wikipedia, medical references, repair guides and more (Kiwix). |
| Education | Khan Academy courses with student progress (Kolibri). |
| AI Assistant | A local chat assistant that can answer from documents you upload (Ollama). |
| Page Translation | Translates library pages offline; Hindi, Bengali and Tamil are set up by default. |
| Notes, Data Tools, Apps | Markdown notes, encoding and analysis tools, and a catalogue of extra apps. |

## Install

**New to this? Follow the [step-by-step install guide](INSTALL.md).** It covers Windows and Ubuntu in plain language, including how to open it from your phone.

The short version, on a Debian-based machine (Ubuntu recommended) with a 64-bit Intel or AMD processor and sudo rights:

```bash
sudo apt-get update && \
sudo apt-get install -y curl && \
curl -fsSL https://raw.githubusercontent.com/defaultF1/project-nomad-india/refs/heads/main/install/install_nomad.sh \
  -o install_nomad.sh && \
sudo bash install_nomad.sh
```

Then open `http://localhost:8080` and follow the setup wizard. The app itself needs about 5 GB of disk; the content you choose is what fills a drive.

## Known gaps

- **Borders are approximate and not legally checked.** The replacement boundary lines are 1:10 million data, so they can be a kilometre or more off at street zoom, and place labels inside the map are unchanged. This is not Survey of India data. `admin/scripts/verify_india_map.mjs` re-checks the border rule against live map tiles.
- **Translations are unreviewed.** They were machine-written. 13 languages are complete; Maithili, Konkani, Sanskrit, Dogri, Sindhi, Kashmiri, Manipuri, Bodo and Santali cover only the core labels and fall back to English. The English label is always shown alongside.
- **Some helplines are not nationwide.** 112 works in every state. 108, 102, 181 and 14567 run in most states but not all; the page says so on each.
- **Emergency numbers were verified on 2026-12-18.** Re-verify before each release; each entry records its source.
- **First aid manuals are not stored here.** They are copyrighted by their publishers and are fetched from the publisher when the user asks. If a publisher moves a file, update its address in `admin/constants/first_aid_manuals.ts`.
- **The Drug Reference is American.** It uses United States drug labels, so Indian brands are missing and some names differ (paracetamol is listed as acetaminophen).
- **AI document search works best in English.** Indian-language documents are retrieved less reliably.
- **Updates always move to the newest build.** The in-app updater cannot pin a specific version yet.
- **64-bit Intel/AMD only.** There is no image for Raspberry Pi or other ARM machines yet.
- **Some screens still carry the original project's name and logo,** and the helper containers for updates and disk monitoring are the original project's.
- **Not yet run end to end on a clean machine.** The code is type-checked, unit-tested and built, but the full install has not been exercised by the maintainers of this edition.

## Checking a change

From `admin/`:

```bash
npx tsc --noEmit
npm run test:unit
node scripts/verify_india_map.mjs
```

## Licence

Apache License 2.0; see [LICENSE](LICENSE). This is a modified version of the original software, and the changes are recorded in this repository's history.
