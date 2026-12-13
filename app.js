(() => {
  "use strict";

  const STORAGE_KEY = "bantaytext-history-v1";
  const MAX_HISTORY = 20;
  const MAX_FILE_SIZE = 8 * 1024 * 1024;
  const SUPPORTED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

  const samples = {
    bank: "SECURITY ALERT: Your bank account will be suspended today. Verify your account immediately at https://bit.ly/secure-bdo-login and reply with your OTP to avoid closure.",
    delivery: "Parcel Delivery: We could not deliver your package because of an unpaid PHP 45 customs fee. Confirm your address and pay now at https://fast-delivery-support.com/claim.",
    job: "Congratulations! You have been selected for a work-from-home position paying PHP 8,000/week. Send a small registration fee and your valid ID to reserve your slot today."
  };

  // Small, bundled training set for an in-browser Multinomial Naive Bayes model.
  // It contains synthetic examples only; user messages are never used for training.
  const trainingExamples = [
    ["scam", "Your account is suspended today. Verify your login now at this link and send your OTP."],
    ["scam", "Congratulations you won a cash prize. Pay a small processing fee to claim it today."],
    ["scam", "We could not deliver your parcel. Pay the customs fee now to release your package."],
    ["scam", "Work from home and earn PHP 8000 per day. Send a registration deposit to reserve your slot."],
    ["scam", "Your bank card is locked. Click this link immediately and confirm your PIN."],
    ["scam", "A warrant has been issued. Pay this fine today or you will be arrested."],
    ["scam", "Your GCash account will be blocked. Reply with the verification code to restore access."],
    ["scam", "Final warning: your subscription expires now. Update your payment details at this link."],
    ["scam", "You have been selected for a government cash grant. Send your ID and account number to claim."],
    ["scam", "Your package is on hold. Pay PHP 45 redelivery fee using this shortened link."],
    ["scam", "Hello maam, this is bank security. Tell me the OTP we sent so I can stop the transfer."],
    ["scam", "Investment opportunity guaranteed returns. Transfer funds now before the offer closes."],
    ["scam", "Your payroll is ready. Submit your password and card number to receive your salary."],
    ["scam", "I am your relative. I lost my phone please send money urgently to this new number."],
    ["scam", "Claim your free phone. Just pay shipping and enter your card details on this page."],
    ["scam", "Your Maya wallet is under review. Verify your account immediately using this link."],
    ["scam", "We detected suspicious activity. Reply with your password and one time code to secure your account."],
    ["scam", "Congratulations you are the lucky winner. Send your valid ID and processing fee today."],
    ["scam", "Your loan was approved. Pay the release fee first and send your bank details."],
    ["scam", "Ma'am may parcel ka. Click this link and pay the fee ngayon para ma-deliver."],
    ["scam", "Na-block ang account mo. I-send ang OTP mo ngayon para maibalik ang access."],
    ["scam", "May trabaho ka na agad. Magbayad ng registration fee para ma-reserve ang slot."],
    ["scam", "Nanalo ka ng cash prize. I-click ang link at ibigay ang account number para ma-claim."],
    ["scam", "Urgent po, send money now dahil naaksidente ang anak mo. Bagong number ito."],
    ["scam", "Your delivery failed, pay customs here bit.ly parcel release today."],
    ["scam", "Account alert: unusual login. Confirm your password and OTP at secure login page."],
    ["scam", "Limited time offer, invest now and double your money with guaranteed profit."],
    ["scam", "Pay the activation fee to receive your free gift and cash reward."],
    ["scam", "Your government benefit is waiting. Submit your birthday, ID, and bank account."],
    ["scam", "Support team here. We need your PIN to cancel the transfer. Act immediately."],
    ["safe", "Hi, are we still meeting for lunch at the usual place tomorrow?"],
    ["safe", "Your appointment at the clinic is scheduled for Monday at 10 AM. Call the clinic if you need to reschedule."],
    ["safe", "The package was delivered to your front desk. No action is needed."],
    ["safe", "Thanks for sending the notes. I will review them before our class."],
    ["safe", "Your monthly statement is available in the official banking app. We will never ask for your OTP."],
    ["safe", "Reminder: your bill is due next week. You can check the amount in the official app."],
    ["safe", "The team meeting moved to 3 PM. Please reply if that time does not work."],
    ["safe", "I am outside the gate. Let me know when you are ready."],
    ["safe", "Your order has shipped. Track it in the store app you used to place the order."],
    ["safe", "Class is cancelled today because of the weather. Please check the school announcement."],
    ["safe", "Please bring your ID to the office tomorrow for the scheduled appointment."],
    ["safe", "Your payment was received. Thank you for your purchase."],
    ["safe", "Hi, I sent the document to your work email. Let me know if you cannot open it."],
    ["safe", "Dinner at home tonight? I can pick up vegetables on the way."],
    ["safe", "Your password was changed successfully. If this was not you, open the official app directly."],
    ["safe", "The parcel will arrive tomorrow. No payment is due according to your order details."],
    ["safe", "Salamat sa update. Kita tayo bukas pagkatapos ng klase."],
    ["safe", "Nasa bahay na ako. Tawagan mo ako kapag malapit ka na."],
    ["safe", "Paalala lang, meeting natin sa barangay hall bukas ng alas nuwebe."],
    ["safe", "Nabayaran na ang kuryente. Nasa official app ang resibo."],
    ["safe", "Your one-time code is 482913. Never share this code with anyone, including support."],
    ["safe", "Your delivery is scheduled for Friday. Contact the courier through the official app for changes."],
    ["safe", "Thank you for applying. We will contact shortlisted candidates through our company email."],
    ["safe", "The school fee is posted on the parent portal. Please sign in using your saved bookmark."],
    ["safe", "I will transfer my share for groceries after work. Please send me the receipt."],
    ["safe", "Your request has been received. A representative will respond during business hours."],
    ["safe", "Please do not click links in unexpected messages. Open the official website yourself."],
    ["safe", "The bank will never ask you to share your PIN or OTP over text or phone."],
    ["safe", "Congrats on your promotion! Let's celebrate this weekend."],
    ["safe", "The courier could not reach you. Check the delivery status in the official shopping app."]
  ];

  const stopWords = new Set(["a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "i", "in", "is", "it", "me", "my", "of", "on", "or", "our", "the", "this", "to", "we", "you", "your", "ang", "ako", "at", "sa", "ng", "mga", "na", "po"]);

  function tokenizeModelText(text) {
    const words = String(text).toLowerCase().match(/[a-z0-9]+/g) || [];
    const tokens = words.filter((word) => word.length > 1 && !stopWords.has(word));
    const features = [...tokens.map((word) => `w:${word}`)];
    for (let index = 0; index < tokens.length - 1; index += 1) {
      features.push(`b:${tokens[index]}_${tokens[index + 1]}`);
    }
    return features;
  }

  function trainLocalTextModel(examples) {
    const classes = {
      scam: { documents: 0, terms: new Map(), totalTerms: 0 },
      safe: { documents: 0, terms: new Map(), totalTerms: 0 }
    };
    const vocabulary = new Set();
    examples.forEach(([label, text]) => {
      const bucket = classes[label];
      if (!bucket) return;
      bucket.documents += 1;
      tokenizeModelText(text).forEach((feature) => {
        vocabulary.add(feature);
        bucket.terms.set(feature, (bucket.terms.get(feature) || 0) + 1);
        bucket.totalTerms += 1;
      });
    });
    return { classes, vocabulary, totalDocuments: classes.scam.documents + classes.safe.documents };
  }

  const localTextModel = trainLocalTextModel(trainingExamples);

  function classifyLocally(text) {
    const features = tokenizeModelText(text);
    if (!features.length || !localTextModel.vocabulary.size) return 0;
    const smoothing = 0.7;
    const vocabSize = localTextModel.vocabulary.size;
    const scam = localTextModel.classes.scam;
    const safe = localTextModel.classes.safe;
    let logOdds = Math.log((scam.documents + 1) / (safe.documents + 1));
    const seen = new Set();
    features.forEach((feature) => {
      if (!localTextModel.vocabulary.has(feature) || seen.has(feature)) return;
      seen.add(feature);
      const scamProbability = ((scam.terms.get(feature) || 0) + smoothing) / (scam.totalTerms + smoothing * vocabSize);
      const safeProbability = ((safe.terms.get(feature) || 0) + smoothing) / (safe.totalTerms + smoothing * vocabSize);
      logOdds += Math.log(scamProbability / safeProbability);
    });
    // Account for correlated word features so longer messages do not become overconfident.
    const adjustedOdds = logOdds / (4.5 * Math.sqrt(Math.max(1, seen.size)));
    const probability = 1 / (1 + Math.exp(-Math.max(-8, Math.min(8, adjustedOdds))));
    return Math.round(Math.max(0, Math.min(100, ((probability - 0.35) / 0.65) * 100)));
  }

  const state = {
    activeView: "scan",
    attachmentUrl: "",
    attachmentName: "",
    result: null,
    history: loadHistory()
  };

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  const els = {
    sidebar: $("#sidebar"),
    mobileMenu: $("#mobileMenu"),
    messageInput: $("#messageInput"),
    charCount: $("#charCount"),
    inputState: $("#inputState"),
    attachmentInput: $("#attachmentInput"),
    attachmentPreview: $("#attachmentPreview"),
    attachmentImage: $("#attachmentImage"),
    attachmentName: $("#attachmentName"),
    attachmentMeta: $("#attachmentMeta"),
    removeAttachment: $("#removeAttachment"),
    dropzone: $("#dropzone"),
    analyzeButton: $("#analyzeButton"),
    clearButton: $("#clearButton"),
    clearAllButton: $("#clearAllButton"),
    formMessage: $("#formMessage"),
    firstLook: $("#firstLook"),
    resultPanel: $("#resultPanel"),
    historyCount: $("#historyCount"),
    historySummary: $("#historySummary"),
    historyList: $("#historyList"),
    clearHistoryButton: $("#clearHistoryButton"),
    breadcrumbCurrent: $("#breadcrumbCurrent"),
    toast: $("#toast")
  };

  const escapeHtml = (value) => String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

  function loadHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved.slice(0, MAX_HISTORY) : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.history.slice(0, MAX_HISTORY)));
    } catch {
      showToast("This browser blocked local history, but your scan still works.");
    }
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => els.toast.classList.remove("show"), 3300);
  }

  function setFormMessage(message, type = "") {
    els.formMessage.textContent = message;
    els.formMessage.className = `form-message${type ? ` ${type}` : ""}`;
  }

  function updateCount() {
    const length = els.messageInput.value.length;
    els.charCount.textContent = `${length.toLocaleString()} / 5,000`;
    els.inputState.textContent = length ? "Ready to analyze" : "Ready when you are";
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function setAttachment(file) {
    if (!file) return;
    if (!SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      setFormMessage("That file is not an image. Choose a PNG, JPG, WEBP, or GIF screenshot.");
      showToast("Please choose an image file.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setFormMessage("That image is larger than 8 MB. Choose a smaller screenshot.");
      showToast("Screenshot is too large.");
      return;
    }

    removeAttachment(false);
    try {
      state.attachmentUrl = URL.createObjectURL(file);
      state.attachmentName = file.name;
      els.attachmentImage.src = state.attachmentUrl;
      els.attachmentName.textContent = file.name;
      els.attachmentMeta.textContent = `${formatBytes(file.size)} · image preview ready`;
      els.attachmentPreview.hidden = false;
      els.dropzone.hidden = true;
      setFormMessage("Screenshot attached. Paste the visible message above so the offline engine can analyze its text.", "success");
    } catch {
      setFormMessage("The screenshot could not be previewed. You can still paste its text manually.");
    }
  }

  function removeAttachment(showMessage = true) {
    if (state.attachmentUrl) URL.revokeObjectURL(state.attachmentUrl);
    state.attachmentUrl = "";
    state.attachmentName = "";
    els.attachmentInput.value = "";
    els.attachmentImage.removeAttribute("src");
    els.attachmentPreview.hidden = true;
    els.dropzone.hidden = false;
    if (showMessage) setFormMessage("");
  }

  function resetScan() {
    els.messageInput.value = "";
    updateCount();
    removeAttachment(false);
    state.result = null;
    els.resultPanel.hidden = true;
    els.resultPanel.innerHTML = "";
    els.firstLook.hidden = false;
    setFormMessage("");
    els.messageInput.focus();
  }

  function collectSignals(text) {
    const lower = text.toLowerCase();
    const signals = [];
    const add = (key, label, detail, severity, patterns, weight) => {
      const matches = [];
      patterns.forEach((pattern) => {
        const regex = new RegExp(pattern.source, "gi");
        let match;
        while ((match = regex.exec(text)) !== null) {
          matches.push({ start: match.index, end: match.index + match[0].length, value: match[0] });
          if (match[0].length === 0) regex.lastIndex += 1;
        }
      });
      if (matches.length) signals.push({ key, label, detail, severity, matches, weight });
    };

    add("urgency", "Creates pressure", "Urgent deadlines and threats are designed to make you act before you verify.", "high", [/\b(?:urgent|immediately|today|now|within\s+\d+\s*(?:hour|minute)s?|last\s+warning|suspended?|closure|expires?)\b/gi], 18);
    add("credentials", "Asks for sensitive access", "Legitimate support teams should not ask for your password, PIN, or one-time code in a message.", "high", [/\b(?:otp|one[- ]time\s+(?:password|code)|password|passcode|pin|verification\s+code|login\s+details?)\b/gi], 30);
    add("payment", "Requests money", "Unexpected fees, deposits, or transfers are a common way to turn a message into a loss.", "high", [/\b(?:pay|payment|fee|deposit|transfer|send\s+(?:money|cash)|customs|registration\s+fee|processing\s+fee|wallet)\b/gi], 22);
    add("link", "Contains a link", "Links can lead to fake login pages. Check the domain through an official app or saved bookmark.", "moderate", [/(?:https?:\/\/|www\.)[^\s]+/gi], 14);
    add("short-link", "Uses a shortened link", "Short links hide the destination, so they are harder to verify safely.", "high", [/\b(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly)\b/gi], 15);
    add("impersonation", "Uses a trusted identity", "Scammers often borrow the name of a bank, courier, government office, or support team.", "moderate", [/\b(?:bank|bdo|gcash|maya|lazada|shopee|j&t|jnt|lbc|government|bir|philhealth|support|security\s+team|delivery)\b/gi], 8);
    add("prize", "Promises an easy reward", "Unexpected prizes, cash, or high pay often hide a request for money or personal data.", "moderate", [/\b(?:congratulations?|selected|winner|prize|reward|cash\s+grant|work[- ]from[- ]home|php\s*[\d,]+\s*\/?\s*(?:week|day|month))\b/gi], 16);
    add("call-to-action", "Pushes you to click or reply", "A strong call to action becomes risky when it is paired with urgency, a link, or a sensitive request.", "moderate", [/\b(?:click|tap|reply|confirm|verify|claim|open|follow|submit|reserve)\b/gi], 8);
    add("personal-data", "Requests personal information", "Be careful when an unexpected message asks for an ID, address, birthday, or account number.", "high", [/\b(?:valid\s+id|government\s+id|account\s+number|birthday|date\s+of\s+birth|home\s+address|card\s+number|personal\s+information)\b/gi], 18);

    const hasLink = signals.some((signal) => signal.key === "link");
    const hasTrustedBrand = signals.some((signal) => signal.key === "impersonation");
    const hasSecureLanguage = /\b(?:never\s+share|do\s+not\s+share|don't\s+share|official\s+app|verify\s+independently)\b/i.test(lower);
    let patternScore = signals.reduce((total, signal) => total + signal.weight, 0);
    if (hasLink && hasTrustedBrand) patternScore += 10;
    if (hasSecureLanguage) patternScore -= 18;
    if (/[!]{2,}|\b[A-Z]{5,}\b/.test(text)) patternScore += 5;
    patternScore = Math.max(4, Math.min(98, patternScore));
    const modelScore = classifyLocally(text);
    const score = Math.max(4, Math.min(98, Math.round(patternScore * 0.62 + modelScore * 0.38)));

    let level = "low";
    if (score >= 52) level = "high";
    else if (score >= 25) level = "caution";

    if (!signals.length) {
      signals.push({
        key: "clean",
        label: "No obvious scam signals found",
        detail: "This message does not match the main patterns in the local safety library. Still verify unexpected requests through official channels.",
        severity: "low",
        matches: [],
        weight: 0
      });
    }

    return { score, patternScore, modelScore, level, signals, hasLink, hasSecureLanguage };
  }

  function buildRecommendation(analysis) {
    const keys = new Set(analysis.signals.map((signal) => signal.key));
    const actions = [];
    if (keys.has("credentials")) actions.push("Never share an OTP, password, PIN, or verification code in reply to a message.");
    if (keys.has("link") || keys.has("short-link")) actions.push("Do not open the link. Open the official app or type the organization’s website yourself.");
    if (keys.has("payment")) actions.push("Do not pay a release fee or send money until you verify the request independently.");
    if (keys.has("personal-data")) actions.push("Keep your ID and personal details private until you confirm who is asking.");
    if (!actions.length) actions.push("Pause before responding and verify unexpected requests using a trusted official channel.");
    if (analysis.level === "low") actions[0] = "No obvious scam pattern was detected. Still verify anything unexpected before acting.";
    return actions.slice(0, 3);
  }

  function makeHighlightedText(text, signals) {
    const ranges = signals.flatMap((signal) => signal.matches || []).sort((a, b) => a.start - b.start || b.end - a.end);
    const merged = [];
    ranges.forEach((range) => {
      const last = merged.at(-1);
      if (!last || range.start > last.end) merged.push({ ...range });
      else last.end = Math.max(last.end, range.end);
    });
    if (!merged.length) return escapeHtml(text);
    let cursor = 0;
    let html = "";
    merged.forEach((range) => {
      html += escapeHtml(text.slice(cursor, range.start));
      html += `<mark>${escapeHtml(text.slice(range.start, range.end))}</mark>`;
      cursor = range.end;
    });
    return html + escapeHtml(text.slice(cursor));
  }

  function riskCopy(level) {
    if (level === "high") return { label: "High risk", title: "Pause. This looks risky.", description: "Several patterns in this message commonly appear in scams. Verify through a channel you already trust before doing anything.", confidence: "Strong signal match" };
    if (level === "caution") return { label: "Needs caution", title: "Take a closer look.", description: "This message has a few signals worth checking. Slow down and verify the sender before you respond.", confidence: "Moderate signal match" };
    return { label: "Likely okay", title: "No obvious red flags.", description: "The local safety library did not find a strong scam pattern. Keep your usual caution with unexpected messages.", confidence: "Low signal match" };
  }

  function analyze(text) {
    const cleanText = text.trim();
    const analysis = collectSignals(cleanText);
    return {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      text: cleanText,
      createdAt: new Date().toISOString(),
      ...analysis,
      actions: buildRecommendation(analysis)
    };
  }

  function renderResult(result) {
    const copy = riskCopy(result.level);
    const scoreDegrees = `${Math.max(4, result.score) * 3.6}deg`;
    const evidence = result.signals.slice(0, 5).map((signal) => `
      <div class="evidence-item ${signal.severity}">
        <div class="evidence-icon">${signal.severity === "low" ? "✓" : "!"}</div>
        <div><strong>${escapeHtml(signal.label)}</strong><p>${escapeHtml(signal.detail)}</p></div>
      </div>`).join("");
    const actions = result.actions.map((action) => `<li>${escapeHtml(action)}</li>`).join("");

    els.resultPanel.innerHTML = `
      <div class="result-shell">
        <div class="result-summary">
          <div class="panel-label">02 / LOCAL RESULT</div>
          <div class="risk-row">
            <div class="risk-score" style="--score: ${scoreDegrees}"><strong>${result.score}</strong><small>/100</small></div>
            <div><div class="risk-label">${copy.label}</div><div class="risk-confidence">Text model ${result.modelScore}/100<br />Screening score, not a probability</div></div>
          </div>
          <h2>${copy.title}</h2>
          <p>${copy.description}</p>
          <div class="analysis-stamp">✓ Analyzed on this device<br />No message uploaded</div>
        </div>
        <div class="result-details">
          <div class="result-detail-header"><h3>What we noticed</h3><span class="local-badge"><i></i> Local model</span></div>
          <p class="score-method">Combined score: 62% pattern signals + 38% local text model. Scores are guidance, not proof.</p>
          <div class="evidence-list">${evidence}</div>
          <div class="message-evidence"><div class="message-evidence-label">Message evidence</div><blockquote>${makeHighlightedText(result.text, result.signals)}</blockquote></div>
          <div class="action-box"><h4>Safer next steps</h4><ul class="action-list">${actions}</ul></div>
          <div class="result-actions"><button type="button" data-result-action="new">New scan</button><button type="button" data-result-action="copy">Copy summary</button></div>
        </div>
      </div>`;
    els.firstLook.hidden = true;
    els.resultPanel.hidden = false;
  }

  function runAnalysis() {
    const text = els.messageInput.value.trim();
    if (text.length < 8) {
      setFormMessage("Paste a longer message so BantayText has enough context to check.");
      els.messageInput.focus();
      showToast("Add the message text first.");
      return;
    }
    els.analyzeButton.disabled = true;
    els.analyzeButton.querySelector("span:first-child").textContent = "Checking locally…";
    setFormMessage("Looking for patterns on this device…", "success");
    window.setTimeout(() => {
      try {
        state.result = analyze(text);
        renderResult(state.result);
        state.history = [state.result, ...state.history.filter((item) => item.text !== state.result.text)].slice(0, MAX_HISTORY);
        saveHistory();
        renderHistory();
        setFormMessage("Scan complete. Your message stayed on this device.", "success");
        showToast(state.result.level === "high" ? "High-risk signals found." : "Local scan complete.");
      } catch {
        setFormMessage("The local scan hit an unexpected problem. Try clearing the message and scanning again.");
      } finally {
        els.analyzeButton.disabled = false;
        els.analyzeButton.querySelector("span:first-child").textContent = "Analyze locally";
      }
    }, 260);
  }

  function renderHistory() {
    const count = state.history.length;
    els.historyCount.textContent = count;
    els.historySummary.textContent = `${count} saved scan${count === 1 ? "" : "s"}`;
    if (!count) {
      els.historyList.innerHTML = `<div class="empty-history"><strong>Your scan history is empty.</strong><p>Completed scans will appear here and stay in this browser.</p></div>`;
      return;
    }
    els.historyList.innerHTML = state.history.map((item) => {
      const label = riskCopy(item.level).label;
      const date = new Date(item.createdAt);
      const dateText = Number.isNaN(date.getTime()) ? "Saved scan" : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
      return `<div class="history-item"><span class="history-risk ${escapeHtml(item.level)}">${escapeHtml(label)}</span><button type="button" class="history-message" data-history-id="${escapeHtml(item.id)}">${escapeHtml(item.text)}</button><span class="history-date">${escapeHtml(dateText)}</span><button type="button" data-delete-history="${escapeHtml(item.id)}" aria-label="Delete this scan">×</button></div>`;
    }).join("");
  }

  function showView(view) {
    const valid = ["scan", "history", "learn"].includes(view) ? view : "scan";
    state.activeView = valid;
    $$(`[data-view-panel]`).forEach((panel) => panel.classList.toggle("active", panel.dataset.viewPanel === valid));
    $$(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === valid));
    els.breadcrumbCurrent.textContent = valid === "scan" ? "New scan" : valid === "history" ? "Scan history" : "How it works";
    els.sidebar.classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function copySummary() {
    if (!state.result) return;
    const copy = riskCopy(state.result.level);
    const text = `BantayText result: ${copy.label} (${state.result.score}/100)\n${copy.description}\n\nSignals: ${state.result.signals.map((signal) => signal.label).join(", ")}\n\nNext steps:\n${state.result.actions.map((action) => `• ${action}`).join("\n")}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast("Summary copied to clipboard.")).catch(() => showToast("Copy was blocked by the browser."));
    } else showToast("Clipboard is unavailable in this browser.");
  }

  els.messageInput.addEventListener("input", updateCount);
  els.analyzeButton.addEventListener("click", runAnalysis);
  els.clearButton.addEventListener("click", resetScan);
  els.clearAllButton.addEventListener("click", resetScan);
  els.removeAttachment.addEventListener("click", () => removeAttachment(true));
  els.attachmentInput.addEventListener("change", (event) => setAttachment(event.target.files?.[0]));
  document.addEventListener("paste", (event) => {
    const clipboardItems = [...(event.clipboardData?.items || [])];
    const imageItem = clipboardItems.find((item) => item.kind === "file" && SUPPORTED_IMAGE_TYPES.has(item.type.toLowerCase()));
    const imageFile = imageItem?.getAsFile();
    if (!imageFile) return;

    event.preventDefault();
    setAttachment(imageFile);
    const pastedText = event.clipboardData?.getData("text/plain")?.trim();
    if (pastedText && !els.messageInput.value.trim()) {
      els.messageInput.value = pastedText.slice(0, 5000);
      updateCount();
    }
  });
  els.dropzone.addEventListener("dragover", (event) => { event.preventDefault(); els.dropzone.classList.add("dragging"); });
  els.dropzone.addEventListener("dragleave", () => els.dropzone.classList.remove("dragging"));
  els.dropzone.addEventListener("drop", (event) => { event.preventDefault(); els.dropzone.classList.remove("dragging"); setAttachment(event.dataTransfer.files?.[0]); });
  els.dropzone.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); els.attachmentInput.click(); } });
  els.mobileMenu.addEventListener("click", () => els.sidebar.classList.toggle("open"));
  $$(".nav-item").forEach((item) => item.addEventListener("click", () => showView(item.dataset.view)));
  $$('[data-sample]').forEach((button) => button.addEventListener("click", () => {
    els.messageInput.value = samples[button.dataset.sample] || "";
    updateCount();
    setFormMessage("Sample loaded. Review it, then analyze locally.", "success");
    els.messageInput.focus();
  }));
  els.clearHistoryButton.addEventListener("click", () => {
    if (!state.history.length) { showToast("There is no history to clear."); return; }
    state.history = [];
    saveHistory();
    renderHistory();
    showToast("Local scan history cleared.");
  });
  els.historyList.addEventListener("click", (event) => {
    const historyButton = event.target.closest("[data-history-id]");
    const deleteButton = event.target.closest("[data-delete-history]");
    if (deleteButton) {
      const id = deleteButton.dataset.deleteHistory;
      state.history = state.history.filter((item) => item.id !== id);
      saveHistory();
      renderHistory();
      showToast("Scan removed from local history.");
      return;
    }
    if (historyButton) {
      const item = state.history.find((entry) => entry.id === historyButton.dataset.historyId);
      if (!item) return;
      els.messageInput.value = item.text;
      updateCount();
      state.result = item;
      renderResult(item);
      setFormMessage("Loaded from local history.", "success");
      showView("scan");
    }
  });
  els.resultPanel.addEventListener("click", (event) => {
    const action = event.target.closest("[data-result-action]")?.dataset.resultAction;
    if (action === "new") resetScan();
    if (action === "copy") copySummary();
  });

  updateCount();
  renderHistory();
})();
