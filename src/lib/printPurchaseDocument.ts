import { getPurchaseDocumentUrl } from "@/lib/purchaseDocumentUrl";

/** Reserve the tab before signing/fetching, while the click still permits popups. */
export async function printPurchaseDocument(reportId: string, fileName: string): Promise<void> {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Tillåt popupfönster för att öppna följesedeln.");
  tab.opener = null;
  tab.document.title = fileName;

  let url: string | null;
  try {
    url = await getPurchaseDocumentUrl(reportId);
    if (!url) throw new Error("Följesedeln kunde inte öppnas.");
  } catch (error) {
    tab.document.body.textContent = error instanceof Error ? error.message : "Följesedeln kunde inte öppnas. Försök igen.";
    throw error;
  }
  if (tab.closed) return;

  // Safari/iOS cannot reliably print an embedded PDF. Leave the original open.
  const safari = /Safari/i.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/i.test(navigator.userAgent);
  const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (safari || ios) {
    tab.location.replace(url);
    return;
  }

  let objectUrl: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fallback = () => {
    clearTimeout(timer);
    if (!tab.closed) tab.location.replace(url);
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  };
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Originaldokumentet kunde inte hämtas. Försök igen.");
    const blob = await response.blob();
    if (tab.closed) return;
    objectUrl = URL.createObjectURL(blob);
    const pdf = blob.type.includes("pdf") || /\.pdf$/i.test(fileName);
    const media = tab.document.createElement(pdf ? "iframe" : "img");
    media.setAttribute("src", objectUrl);
    media.setAttribute("title", fileName);
    media.setAttribute("style", pdf ? "width:100%;height:100vh;border:0" : "max-width:100%;height:auto");
    tab.document.body.style.margin = "0";
    timer = setTimeout(fallback, 15000);
    media.onerror = fallback;
    media.onload = () => {
      clearTimeout(timer);
      try {
        const target = pdf ? (media as HTMLIFrameElement).contentWindow : tab;
        if (!target) { fallback(); return; }
        target.focus();
        target.print();
      } catch { fallback(); }
    };
    tab.addEventListener("pagehide", () => {
      clearTimeout(timer);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }, { once: true });
    tab.document.body.appendChild(media);
  } catch (error) {
    clearTimeout(timer);
    if (!tab.closed) tab.document.body.textContent = error instanceof Error ? error.message : "Dokumentet kunde inte hämtas. Försök igen.";
    throw error;
  }
}