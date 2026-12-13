# BantayText Hackathon Submission

BantayText is a privacy-first scam-message checker that runs its text analysis on the user's device. It combines a small locally computed text classifier with explainable red-flag checks, then shows the evidence and practical next steps. No message is sent to a cloud AI service.

## The project

**Project name:** BantayText

**Short description:** Check suspicious SMS, chat, and email text for scam warning signs. BantayText analyzes pasted text locally, highlights the signals it finds, and suggests safer next steps, including when the device is offline.

**Team members:** [Add each team member's name and role]

**Public GitHub repository:** [gianncgarcia/bantaytext](https://github.com/gianncgarcia/bantaytext)

## The proof

**Demo video:** [Add the demo video URL]

**X or LinkedIn video post:** [Add the post URL, or write “N/A” if not applicable]

**What runs locally:**

- A JavaScript Multinomial Naive Bayes text classifier compares message words and adjacent word pairs with bundled synthetic scam and everyday-message examples. The model is built and used in the browser; user messages are not used to train it.
- A weighted pattern checker looks for urgency, credential and OTP requests, payment pressure, links, shortened links, impersonation cues, prize claims, and requests for personal information.
- The app combines the model and pattern scores, highlights matching text, and generates safety guidance in the browser.
- Screenshot files can be pasted, dropped, or selected and are previewed locally. OCR is not implemented yet, so users must paste the screenshot's text separately for analysis.
- Scan history is stored in the browser's local storage.
- The Node.js server serves the app on the device at `127.0.0.1:4173`; it does not provide a remote backend.

**What requires internet:** Nothing in the running app calls an external service. The app and its bundled examples can be used offline once the project files and Node.js are available on the device. Sharing the demo, cloning a public repository, or opening external links requires internet access.

## Disclosures

**Models used:** A small Multinomial Naive Bayes classifier computed locally from hand-authored synthetic examples, plus deterministic pattern-matching rules. No pretrained model, hosted model, or cloud inference API is used. The score is a screening signal, not a calibrated probability or proof that a message is fraudulent.

**Technologies and frameworks:** HTML, CSS, vanilla JavaScript, and Node.js built-in HTTP server. The app has no third-party runtime dependencies or frontend framework.

**APIs and cloud services:** No external APIs or cloud services are used by the app. It uses browser features for clipboard paste, local file previews, and local storage.

**Existing code and assets:** The app source was created for this hackathon project in this workspace. The classifier examples are synthetic. No downloaded image assets or third-party source libraries are included.

**AI development tools:** OpenAI Codex was used as an AI coding assistant under the project author's direction to develop and refine the app. The coding assistant is separate from the local classifier used by BantayText at runtime.

## Why local AI benefits this product

Suspicious messages can contain private conversations, account details, and one-time codes. Sending them to a cloud service would expose sensitive text and make the scan dependent on connectivity. BantayText performs its classification on the device, so messages stay local and the core scan remains available offline. That privacy and availability directly support the product's purpose: helping someone pause and check a message without handing the message to another service.

## Details to finish before submission

- Add the team members and roles.
- Publish the project repository and add its public URL.
- Record and link the demo video.
- Add the X or LinkedIn video post URL, or mark it N/A if allowed by the organizers.
- Confirm the submission timezone with the organizers. The supplied slide lists October 10 at 10:00 AM and says there are no extensions, but does not show a timezone.
