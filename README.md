# Dogri Dadi

Short daily Dogri lessons, guided by a grandmother you don't want to disappoint.

**Play it live:** https://ghazed.github.io/dogri-dadi/

Theme: **Build something for Jammu**. The pitch is in [PITCH.md](PITCH.md).

## Run it

You need Python 3.12 or newer. There is nothing to install.

1. Double-click `start.bat`, or run `python server.py`.
2. Open http://localhost:8000.

## What the showcase does

- **Wake Dadi:** the opening. She sleeps until the audience shouts "नमस्ते दादी!" loudly enough to light 12 diyas, then she wakes up and introduces herself.
- **Lesson path:** two units and seven lessons. Each one unlocks the next.
- **Three exercises:** choose the meaning, choose the Dogri, and build the sentence. Wrong answers come back until you get them right.
- **Dadi's reactions:** she praises, scolds and worries.
- **Daily streak:** finish one lesson a day to keep the diya lit. Miss a whole day and it goes out.
- **Laddoos:** 10 per lesson, or 15 with no mistakes.
- **Saved progress:** each learner's lessons and streak are kept in `data/dadi.db`, so they survive a restart.

## Demo script (3 minutes)

Use Chrome, turn the speakers up and allow the microphone beforehand. Test the opening in the actual hall.

1. **Wake Dadi.** Press "We're ready to shout" and get everyone to call "नमस्ते दादी!" together. It takes three or four good shouts. If the microphone fails, tap the link below it.
2. **Start.** Enter a judge's name and open "Say hello".
3. **Get one wrong on purpose.** Dadi scolds, and the question comes back later.
4. **Finish the lesson.** The diya lights and the streak becomes 1.
5. **Press "Demo: skip to the next day".** The diya goes dark and Dadi looks worried. Finish another lesson and the streak becomes 2.
6. **Skip two days without a lesson.** The streak drops to 0, but the best streak is kept.

To replay the opening, press "Demo: play Dadi's opening" on the home page. The microphone only measures loudness, so any loud noise lights the diyas. Nothing is recorded.

Tell the judges that the skip button is only for the demo. It moves the date for that learner, not the computer's clock.

## Voice

All 20 lesson phrases have a clip of Dadi's voice (ElevenLabs v4, voice "Manreet", set to Dogri). The app never reads Dogri with a Hindi voice. It plays, in this order:

1. an elder's recording of the phrase
2. Dadi's recorded clip, saved as `voice/<phrase id>.mp3`

Her praise and scolding are `voice/praise-1.mp3` to `-3` and `voice/scold-1.mp3` to `-3`. Her introduction is `voice/intro.mp3`, and its caption times are at the top of `static/opening.js`. Phrase ids are in `content/phrases.json`. A "Listen" button appears once a phrase has a recording. To add more, record several phrases with a long pause between them and cut them with `tools/split_voice.py`.

## Put it online

`python tools/build_web.py` makes a `web/` folder with the same app and no server. Each visitor's streak stays in their own browser. It holds only the lessons, drawings and Dadi's clips: no learners, elders' recordings or keys.

- **Claude link:** https://claude.ai/artifact/PR4T44Z2SL6q45ooLEkoFA. It is private until its owner shares it. The microphone is off there, so visitors tap to wake Dadi.
- **GitHub Pages:** https://ghazed.github.io/dogri-dadi/. The `index.html`, `app.js`, `api.js`, `opening.js`, `style.css`, `content.json` and `icon.svg` in the root of this repository are that build. They share the `voice/` and `avatar/` folders.
- **Any static host with HTTPS** (Netlify, Firebase Hosting, GitHub Pages): upload the contents of `web/`. The microphone should work there, including on phones.

Run the build again after changing the app, then upload the new files.

## Files

| File | Purpose |
|---|---|
| `server.py` | Web server, progress and streaks |
| `content/course.json` | Units and lessons |
| `content/phrases.json` | Dogri phrases with their sources |
| `static/` | The screens |
| `avatar/` | Dadi's five poses |
| `tests/` | Run with `python -m unittest discover tests` |

The first prototype, with chat, stories and elders' recordings, is still at http://localhost:8000/explore.html. It isn't linked from the app, and it can still use the browser's Hindi voice.

## Known limits

- **A Dogri speaker still needs to check the phrases.** They come from Wikivoyage, Wikipedia and Wiktionary, which sometimes disagree. The clips need the same check for pronunciation. Dadi's introduction, praise and scolding were written for this app, and the team confirmed them as correct Dogri on 27 December 2026.
- The laptop version has no passwords. Anyone using it can pick any learner.
- Gemini isn't used in the lessons. Google's Live Duplex 1 test in `tools/` needs a key in `.env` and hasn't been run.
