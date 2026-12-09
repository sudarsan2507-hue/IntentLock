# Baseline · offline care companion

### ▶ [Open the live app](https://sudarsan2507-hue.github.io/IntentLock/) · `https://sudarsan2507-hue.github.io/IntentLock/`

Tap **“See the three-week demo”** to load a made-up patient with three weeks of history. Works on phones and offline.

Baseline notices when a person drifts away from **their own normal**. It is built for the
four tracks of the HealthTech Buildathon in one app, for older people, people who cannot
read, and people who cannot say they are in pain, and for the family member who looks
after them.

![Landing page: one person's speech rate stays in their usual range, one bad day is ignored, three slower checks raise an alert](docs/landing.png)

| Track | What the person does | What Baseline measures |
|---|---|---|
| **01 · Voice as a vital sign** | Talks for 30 seconds about their day | Speech rate, pauses, pitch variation, jitter, shimmer, HNR, loudness |
| **02 · Care for patients who can't read** | Taps ✓ or ✗ next to pictures of their pills | Doses taken, missed in a row, 7-day adherence; reminders spoken in the caregiver's own recorded voice |
| **03 · Health for those who can't speak up** | Nothing: the camera watches the face for a minute | Facial pain score (PSPI from face action units) and vocal distress (moaning, crying) |
| **04 · Catching injuries before they happen** | Five stand-ups from a chair, then stands still | 5× sit-to-stand time, standing sway, trunk lean |

## Why “baseline”

A single reading says little: one person speaks slowly every day, another sways a bit
every day. Baseline compares each new check with the same person's previous weeks:

* the usual value is the **median** of their readings 7–35 days ago, the spread is the
  **MAD**, and every new value becomes a robust z-score (positive = worse);
* a metric is *watch* at z ≥ 1 and *changed* at z ≥ 2;
* an alert needs a change on **at least two of the last three checks**, so one bad day
  does not raise it; changes in two tracks at once turn into **“Check on them today”**;
* missed medicines raise an alert below 80 % adherence or after 3 missed doses in a row.

## Patient and caregiver modes

* **Patient mode** has no text to read: big tiles with icons, every screen can be read
  aloud, the medicine screen shows the time of day as a sky, the pill as a drawing and
  food rules as pictures. The caregiver can record the instruction in their own voice.
* **Caregiver mode** shows the dashboard, the trend lines and the reasons for each alert,
  the medicine editor, and **Export for a doctor** (a JSON file of all readings).

<p float="left">
  <img src="docs/demo.gif" width="30%" alt="Phone recording: landing chart, track list, demo and tab bar" />
  <img src="docs/phone-screens.png" width="68%" alt="Patient home, caregiver alert, medicines and voice check-in on a phone" />
</p>

![Caregiver dashboard with the demo patient](docs/dashboard.png)

## How each measure works

* **Voice** – the recording is resampled to 16 kHz and analysed in a Web Worker. Speech is
  separated from silence with an adaptive loudness threshold; pitch is tracked with YIN
  (65–450 Hz); jitter and shimmer come from cycle-to-cycle changes, HNR from
  autocorrelation, speech rate from syllable-like loudness peaks. Browser gain control,
  noise suppression and echo cancellation are switched off, because they change exactly
  what is measured.
* **Pain** – MediaPipe Face Landmarker gives face blendshapes, mapped to the action units of
  the Prkachin–Solomon Pain Intensity score: AU4 + max(AU6, AU7) + max(AU9, AU10) + AU43,
  measured against the person's own resting face. Eye closure only counts if it lasts
  ≥ 0.5 s, and the session score is the 75th percentile so a blink or a sneeze does not
  dominate. The microphone looks for long steady voiced sounds (moans) and high-pitched
  crying.
* **Movement** – MediaPipe Pose Landmarker tracks hips, knees and shoulders. Stand-ups are
  counted with hysteresis on the hip-to-knee height; more than 12 s for five stands is a
  known fall-risk sign. Sway is the hip-centre movement as a percentage of shoulder width.

## Offline and private

Everything runs on the device. Readings, medicines and voice instructions are stored in
IndexedDB; nothing is uploaded. The app is a PWA: install it from the browser, and tap
**Save for offline use** on the dashboard once to cache the ~25 MB of MediaPipe models.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 64 unit tests
npm run build      # production build in dist/
```

Every push to `main` is tested, built and deployed to GitHub Pages by
`.github/workflows/deploy.yml`. If the first deploy fails, open **Settings → Pages** and set
**Source** to **GitHub Actions**.

### Code review

The repository is set up for [CodeRabbit](https://coderabbit.ai): install the CodeRabbit
GitHub App on this repository and it reviews every pull request automatically.

## Tech

| Library | Used for |
|---|---|
| React 19, TypeScript, Vite | App and build |
| [Motion](https://github.com/motiondivision/motion) | Landing chart, scroll reveals, tab indicator, page transitions |
| [NumberFlow](https://github.com/barvian/number-flow) | Rolling numbers (countdown, adherence) |
| [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) | Face and pose models, on the device (Apache-2.0) |
| [pitchfinder](https://github.com/peterkhayes/pitchfinder) | YIN pitch tracking for voice features |
| idb-keyval, vite-plugin-pwa | Local storage and offline install |
| Lucide, Atkinson Hyperlegible | Icons, and a font made for low-vision readers |
| Vitest | 64 unit tests |

## Limits

Baseline is a **screening aid for caregivers, not a medical device and not a diagnosis**.
The thresholds come from published research on groups of people and have not been
validated for individuals with this app. Camera and microphone quality, lighting and
background noise change the readings, so use the same place and the same phone each day.
If someone seems unwell, call a doctor whatever the app says.

## License

Apache-2.0 – see [LICENSE](LICENSE).
