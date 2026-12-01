/*
 * 問い合わせフォームの設定（全LP共通）
 *
 * endpoint … 問い合わせを受け取る Google Apps Script（Webアプリ）のURL。
 *            空のあいだは「デモ」動作で、入力の確認だけを行い、送信しません。
 *            送信先ができたら、ここにURLを入れるだけで本番動作になります。
 */
window.INQUIRY_CONFIG = {
  endpoint: "https://script.google.com/macros/s/AKfycbxAAcFev9ixXc5UKHRcwsmLViRe0oKpWqxNF6t6bkVe6YP97jddXaDpFTvbUfIEk5mwbg/exec",
  phone: "042-652-9777",
  phoneHref: "tel:0426529777",
  // 現地調査の希望枠：9:00〜18:00を30分ごと、本日から1か月先まで（受け取り側 Code.js と同じにする）
  openHour: 9,
  closeHour: 18,
  slotMinutes: 30,
  maxMonthsAhead: 1,
  // 個人情報の取り扱いの案内文（仮）。会社として確定した文言に差し替える。
  privacyNote: "お預かりしたお名前・ご連絡先は、お問い合わせへのご返信と現地調査の日程調整のためにだけ使います。",
};
