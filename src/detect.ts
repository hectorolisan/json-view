// runs on every page in automatic mode, so it does the minimum: the service worker decides
if (document.contentType !== "text/html") {
  void chrome.runtime.sendMessage({ type: "detected", contentType: document.contentType });
}
