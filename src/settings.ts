export interface Settings {
  auto: boolean;
  contentTypes: string[];
  ignored: string[];
}

export const DEFAULTS: Settings = {
  auto: false,
  contentTypes: ["application/json", "application/*+json", "text/json"],
  ignored: [],
};

/** Optional: asked for only when the automatic mode is turned on. */
export const ORIGINS = ["http://*/*", "https://*/*"];

export const loadSettings = () => chrome.storage.local.get<Settings>({ ...DEFAULTS });

export const isContentType = (text: string) => /^[\w.+-]+\/[\w.+-]*\*?[\w.+-]*$/.test(text);

/** `example.com`, with its subdomains, or `example.com/path`, with everything below. */
function parseSite(site: string): URL | null {
  return URL.parse(`https://${site.replace(/^\w+:\/\//, "").replace(/^\*\./, "")}`);
}

export const isSite = (text: string) => parseSite(text) !== null;

function matchesType(contentType: string, pattern: string) {
  const [start = "", end] = pattern.toLowerCase().split("*");
  return end === undefined ? contentType === start : contentType.startsWith(start) && contentType.endsWith(end);
}

function matchesSite(url: URL, pattern: string) {
  const site = parseSite(pattern);
  if (!site) return false;
  // a site without port is ignored in all of them
  const isHost = url.hostname === site.hostname || url.hostname.endsWith(`.${site.hostname}`);
  return isHost && (!site.port || site.port === url.port) && url.pathname.startsWith(site.pathname);
}

export function shouldFormat(address: string, contentType: string, { auto, contentTypes, ignored }: Settings): boolean {
  const url = URL.parse(address);
  if (!auto || !url) return false;
  return (
    contentTypes.some((pattern) => matchesType(contentType, pattern)) &&
    !ignored.some((pattern) => matchesSite(url, pattern))
  );
}
