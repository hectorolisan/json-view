import "./fonts";
import "./style.css";
import { initViewer } from "./viewer";

initViewer({ onChange: (text) => Object.assign(globalThis, { json: JSON.parse(text) }) });
