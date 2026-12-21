// All colors are DSH theme tokens (or color-mix derivations of them), so the
// panel follows light/dark switching without a second local theme.
export const CSS = String.raw`
.sa-shell, .sa-modal-layer, .sa-toast {
  --brand: var(--dsw-alias-brand-primary);
  --success: var(--dsw-alias-state-success-primary);
  --warn: var(--dsw-alias-state-warn-primary);
  --error: var(--dsw-alias-state-error-primary);
  --idle: var(--dsw-alias-state-idle-primary);
  --bg-base: var(--dsw-alias-bg-base);
  --bg-1: var(--dsw-alias-bg-layer-1);
  --bg-2: var(--dsw-alias-bg-layer-2);
  --bg-overlay: var(--dsw-alias-bg-overlay);
  --border: var(--dsw-alias-border-l1);
  --border-strong: var(--dsw-alias-border-l2);
  --text: var(--dsw-alias-label-primary);
  --muted: var(--dsw-alias-label-secondary);
  color: var(--text);
}
.sa-shell, .sa-shell *, .sa-modal-layer, .sa-modal-layer *, .sa-toast, .sa-toast * { box-sizing: border-box; }
.sa-shell {
  height: 100%;
  width: 100%;
  min-height: 0;
  min-width: 0;
  background: var(--bg-base);
  color: var(--text);
  font: inherit;
  font-size: 13px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
:where(.sa-shell, .sa-modal-layer) button { font: inherit; color: inherit; }
.sa-icon { flex: 0 0 auto; display: inline-block; vertical-align: middle; }
.sa-spinner {
  width: 16px; height: 16px; flex: 0 0 auto; border-radius: 50%;
  border: 2px solid color-mix(in srgb, var(--brand) 22%, transparent);
  border-top-color: var(--brand);
  animation: sa-spin .8s linear infinite;
}
.sa-eyebrow { font-size: 10px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
.sa-app {
  display: grid; grid-template-columns: 280px minmax(0, 1fr);
  height: 100%; min-height: 0; width: 100%;
  background: var(--bg-base);
}

/* ───────────── Sidebar ───────────── */
.sa-side {
  min-width: 0; min-height: 0; display: flex; flex-direction: column;
  background: var(--dsw-specific-sidebar-fill, var(--bg-1));
  border-right: 1px solid var(--border);
}
.sa-side-top { padding: 16px 15px 0; flex: 0 0 auto; }
.sa-brand { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; min-width: 0; }
.sa-logo {
  width: 36px; height: 36px; flex: 0 0 auto; display: flex; align-items: center; justify-content: center;
  border-radius: 11px; border: 1px solid color-mix(in srgb, var(--brand) 26%, var(--border));
  background: linear-gradient(135deg, color-mix(in srgb, var(--brand) 16%, var(--bg-1)), color-mix(in srgb, var(--brand) 5%, var(--bg-1)));
  color: var(--brand);
}
.sa-brand-copy { flex: 1; min-width: 0; }
.sa-brand-title { font-size: 16px; line-height: 1.25; font-weight: 700; letter-spacing: .01em; }
.sa-brand-sub { margin-top: 3px; font-size: 8.5px; line-height: 1.2; font-weight: 700; letter-spacing: .15em; color: var(--muted); }
.sa-brand .sa-iconbtn { margin-left: auto; flex: 0 0 auto; }
.sa-new-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  width: 100%; height: 36px; padding: 0 12px; border: 1px solid var(--brand); border-radius: 10px;
  background: var(--brand); color: var(--bg-base); font-size: 12.5px; font-weight: 650; cursor: pointer;
  transition: background .15s, border-color .15s, transform .15s;
}
.sa-new-btn:hover { background: color-mix(in srgb, var(--brand) 87%, var(--text)); border-color: color-mix(in srgb, var(--brand) 87%, var(--text)); }
.sa-new-btn:active { transform: translateY(1px); }
.sa-install-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  width: 100%; height: 34px; margin-top: 6px; padding: 0 12px; border: 1px solid var(--border-strong); border-radius: 10px;
  background: var(--bg-1); color: var(--text); font-size: 12px; font-weight: 600; cursor: pointer;
  transition: background .15s, border-color .15s, color .15s, transform .15s;
}
.sa-install-btn:hover { border-color: color-mix(in srgb, var(--brand) 45%, var(--border-strong)); background: var(--bg-2); color: var(--brand); }
.sa-install-btn:active { transform: translateY(1px); }
.sa-search { position: relative; margin-top: 10px; }
.sa-search > .sa-icon { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
.sa-search input {
  width: 100%; padding: 8px 10px 8px 32px; border: 1px solid var(--border); border-radius: 10px;
  background: var(--bg-base); color: var(--text); font: inherit; font-size: 12.5px; line-height: 1.45; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.sa-search input::placeholder { color: var(--muted); opacity: .82; }
.sa-search input:focus { border-color: var(--brand); box-shadow: 0 0 0 2px color-mix(in srgb, var(--brand) 15%, transparent); }
.sa-filters { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 10px; }
.sa-filter {
  display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--border); border-radius: 99px;
  padding: 3px 8px; background: transparent; color: var(--muted); font-size: 11px; font-weight: 600; line-height: 1.4;
  white-space: nowrap; cursor: pointer; transition: background .15s, color .15s, border-color .15s;
}
.sa-filter:hover { background: var(--bg-1); color: var(--text); }
.sa-filter.is-active { background: color-mix(in srgb, var(--brand) 12%, transparent); border-color: color-mix(in srgb, var(--brand) 40%, var(--border-strong)); color: var(--brand); }
.sa-filter-count { opacity: .7; font-variant-numeric: tabular-nums; }
.sa-list-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 16px 6px; flex: 0 0 auto; font-size: 11px; color: var(--muted); }
.sa-list-heading strong { font-size: 11.5px; font-weight: 650; color: var(--text); }
.sa-list-heading span { font-variant-numeric: tabular-nums; }
.sa-skill-list { flex: 1; min-height: 0; overflow-y: auto; padding: 0 9px 12px; display: flex; flex-direction: column; gap: 4px; }
.sa-skill-card {
  position: relative; display: flex; flex-direction: column; gap: 5px; width: 100%;
  padding: 9px 10px 8px 11px; border: 1px solid transparent; border-radius: 11px; background: transparent;
  text-align: left; cursor: pointer; color: inherit; transition: background .15s, border-color .15s;
}
.sa-skill-card:hover { background: var(--bg-1); }
.sa-skill-card.is-selected { background: color-mix(in srgb, var(--brand) 8%, var(--bg-1)); border-color: color-mix(in srgb, var(--brand) 32%, var(--border)); }
.sa-skill-card.is-selected::before { content: ""; position: absolute; left: 0; top: 9px; bottom: 9px; width: 2px; border-radius: 2px; background: var(--brand); }
.sa-card-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.sa-card-name { flex: 1; min-width: 0; font-size: 13px; font-weight: 650; line-height: 1.4; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sa-card-version { flex: 0 0 auto; padding: 1px 5px; border-radius: 5px; background: var(--bg-2); color: var(--muted); font-size: 10px; line-height: 1.4; font-variant-numeric: tabular-nums; }
.sa-card-lock { color: var(--muted); display: inline-flex; align-items: center; }
.sa-card-desc { margin: 0; min-height: 16px; color: var(--muted); font-size: 12px; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.sa-card-desc.is-invalid { color: var(--warn); }
.sa-card-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin-top: 1px; }
.sa-mini {
  display: inline-flex; align-items: center; gap: 3px; padding: 1px 5px 1px 4px; border: 1px solid transparent; border-radius: 5px;
  font-size: 10.5px; font-weight: 600; line-height: 1.4; white-space: nowrap;
}
.sa-mini .sa-icon { width: 11px; height: 11px; }
.sa-mini.is-on { color: var(--success); background: color-mix(in srgb, var(--success) 9%, transparent); border-color: color-mix(in srgb, var(--success) 17%, transparent); }
.sa-mini.is-off { color: var(--muted); background: color-mix(in srgb, var(--muted) 6%, transparent); }
.sa-mini.is-warn { color: var(--warn); background: color-mix(in srgb, var(--warn) 8%, transparent); border-color: color-mix(in srgb, var(--warn) 17%, transparent); }
.sa-mini.is-info { color: var(--brand); background: color-mix(in srgb, var(--brand) 8%, transparent); border-color: color-mix(in srgb, var(--brand) 17%, transparent); }
.sa-mini.is-danger { color: var(--error); background: color-mix(in srgb, var(--error) 8%, transparent); border-color: color-mix(in srgb, var(--error) 17%, transparent); }
.sa-list-empty { padding: 24px 14px; text-align: center; color: var(--muted); font-size: 12px; line-height: 1.65; }
.sa-list-empty strong { display: block; color: var(--text); font-weight: 650; margin-bottom: 2px; }
.sa-side-foot { flex: 0 0 auto; display: flex; align-items: center; gap: 6px; padding: 9px 15px; border-top: 1px solid var(--border); font-size: 10.5px; color: var(--muted); min-width: 0; }
.sa-side-foot .sa-icon { color: var(--muted); }
.sa-foot-path { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* ───────────── Main column & selected Skill header ───────────── */
.sa-main { min-width: 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
.sa-skill-head { flex: 0 0 auto; padding: 17px 22px 14px; border-bottom: 1px solid var(--border); background: var(--bg-base); }
.sa-title-row { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
.sa-avatar {
  width: 42px; height: 42px; flex: 0 0 auto; display: flex; align-items: center; justify-content: center;
  border-radius: 13px; border: 1px solid color-mix(in srgb, var(--brand) 28%, var(--border));
  background: linear-gradient(135deg, color-mix(in srgb, var(--brand) 23%, var(--bg-1)), color-mix(in srgb, var(--brand) 8%, var(--bg-1)));
  color: var(--brand);
}
.sa-title-wrap { flex: 1; min-width: 0; }
.sa-title-kicker { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 10px; font-weight: 650; color: var(--muted); letter-spacing: .04em; }
.sa-title-kicker .sa-kicker-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--brand); flex: 0 0 auto; }
.sa-root-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 260px; }
.sa-skill-name { margin: 2px 0 0; font-size: 22px; line-height: 1.25; font-weight: 700; letter-spacing: -.015em; overflow-wrap: anywhere; }
.sa-skill-desc { margin: 5px 0 0; max-width: 980px; color: var(--muted); font-size: 12.5px; line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.sa-head-actions { flex: 0 0 auto; display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 6px; }
.sa-status-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
.sa-stat { min-width: 0; padding: 8px 10px; border: 1px solid var(--border); border-radius: 11px; background: var(--bg-1); }
.sa-stat.is-success { border-color: color-mix(in srgb, var(--success) 27%, var(--border)); background: color-mix(in srgb, var(--success) 4%, var(--bg-1)); }
.sa-stat.is-warn { border-color: color-mix(in srgb, var(--warn) 28%, var(--border)); background: color-mix(in srgb, var(--warn) 4%, var(--bg-1)); }
.sa-stat.is-brandish { border-color: color-mix(in srgb, var(--brand) 25%, var(--border)); background: color-mix(in srgb, var(--brand) 4%, var(--bg-1)); }
.sa-stat-head { display: flex; align-items: center; gap: 5px; color: var(--muted); font-size: 10.5px; font-weight: 650; line-height: 1.4; letter-spacing: .035em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sa-stat-value { display: flex; align-items: center; gap: 5px; min-width: 0; margin-top: 2px; color: var(--text); font-size: 13px; font-weight: 650; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sa-stat.is-success .sa-stat-value { color: var(--success); }
.sa-stat.is-warn .sa-stat-value { color: var(--warn); }
.sa-stat.is-brandish .sa-stat-value { color: var(--brand); }
.sa-stat-sub { margin-top: 2px; color: var(--muted); font-size: 11px; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sa-stat-sub.is-wrap { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.sa-banner { display: flex; align-items: flex-start; gap: 7px; margin-top: 9px; padding: 7px 10px; border-radius: 9px; border: 1px solid color-mix(in srgb, var(--warn) 30%, var(--border)); background: color-mix(in srgb, var(--warn) 7%, var(--bg-1)); color: var(--warn); font-size: 11.5px; line-height: 1.5; }
.sa-banner .sa-icon { margin-top: 1px; }

/* ───────────── Workspace layout ───────────── */
.sa-workspace { flex: 1; min-height: 0; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) 340px; }
.sa-center { min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--bg-base); }
.sa-stage-head { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 18px 7px; }
.sa-stage-title { display: flex; align-items: center; gap: 7px; margin: 0; color: var(--text); font-size: 12.5px; font-weight: 650; line-height: 1.4; }
.sa-stage-title .sa-icon { color: var(--brand); }
.sa-stage-hint { display: flex; align-items: center; gap: 5px; color: var(--muted); font-size: 11px; line-height: 1.4; text-align: right; }
.sa-graph-wrap { flex: 1; min-height: 0; overflow: auto; padding: 4px 16px 16px; }
.sa-graph {
  position: relative; width: 100%; min-height: 280px; padding: 18px 18px 22px; border: 1px solid var(--border); border-radius: 18px;
  background-color: color-mix(in srgb, var(--bg-1) 82%, var(--bg-base));
  background-image: radial-gradient(color-mix(in srgb, var(--muted) 21%, transparent) 1px, transparent 1px);
  background-size: 18px 18px; overflow: hidden;
}
.sa-edges { position: absolute; inset: 0; z-index: 0; pointer-events: none; overflow: visible; }
.sa-edge { fill: none; stroke: var(--sa-tone, var(--brand)); stroke-width: 1.6; stroke-linecap: round; opacity: .42; }
.sa-root-row { position: relative; z-index: 2; display: flex; justify-content: center; }
.sa-root-node {
  display: flex; align-items: center; gap: 12px; max-width: min(100%, 430px); min-width: min(238px, 100%); padding: 11px 20px 11px 13px;
  border: 1px solid color-mix(in srgb, var(--brand) 42%, var(--border)); border-radius: 18px; text-align: left; cursor: pointer;
  background: linear-gradient(135deg, color-mix(in srgb, var(--brand) 17%, var(--bg-1)), var(--bg-1) 72%);
  box-shadow: 0 8px 24px color-mix(in srgb, var(--brand) 8%, transparent);
  transition: transform .16s, box-shadow .16s, border-color .16s;
}
.sa-root-node:hover { transform: translateY(-1px); border-color: color-mix(in srgb, var(--brand) 62%, var(--border)); box-shadow: 0 10px 28px color-mix(in srgb, var(--brand) 13%, transparent); }
.sa-root-node.is-active { border-color: var(--brand); box-shadow: 0 0 0 2px color-mix(in srgb, var(--brand) 22%, transparent), 0 10px 28px color-mix(in srgb, var(--brand) 12%, transparent); }
.sa-root-seal { flex: 0 0 auto; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border: 1px solid color-mix(in srgb, var(--brand) 26%, var(--border)); border-radius: 13px; background: color-mix(in srgb, var(--brand) 15%, var(--bg-2)); color: var(--brand); }
.sa-root-copy { min-width: 0; flex: 1; }
.sa-root-kicker { color: var(--brand); font-size: 9px; font-weight: 750; letter-spacing: .12em; line-height: 1.3; text-transform: uppercase; }
.sa-root-name { margin-top: 2px; color: var(--text); font-size: 18px; font-weight: 700; line-height: 1.25; letter-spacing: -.01em; overflow-wrap: anywhere; }
.sa-root-meta { margin-top: 3px; color: var(--muted); font-size: 10.5px; line-height: 1.35; }
.sa-root-edit-dot { align-self: flex-start; flex: 0 0 auto; margin-left: 2px; padding: 1px 5px; border-radius: 5px; color: var(--brand); background: color-mix(in srgb, var(--brand) 11%, transparent); font-size: 9.5px; font-weight: 650; }
.sa-graph-cols { position: relative; z-index: 1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 22px; align-items: start; max-width: 880px; margin: 18px auto 0; }
.sa-graph-cols.is-single { grid-template-columns: minmax(0, 460px); justify-content: center; }
.sa-graph-col { display: flex; flex-direction: column; gap: 13px; min-width: 0; }
.sa-branch { --sa-tone: var(--brand); min-width: 0; border: 1px solid color-mix(in srgb, var(--sa-tone) 24%, var(--border)); border-radius: 14px; background: var(--bg-1); overflow: hidden; transition: border-color .16s, box-shadow .16s; }
.sa-branch:hover { border-color: color-mix(in srgb, var(--sa-tone) 48%, var(--border)); box-shadow: 0 7px 20px color-mix(in srgb, var(--text) 7%, transparent); }
.sa-branch.is-active { border-color: var(--sa-tone); box-shadow: 0 0 0 2px color-mix(in srgb, var(--sa-tone) 20%, transparent); }
.sa-branch-main { display: block; width: 100%; padding: 11px 12px 9px; border: 0; background: transparent; text-align: left; cursor: pointer; color: inherit; }
.sa-branch-head { display: flex; align-items: flex-start; gap: 7px; min-width: 0; margin-bottom: 5px; }
.sa-branch-icon { width: 24px; height: 24px; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; color: var(--sa-tone); background: color-mix(in srgb, var(--sa-tone) 13%, var(--bg-2)); }
.sa-branch-label { flex: 1; min-width: 0; color: var(--text); font-size: 13px; font-weight: 650; line-height: 1.45; overflow-wrap: anywhere; }
.sa-branch-kind { flex: 0 0 auto; padding: 1px 6px; border: 1px solid var(--border); border-radius: 99px; color: var(--muted); background: color-mix(in srgb, var(--bg-2) 72%, transparent); font-size: 10px; font-weight: 600; line-height: 1.5; white-space: nowrap; }
.sa-branch-text { margin: 0; color: color-mix(in srgb, var(--text) 82%, var(--muted)); font-size: 12.5px; line-height: 1.62; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
.sa-branch-chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; }
.sa-chip { max-width: 100%; padding: 1px 6px; border-radius: 6px; background: var(--bg-2); color: var(--muted); font-size: 10px; line-height: 1.55; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sa-branch-children { display: flex; flex-direction: column; gap: 1px; padding: 5px 6px 6px; border-top: 1px dashed var(--border); background: color-mix(in srgb, var(--bg-2) 36%, transparent); }
.sa-child-row { display: flex; align-items: center; gap: 6px; width: 100%; min-width: 0; padding: 5px 7px 5px calc(7px + var(--depth, 0) * 12px); border: 0; border-radius: 7px; background: transparent; text-align: left; color: var(--muted); font-size: 11.5px; line-height: 1.45; cursor: pointer; }
.sa-child-row:hover { color: var(--text); background: color-mix(in srgb, var(--sa-tone) 8%, transparent); }
.sa-child-row.is-active { color: var(--text); background: color-mix(in srgb, var(--sa-tone) 13%, transparent); }
.sa-child-bullet { width: 5px; height: 5px; flex: 0 0 auto; border-radius: 50%; background: var(--sa-tone); opacity: .68; }
.sa-child-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sa-child-count { flex: 0 0 auto; padding: 0 4px; border: 1px solid var(--border); border-radius: 99px; background: var(--bg-1); font-size: 9px; line-height: 1.45; }
.sa-graph-empty { max-width: 460px; margin: 15px auto 0; padding: 11px 13px; border: 1px dashed var(--border-strong); border-radius: 12px; color: var(--muted); font-size: 11.5px; line-height: 1.6; text-align: center; }
.sa-tone-brand { --sa-tone: var(--brand); }
.sa-tone-success { --sa-tone: var(--success); }
.sa-tone-warn { --sa-tone: var(--warn); }
.sa-tone-idle { --sa-tone: var(--idle); }
.sa-tone-danger { --sa-tone: var(--error); }

/* ───────────── Developer dock: node-level editor ───────────── */
.sa-editor-dock { flex: 0 0 auto; max-height: 47%; overflow-y: auto; padding: 9px 16px 12px; border-top: 1px solid var(--border); background: var(--bg-1); }
.sa-editor-idle { display: flex; align-items: center; gap: 10px; padding: 8px 2px 6px; color: var(--muted); font-size: 11.5px; line-height: 1.55; }
.sa-editor-idle-icon { width: 30px; height: 30px; flex: 0 0 auto; display: flex; align-items: center; justify-content: center; border-radius: 9px; color: var(--brand); background: color-mix(in srgb, var(--brand) 10%, var(--bg-2)); }
.sa-editor-idle-copy { flex: 1; min-width: 0; }
.sa-editor-idle-copy strong { display: block; color: var(--text); font-size: 12px; font-weight: 650; }
.sa-editor-idle-copy span { display: block; margin-top: 1px; font-size: 10.5px; line-height: 1.5; color: var(--muted); }
.sa-editor-head { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; min-width: 0; }
.sa-editor-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--sa-tone, var(--brand)); flex: 0 0 auto; }
.sa-editor-kicker { color: var(--muted); font-size: 10px; font-weight: 650; letter-spacing: .05em; text-transform: uppercase; }
.sa-editor-title { color: var(--text); font-size: 12.5px; font-weight: 650; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 55%; }
.sa-editor-state { display: inline-flex; align-items: center; gap: 4px; color: var(--muted); font-size: 10.5px; white-space: nowrap; }
.sa-editor-state.is-dirty { color: var(--warn); }
.sa-editor-state.is-readonly { color: var(--idle); }
.sa-editor-spacer { flex: 1; }
.sa-editor-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 9px 11px; margin-top: 8px; }
.sa-field { min-width: 0; }
.sa-field-wide { grid-column: 1 / -1; }
.sa-field-label { display: flex; align-items: baseline; gap: 7px; min-width: 0; margin-bottom: 4px; color: var(--text); font-size: 11px; font-weight: 650; line-height: 1.4; }
.sa-field-hint { flex: 1; min-width: 0; color: var(--muted); font-size: 10.5px; font-weight: 400; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sa-input, .sa-textarea {
  display: block; width: 100%; border: 1px solid var(--border-strong); border-radius: 9px; background: var(--bg-base); color: var(--text);
  padding: 7px 9px; font: inherit; font-size: 12px; line-height: 1.55; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.sa-textarea { resize: vertical; min-height: 54px; }
.sa-input:focus, .sa-textarea:focus { border-color: var(--brand); box-shadow: 0 0 0 2px color-mix(in srgb, var(--brand) 16%, transparent); }
.sa-input:disabled, .sa-textarea:disabled { opacity: .68; cursor: not-allowed; background: var(--bg-2); }
.sa-input::placeholder, .sa-textarea::placeholder, .sa-ai-input::placeholder, .sa-raw-editor::placeholder { color: var(--muted); opacity: .8; }
.sa-editor-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.sa-editor-shortcut { color: var(--muted); font-size: 10.5px; white-space: nowrap; }
.sa-conflict { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin-top: 7px; padding: 6px 9px; border: 1px solid color-mix(in srgb, var(--warn) 30%, var(--border)); border-radius: 8px; background: color-mix(in srgb, var(--warn) 7%, var(--bg-1)); color: var(--warn); font-size: 11px; line-height: 1.5; }
.sa-resource-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.sa-resource-item { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; padding: 4px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-base); color: var(--muted); font-size: 11px; line-height: 1.4; }
.sa-resource-item .sa-icon { color: var(--brand); }
.sa-resource-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 230px; }
.sa-resource-note { color: var(--muted); font-size: 10.5px; line-height: 1.55; margin-top: 8px; }

/* ───────────── Generic buttons ───────────── */
.sa-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 6px 10px; border: 1px solid var(--border-strong); border-radius: 9px;
  background: var(--bg-1); color: var(--text); font-size: 11.5px; font-weight: 600; line-height: 1.35; white-space: nowrap; cursor: pointer;
  transition: background .15s, border-color .15s, color .15s, opacity .15s;
}
.sa-btn:hover:not(:disabled) { background: var(--bg-2); border-color: color-mix(in srgb, var(--muted) 32%, var(--border-strong)); }
.sa-btn:disabled { opacity: .45; cursor: not-allowed; }
.sa-btn-primary { background: var(--brand); border-color: var(--brand); color: var(--bg-base); }
.sa-btn-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--brand) 87%, var(--text)); border-color: color-mix(in srgb, var(--brand) 87%, var(--text)); }
.sa-btn-danger { color: var(--error); border-color: color-mix(in srgb, var(--error) 32%, var(--border-strong)); background: transparent; }
.sa-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, var(--error) 9%, var(--bg-1)); border-color: var(--error); }
.sa-btn-danger-solid { color: var(--bg-base); background: var(--error); border-color: var(--error); }
.sa-btn-danger-solid:hover:not(:disabled) { background: color-mix(in srgb, var(--error) 86%, var(--text)); border-color: color-mix(in srgb, var(--error) 86%, var(--text)); }
.sa-iconbtn { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; flex: 0 0 auto; padding: 0; border: 1px solid transparent; border-radius: 9px; background: transparent; color: var(--muted); cursor: pointer; transition: background .15s, color .15s; }
.sa-iconbtn:hover:not(:disabled) { background: var(--bg-2); color: var(--text); }
.sa-iconbtn:disabled { opacity: .4; cursor: not-allowed; }
.sa-iconbtn.is-danger:hover:not(:disabled) { color: var(--error); background: color-mix(in srgb, var(--error) 9%, transparent); }
.sa-shell button:focus-visible, .sa-modal-layer button:focus-visible, .sa-shell input:focus-visible, .sa-shell textarea:focus-visible, .sa-modal-layer input:focus-visible, .sa-modal-layer textarea:focus-visible, .sa-shell [role="option"]:focus-visible {
  outline: 2px solid var(--brand); outline-offset: 2px;
}

/* ───────────── AI co-author ───────────── */
.sa-ai { min-width: 0; min-height: 0; display: flex; flex-direction: column; border-left: 1px solid var(--border); background: linear-gradient(180deg, color-mix(in srgb, var(--brand) 4%, var(--bg-1)), var(--bg-1) 185px); }
.sa-ai-head { flex: 0 0 auto; display: flex; flex-direction: column; gap: 8px; padding: 12px 14px 10px; border-bottom: 1px solid var(--border); }
.sa-ai-title-row { display: flex; align-items: center; gap: 8px; min-width: 0; }
.sa-ai-badge { width: 28px; height: 28px; flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; border: 1px solid color-mix(in srgb, var(--brand) 25%, var(--border)); border-radius: 9px; color: var(--brand); background: color-mix(in srgb, var(--brand) 13%, var(--bg-2)); }
.sa-ai-title-copy { flex: 1; min-width: 0; }
.sa-ai-title { margin: 0; color: var(--text); font-size: 13.5px; font-weight: 700; line-height: 1.35; }
.sa-ai-subtitle { margin-top: 1px; color: var(--muted); font-size: 10.5px; line-height: 1.35; }
.sa-model-chip { flex: 0 0 auto; max-width: 130px; padding: 2px 7px; border: 1px solid var(--border); border-radius: 99px; background: var(--bg-2); color: var(--muted); font-size: 9.5px; line-height: 1.5; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sa-ai-context { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; min-width: 0; color: var(--muted); font-size: 10.5px; line-height: 1.4; }
.sa-ctx-chip { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; padding: 2px 7px; border-radius: 6px; background: var(--bg-2); color: var(--text); font-size: 10.5px; line-height: 1.45; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sa-ctx-chip.is-focus { color: var(--brand); background: color-mix(in srgb, var(--brand) 9%, var(--bg-2)); }
.sa-ai-messages { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 12px 13px 5px; scroll-behavior: smooth; }
.sa-msg { display: flex; flex-direction: column; gap: 4px; max-width: 100%; }
.sa-msg.is-user { align-items: flex-end; }
.sa-msg-role { padding: 0 3px; color: var(--muted); font-size: 9px; font-weight: 700; line-height: 1.3; letter-spacing: .07em; text-transform: uppercase; }
.sa-msg-bubble { max-width: 100%; padding: 8px 10px; border-radius: 12px; font-size: 12px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.sa-msg.is-user .sa-msg-bubble { max-width: 91%; background: var(--brand); color: var(--bg-base); border-bottom-right-radius: 4px; }
.sa-msg.is-assistant .sa-msg-bubble { background: var(--bg-base); border: 1px solid var(--border); color: var(--text); border-top-left-radius: 4px; }
.sa-proposal { margin-top: 3px; border: 1px solid color-mix(in srgb, var(--brand) 28%, var(--border)); border-radius: 12px; background: var(--bg-base); overflow: hidden; }
.sa-proposal.is-applied { border-color: color-mix(in srgb, var(--success) 38%, var(--border)); }
.sa-proposal-head { display: flex; align-items: center; gap: 6px; padding: 7px 9px; border-bottom: 1px solid var(--border); background: color-mix(in srgb, var(--brand) 7%, var(--bg-2)); color: var(--brand); font-size: 10.5px; font-weight: 650; line-height: 1.45; }
.sa-proposal.is-applied .sa-proposal-head { color: var(--success); background: color-mix(in srgb, var(--success) 7%, var(--bg-2)); }
.sa-proposal-target { flex: 1; min-width: 0; text-align: right; color: var(--muted); font-size: 10px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sa-proposal-body { padding: 8px 9px 2px; }
.sa-proposal-summary { margin-bottom: 5px; color: var(--muted); font-size: 11px; line-height: 1.55; overflow-wrap: anywhere; }
.sa-diff { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.sa-diff-block { min-width: 0; }
.sa-diff-label { margin-bottom: 3px; color: var(--muted); font-size: 9.5px; font-weight: 650; line-height: 1.4; letter-spacing: .04em; text-transform: uppercase; }
.sa-proposal-text { margin: 0; max-height: 130px; overflow: auto; padding: 7px 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-2); color: var(--text); font-family: ui-monospace, "Cascadia Code", "SFMono-Regular", Consolas, monospace; font-size: 11px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.sa-proposal-text.is-before { background: var(--bg-1); color: var(--muted); }
.sa-proposal-text.is-after { border-color: color-mix(in srgb, var(--brand) 24%, var(--border)); background: color-mix(in srgb, var(--brand) 6%, var(--bg-2)); color: var(--text); }
.sa-proposal.is-applied .sa-proposal-text.is-after { border-color: color-mix(in srgb, var(--success) 25%, var(--border)); background: color-mix(in srgb, var(--success) 6%, var(--bg-2)); }
.sa-proposal-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 7px 9px 9px; }
.sa-proposal-note { flex-basis: 100%; color: var(--warn); font-size: 10.5px; line-height: 1.5; margin: 0; }
.sa-proposal-error { flex-basis: 100%; color: var(--error); font-size: 10px; line-height: 1.5; margin: 0; }
.sa-ai-empty { margin: auto 0; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 16px 10px; text-align: center; }
.sa-ai-empty-orb { width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; border: 1px solid color-mix(in srgb, var(--brand) 25%, var(--border)); border-radius: 16px; background: linear-gradient(135deg, color-mix(in srgb, var(--brand) 22%, var(--bg-2)), color-mix(in srgb, var(--brand) 7%, var(--bg-2))); color: var(--brand); }
.sa-ai-empty h3 { margin: 0; font-size: 13px; font-weight: 650; line-height: 1.45; }
.sa-ai-empty p { margin: 0; color: var(--muted); font-size: 11px; line-height: 1.65; }
.sa-ai-suggests { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; margin-top: 4px; }
.sa-suggest { padding: 4px 8px; border: 1px solid var(--border); border-radius: 999px; background: var(--bg-base); color: var(--text); font-size: 10.5px; line-height: 1.45; cursor: pointer; transition: border-color .15s, color .15s; }
.sa-suggest:hover { border-color: color-mix(in srgb, var(--brand) 45%, var(--border)); color: var(--brand); }
.sa-ai-typing { display: flex; align-items: center; gap: 6px; padding: 0 2px; color: var(--muted); font-size: 10.5px; }
.sa-typing-dots { display: inline-flex; gap: 3px; }
.sa-typing-dots i { width: 4px; height: 4px; border-radius: 50%; background: var(--brand); animation: sa-bounce 1.1s infinite ease-in-out; }
.sa-typing-dots i:nth-child(2) { animation-delay: .15s; }
.sa-typing-dots i:nth-child(3) { animation-delay: .3s; }
.sa-ai-composer { flex: 0 0 auto; display: flex; flex-direction: column; gap: 6px; padding: 9px 11px 8px; border-top: 1px solid var(--border); background: color-mix(in srgb, var(--bg-base) 42%, transparent); }
.sa-ai-inputwrap { padding: 7px 8px 6px 10px; border: 1px solid var(--border-strong); border-radius: 12px; background: var(--bg-base); transition: border-color .15s, box-shadow .15s; }
.sa-ai-inputwrap:focus-within { border-color: var(--brand); box-shadow: 0 0 0 2px color-mix(in srgb, var(--brand) 15%, transparent); }
.sa-ai-input { display: block; width: 100%; min-height: 42px; max-height: 140px; padding: 0; border: 0; outline: none; resize: none; background: transparent; color: var(--text); font: inherit; font-size: 12px; line-height: 1.55; }
.sa-ai-tools { display: flex; align-items: center; gap: 6px; margin-top: 5px; }
.sa-ai-tools .sa-spacer { flex: 1; }
.sa-ai-hint { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; padding: 0 2px; color: var(--muted); font-size: 10.5px; line-height: 1.5; }
.sa-ai-error { margin: 0; padding: 0 2px; color: var(--error); font-size: 10.5px; line-height: 1.5; }
.sa-ai-ro { margin: 0; padding: 5px 7px; border: 1px solid color-mix(in srgb, var(--warn) 22%, transparent); border-radius: 8px; background: color-mix(in srgb, var(--warn) 7%, transparent); color: var(--warn); font-size: 10.5px; line-height: 1.5; }
.sa-ai-note { margin: 0; padding: 0 2px; color: var(--muted); font-size: 10.5px; line-height: 1.45; display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.sa-ai-clear-confirm { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 7px 8px; border: 1px solid color-mix(in srgb, var(--warn) 30%, var(--border)); border-radius: 9px; background: color-mix(in srgb, var(--warn) 7%, var(--bg-1)); color: var(--text); font-size: 10.5px; line-height: 1.5; }
.sa-ai-clear-confirm > span { flex: 1; min-width: 140px; }
.sa-ai-clear-actions { display: flex; flex-wrap: wrap; gap: 5px; margin-left: auto; }

/* ───────────── Empty & loading states ───────────── */
.sa-center-empty { flex: 1; min-height: 260px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 34px; text-align: center; }
.sa-center-empty-orb { width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; border: 1px solid color-mix(in srgb, var(--brand) 24%, var(--border)); border-radius: 17px; background: color-mix(in srgb, var(--brand) 10%, var(--bg-1)); color: var(--brand); margin-bottom: 4px; }
.sa-center-empty h2 { margin: 0; font-size: 17px; font-weight: 700; line-height: 1.4; }
.sa-center-empty p { max-width: 390px; margin: 0; color: var(--muted); font-size: 12px; line-height: 1.65; }
.sa-center-empty .sa-btn { margin-top: 6px; }
.sa-center-loading { flex: 1; display: flex; align-items: center; justify-content: center; gap: 9px; color: var(--muted); font-size: 12px; padding: 28px; }
.sa-load-bar { height: 3px; width: 100%; overflow: hidden; background: color-mix(in srgb, var(--brand) 12%, transparent); border-radius: 99px; }
.sa-load-bar::after { content: ""; display: block; width: 34%; height: 100%; border-radius: inherit; background: var(--brand); animation: sa-indeterminate 1.25s ease-in-out infinite; }

/* ───────────── Modal dialogs (portal) ───────────── */
.sa-modal-layer { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center; padding: 22px; background: color-mix(in srgb, var(--bg-base) 55%, transparent); backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px); animation: sa-fade-in .14s ease-out; }
.sa-modal { width: min(560px, 100%); max-height: min(88vh, 860px); overflow-y: auto; border: 1px solid var(--border-strong); border-radius: 18px; background: var(--bg-1); box-shadow: 0 22px 60px color-mix(in srgb, var(--text) 14%, transparent); animation: sa-pop-in .16s ease-out; }
.sa-modal.sa-modal-wide { width: min(680px, 100%); }
.sa-modal-head { display: flex; align-items: flex-start; gap: 11px; padding: 18px 19px 0; }
.sa-modal-icon { width: 36px; height: 36px; flex: 0 0 auto; display: flex; align-items: center; justify-content: center; border: 1px solid color-mix(in srgb, var(--brand) 25%, var(--border)); border-radius: 11px; background: color-mix(in srgb, var(--brand) 11%, var(--bg-1)); color: var(--brand); }
.sa-modal-icon.is-danger { border-color: color-mix(in srgb, var(--error) 28%, var(--border)); background: color-mix(in srgb, var(--error) 9%, var(--bg-1)); color: var(--error); }
.sa-modal-headcopy { flex: 1; min-width: 0; }
.sa-modal-title { margin: 0; color: var(--text); font-size: 16px; font-weight: 700; line-height: 1.4; }
.sa-modal-sub { margin: 4px 0 0; color: var(--muted); font-size: 11.5px; line-height: 1.6; }
.sa-modal-head .sa-iconbtn { margin: -4px -6px 0 0; }
.sa-modal-body { display: flex; flex-direction: column; gap: 12px; padding: 14px 19px 2px; }
.sa-modal-foot { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding: 13px 19px 18px; }
.sa-modal-foot .sa-spacer { flex: 1; }
.sa-callout { display: flex; align-items: flex-start; gap: 7px; padding: 9px 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg-1); color: var(--muted); font-size: 11.5px; line-height: 1.65; }
.sa-callout.is-danger { border-color: color-mix(in srgb, var(--error) 28%, var(--border)); background: color-mix(in srgb, var(--error) 6%, var(--bg-1)); color: var(--text); }
.sa-callout.is-warn { border-color: color-mix(in srgb, var(--warn) 28%, var(--border)); background: color-mix(in srgb, var(--warn) 6%, var(--bg-1)); color: var(--warn); }
.sa-callout .sa-icon { margin-top: 2px; color: var(--muted); }
.sa-callout.is-danger .sa-icon { color: var(--error); }
.sa-callout.is-warn .sa-icon { color: var(--warn); }
.sa-form-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.sa-form-grid .sa-field-wide { grid-column: 1 / -1; }
.sa-form-select { appearance: auto; }
.sa-field-error { margin-top: 4px; color: var(--error); font-size: 10.5px; line-height: 1.5; }
.sa-copy-list { display: flex; flex-direction: column; gap: 6px; }
.sa-copy-item { display: flex; align-items: flex-start; gap: 8px; padding: 9px 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg-1); }
.sa-copy-item.is-disabled { background: var(--bg-2); opacity: .78; }
.sa-copy-item input[type="checkbox"] { width: 15px; height: 15px; flex: 0 0 auto; margin: 2px 0 0; accent-color: var(--brand); }
.sa-copy-main { flex: 1; min-width: 0; }
.sa-copy-top { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; color: var(--text); font-size: 11.5px; font-weight: 600; line-height: 1.5; }
.sa-copy-path { margin-top: 3px; padding: 5px 7px; border-radius: 6px; background: color-mix(in srgb, var(--bg-base) 66%, transparent); color: var(--muted); font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 10px; line-height: 1.55; overflow-wrap: anywhere; }
.sa-copy-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
.sa-tag { display: inline-flex; align-items: center; gap: 3px; padding: 1px 5px; border: 1px solid var(--border); border-radius: 5px; background: var(--bg-1); color: var(--muted); font-size: 9.5px; font-weight: 600; line-height: 1.5; white-space: nowrap; }
.sa-tag.is-on { color: var(--success); border-color: color-mix(in srgb, var(--success) 22%, var(--border)); background: color-mix(in srgb, var(--success) 7%, var(--bg-1)); }
.sa-tag.is-brand { color: var(--brand); border-color: color-mix(in srgb, var(--brand) 24%, var(--border)); background: color-mix(in srgb, var(--brand) 7%, var(--bg-1)); }
.sa-tag.is-warn { color: var(--warn); border-color: color-mix(in srgb, var(--warn) 24%, var(--border)); background: color-mix(in srgb, var(--warn) 7%, var(--bg-1)); }
.sa-tag.is-danger { color: var(--error); border-color: color-mix(in srgb, var(--error) 24%, var(--border)); background: color-mix(in srgb, var(--error) 7%, var(--bg-1)); }
.sa-section-label { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--muted); font-size: 10px; font-weight: 650; letter-spacing: .04em; line-height: 1.45; text-transform: uppercase; }
.sa-modal-loading { display:flex; align-items:center; gap:8px; padding: 14px 0; color: var(--muted); font-size: 12px; }
.sa-modal-error { margin: 0; padding: 7px 9px; border: 1px solid color-mix(in srgb, var(--error) 28%, var(--border)); border-radius: 8px; background: color-mix(in srgb, var(--error) 6%, var(--bg-1)); color: var(--error); font-size: 11px; line-height: 1.55; white-space: pre-wrap; }
.sa-empty-inline { margin: 0; color: var(--muted); font-size: 11.5px; line-height: 1.55; }
.sa-install-url-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
.sa-install-url-row .sa-input { flex: 1 1 260px; min-width: 0; width: auto; }
.sa-install-detect { display: flex; align-items: flex-start; gap: 5px; margin-top: 5px; color: var(--success); font-size: 10.5px; line-height: 1.5; }
.sa-install-detect .sa-icon { margin-top: 1px; }
.sa-install-loading { display: flex; align-items: flex-start; gap: 9px; padding: 11px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--bg-1); color: var(--text); font-size: 12px; line-height: 1.55; }
.sa-install-loading .sa-spinner { margin-top: 2px; }
.sa-install-loading strong { display: block; font-size: 12.5px; font-weight: 650; }
.sa-install-loading div > div:last-child { margin-top: 2px; color: var(--muted); font-size: 11px; line-height: 1.55; }
.sa-install-source { display: flex; align-items: flex-start; gap: 9px; min-width: 0; padding: 9px 10px; border: 1px solid color-mix(in srgb, var(--brand) 24%, var(--border)); border-radius: 10px; background: color-mix(in srgb, var(--brand) 5%, var(--bg-1)); }
.sa-install-source-icon { width: 28px; height: 28px; flex: 0 0 auto; display: flex; align-items: center; justify-content: center; border: 1px solid color-mix(in srgb, var(--brand) 24%, var(--border)); border-radius: 9px; color: var(--brand); background: color-mix(in srgb, var(--brand) 11%, var(--bg-2)); }
.sa-install-source-main { flex: 1; min-width: 0; }
.sa-install-source-title { color: var(--text); font-size: 12.5px; font-weight: 650; line-height: 1.45; overflow-wrap: anywhere; }
.sa-install-source-meta { display: flex; flex-wrap: wrap; gap: 3px 8px; margin-top: 3px; color: var(--muted); font-size: 10.5px; line-height: 1.5; overflow-wrap: anywhere; }
.sa-install-candidates { display: flex; flex-direction: column; gap: 6px; max-height: 310px; overflow-y: auto; padding: 1px; }
.sa-candidate-wrap { min-width: 0; border: 1px solid var(--border); border-radius: 10px; background: var(--bg-1); overflow: hidden; transition: border-color .15s, background .15s; }
.sa-candidate-wrap:hover:not(.is-disabled) { border-color: color-mix(in srgb, var(--brand) 40%, var(--border)); }
.sa-candidate-wrap.is-selected { border-color: color-mix(in srgb, var(--brand) 40%, var(--border)); background: color-mix(in srgb, var(--brand) 4%, var(--bg-1)); }
.sa-candidate-wrap.is-disabled { opacity: .82; background: var(--bg-2); }
.sa-candidate { display: flex; align-items: flex-start; gap: 8px; min-width: 0; padding: 9px 8px 9px 10px; background: transparent; }
.sa-candidate input[type="checkbox"] { width: 15px; height: 15px; flex: 0 0 auto; margin: 2px 0 0; accent-color: var(--brand); }
.sa-candidate-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; cursor: pointer; }
.sa-candidate-wrap.is-disabled .sa-candidate-main { cursor: not-allowed; }
.sa-candidate-top { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 7px; min-width: 0; color: var(--text); font-size: 12.5px; line-height: 1.45; }
.sa-candidate-top strong { font-weight: 650; overflow-wrap: anywhere; }
.sa-candidate-path { min-width: 0; color: var(--muted); font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 10px; line-height: 1.5; overflow-wrap: anywhere; }
.sa-candidate-desc { color: var(--muted); font-size: 11.5px; line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.sa-candidate-meta { color: var(--muted); font-size: 10.5px; line-height: 1.45; }
.sa-candidate-issues { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
.sa-candidate-conflict { display: flex; flex-direction: column; gap: 2px; margin-top: 2px; color: var(--warn); font-size: 10.5px; line-height: 1.5; overflow-wrap: anywhere; }
.sa-candidate-expand { width: 26px; height: 26px; flex: 0 0 auto; margin: 1px 0 0; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 7px; background: transparent; color: var(--muted); cursor: pointer; }
.sa-candidate-expand:hover:not(:disabled) { background: var(--bg-2); color: var(--text); }
.sa-candidate-expand .sa-icon { transition: transform .15s; }
.sa-candidate-expand[aria-expanded="true"] .sa-icon { transform: rotate(180deg); }
.sa-candidate-details { display: flex; flex-direction: column; gap: 6px; padding: 9px 11px 11px 33px; border-top: 1px solid var(--border); background: color-mix(in srgb, var(--bg-2) 55%, var(--bg-1)); }
.sa-candidate-details-head { color: var(--text); font-size: 10.5px; font-weight: 650; line-height: 1.45; }
.sa-candidate-skillmd { max-height: 170px; margin: 0; overflow: auto; padding: 8px 9px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-base); color: var(--text); font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 10.5px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.sa-candidate-files { max-height: 128px; margin: 0; padding: 0; list-style: none; overflow: auto; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-base); }
.sa-candidate-files li { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 4px 8px; border-bottom: 1px solid color-mix(in srgb, var(--border) 60%, transparent); color: var(--muted); font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: 10px; line-height: 1.5; }
.sa-candidate-files li:last-child { border-bottom: 0; }
.sa-candidate-files li span:first-child { min-width: 0; color: var(--text); overflow-wrap: anywhere; }
.sa-candidate-files li span:last-child { flex: 0 0 auto; white-space: nowrap; }
.sa-candidate-risk { color: var(--warn); font-size: 10px; line-height: 1.55; }

/* Raw Markdown modal */
.sa-modal.sa-modal-raw { width: min(1020px, 100%); height: min(90vh, 920px); display: flex; flex-direction: column; overflow: hidden; }
.sa-raw-body { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 9px; padding: 12px 19px 0; overflow: hidden; }
.sa-raw-editor { flex: 1; min-height: 0; width: 100%; resize: none; padding: 12px 13px; border: 1px solid var(--border-strong); border-radius: 11px; background: var(--bg-base); color: var(--text); font-family: ui-monospace, "Cascadia Code", "SFMono-Regular", Consolas, monospace; font-size: 12px; line-height: 1.65; tab-size: 2; white-space: pre; overflow: auto; outline: none; }
.sa-raw-editor:focus { border-color: var(--brand); box-shadow: 0 0 0 2px color-mix(in srgb, var(--brand) 15%, transparent); }
.sa-raw-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 12px; color: var(--muted); font-size: 10.5px; line-height: 1.45; }
.sa-raw-confirm { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; padding: 8px 9px; border: 1px solid color-mix(in srgb, var(--warn) 30%, var(--border)); border-radius: 9px; background: color-mix(in srgb, var(--warn) 6%, var(--bg-1)); color: var(--warn); font-size: 11px; line-height: 1.5; }
.sa-raw-foot { flex: 0 0 auto; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 11px 19px 16px; }
.sa-raw-foot .sa-spacer { flex: 1; }

/* Toast */
.sa-toast { position: fixed; left: 50%; bottom: 24px; z-index: 2147483100; display: flex; align-items: flex-start; gap: 7px; max-width: min(540px, calc(100vw - 32px)); padding: 9px 13px; border: 1px solid var(--border-strong); border-radius: 12px; background: var(--bg-2); color: var(--text); font-size: 12px; line-height: 1.5; box-shadow: 0 12px 36px color-mix(in srgb, var(--text) 12%, transparent); transform: translateX(-50%); animation: sa-toast-in .18s ease-out; }
.sa-toast .sa-icon { margin-top: 1px; color: var(--brand); }
.sa-toast.is-success .sa-icon { color: var(--success); }
.sa-toast.is-error .sa-icon { color: var(--error); }

/* ───────────── Motion ───────────── */
@keyframes sa-spin { to { transform: rotate(360deg); } }
@keyframes sa-bounce { 0%, 80%, 100% { transform: scale(.65); opacity: .5; } 40% { transform: scale(1); opacity: 1; } }
@keyframes sa-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes sa-pop-in { from { opacity: 0; transform: translateY(5px) scale(.99); } to { opacity: 1; transform: none; } }
@keyframes sa-toast-in { from { opacity: 0; transform: translate(-50%, 7px); } to { opacity: 1; transform: translate(-50%, 0); } }
@keyframes sa-indeterminate { 0% { transform: translateX(-120%); } 100% { transform: translateX(320%); } }

/* ───────────── Responsive ───────────── */
@media (max-width: 1640px) {
  .sa-app { grid-template-columns: 246px minmax(0, 1fr); }
  .sa-workspace { grid-template-columns: minmax(0, 1fr) 306px; }
}
@media (max-width: 1360px) {
  .sa-app { grid-template-columns: 222px minmax(0, 1fr); }
  .sa-workspace { grid-template-columns: minmax(0, 1fr) 284px; }
  .sa-skill-head { padding: 14px 16px 11px; }
  .sa-status-grid { gap: 6px; }
  .sa-stat { padding: 7px 8px; }
  .sa-stage-hint { display: none; }
}
@media (max-width: 920px) {
  .sa-shell { height: 100%; overflow-y: auto; }
  .sa-app { display: flex; flex-direction: column; height: auto; min-height: 100%; }
  .sa-side { flex: 0 0 auto; max-height: 310px; border-right: 0; border-bottom: 1px solid var(--border); }
  .sa-skill-list { max-height: 188px; }
  .sa-main { overflow: visible; }
  .sa-workspace { grid-template-columns: minmax(0, 1fr); flex: none; }
  .sa-ai { border-left: 0; border-top: 1px solid var(--border); min-height: 450px; max-height: 700px; }
  .sa-graph-wrap { min-height: 300px; max-height: 540px; flex: none; }
  .sa-editor-dock { max-height: none; }
  .sa-head-actions { justify-content: flex-start; }
}
@media (max-width: 680px) {
  .sa-status-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sa-title-row { flex-wrap: wrap; }
  .sa-head-actions { flex-basis: 100%; padding-left: 54px; }
  .sa-form-grid { grid-template-columns: minmax(0, 1fr); }
  .sa-modal-layer { padding: 12px; align-items: flex-end; }
  .sa-modal { max-height: 92vh; border-radius: 16px; }
  .sa-graph { padding: 14px 12px 17px; }
}
@media (prefers-reduced-motion: reduce) {
  .sa-shell *, .sa-modal-layer *, .sa-toast { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; scroll-behavior: auto !important; }
}
`
