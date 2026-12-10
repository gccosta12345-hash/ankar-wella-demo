// Build target: "artifact" when built with VITE_TARGET=artifact (a claude.ai artifact page),
// otherwise the normal app served by Vite locally or on Vercel.
export const IS_ARTIFACT = import.meta.env.VITE_TARGET === "artifact";

type ClaudeHost = { use?: (name: string) => Promise<unknown> };

// Resolves an artifact capability, or null wherever it can't run (outside claude.ai, not granted, ...).
export async function claudeUse<T>(name: string): Promise<T | null> {
  const host = (window as unknown as { claude?: ClaudeHost }).claude;
  if (!host?.use) return null;
  try {
    return ((await host.use(name)) as T) ?? null;
  } catch {
    return null;
  }
}

type Downloads = { save(req: { filename: string; data: string }): Promise<unknown> };

// Offers a generated file. In an artifact it goes through the viewer's save prompt as .html,
// which Word opens directly (.doc is not an allowed extension there).
export async function saveFile(filename: string, data: string, mime: string) {
  if (IS_ARTIFACT) {
    const downloads = await claudeUse<Downloads>("downloads");
    if (!downloads) return false;
    try {
      await downloads.save({ filename: filename.replace(/\.doc$/, ".html"), data });
      return true;
    } catch {
      return false;
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: mime }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
