export function buildCombinedHtml(files = []) {
  const htmlFile = files.find((f) => f.name.endsWith(".html")) || files[0];
  const cssFiles = files.filter((f) => f.name.endsWith(".css"));
  const jsFiles = files.filter((f) => f.name.endsWith(".js"));

  if (!htmlFile) {
    return "<!doctype html><html><body style='font-family:sans-serif;padding:24px;color:#94a3b8;background:#0a1214'>No previewable HTML file.</body></html>";
  }

  let doc = htmlFile.content || "";
  const cssBlock = cssFiles.map((f) => `<style>${f.content}</style>`).join("\n");
  const jsBlock = jsFiles.map((f) => `<script>${f.content}<\/script>`).join("\n");

  if (!/<html/i.test(doc)) {
    return `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />${cssBlock}</head><body>${doc}${jsBlock}</body></html>`;
  }

  if (cssBlock) {
    doc = /<\/head>/i.test(doc)
      ? doc.replace(/<\/head>/i, `${cssBlock}</head>`)
      : `${cssBlock}${doc}`;
  }
  if (jsBlock) {
    doc = /<\/body>/i.test(doc)
      ? doc.replace(/<\/body>/i, `${jsBlock}</body>`)
      : `${doc}${jsBlock}`;
  }
  return doc;
}

export const DEMO_ARTIFACT_VERSIONS = [
  {
    id: "v1",
    label: "v1 (Initial)",
    title: "Martian Colony Telemetry",
    type: "code",
    createdAt: new Date().toISOString(),
    files: [
      {
        name: "index.html",
        language: "html",
        content: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Ares-4 Colony Hub</title>
  </head>
  <body>
    <main class="hub">
      <header class="top">
        <div>
          <span class="badge">LIVE • SOL 412</span>
          <h1>Ares-4 Habitat Telemetry</h1>
        </div>
        <button id="boostBtn">Cycle O₂</button>
      </header>
      <section class="grid">
        <article class="card">
          <p class="label">Oxygen Level</p>
          <p class="value" id="o2">98.4%</p>
          <div class="bar"><div class="fill" id="o2Bar" style="width:98.4%"></div></div>
        </article>
        <article class="card">
          <p class="label">Solar Output</p>
          <p class="value" id="solar">142 kW</p>
          <div class="bar"><div class="fill teal" id="solarBar" style="width:78%"></div></div>
        </article>
        <article class="card">
          <p class="label">Dome Pressure</p>
          <p class="value">101.2 kPa</p>
          <div class="bar"><div class="fill" style="width:92%"></div></div>
        </article>
      </section>
      <p class="status" id="status">All habitat sectors nominal. Click "Cycle O₂" to run a scrub check.</p>
    </main>
  </body>
</html>`,
      },
      {
        name: "style.css",
        language: "css",
        content: `* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  min-height: 100vh;
  font-family: Inter, system-ui, sans-serif;
  background: radial-gradient(circle at 15% 20%, rgba(56,189,248,.22), transparent 45%), #050b0d;
  color: #f1f5f9;
  padding: 24px;
}
.hub { max-width: 860px; margin: 0 auto; }
.top { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 24px; flex-wrap: wrap; }
.badge { font-size: 11px; letter-spacing: .08em; color: #7dd3fc; background: rgba(56,189,248,.14); border: 1px solid rgba(56,189,248,.35); padding: 4px 10px; border-radius: 999px; display: inline-block; margin-bottom: 8px; }
h1 { font-size: 24px; font-weight: 700; }
button {
  background: linear-gradient(135deg, #2563eb, #8b5cf6);
  color: white; border: none; padding: 10px 18px; border-radius: 12px;
  font-weight: 600; cursor: pointer; transition: transform .15s, filter .15s;
}
button:hover { transform: translateY(-1px); filter: brightness(1.1); }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
.card {
  background: rgba(12, 24, 28, 0.72); border: 1px solid rgba(255,255,255,.09);
  border-radius: 18px; padding: 20px; backdrop-filter: blur(12px);
}
.label { color: #94a3b8; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; }
.value { font-size: 30px; font-weight: 700; margin: 10px 0 14px; }
.bar { height: 6px; background: rgba(255,255,255,.08); border-radius: 999px; overflow: hidden; }
.fill { height: 100%; background: linear-gradient(90deg, #3b82f6, #38bdf8); border-radius: 999px; transition: width .4s ease; }
.fill.teal { background: linear-gradient(90deg, #38bdf8, #8b5cf6); }
.status { margin-top: 20px; color: #94a3b8; font-size: 13px; }`,
      },
      {
        name: "script.js",
        language: "javascript",
        content: `const btn = document.getElementById("boostBtn");
const o2 = document.getElementById("o2");
const o2Bar = document.getElementById("o2Bar");
const solar = document.getElementById("solar");
const solarBar = document.getElementById("solarBar");
const status = document.getElementById("status");

btn.addEventListener("click", () => {
  const nextO2 = (96 + Math.random() * 3.8).toFixed(1);
  const nextSolar = Math.round(125 + Math.random() * 48);
  o2.textContent = nextO2 + "%";
  o2Bar.style.width = nextO2 + "%";
  solar.textContent = nextSolar + " kW";
  solarBar.style.width = Math.min(100, Math.round((nextSolar / 180) * 100)) + "%";
  status.textContent = "Scrubber cycle complete at " + new Date().toLocaleTimeString() + ". Reserves optimal.";
});`,
      },
    ],
  },
];

export function downloadTextFile(fileName, content) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
