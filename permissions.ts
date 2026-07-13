:root {
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: #e7e9ee;
  background: #0b0d12;
  font-synthesis: none;
  --bg: #0b0d12;
  --panel: #151820;
  --panel-2: #1c202a;
  --line: #2a2f3b;
  --muted: #9ca3b3;
  --primary: #5865f2;
  --danger: #ed4245;
  --success: #3ba55d;
  --warning: #f0b232;
}
* { box-sizing: border-box; }
body { margin: 0; min-width: 320px; min-height: 100vh; background: var(--bg); }
a { color: #9ca8ff; text-decoration: none; }
a:hover { color: #c1c8ff; }
button, input, select, textarea { font: inherit; }
button { cursor: pointer; }
code { color: #d1d5db; font-family: "Cascadia Code", Consolas, monospace; font-size: .86em; }
.shell { min-height: 100vh; display: grid; grid-template-columns: 250px minmax(0, 1fr); }
.sidebar { position: sticky; top: 0; height: 100vh; padding: 22px 16px; background: #10131a; border-right: 1px solid var(--line); display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 800; letter-spacing: -.02em; }
.brand.large { justify-content: center; font-size: 1.15rem; }
.brand-mark { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 10px; background: linear-gradient(135deg, #5865f2, #8a5cf6); color: white; font-size: .8rem; }
.sidebar nav { display: grid; gap: 5px; margin-top: 28px; }
.sidebar nav a { padding: 10px 12px; border-radius: 8px; color: #b8becc; font-weight: 600; }
.sidebar nav a:hover, .sidebar nav a.active { color: white; background: #222737; }
.profile { margin-top: auto; border-top: 1px solid var(--line); padding-top: 16px; display: grid; grid-template-columns: 38px 1fr; gap: 9px; align-items: center; }
.profile img, .avatar-fallback { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; background: #2a3040; display: grid; place-items: center; }
.profile strong, .profile small { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.profile small { color: var(--muted); font-size: .7rem; margin-top: 2px; }
.link-button { grid-column: 1 / -1; border: 0; background: transparent; color: #aab2c2; text-align: left; padding: 5px 0; }
.content { padding: 34px; max-width: 1500px; width: 100%; margin: 0 auto; }
.page-header { display: flex; justify-content: space-between; align-items: center; gap: 20px; margin-bottom: 24px; }
.page-header h1 { margin: 0; font-size: 1.85rem; letter-spacing: -.035em; }
.page-header p { color: var(--muted); margin: 7px 0 0; }
.title-with-icon { display: flex; align-items: center; gap: 14px; }
.title-with-icon img { width: 58px; height: 58px; border-radius: 16px; object-fit: cover; }
.panel { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 20px; margin-bottom: 20px; box-shadow: 0 12px 35px rgba(0,0,0,.12); }
.panel h2 { margin: 0 0 16px; font-size: 1.1rem; }
.panel h3 { margin: 24px 0 4px; font-size: .95rem; }
.panel-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; }
.panel-header h2 { margin: 0; }
.panel-header small { display: block; color: var(--muted); margin-top: 4px; }
.stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 14px; margin-bottom: 20px; }
.stat { padding: 18px; border-radius: 13px; background: var(--panel); border: 1px solid var(--line); }
.stat span { display: block; color: var(--muted); font-size: .82rem; }
.stat strong { display: block; font-size: 1.8rem; margin-top: 7px; }
.card-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 13px; }
.guild-card { display: grid; grid-template-columns: 48px 1fr auto; align-items: center; gap: 12px; color: #e7e9ee; background: var(--panel-2); border: 1px solid var(--line); border-radius: 12px; padding: 14px; transition: border-color .15s, transform .15s; }
.guild-card:hover { border-color: #5965ef; transform: translateY(-1px); color: white; }
.guild-card img, .guild-icon { width: 48px; height: 48px; border-radius: 13px; object-fit: cover; background: #303646; display: grid; place-items: center; font-weight: 800; }
.guild-card strong, .guild-card small { display: block; }
.guild-card small { margin-top: 4px; color: var(--muted); }
.status-dot { width: 10px; height: 10px; border-radius: 50%; background: #5f6571; }
.status-dot.on { background: var(--success); box-shadow: 0 0 12px rgba(59,165,93,.6); }
.health-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
.health { border: 1px solid var(--line); background: var(--panel); border-radius: 12px; padding: 15px; }
.health strong, .health span { display: block; }
.health span { color: var(--muted); margin-top: 4px; }
.health.good { border-left: 4px solid var(--success); }.health.bad { border-left: 4px solid var(--danger); }.health.warn { border-left: 4px solid var(--warning); }
.button { display: inline-flex; align-items: center; justify-content: center; min-height: 39px; border-radius: 8px; border: 1px solid #3a4050; background: #252a36; color: white; padding: 8px 14px; font-weight: 700; }
.button:hover { background: #303644; }
.button.primary { background: var(--primary); border-color: var(--primary); }
.button.primary:hover { background: #6873f5; }
.button.danger { background: var(--danger); border-color: var(--danger); }
.button.small { min-height: 31px; padding: 5px 9px; font-size: .78rem; }
.button.full { width: 100%; }
.button:disabled { opacity: .5; cursor: not-allowed; }
.actions { display: flex; flex-wrap: wrap; gap: 9px; align-items: center; }
.alert { padding: 13px 15px; border-radius: 10px; border: 1px solid; margin: 12px 0; }
.alert.error { color: #ffb3b5; background: rgba(237,66,69,.1); border-color: rgba(237,66,69,.45); }
.alert.warning { color: #ffe0a1; background: rgba(240,178,50,.09); border-color: rgba(240,178,50,.4); }
.alert.success { color: #a8edba; background: rgba(59,165,93,.1); border-color: rgba(59,165,93,.4); }
.alert.info { color: #cbd0ff; background: rgba(88,101,242,.1); border-color: rgba(88,101,242,.4); }
.filters, .inline-form { display: flex; gap: 10px; margin-bottom: 16px; }
.filters input, .inline-form input { flex: 1; }
input, select, textarea { width: 100%; border: 1px solid #363c4a; color: #edf0f6; background: #0f1218; border-radius: 8px; padding: 10px 11px; outline: none; }
input:focus, select:focus, textarea:focus { border-color: #6873f5; box-shadow: 0 0 0 3px rgba(88,101,242,.15); }
textarea { resize: vertical; }
label { display: grid; gap: 7px; color: #cbd0da; font-weight: 600; font-size: .85rem; }
.form-panel > label { margin-bottom: 15px; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 14px; margin-bottom: 15px; }
.toggle-list { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; margin-bottom: 17px; }
.toggle-row { display: flex; flex-direction: row; align-items: center; justify-content: space-between; gap: 16px; padding: 14px; border-bottom: 1px solid var(--line); }
.toggle-row:last-child { border-bottom: 0; }
.toggle-row strong, .toggle-row small { display: block; }
.toggle-row small { color: var(--muted); margin-top: 3px; font-weight: 400; }
.toggle-row input { width: 20px; height: 20px; }
.role-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px,1fr)); gap: 8px; }
.role-check { grid-template-columns: auto 1fr auto; align-items: center; background: #10141b; border: 1px solid var(--line); border-radius: 8px; padding: 9px; }
.role-check input { width: 16px; height: 16px; }.role-check small { color: var(--warning); }
.help { color: var(--muted); font-size: .82rem; margin-top: 0; }
.confirm { grid-template-columns: auto 1fr; align-items: start; background: #10141b; padding: 13px; border-radius: 9px; margin: 15px 0; }
.confirm input { width: 18px; height: 18px; }
.table-wrap { width: 100%; overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 12px 11px; text-align: left; border-bottom: 1px solid var(--line); vertical-align: top; font-size: .84rem; }
th { color: var(--muted); text-transform: uppercase; letter-spacing: .05em; font-size: .68rem; }
tbody tr:last-child td { border-bottom: 0; }.truncate { max-width: 390px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.badge { display: inline-flex; border-radius: 999px; padding: 4px 8px; font-size: .67rem; font-weight: 800; letter-spacing: .02em; }
.badge.success { background: rgba(59,165,93,.15); color: #88dfa0; }.badge.danger { background: rgba(237,66,69,.15); color: #ff9a9d; }.badge.neutral { background: #2a303b; color: #c9ced8; }
.details { display: grid; grid-template-columns: 135px 1fr; gap: 11px 16px; margin: 0; }.details.compact { grid-template-columns: 100px 1fr; }
.details dt { color: var(--muted); }.details dd { margin: 0; overflow-wrap: anywhere; }.details dd p { margin-bottom: 0; }
.detail-grid { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(320px, .8fr); gap: 20px; }.detail-grid .panel { margin-bottom: 20px; }
.danger-zone { border-color: rgba(237,66,69,.45); }
.timeline { display: grid; gap: 12px; }.timeline > div { border-left: 3px solid #3b4354; padding-left: 13px; }.timeline strong, .timeline span { display: block; }.timeline span { color: var(--muted); font-size: .8rem; margin-top: 3px; }.timeline p { margin: 6px 0 0; }
.appeal-list { display: grid; gap: 13px; }.appeal-card { background: var(--panel-2); border: 1px solid var(--line); border-radius: 12px; padding: 16px; }.appeal-card textarea { margin-top: 10px; }.appeal-card .actions { margin-top: 10px; }
.auth-page { min-height: 100vh; display: grid; place-items: center; padding: 25px; background: radial-gradient(circle at 50% -10%, #262d58 0, #0b0d12 45%); }
.auth-card { width: min(470px, 100%); background: rgba(21,24,32,.95); border: 1px solid #303647; border-radius: 18px; padding: 30px; text-align: center; box-shadow: 0 30px 80px rgba(0,0,0,.4); }.auth-card.wide { width: min(680px, 100%); text-align: left; }.auth-card.wide .brand { justify-content: flex-start; }.auth-card h1 { font-size: 1.65rem; margin: 22px 0 10px; }.auth-card p { color: var(--muted); line-height: 1.6; }.auth-card label { text-align: left; margin-bottom: 14px; }.notice { color: var(--muted); font-size: .78rem; line-height: 1.5; padding: 13px; background: #10131a; border-radius: 9px; margin: 14px 0; }.muted-link { display: block; margin-top: 15px; color: var(--muted); font-size: .84rem; text-align: center; }
.state, .empty { display: flex; justify-content: center; align-items: center; gap: 10px; color: var(--muted); padding: 35px; }.spinner { width: 20px; height: 20px; border: 2px solid #3a4150; border-top-color: #8a95ff; border-radius: 50%; animation: spin .8s linear infinite; }@keyframes spin { to { transform: rotate(360deg); } }.standalone { max-width: 650px; margin: 100px auto; }
@media (max-width: 1000px) { .stat-grid { grid-template-columns: repeat(2,1fr); }.detail-grid { grid-template-columns: 1fr; } }
@media (max-width: 760px) { .shell { display: block; }.sidebar { position: static; width: 100%; height: auto; }.sidebar nav { grid-template-columns: repeat(2,1fr); }.profile { display: none; }.content { padding: 22px 15px; }.page-header { align-items: flex-start; flex-direction: column; }.stat-grid, .health-grid, .form-grid { grid-template-columns: 1fr; }.filters, .inline-form { flex-direction: column; }.details { grid-template-columns: 1fr; gap: 4px; }.details dt { margin-top: 10px; } }

.captcha-container {
  min-height: 70px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0.75rem 0;
}
