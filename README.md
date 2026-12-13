# BantayText

BantayText is an offline-first scam message checker prototype. It analyzes pasted message text locally with a bundled Multinomial Naive Bayes text classifier trained on synthetic scam and everyday-message examples, then combines that model score with transparent scam-pattern checks. It explains the signals it found and suggests safer next steps. Screenshot files can be previewed locally; the current dependency-free prototype asks the user to paste the screenshot text because it does not include an OCR model.

## Run it

```text
npm start
```

Then open [http://127.0.0.1:4173](http://127.0.0.1:4173).

The app has no package installation step and no cloud API dependency. Its lightweight classifier is a hackathon prototype, not a calibrated fraud probability or a substitute for verifying requests through official channels. User messages are not used to train the bundled model.
