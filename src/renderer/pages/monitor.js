(function () {
  let off = null;
  let last = null;

  function fmtBytes(n) {
    if (!n) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    while (n >= 1024 && i < units.length - 1) {
      n /= 1024;
      i++;
    }
    return `${n.toFixed(1)} ${units[i]}`;
  }

  function fmtUptime(s) {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${d}天 ${h}小时 ${m}分`;
  }

  function barHtml(label, percent, valueText, color) {
    return `
      <div class="mon-card">
        <div class="mon-head">
          <span class="mon-label">${label}</span>
          <span class="mon-value">${valueText}</span>
        </div>
        <div class="mon-bar"><div class="mon-bar-fill" style="width:${Math.min(100, percent)}%;background:${color}"></div></div>
      </div>`;
  }

  function render() {
    const body = document.getElementById('body-monitor');
    if (!body || !last) return;
    const d = last;
    const cpuColor = d.cpu > 85 ? '#e5484d' : d.cpu > 60 ? '#f28b2b' : '#4f8cff';
    const memColor = d.mem.percent > 85 ? '#e5484d' : '#2fb344';
    const diskColor = d.disk.percent > 90 ? '#e5484d' : '#7850ff';

    body.innerHTML = `
      <div class="mon-grid">
        ${barHtml('CPU 使用率', d.cpu, `${d.cpu}%`, cpuColor)}
        ${barHtml('内存使用率', d.mem.percent, `${d.mem.percent}%`, memColor)}
        ${barHtml(`磁盘 ${d.disk.root}`, d.disk.percent, `${d.disk.percent}%`, diskColor)}
      </div>
      <div class="mon-grid">
        <div class="mon-card mon-info">
          <div class="mon-label">CPU</div>
          <div class="mon-info-line">${d.cpuModel}</div>
          <div class="mon-info-line sub">${d.cpuCount} 核</div>
        </div>
        <div class="mon-card mon-info">
          <div class="mon-label">内存</div>
          <div class="mon-info-line">${fmtBytes(d.mem.used)} / ${fmtBytes(d.mem.total)}</div>
        </div>
        <div class="mon-card mon-info">
          <div class="mon-label">磁盘</div>
          <div class="mon-info-line">${fmtBytes(d.disk.used)} / ${fmtBytes(d.disk.total)}</div>
        </div>
        <div class="mon-card mon-info">
          <div class="mon-label">系统</div>
          <div class="mon-info-line">${d.platform}</div>
          <div class="mon-info-line sub">${d.hostname} · 开机 ${fmtUptime(d.uptime)}</div>
        </div>
      </div>
    `;
  }

  async function activate() {
    const body = document.getElementById('body-monitor');
    if (!body) return;
    body.innerHTML = '<div class="mon-loading">正在采集…</div>';
    if (!off) {
      off = window.api.on('monitor:tick', (d) => {
        last = d;
        render();
      });
    }
    try {
      last = await window.api.invoke('monitor:stats');
      render();
    } catch {
      /* 等待推送 */
    }
  }

  window.Modules = window.Modules || {};
  window.Modules.monitor = { activate };
})();
