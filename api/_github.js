export function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing server environment variable: ${name}`);
  return value;
}
export function config() {
  return {
    owner: env("GITHUB_OWNER"), repo: env("GITHUB_REPO"),
    token: env("GITHUB_TOKEN"), workflow: process.env.GITHUB_WORKFLOW || "build-apk.yml",
    ref: process.env.GITHUB_REF || "main"
  };
}
export async function gh(path, options = {}) {
  const c = config();
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${c.token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${body.slice(0, 500)}`);
  return body ? JSON.parse(body) : {};
}
export function json(res, status, data) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").send(JSON.stringify(data));
}
export function requirePost(req, res) {
  if (req.method !== "POST") { json(res, 405, { error: "POST required" }); return false; }
  const key = process.env.APP_ACCESS_KEY;
  if (key && req.headers["x-app-key"] !== key) { json(res, 401, { error: "Invalid access key" }); return false; }
  return true;
                                                                      }
