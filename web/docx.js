// The tool's Word documents, in its own colours. How a document is written is in design/docx.js, shared by all the tools.
import { word } from "./design/docx.js";

export const { writeDocx, toHtml } = word({ ink: "0B5D4B", soft: "5B6661", line: "C9D2CD", fill: "E7F1EC" });
