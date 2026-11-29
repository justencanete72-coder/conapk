import { config, gh, json, requirePost } from "./_github.js";
import crypto from "node:crypto";

const MAX_ZIP_BYTES = 2 * 1024 * 1024; // Keep below Vercel's request-body limit.
function cleanText(v, max, fallback = "") {
  return String(v ?? fallback).trim().slice(0, max);
}
function safeUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error("Enter a valid website URL."); }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Only http:// and https:// website URLs are supported.");
  if (u.username || u.password) throw new Error("URLs containing credentials are not allowed.");
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "::1" ||
      /^10\\./.test(host) || /^192\\.168\\./.test(host) || /^169\\.254\\./.test(host) ||
      /^172\\.(1[6-9]|2\\d|3[01])\\./.test(host)) throw new Error("Local/private network URLs are not allowed.");
  return u.toString();
}
export default async function handler(req, res) {
  if (!requirePost(req, res)) return;
  try {
    const c = config();
    const body = req.body || {};
    const mode = body.mode === "zip" ? "zip" : "url";
    const appName = cleanText(body.appName, 40, "My Web App").replace(/[<>]/g, "") || "My Web App";
    const packageName = cleanText(body.packageName, 120, "com.example.webapp").toLowerCase();
    if (!/^[a-z][a-z0-9_]*(\\.[a-z][a-z0-9_]*){1,5}$/.test(packageName)) throw new Error("Package name must look like com.example.myapp.");
    const buildId = `conapk-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    let sourceUrl = "";
    let sourcePath = "";
    if (mode === "url") {
      sourceUrl = safeUrl(cleanText(body.url, 2048));
    } else {
      const zip = cleanText(body.zipBase64, MAX_ZIP_BYTES * 1.4);
      if (!zip) throw new Error("Choose a ZIP project first.");
      const bytes = Buffer.from(zip, "base64");
      if (bytes.length > MAX_ZIP_BYTES) throw new Error("ZIP must be 2 MB or smaller in this starter build.");
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("The uploaded file does not look like a ZIP archive.");
      sourcePath = `uploads/${buildId}.zip`;
      let existing = {};
      try { existing = await gh(`/repos/${c.owner}/${c.repo}/contents/${sourcePath}`); } catch (err) {
        if (!String(err.message).includes("GitHub API 404")) throw err;
      }
      await gh(`/repos/${c.owner}/${c.repo}/contents/${sourcePath}`, {
        method: "PUT",
        body: JSON.stringify({
          message: `ConApk upload ${buildId}`, content: bytes.toString("base64"), branch: c.ref,
          ...(existing.sha ? { sha: existing.sha } : {})
        })
      });
    }
    await gh(`/repos/${c.owner}/${c.repo}/actions/workflows/${c.workflow}/dispatches`, {
      method: "POST",
      body: JSON.stringify({
        ref: c.ref,
        inputs: {
          build_id: buildId, mode, source_url: sourceUrl, source_path: sourcePath,
          app_name: appName, package_name: packageName
        }
      })
    });
    json(res, 202, { ok: true, buildId, message: "Build queued. Open GitHub Actions to monitor progress; this page will check for the published APK." });
  } catch (e) {
    json(res, 400, { error: e.message || "Unable to start build." });
  }
      }
