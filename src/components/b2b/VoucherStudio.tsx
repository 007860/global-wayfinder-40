import studioHtml from "./voucher-studio.html?raw";

/**
 * Official Voucher & Quotation Studio, embedded inside the admin panel.
 *
 * The studio is a self-contained single-file app. It is bundled into the
 * admin JS (lazy-loaded with this component) and rendered in an iframe via
 * srcDoc, so there is no public static URL for it — only a signed-in admin
 * who can open this tab can reach it.
 */
export default function VoucherStudio() {
  return (
    <iframe
      title="Al-Bahr Horizon Voucher & Quotation Studio"
      srcDoc={studioHtml}
      allow="clipboard-write; web-share"
      style={{
        width: "100%",
        height: "calc(100dvh - 240px)",
        minHeight: 560,
        border: "1px solid #dfe5eb",
        borderRadius: 8,
        background: "#f7f8fa",
        display: "block",
      }}
    />
  );
}
