import crypto from "node:crypto";
import { dateKey } from "./time.js";

export function genCode(prefix) {
  const d = dateKey(new Date()).slice(2).replaceAll("-", "");
  return `${prefix}-${d}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
}
