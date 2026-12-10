const os = require('os');
const fs = require('fs');

let lastCpu = null;
let timer = null;

function cpuUsage() {
  const cpus = os.cpus();
  const cur = { idle: 0, total: 0 };
  for (const c of cpus) {
    cur.idle += c.times.idle;
    cur.total += c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq;
  }
  if (!lastCpu) {
    lastCpu = cur;
    return 0;
  }
  const idleDelta = cur.idle - lastCpu.idle;
  const totalDelta = cur.total - lastCpu.total;
  lastCpu = cur;
  if (totalDelta <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round(((totalDelta - idleDelta) / totalDelta) * 100)));
}

function memUsage() {
  const total = os.totalmem();
  const free = os.freemem();
  return {
    total,
    free,
    used: total - free,
    percent: Math.round(((total - free) / total) * 100),
  };
}

function diskUsage() {
  const root = process.env.SystemDrive ? process.env.SystemDrive + '\\' : 'C:\\';
  try {
    const s = fs.statfsSync(root);
    const total = s.blocks * s.bsize;
    const free = s.bavail * s.bsize;
    return { root, total, free, used: total - free, percent: Math.round(((total - free) / total) * 100) };
  } catch {
    return { root, total: 0, free: 0, used: 0, percent: 0 };
  }
}

function collect() {
  return {
    cpu: cpuUsage(),
    cpuModel: os.cpus()[0] ? os.cpus()[0].model.trim() : '',
    cpuCount: os.cpus().length,
    mem: memUsage(),
    disk: diskUsage(),
    uptime: Math.floor(os.uptime()),
    hostname: os.hostname(),
    platform: `${os.type()} ${os.release()}`,
  };
}

function push(win) {
  if (win && !win.isDestroyed()) win.webContents.send('monitor:tick', collect());
}

function start(win) {
  push(win);
  timer = setInterval(() => push(win), 2000);
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { collect, start, stop };
