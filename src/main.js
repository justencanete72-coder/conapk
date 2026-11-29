import "./style.css";

const app = document.querySelector("#app");
app.innerHTML = `
<header class="topbar"><a class="brand" href="#"><span class="brand-mark">C</span><span>ConApk<span class="muted">.</span></span></a><div class="top-right"><span class="status-dot"></span><span>WEB TO APK BUILDER</span></div></header>
<main>
  <section class="hero"><div class="eyebrow"><span></span> ANDROID APP BUILDER</div><h1>Turn your website<br><span>into an app.</span></h1><p class="hero-copy">Package a live website or your own HTML project into an installable Android APK. No Android Studio needed on your phone.</p></section>
  <section class="workspace">
    <div class="panel">
      <div class="panel-head"><div><div class="step">01 / SOURCE</div><h2>Choose your source</h2></div><span class="pill">2 METHODS</span></div>
      <div class="tabs"><button class="tab active" data-mode="url">Website URL</button><button class="tab" data-mode="zip">HTML / ZIP</button></div>
      <div id="urlBox" class="source-box"><label for="websiteUrl">WEBSITE ADDRESS</label><div class="url-input"><span>https://</span><input id="websiteUrl" type="url" placeholder="yourwebsite.com" value=""></div><small>Use a publicly accessible website. HTTPS is recommended.</small></div>
      <div id="zipBox" class="source-box hidden"><label for="zipFile">PROJECT ZIP FILE</label><label class="dropzone" for="zipFile"><span class="upload-icon">↑</span><strong id="fileLabel">Choose a ZIP project</strong><span>ZIP archive · max 2 MB</span><input id="zipFile" type="file" accept=".zip,application/zip"></label><small>ZIP should contain index.html at its root, or inside one top-level folder.</small></div>
    </div>
    <div class="panel">
      <div class="panel-head"><div><div class="step">02 / CONFIGURATION</div><h2>Customize your app</h2></div><span class="pill">ANDROID</span></div>
      <div class="field-grid"><div class="field full"><label for="appName">APP NAME</label><input id="appName" maxlength="40" value="My Web App" placeholder="My App"></div><div class="field full"><label for="packageName">PACKAGE NAME</label><input id="packageName" value="com.example.mywebapp" placeholder="com.example.myapp"><small>Must be unique, e.g. com.yourname.game</small></div></div>
      <div class="build-options"><div><strong>Build outputs</strong><span>Debug + Release APK</span></div><span class="check">✓</span></div>
      <button id="buildBtn" class="build-btn"><span>Build Android APK</span><b>↗</b></button>
      <p class="fineprint">By building, you confirm you own or have permission to package the supplied website and its content.</p>
    </div>
  </section>
  <section id="progress" class="panel progress hidden"><div class="panel-head"><div><div class="step">03 / BUILD STATUS</div><h2 id="statusTitle">Preparing build</h2></div><span id="statePill" class="pill">QUEUED</span></div><p id="statusText">Your build has been submitted.</p><div class="progress-track"><i></i></div><div class="build-id" id="buildId"></div><div id="downloadArea"></div></section>
  <section class="steps"><div><span>01</span><strong>Upload</strong><p>Enter a URL or upload your zipped HTML project.</p></div><div><span>02</span><strong>Build</strong><p>GitHub Actions compiles a native Android WebView app.</p></div><div><span>03</span><strong>Install</strong><p>Download the APK and install it on your Android device.</p></div></section>
</main>
<footer><span>ConApk Web2APK</span><span>Built for creators · Android</span></footer>
<div id="toast" role="status"></div>`;

let mode = "url", currentBuild = null, pollTimer = null;
const $ = id => document.getElementById(id);
function toast(message) { const t=$("toast"); t.textContent=message; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),4000); }
document.querySelectorAll(".tab").forEach(btn => btn.addEventListener("click", () => {
  mode=btn.dataset.mode;
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b===btn));
  $("urlBox").classList.toggle("hidden",mode!=="url"); $("zipBox").classList.toggle("hidden",mode!=="zip");
}));
$("zipFile").addEventListener("change", e => { const f=e.target.files[0]; $("fileLabel").textContent=f?`${f.name} · ${(f.size/1024).toFixed(0)} KB`:"Choose a ZIP project"; });
function setBusy(b) { $("buildBtn").disabled=b; $("buildBtn").innerHTML=b?'<span>Submitting build…</span><b>…</b>':'<span>Build Android APK</span><b>↗</b>'; }
function validPackage(v) { return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,5}$/.test(v); }
async function startBuild() {
  const appName=$("appName").value.trim(), packageName=$("packageName").value.trim();
  if(!appName) return toast("Enter an app name.");
  if(!validPackage(packageName)) return toast("Enter a valid package name, e.g. com.example.game");
  const payload={mode,appName,packageName};
  if(mode==="url") {
    if(!$("websiteUrl").value.trim()) return toast("Enter a website URL.");
    payload.url=$("websiteUrl").value.trim();
  } else {
    const file=$("zipFile").files[0];
    if(!file) return toast("Choose a ZIP file first.");
    if(file.size>2*1024*1024) return toast("ZIP file must be 2 MB or smaller.");
    payload.zipBase64=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(",")[1]);r.onerror=reject;r.readAsDataURL(file);});
  }
  setBusy(true);
  try {
    const response=await fetch("/api/build",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data=await response.json(); if(!response.ok) throw new Error(data.error||"Build request failed.");
    currentBuild=data.buildId; $("progress").classList.remove("hidden"); $("buildId").textContent=`BUILD ID  ${currentBuild}`;
    $("statusTitle").textContent="Build queued"; $("statusText").textContent=data.message;
    $("downloadArea").innerHTML=""; $("progress").scrollIntoView({behavior:"smooth",block:"center"});
    if(pollTimer) clearInterval(pollTimer); pollStatus(); pollTimer=setInterval(pollStatus,12000);
  } catch(e) { toast(e.message); } finally { setBusy(false); }
}
async function pollStatus() {
  if(!currentBuild) return;
  try {
    const r=await fetch("/api/status",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({buildId:currentBuild})});
    const d=await r.json(); if(!r.ok) throw new Error(d.error||"Status check failed.");
    $("statePill").textContent=d.state.toUpperCase(); $("statusTitle").textContent=d.state==="completed"?"Your APK is ready":d.state==="queued"?"Build queued":d.state==="in_progress"?"Building your app":`Build ${d.state}`;
    $("statusText").textContent=d.state==="completed"?"Your APK files have been published in a GitHub Release.":d.message|| (d.runUrl?"Build is running on GitHub Actions.":"Waiting for the build runner.");
    if(d.runUrl) $("statusText").innerHTML=`Build is running. <a target="_blank" rel="noopener" href="${d.runUrl}">View GitHub Actions ↗</a>`;
    if(d.state==="completed") {
      clearInterval(pollTimer); $("downloadArea").innerHTML=`<div class="downloads">${(d.assets||[]).map(a=>`<a class="download" href="${a.url}" target="_blank" rel="noopener">↓ Download ${a.name}</a>`).join("")}<a class="release-link" href="${d.releaseUrl}" target="_blank" rel="noopener">Open build release ↗</a></div>`;
    }
    if(["failure","failed","cancelled","timed_out","action_required"].includes(d.state)) { clearInterval(pollTimer); if(d.runUrl) $("downloadArea").innerHTML=`<a href="${d.runUrl}" target="_blank" rel="noopener">View build logs ↗</a>`; }
  } catch(e) { $("statusText").textContent=e.message; }
}
$("buildBtn").addEventListener("click",startBuild);
  
