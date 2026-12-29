import "./fonts";
import "./style.css";
import { initViewer } from "./viewer";

declare global {
  // only var declares a property of globalThis
  var jsonViewText: string | undefined;
}

const file = location.pathname.split("/").pop() ?? "";
document.documentElement.lang = "es";
document.head.replaceChildren();
initViewer({ text: globalThis.jsonViewText, name: file.replace(/\.\w+$/, "") });
