import { supabase } from '@/integrations/supabase/client';
import { downloadPdfFromUrl, isWebView, openUrlSafely, sanitizeFileName } from '@/lib/pdfDownload';

/** Lifetime of the fallback link used only inside the mobile app wrapper. */
export const WEBVIEW_LINK_SECONDS = 60;

interface Options {
  /** Suggested file name; when set together with `download`, the file is saved instead of opened. */
  filename?: string;
  download?: boolean;
}

/**
 * Opens or downloads a private storage file using the signed-in session, so no
 * shareable link is created: access is re-checked by storage rules on every request.
 * App wrappers (WebView) cannot handle in-memory files, so they get a one-minute link.
 */
export async function openStorageFile(bucket: string, path: string, opts: Options = {}): Promise<boolean> {
  const name = sanitizeFileName(opts.filename || path.split('/').pop() || 'arquivo') || 'arquivo';

  if (isWebView()) {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, WEBVIEW_LINK_SECONDS);
    if (error || !data?.signedUrl) return false;
    if (opts.download) await downloadPdfFromUrl(data.signedUrl, name);
    else openUrlSafely(data.signedUrl);
    return true;
  }

  const { data: blob, error } = await supabase.storage.from(bucket).download(path);
  if (error || !blob) return false;
  const objectUrl = URL.createObjectURL(blob);
  const viaAnchor = (download: boolean) => {
    const a = document.createElement('a');
    a.href = objectUrl;
    if (download) a.download = name; else a.target = '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  if (opts.download) viaAnchor(true);
  else if (!window.open(objectUrl, '_blank')) viaAnchor(false);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  return true;
}
