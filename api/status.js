import { config, gh, json, requirePost } from "./_github.js";
export default async function handler(req, res) {
  if (!requirePost(req, res)) return;
  try {
    const c = config();
    const buildId = String(req.body?.buildId || "").slice(0, 100);
    if (!/^conapk-\\d+-[a-f0-9]+$/.test(buildId)) return json(res, 400, { error: "Invalid build ID." });
    const runs = await gh(`/repos/${c.owner}/${c.repo}/actions/runs?event=workflow_dispatch&per_page=20`);
    const run = (runs.workflow_runs || []).find(r => r.display_title?.includes(buildId) || r.name?.includes(buildId));
    // Workflow run title matching can vary; releases are the authoritative completion signal.
    const releases = await gh(`/repos/${c.owner}/${c.repo}/releases?per_page=20`);
    const release = (releases || []).find(r => r.tag_name === buildId);
    if (release) {
      const assets = (release.assets || []).map(a => ({ name: a.name, url: a.browser_download_url }));
      return json(res, 200, { state: "completed", buildId, releaseUrl: release.html_url, assets });
    }
    if (run) return json(res, 200, { state: run.status === "completed" ? (run.conclusion || "failed") : run.status, buildId, runUrl: run.html_url });
    json(res, 200, { state: "queued", buildId, message: "Waiting for GitHub Actions to start." });
  } catch (e) { json(res, 500, { error: e.message || "Unable to check build." }); }
}
