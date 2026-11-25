/*
 * PC版 右端固定の追従バナー（フローティングメニュー・5LP共通）
 * - 通常時は右端にアイコンのみ表示し、ホバー/フォーカスで左へスライド展開
 * - 8項目（電話・メール・LINE・診断/メニュー5種）を共通管理
 * - スマホ幅（900px以下）は CSS で非表示にし、既存の下部固定バーを優先
 */
(() => {
  if (document.querySelector(".float-menu")) return;

  // 現在のLP種別をパスから判定（a / b / b-new / c / d）
  const pathParts = location.pathname.replace(/\/+$/, "").split("/");
  const last = pathParts[pathParts.length - 1] || "";
  const currentLp = last === "index.html" ? pathParts[pathParts.length - 2] || "" : last;

  // 現在ページならページ内アンカー、別LPなら相対リンク（仮設定）
  const lpHref = (lp, anchor) => (currentLp === lp ? anchor : `../${lp}/${anchor === "#top" ? "" : anchor}`);

  // シンプルなインラインSVGアイコン（家アイコンは4パターンの塗り分け）
  const ICONS = {
    phone: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.24c1.12.37 2.33.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.6 21 3 13.4 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.27.2 2.48.57 3.6a1 1 0 0 1-.25 1l-2.22 2.2z"/></svg>`,
    mail: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm0 2v.4l8 5.1 8-5.1V7H4zm16 10V9.7l-7.46 4.76a1 1 0 0 1-1.08 0L4 9.7V17h16z"/></svg>`,
    line: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.48 3 2 6.58 2 11c0 2.66 1.64 5.02 4.18 6.48-.14.52-.9 3.3-.93 3.52 0 0-.02.16.08.22.1.06.22.02.22.02.3-.04 3.44-2.25 3.98-2.64.79.12 1.62.18 2.47.18 5.52 0 10-3.58 10-8S17.52 3 12 3zm-4.1 9.6H6.1a.55.55 0 0 1-.55-.55V8.9a.55.55 0 1 1 1.1 0v2.6h1.25a.55.55 0 1 1 0 1.1zm1.85-.55a.55.55 0 1 1-1.1 0V8.9a.55.55 0 1 1 1.1 0v3.15zm4.1 0a.55.55 0 0 1-.98.34l-1.57-2.12v1.78a.55.55 0 1 1-1.1 0V8.9a.55.55 0 0 1 .99-.33l1.56 2.11V8.9a.55.55 0 1 1 1.1 0v3.15zm3.7-2.6a.55.55 0 1 1 0 1.1h-1.25v.95h1.25a.55.55 0 1 1 0 1.1h-1.8a.55.55 0 0 1-.55-.55V8.9a.55.55 0 0 1 .55-.55h1.8a.55.55 0 1 1 0 1.1h-1.25v.95h1.25z"/></svg>`,
    // No.4 お家まるごと：家全体（全部屋）を黄色く塗る
    houseAll: `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,3 21,11 19,11 19,20 5,20 5,11 3,11" fill="#facc15" stroke="#1f2937" stroke-width="1.6" stroke-linejoin="round"/><line x1="12" y1="11" x2="12" y2="20" stroke="#1f2937" stroke-width="1.2"/><line x1="5" y1="15.5" x2="19" y2="15.5" stroke="#1f2937" stroke-width="1.2"/></svg>`,
    // No.5 入替診断：一部屋だけ黄色く塗る
    houseRoom: `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,3 21,11 19,11 19,20 5,20 5,11 3,11" fill="#ffffff" stroke="#1f2937" stroke-width="1.6" stroke-linejoin="round"/><rect x="12" y="15.5" width="7" height="4.5" fill="#facc15"/><line x1="12" y1="11" x2="12" y2="20" stroke="#1f2937" stroke-width="1.2"/><line x1="5" y1="15.5" x2="19" y2="15.5" stroke="#1f2937" stroke-width="1.2"/><polygon points="12,3 21,11 19,11 19,20 5,20 5,11 3,11" fill="none" stroke="#1f2937" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
    // No.6 設置診断：屋根部分を黄色く塗る
    houseRoof: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" fill="#ffffff" stroke="#1f2937" stroke-width="1.6" stroke-linejoin="round"/><polygon points="12,3 21.5,11 2.5,11" fill="#facc15" stroke="#1f2937" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
    // No.7 窓断熱：色なし・白抜き
    houseWhite: `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,3 21,11 19,11 19,20 5,20 5,11 3,11" fill="#ffffff" stroke="#1f2937" stroke-width="1.6" stroke-linejoin="round"/><rect x="9.5" y="13" width="5" height="4.5" fill="#ffffff" stroke="#1f2937" stroke-width="1.2"/><line x1="12" y1="13" x2="12" y2="17.5" stroke="#1f2937" stroke-width="1.1"/></svg>`,
    // No.8 エコキュート：お風呂のマーク
    bath: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7c0-1.2 1-1.6 1-2.8M12 7c0-1.2 1-1.6 1-2.8M16 7c0-1.2 1-1.6 1-2.8" fill="none" stroke="#0f6b47" stroke-width="1.5" stroke-linecap="round"/><path d="M3 11h18v3a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-3z" fill="#e6f4ee" stroke="#1f2937" stroke-width="1.6" stroke-linejoin="round"/><line x1="6" y1="19" x2="5" y2="21" stroke="#1f2937" stroke-width="1.6" stroke-linecap="round"/><line x1="18" y1="19" x2="19" y2="21" stroke="#1f2937" stroke-width="1.6" stroke-linecap="round"/></svg>`
  };

  const ITEMS = [
    {
      id: "tel",
      variant: "tel",
      icon: ICONS.phone,
      shortLabel: "電話",
      title: "042-652-9777",
      sub: "受付 9:00〜20:00（土日祝も）",
      href: "tel:0426529777"
    },
    {
      id: "mail",
      variant: "mail",
      icon: ICONS.mail,
      shortLabel: "相談",
      title: "無料相談・お問い合わせ",
      sub: "フォームから24時間受付",
      href: "#contact-form"
    },
    {
      id: "line",
      variant: "line",
      icon: ICONS.line,
      shortLabel: "LINE",
      title: "LINE見積を頼む",
      sub: "写真を送るだけで無料目安",
      href: "https://line.me/",
      external: true
    },
    {
      id: "lp-a",
      variant: "menu",
      lp: "a",
      icon: ICONS.houseAll,
      shortLabel: "省エネ",
      title: "お家まるごと省エネ診断",
      sub: "全体から優先順位を整理",
      href: lpHref("a", "#diagnose"),
      dividerBefore: true
    },
    {
      id: "lp-b",
      variant: "menu",
      lp: "b",
      icon: ICONS.houseRoom,
      shortLabel: "入替",
      title: "蓄電池・太陽光【入替診断】",
      sub: "卒FIT・買い替えの目安",
      href: lpHref("b", "#diagnose")
    },
    {
      id: "lp-b-new",
      variant: "menu",
      lp: "b-new",
      icon: ICONS.houseRoof,
      shortLabel: "新設",
      title: "蓄電池・太陽光【設置診断】",
      sub: "初めて導入する方向け",
      href: lpHref("b-new", "#diagnose")
    },
    {
      id: "lp-c",
      variant: "menu",
      lp: "c",
      icon: ICONS.houseWhite,
      shortLabel: "窓断熱",
      title: "窓断熱",
      sub: "内窓・玄関ドアの無料診断",
      href: lpHref("c", "#diagnose")
    },
    {
      id: "lp-d",
      variant: "menu",
      lp: "d",
      icon: ICONS.bath,
      shortLabel: "給湯器",
      title: "エコキュート設置・入替",
      sub: "故障・交換のご相談",
      href: lpHref("d", "#contact-form")
    }
  ];

  const nav = document.createElement("nav");
  nav.className = "float-menu";
  nav.setAttribute("aria-label", "追従メニュー");

  const list = document.createElement("ul");
  list.className = "float-menu__list";

  ITEMS.forEach((item) => {
    const li = document.createElement("li");
    li.className = "float-menu__row" + (item.dividerBefore ? " float-menu__row--gap" : "");

    const a = document.createElement("a");
    const isCurrent = item.lp && item.lp === currentLp;
    a.className = `float-menu__item float-menu__item--${item.variant}${isCurrent ? " is-current" : ""}`;
    a.href = item.href;
    if (item.external) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    if (isCurrent) {
      a.setAttribute("aria-current", "page");
    }

    a.innerHTML = `
      <span class="float-menu__tab">
        <span class="float-menu__icon">${item.icon}</span>
        <span class="float-menu__short">${item.shortLabel}</span>
      </span>
      <span class="float-menu__body">
        <span class="float-menu__title">${item.title}</span>
        ${item.sub ? `<span class="float-menu__sub">${item.sub}</span>` : ""}
      </span>
    `;

    li.appendChild(a);
    list.appendChild(li);
  });

  nav.appendChild(list);
  document.body.appendChild(nav);
})();
