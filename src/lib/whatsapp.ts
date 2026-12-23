export function formatWhatsAppList(
  className: string,
  label: "Absent Students" | "Present Students",
  studentNames: string[]
): string {
  const header = `*${className.trim()} \u2013 ${label}*`;
  const list = studentNames
    .map((name, index) => `${index + 1}. ${name.trim()}`)
    .join("\n");
  return `${header}\n\n${list}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "-9999px";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
