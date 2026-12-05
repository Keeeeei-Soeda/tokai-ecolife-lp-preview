/*
 * 問い合わせフォーム（全LP共通）
 *
 * 各LPの <form id="contact-dummy" data-lp="LP名"> に、次を足して送信する。
 *   - 「現地調査を希望する」チェック → 第1〜第3希望日＋時間帯
 *   - スパム対策の隠し欄、個人情報の案内文
 *
 * 送信先は inquiry-config.js の endpoint（Google Apps Script）。空ならデモ動作（送信しない）。
 * 受け取り側の仕様は smarthouse/gas/inquiry/Code.js。LP名・時間帯・日数の範囲は、そちらと同じにしておくこと。
 *
 * 計測（lpTrack）には、名前・連絡先・相談内容を含めない。
 */
(() => {
  const form = document.getElementById("contact-dummy");
  const messageBox = document.getElementById("contact-msg");
  if (!form || !messageBox) return;

  const config = Object.assign(
    {
      endpoint: "", scheduleSlotsUrl: "", phone: "", phoneHref: "", privacyNote: "", timeoutMs: 20000,
      // 希望できる枠（受け取り側 Code.js の INQ_OPEN_MINUTE などと同じにする）
      openHour: 9, closeHour: 18, slotMinutes: 30, maxMonthsAhead: 1,
    },
    window.INQUIRY_CONFIG
  );
  const isLive = Boolean(config.endpoint);
  /** @type {Map<string, Set<string>>|null} date -> 受付可の開始時刻 */
  let openByDate = null;

  const DATE_COUNT = 3;
  const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

  const MESSAGES = {
    contactRequired: "ご連絡先（メールまたは電話）を入力してください。",
    contactInvalid: "ご連絡先は、メールアドレスまたは電話番号の形式で入力してください。",
    nameRequired: "現地調査をご希望の場合は、お名前を入力してください。",
    dateForSlot: (n) => `第${n}希望の日付を選んでください。`,
    dateRange: "希望日は、本日から1か月先までの日付を選んでください。",
    slotRequired: (n) => `第${n}希望の時間を選んでください。`,
    slotPast: (n) => `第${n}希望の時間は、すでに過ぎています。別の時間を選んでください。`,
    noSlotToday: "この日は選べる時間がありません。別の日を選んでください。",
    demo: "デモのため送信していません。入力内容の確認だけ行いました。",
    network: "通信がうまくいきませんでした。送信できていない可能性があります。もう一度お試しいただくか、",
    serverError: "送信できませんでした。お手数ですが、",
    done: "受け付けました。返信は1〜2日程度を目安にご連絡します。",
  };

  // ---- 日付・時間（日本時間） ------------------------------------------------

  function jstNow() {
    return new Date(Date.now() + 9 * 3600 * 1000); // UTCのゲッターで読むと日本時間になる
  }

  function jstDateText(offsetDays) {
    const jst = jstNow();
    jst.setUTCDate(jst.getUTCDate() + offsetDays);
    return jst.toISOString().slice(0, 10);
  }

  function jstNowMinute() {
    const jst = jstNow();
    return jst.getUTCHours() * 60 + jst.getUTCMinutes();
  }

  /** 'yyyy-MM-dd' の months か月後。月末を超える日は、その月の末日にする（1/31 → 2/28） */
  function addMonths(dateText, months) {
    const [y, m, d] = dateText.split("-").map(Number);
    const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
  }

  function timeText(minute) {
    return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  }

  /** 希望できる枠：[{ start: "09:00", startMinute: 540, label: "09:00〜09:30" }, ...] */
  const SLOTS = [];
  for (let m = config.openHour * 60; m + config.slotMinutes <= config.closeHour * 60; m += config.slotMinutes) {
    SLOTS.push({ start: timeText(m), startMinute: m, label: `${timeText(m)}〜${timeText(m + config.slotMinutes)}` });
  }
  const LAST_SLOT_START = SLOTS[SLOTS.length - 1].startMinute;

  function dateLabel(text) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!match) return "";
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return `${Number(match[2])}/${Number(match[3])}（${WEEKDAYS[date.getUTCDay()]}）`;
  }

  // ---- 画面の組み立て --------------------------------------------------------

  function slotOptionsHtml() {
    const options = SLOTS.map((slot) => `<option value="${slot.start}">${slot.label}</option>`);
    return ['<option value="">時間を選ぶ</option>', ...options].join("");
  }

  function surveyRowHtml(index) {
    const n = index + 1;
    return `
      <div class="survey-request__row">
        <span class="survey-request__rank">第${n}希望</span>
        <input class="input" type="date" name="date${n}" aria-label="第${n}希望日">
        <select class="input" name="slot${n}" aria-label="第${n}希望の時間帯">${slotOptionsHtml()}</select>
        <span class="survey-request__weekday" data-weekday-for="date${n}"></span>
      </div>`;
  }

  function buildSurveyBlock() {
    const block = document.createElement("fieldset");
    block.className = "survey-request";
    const rows = Array.from({ length: DATE_COUNT }, (_, i) => surveyRowHtml(i)).join("");
    block.innerHTML = `
      <legend class="survey-request__legend">現地調査のご希望日時（任意）</legend>
      <div class="survey-request__panel">
        <p class="tiny">現地調査をご希望の方は、ご都合のよい日時を3つまで選べます（第1希望だけでも大丈夫です）。本日から1か月先までの、9:00〜18:00の30分枠から選べます。希望に合わない場合は、こちらからご連絡して調整します。</p>
        ${rows}
      </div>`;
    return block;
  }

  function buildHoneypot() {
    const wrap = document.createElement("div");
    wrap.className = "inquiry-hp";
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML =
      '<label>Webサイト<input type="text" name="website" tabindex="-1" autocomplete="off"></label>';
    return wrap;
  }

  const submitButton = form.querySelector('button[type="submit"]');
  const surveyBlock = buildSurveyBlock();
  const surveyPanel = surveyBlock.querySelector(".survey-request__panel");

  const privacy = document.createElement("p");
  privacy.className = "tiny inquiry-note";
  privacy.textContent = config.privacyNote;

  submitButton.before(surveyBlock, buildHoneypot());
  if (config.privacyNote) submitButton.before(privacy);

  form.noValidate = true; // 入力チェックは下の処理で、日本語のメッセージとして出す
  const contactInput = form.elements.contact;
  if (contactInput) contactInput.placeholder = "メールアドレスまたは電話番号（必須）";

  // 日付の選べる範囲：今日（今日の最後の枠が過ぎていれば明日）〜1か月先（API取得後に上書き可）
  let minDate = jstDateText(jstNowMinute() >= LAST_SLOT_START ? 1 : 0);
  let maxDate = addMonths(jstDateText(0), config.maxMonthsAhead);
  function applyDateBounds() {
    for (let n = 1; n <= DATE_COUNT; n++) {
      const input = form.elements[`date${n}`];
      input.min = minDate;
      input.max = maxDate;
    }
  }
  applyDateBounds();

  /** 選んだ日の受付可枠だけ有効にする（APIが無ければ、今日の過去枠だけ無効） */
  function refreshSlotOptions(n) {
    const date = form.elements[`date${n}`].value;
    const select = form.elements[`slot${n}`];
    const isToday = date === jstDateText(0);
    const nowMinute = jstNowMinute();
    const allowed = openByDate && date ? openByDate.get(date) : null;
    SLOTS.forEach((slot, index) => {
      let disabled = false;
      if (allowed) disabled = !allowed.has(slot.start);
      else if (isToday && slot.startMinute <= nowMinute) disabled = true;
      select.options[index + 1].disabled = disabled;
    });
    if (select.selectedOptions[0]?.disabled) select.value = "";
    if (allowed) return allowed.size === 0;
    return isToday && SLOTS.every((slot) => slot.startMinute <= nowMinute);
  }

  async function loadScheduleSlots() {
    if (!config.scheduleSlotsUrl) return;
    try {
      const response = await fetch(config.scheduleSlotsUrl, { method: "GET" });
      const text = await response.text();
      const data = JSON.parse(text);
      if (!data?.ok || !Array.isArray(data.slots)) return;
      const map = new Map();
      data.slots.forEach((row) => {
        if (!row?.date || !row?.start) return;
        if (!map.has(row.date)) map.set(row.date, new Set());
        map.get(row.date).add(row.start);
      });
      if (!map.size) return;
      openByDate = map;
      const dates = [...map.keys()].sort();
      minDate = dates[0];
      maxDate = dates[dates.length - 1];
      applyDateBounds();
      for (let n = 1; n <= DATE_COUNT; n++) refreshSlotOptions(n);
      const tip = surveyPanel.querySelector(".tiny");
      if (tip) {
        tip.textContent =
          "現地調査をご希望の方は、ご都合のよい日時を3つまで選べます（第1希望だけでも大丈夫です）。空きのある枠だけ表示しています。希望に合わない場合は、こちらからご連絡して調整します。";
      }
    } catch (_) {
      // 固定枠のままにする
    }
  }
  loadScheduleSlots();

  // 本番のときだけ、仮の文言を実際の案内に直す
  if (isLive) {
    const box = form.closest(".contact-form-box");
    const heading = box?.querySelector("h3");
    const note = box?.querySelector(":scope > .tiny");
    if (heading) heading.textContent = "フォームで受け取る";
    if (note) note.textContent = "ご連絡先だけでも送れます。現地調査を希望する場合は、希望日も選べます。";
    submitButton.textContent = "送信する";
  }

  // ---- 表示の切り替え --------------------------------------------------------

  surveyPanel.addEventListener("input", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== "date") return;
    const label = surveyPanel.querySelector(`[data-weekday-for="${input.name}"]`);
    const noSlot = refreshSlotOptions(input.name.replace("date", ""));
    if (label) label.textContent = noSlot ? MESSAGES.noSlotToday : dateLabel(input.value);
  });

  function clearMessage() {
    messageBox.hidden = true;
    messageBox.textContent = "";
    messageBox.classList.remove("is-error");
  }

  // エラー表示は、入力し直した時点で消す（直したのに赤いまま残らないように）
  form.addEventListener("input", () => {
    if (messageBox.classList.contains("is-error")) clearMessage();
  });

  function showMessage(text, { error = false, withPhone = false } = {}) {
    messageBox.hidden = false;
    messageBox.classList.toggle("is-error", error);
    messageBox.textContent = text;
    if (withPhone && config.phone) {
      const link = document.createElement("a");
      link.href = config.phoneHref;
      link.textContent = config.phone;
      messageBox.append("お電話（", link, "）でご連絡ください。");
    }
  }

  function setBusy(busy) {
    submitButton.disabled = busy;
    if (isLive) submitButton.textContent = busy ? "送信中…" : "送信する";
  }

  // ---- 入力の取り出しと確認 --------------------------------------------------

  function looksLikeEmail(text) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
  }

  function looksLikePhone(text) {
    const digits = text.replace(/[^\d]/g, "");
    return digits.length >= 9 && digits.length <= 11 && /^[\d\s\-ー−()（）+]+$/.test(text);
  }

  /** 全角の数字・記号を半角に寄せてから形式を確認する（受け取り側も同じ処理をする） */
  function normalizeContact(text) {
    return text
      .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
      .replace(/[ー−‐－]/g, "-")
      .replace(/＠/g, "@");
  }

  /** 日付を選んだ行を取り出す。時間が未選択・過去の枠の行があれば、そこで止めてエラーを返す */
  function readSurveyDates() {
    const dates = [];
    const today = jstDateText(0);
    const nowMinute = jstNowMinute();
    for (let n = 1; n <= DATE_COUNT; n++) {
      const date = form.elements[`date${n}`].value;
      const slot = form.elements[`slot${n}`].value;
      if (!date) {
        // 時間だけ選んで日付が空の行は、入れ忘れとして知らせる
        if (slot) return { error: MESSAGES.dateForSlot(n), field: form.elements[`date${n}`] };
        continue;
      }
      if (!slot) return { error: MESSAGES.slotRequired(n), field: form.elements[`slot${n}`] };
      const found = SLOTS.find((s) => s.start === slot);
      if (date === today && found.startMinute <= nowMinute) {
        return { error: MESSAGES.slotPast(n), field: form.elements[`slot${n}`] };
      }
      dates.push({ date, slot });
    }
    return { dates };
  }

  /** 入力を確認し、送るデータか、エラー（メッセージと、移す先の入力欄）を返す */
  function collect() {
    const name = form.elements.name.value.trim();
    const contact = normalizeContact(form.elements.contact.value.trim());
    const message = form.elements.message.value.trim();

    if (!contact) return { error: MESSAGES.contactRequired, field: form.elements.contact };
    if (!looksLikeEmail(contact) && !looksLikePhone(contact)) {
      return { error: MESSAGES.contactInvalid, field: form.elements.contact };
    }

    // 希望日時の欄は最初から表示している。日付を1つでも選んだら、現地調査の希望として扱う
    const read = readSurveyDates();
    if (read.error) return read;
    const dates = read.dates;
    const wantsSurvey = dates.length > 0;
    if (wantsSurvey) {
      if (!name) return { error: MESSAGES.nameRequired, field: form.elements.name };
      const today = jstDateText(0);
      if (dates.some((d) => d.date < today || d.date > maxDate)) {
        return { error: MESSAGES.dateRange, field: form.elements.date1 };
      }
    }

    const params = new URLSearchParams(location.search);
    return {
      payload: {
        lp: form.dataset.lp || "",
        name,
        contact,
        message,
        wantsSurvey,
        dates,
        website: form.elements.website.value,
        page: location.origin + location.pathname,
        referrer: document.referrer,
        utm_source: params.get("utm_source") || "",
        utm_medium: params.get("utm_medium") || "",
        utm_campaign: params.get("utm_campaign") || "",
      },
    };
  }

  // ---- 送信 ------------------------------------------------------------------

  async function postInquiry(payload) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    try {
      // text/plain にすると、ブラウザの事前確認（preflight）が不要になり、Apps Script で受け取れる
      const response = await fetch(config.endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function track(result, payload) {
    window.lpTrack?.("inquiry_submit", {
      lp: form.dataset.lp,
      result,
      wants_survey: payload.wantsSurvey,
      survey_dates: payload.dates.length,
    });
  }

  function resetForm() {
    form.reset();
    surveyPanel.querySelectorAll("[data-weekday-for]").forEach((el) => (el.textContent = ""));
    for (let n = 1; n <= DATE_COUNT; n++) refreshSlotOptions(n);
  }

  let submitting = false;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;
    clearMessage();

    const collected = collect();
    if (collected.error) {
      showMessage(collected.error, { error: true });
      collected.field.focus();
      return;
    }
    const { payload } = collected;

    if (!isLive) {
      showMessage(MESSAGES.demo);
      track("demo", payload);
      return;
    }

    submitting = true;
    setBusy(true);
    try {
      const result = await postInquiry(payload);
      if (result.ok) {
        showMessage(result.id ? `${MESSAGES.done}（受付番号：${result.id}）` : MESSAGES.done);
        track("ok", payload);
        resetForm();
      } else if (result.code === "server_error" || !result.message) {
        showMessage(MESSAGES.serverError, { error: true, withPhone: true });
        track("error", payload);
      } else {
        showMessage(result.message, { error: true });
        track("rejected", payload);
      }
    } catch (_) {
      showMessage(MESSAGES.network, { error: true, withPhone: true });
      track("network_error", payload);
    } finally {
      submitting = false;
      setBusy(false);
    }
  });
})();
