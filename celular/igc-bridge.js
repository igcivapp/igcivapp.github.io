/* poly: so no app da TV Box */

/* IGC debug: registro na tela (so com DEBUG:true no igc-config.js). Guarda as ultimas linhas mesmo se o app reiniciar. */
(function (global) {
  var cfg = global.__IGC_CONFIG__ || {};
  /* liga/desliga pelo controle: aperte 0 sete vezes seguidas (em ate 4 s). Fica salvo ate desligar.
     (sete porque a senha de adultos e 0000) */
  var zeros = [], infosDbg = [];
  global.addEventListener("keydown", function (e) {
    var k = e.keyCode, isZero = k === 48 || k === 96;
    /* controle sem numeros (ex.: TCL): botao INFO 7 vezes em 5 s tambem liga/desliga */
    var isInfo = k === 457 || k === 458 || e.key === "Info";
    if (!isZero && !isInfo) return;
    var now = new Date().getTime(), lst = isZero ? zeros : infosDbg, win = isZero ? 4000 : 5000;
    lst.push(now);
    while (lst.length && now - lst[0] > win) lst.shift();
    if (lst.length >= 7) {
      zeros = []; infosDbg.length = 0;
      try {
        var on = global.localStorage.getItem("igc_dbg_on") === "1";
        if (on) global.localStorage.removeItem("igc_dbg_on"); else { global.localStorage.setItem("igc_dbg_on", "1"); global.localStorage.removeItem("igc_dbg"); global.localStorage.setItem("igc_dbg_start", "1"); }
      } catch (x) {}
      global.location.reload();
    }
  }, true);
  var onFlag = false;
  try { onFlag = global.localStorage.getItem("igc_dbg_on") === "1"; } catch (e) {}
  if (!cfg.DEBUG && !onFlag) return;
  var KEY = "igc_dbg", MAX = 60, box = null, sendBuf = [], sendState = "";
  var t0 = new Date().getTime();
  var sid;
  try { sid = global.sessionStorage.getItem("igc_sid"); if (!sid) { sid = String(Math.floor(Math.random() * 9000) + 1000); global.sessionStorage.setItem("igc_sid", sid); } } catch (e) { sid = "?"; }
  var nload = 0;
  try { nload = (parseInt(global.localStorage.getItem("igc_dbg_n") || "0", 10) || 0) + 1; global.localStorage.setItem("igc_dbg_n", String(nload)); } catch (e) {}
  function hhmmss() { var d = new Date(); function p(n) { return (n < 10 ? "0" : "") + n; } return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()); }
  function read() { try { return JSON.parse(global.localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }
  function log(msg) {
    var a = read(); a.push(hhmmss() + " #" + nload + " s" + sid + " " + String(msg).slice(0, 140));
    while (a.length > MAX) a.shift();
    try { global.localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {}
    sendBuf.push(a[a.length - 1]);
    if (sendBuf.length > 400) sendBuf.splice(0, sendBuf.length - 400);
    draw();
  }
  global.__igcLog = log;
  function draw() {
    try {
      if (!global.document.body) return;
      if (!box) {
        box = global.document.createElement("pre");
        box.style.cssText = "position:fixed;right:0;top:0;width:46vw;max-height:100vh;overflow:hidden;margin:0;padding:6px;z-index:2147483647;background:rgba(0,0,0,.8);color:#0f0;font:12px/1.25 monospace;white-space:pre-wrap;pointer-events:none";
        global.document.body.appendChild(box);
      }
      box.textContent = "IGC DEBUG (0 x7 desliga)" + (sendState ? " \u00b7 painel: " + sendState : "") + "\n" + read().slice(-30).join("\n");
    } catch (e) {}
  }
  var nt = "";
  try { var pe = performance.getEntriesByType && performance.getEntriesByType("navigation")[0]; nt = pe ? pe.type : (performance.navigation ? ["navigate", "reload", "back_forward"][performance.navigation.type] : ""); } catch (e) {}
  var mem = "";
  try { mem = " mem=" + (navigator.deviceMemory || "?") + "GB cores=" + (navigator.hardwareConcurrency || "?"); } catch (e) {}
  log("LOAD tipo=" + nt + " url=" + location.pathname + location.hash + mem + " ua=" + navigator.userAgent.slice(0, 60));
  try { log("tela " + screen.width + "x" + screen.height + " dpr=" + global.devicePixelRatio + " win=" + global.innerWidth + "x" + global.innerHeight); } catch (e) {}
  // rotas
  try {
    var H = global.history, ps = H.pushState, rs = H.replaceState;
    H.pushState = function (s, t, u) { var r = ps.apply(H, arguments); log("rota " + location.pathname + location.hash); return r; };
    H.replaceState = function (s, t, u) { var a = location.pathname + location.hash; var r = rs.apply(H, arguments); var b = location.pathname + location.hash; if (a !== b) log("rota* " + b); return r; };
    global.addEventListener("popstate", function () { log("popstate " + location.pathname); });
  } catch (e) {}
  // ciclo de vida
  global.addEventListener("pagehide", function () { log("pagehide"); });
  global.addEventListener("beforeunload", function () { log("beforeunload"); });
  global.document.addEventListener("visibilitychange", function () { log("visivel=" + !global.document.hidden); });
  global.addEventListener("resize", function () { log("resize " + global.innerWidth + "x" + global.innerHeight + " dpr=" + global.devicePixelRatio); });
  global.addEventListener("error", function (e) { log("ERRO " + (e.message || (e.target && e.target.tagName)) + " " + (e.filename || "").split("/").pop() + ":" + (e.lineno || "")); }, true);
  global.addEventListener("unhandledrejection", function (e) { var r = e.reason; log("REJ " + (r && (r.message || r)) ); });
  ["native-render-stall", "native-render-ok", "native-trim-memory", "native-visual-ready", "androidback"].forEach(function (n) { global.addEventListener(n, function (e) { log("ev " + n + (e.detail ? " " + JSON.stringify(e.detail) : "")); }); });
  // video
  ["loadstart", "loadedmetadata", "playing", "waiting", "error", "emptied", "resize", "ended", "stalled"].forEach(function (n) {
    global.document.addEventListener(n, function (e) {
      var v = e.target; if (!v || v.tagName !== "VIDEO") return;
      var src = String(v.currentSrc || v.src || "").replace(/^blob:.*/, "blob").replace(/^(https?:\/\/[^\/]+\/(?:(?:live|movie|series)\/)?)[^\/]+\/[^\/]+\//, "$1***/***/").slice(-40);
      log("video " + n + " " + v.videoWidth + "x" + v.videoHeight + (v.error ? " err=" + v.error.code : "") + " " + src);
    }, true);
  });
  // eventos do app (pedidos ao servidor): so os uteis
  global.__igcDbgLog = function (a) {
    try {
      var ev = a && typeof a[0] === "string" ? a[0] : "", d = a && (typeof a[0] === "string" ? a[1] : a[0]);
      if (ev === "REQ_TRY") return;
      var t = "";
      if (d && typeof d === "object") { var k; for (k in d) { var v = d[k]; if (k === "base") v = String(v).replace(/^https?:\/\//, "").slice(0, 22); v = String(v).replace(/(username|password|token)=[^&\s]*/gi, "$1=***").replace(/\/(live|movie|series)\/[^\/]+\/[^\/]+\//, "/$1/***/***/"); t += " " + k + "=" + v.slice(0, 70); } }
      log("APP " + ev + t);
    } catch (e) {}
  };
  // teclas e foco (para achar comando dobrado / foco perdido)
  function focusDesc() {
    try {
      var f = global.document.querySelector('[data-focused="true"]');
      var a = global.document.activeElement;
      var fd = f ? ((f.getAttribute("data-focus-key") || "") + " '" + String(f.textContent || "").replace(/\s+/g, " ").trim().slice(0, 22) + "'") : "nenhum";
      var ad = a ? (a.tagName + (a.className ? "." + String(a.className).split(" ")[0] : "")) : "-";
      return "foco=" + fd + " | ativo=" + ad;
    } catch (e) { return "foco=?"; }
  }
  ["keydown", "keyup"].forEach(function (t) {
    global.addEventListener(t, function (e) {
      var k = e.keyCode;
      if (t === "keyup" && k >= 37 && k <= 40) return;
      log((t === "keydown" ? "TECLA " : "solta ") + k + " " + (e.key || "") + (e.repeat ? " rep" : "") + (e.isTrusted === false ? " (app)" : " (real)"));
      if (t === "keydown") global.setTimeout(function () { log("   -> " + focusDesc()); }, 120);
    }, true);
  });
  // console.error
  try { var ce = console.error; console.error = function () { try { log("cerr " + Array.prototype.slice.call(arguments).join(" ").slice(0, 120)); } catch (x) {} return ce.apply(console, arguments); }; } catch (e) {}
  // marcador de vida a cada 5s (ultimo antes de morrer)
  setInterval(function () { try { global.localStorage.setItem("igc_dbg_alive", hhmmss() + " #" + nload + " t+" + Math.round((new Date().getTime() - t0) / 1000) + "s " + location.pathname); } catch (e) {} }, 5000);
  try { var al = global.localStorage.getItem("igc_dbg_alive"); if (al) log("ultimo-vivo-anterior: " + al); } catch (e) {}
  global.addEventListener("DOMContentLoaded", draw);
  setInterval(draw, 2000);
  /* manda o log para o painel (guia "Logs (debug)") a cada 10 s enquanto o debug estiver ligado */
  var nativeLast = "", busy = false;
  try { nativeLast = global.localStorage.getItem("igc_dbg_nat") || ""; } catch (e) {}   /* nao manda de novo o que ja foi */
  function nativeNew() {
    try {
      if (!global.IGCNative || !global.IGCNative.logTail) return [];
      var arr = String(global.IGCNative.logTail("60") || "").split("\n"), out = [], i, at = -1;
      if (nativeLast) for (i = arr.length - 1; i >= 0; i--) if (arr[i] === nativeLast) { at = i; break; }
      for (i = at + 1; i < arr.length; i++) if (arr[i]) out.push("NATIVO " + arr[i]);
      if (arr.length && arr[arr.length - 1]) { nativeLast = arr[arr.length - 1]; try { global.localStorage.setItem("igc_dbg_nat", nativeLast); } catch (e) {} }
      return out;
    } catch (e) { return []; }
  }
  function appName() {
    if (global.IGCNative && global.IGCNative.playFull) return "IGC Media Box";
    if (global.Spark || global.Android) return "APK Android";
    return "Navegador/TV";
  }
  function sendNow() {
    if (busy) return;
    var B = global.__IGC_BRIDGE__;
    if (!B || !B.getPanelUrl || !B.getMac) return;
    var panel = "", mac = "";
    try { panel = B.getPanelUrl() || ""; mac = B.getMac() || ""; } catch (e) {}
    if (!panel || !mac) { sendState = "sem painel/MAC"; draw(); return; }
    var start = false;
    try { start = global.localStorage.getItem("igc_dbg_start") === "1"; } catch (e) {}
    var nat = nativeNew();
    if (!sendBuf.length && !nat.length && !start) return;
    var lines = sendBuf.slice(0, 150).concat(nat);
    var ver = "", dev = "";
    try { if (global.IGCNative && global.IGCNative.appInfo) { var ai = String(global.IGCNative.appInfo()).split("|"); ver = ai[0]; dev = ai[1]; } } catch (e) {}
    try { dev = (dev ? dev + " | " : "") + screen.width + "x" + screen.height + " | " + navigator.userAgent.slice(0, 120); } catch (e) {}
    var body = JSON.stringify({ mac: mac, app: appName(), ver: ver, dev: dev, start: start ? 1 : 0, lines: lines });
    var n = Math.min(150, sendBuf.length);
    busy = true;
    try {
      var x = new XMLHttpRequest();
      x.open("POST", panel + "/api/applog.php", true);
      x.setRequestHeader("Content-Type", "text/plain");
      x.timeout = 15000;
      x.onload = function () {
        busy = false;
        if (x.status === 200) {
          sendBuf.splice(0, n);
          if (start) { try { global.localStorage.removeItem("igc_dbg_start"); } catch (e) {} }
          sendState = "enviado " + hhmmss();
        } else sendState = "erro " + x.status;
        draw();
      };
      x.onerror = x.ontimeout = function () { busy = false; sendState = "sem conex\u00e3o"; draw(); };
      x.send(body);
    } catch (e) { busy = false; }
  }
  global.setTimeout(sendNow, 4000);
  global.setInterval(sendNow, 10000);
})(window);

(function (global) {
  /* busca: o mesmo titulo (mesmo id) vindo de varias categorias aparecia repetido com a mesma chave de foco,
     e esses cartoes ficavam impossiveis de selecionar. Mantem um de cada (versoes diferentes tem ids diferentes). */
  global.__igcUniq = function (arr) {
    if (!arr || !arr.length) return arr || [];
    var seen = {}, out = [], i;
    for (i = 0; i < arr.length; i++) {
      var x = arr[i], it = x && x.it ? x.it : x, k = it ? String(it._type) + "-" + String(it.id) : "";
      if (k && seen[k]) continue;
      seen[k] = 1; out.push(x);
    }
    return out;
  };

  "use strict";

  var PLACEHOLDER_URL = "https://SEU-DOMINIO.COM/igcib";

  function assign(target) {
    var res = target || {};
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i];
      if (!src || typeof src !== "object") continue;
      for (var k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k)) {
          res[k] = src[k];
        }
      }
    }
    return res;
  }

  function getQueryParam(name) {
    try {
      var search = global.location ? global.location.search : "";
      if (!search) return "";
      var pairs = search.replace(/^\?/, "").split("&");
      for (var i = 0; i < pairs.length; i++) {
        var kv = pairs[i].split("=");
        if (decodeURIComponent(kv[0] || "") === name) {
          return decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
        }
      }
    } catch (e) {}
    return "";
  }

  function getConfig() {
    return global.__IGC_CONFIG__ && typeof global.__IGC_CONFIG__ === "object"
      ? global.__IGC_CONFIG__
      : {};
  }

  function getPanelUrl() {
    var fromQuery = getQueryParam("panel");
    if (fromQuery) {
      fromQuery = fromQuery.replace(/\/+$/, "");
      try { global.localStorage.setItem("igc_panel_url", fromQuery); } catch (e) {}
      return fromQuery;
    }

    var cfg = getConfig();
    var raw = typeof cfg.PANEL_URL === "string" ? cfg.PANEL_URL.trim() : "";
    if (raw && raw !== PLACEHOLDER_URL) {
      return raw.replace(/\/+$/, "");
    }

    try {
      var stored = global.localStorage.getItem("igc_panel_url");
      if (stored && stored !== PLACEHOLDER_URL) {
        return stored.replace(/\/+$/, "");
      }
    } catch (e) {}

    return "";
  }

  function formatMacHex(raw) {
    if (!raw) return "";
    var hex = String(raw).toLowerCase().replace(/[^0-9a-f]/g, "");
    if (hex.length < 12) return "";
    if (hex.length > 16) hex = hex.slice(0, 16);
    var pairs = [];
    for (var i = 0; i + 1 < hex.length; i += 2) {
      pairs.push(hex.slice(i, i + 2));
    }
    return pairs.join(":").toUpperCase();
  }

  function isValidMac(val) {
    return /^([0-9A-Fa-f]{2}:){5,7}[0-9A-Fa-f]{2}$/.test(String(val || "").trim());
  }

  function generateLocalMac() {
    var bytes = [0x02]; // Unicast locally administered
    var i;
    try {
      if (global.crypto && typeof global.crypto.getRandomValues === "function") {
        var arr = new Uint8Array(5);
        global.crypto.getRandomValues(arr);
        for (i = 0; i < 5; i++) bytes.push(arr[i]);
      } else {
        for (i = 0; i < 5; i++) bytes.push(Math.floor(Math.random() * 256));
      }
    } catch (e) {
      for (i = 0; i < 5; i++) bytes.push(Math.floor(Math.random() * 256));
    }
    var out = [];
    for (i = 0; i < bytes.length; i++) {
      var h = bytes[i].toString(16);
      if (h.length < 2) h = "0" + h;
      out.push(h.toUpperCase());
    }
    return out.join(":");
  }

  function readHardwareMac() {
    try {
      if (global.webapis && global.webapis.network && typeof global.webapis.network.getMac === "function") {
        var tizenMac = formatMacHex(global.webapis.network.getMac());
        if (isValidMac(tizenMac)) return tizenMac;
      }
    } catch (e) {}
    return "";
  }

  function getMac() {
    var qMac = formatMacHex(getQueryParam("mac") || getQueryParam("device_id"));
    if (isValidMac(qMac)) {
      try {
        global.localStorage.setItem("igc_mac", qMac);
        global.localStorage.setItem("identity", qMac);
      } catch (e) {}
      return qMac;
    }

    var hwMac = readHardwareMac();
    if (isValidMac(hwMac)) {
      try {
        global.localStorage.setItem("igc_mac", hwMac);
        global.localStorage.setItem("identity", hwMac);
      } catch (e) {}
      return hwMac;
    }

    try {
      var storedMac = global.localStorage.getItem("igc_mac");
      if (isValidMac(storedMac)) {
        storedMac = storedMac.toUpperCase();
        global.localStorage.setItem("identity", storedMac);
        return storedMac;
      }
      var storedIdentity = global.localStorage.getItem("identity");
      if (isValidMac(storedIdentity)) {
        storedIdentity = storedIdentity.toUpperCase();
        global.localStorage.setItem("igc_mac", storedIdentity);
        return storedIdentity;
      }
    } catch (e) {}

    var newMac = generateLocalMac();
    try {
      global.localStorage.setItem("igc_mac", newMac);
      global.localStorage.setItem("identity", newMac);
    } catch (e) {}
    return newMac;
  }

  function getDeviceKey() {
    try {
      return global.localStorage.getItem("igc_device_key") || "";
    } catch (e) {
      return "";
    }
  }

  function setDeviceKey(val) {
    try {
      if (val) {
        global.localStorage.setItem("igc_device_key", String(val));
      } else {
        global.localStorage.removeItem("igc_device_key");
      }
    } catch (e) {}
  }

  function requestText(method, url, bodyObj, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      var finished = false;
      var t = Number(timeoutMs) || 12000;

      xhr.open(method, url, true);
      if (method === "POST") {
        /* text/plain: o WebView antigo nao faz o "preflight" de CORS (que falhava no painel); o PHP le o JSON do corpo igual */
        xhr.setRequestHeader("Content-Type", "text/plain;charset=UTF-8");
      }
      xhr.timeout = t;

      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4 || finished) return;
        finished = true;
        if (xhr.status > 0) {
          resolve({ status: xhr.status, text: String(xhr.responseText || "") });
        } else {
          reject(new Error("Falha de rede."));
        }
      };

      xhr.ontimeout = function () {
        if (finished) return;
        finished = true;
        reject(new Error("Tempo limite excedido."));
      };

      xhr.onerror = function () {
        if (finished) return;
        finished = true;
        reject(new Error("Falha de rede."));
      };

      try {
        xhr.send(bodyObj ? JSON.stringify(bodyObj) : null);
      } catch (err) {
        if (!finished) {
          finished = true;
          reject(err);
        }
      }
    });
  }

  function requestJson(method, url, bodyObj, timeoutMs) {
    return requestText(method, url, bodyObj, timeoutMs || 10000).then(function (res) {
      if (res.status >= 200 && res.status < 500) {
        try {
          var text = res.text.replace(/^\uFEFF/, "").trim();
          return { status: res.status, data: text ? JSON.parse(text) : {} };
        } catch (err) {
          throw new Error("Resposta inválida do servidor.");
        }
      }
      throw new Error("HTTP " + res.status + " ao conectar ao servidor.");
    });
  }

  var lastXtreamError = "";

  function setLastXtreamError(msg) {
    lastXtreamError = msg ? String(msg) : "";
  }

  function normalizeXtreamLoginBody(bodyText) {
    try {
      var trimmed = String(bodyText || "").replace(/^\uFEFF/, "").trim();
      if (trimmed && trimmed.charAt(0) === "{") {
        var obj = JSON.parse(trimmed);
        if (obj && obj.user_info && typeof obj.user_info === "object") {
          if (obj.user_info.auth !== undefined) {
            obj.user_info.auth = Number(obj.user_info.auth);
          }
          if (typeof obj.user_info.status === "string" && obj.user_info.status.toLowerCase() === "active") {
            obj.user_info.status = "Active";
          }
          if (obj.user_info.auth !== 1 || obj.user_info.status !== "Active") {
            setLastXtreamError("Conta Xtream: auth=" + obj.user_info.auth + " status=" + (obj.user_info.status || "vazio"));
          } else {
            setLastXtreamError("");
          }
          return JSON.stringify(obj);
        }
      } else if (trimmed.length > 0 && trimmed.charAt(0) !== "[") {
        setLastXtreamError("Resposta não-JSON: " + trimmed.slice(0, 60));
      } else if (!trimmed) {
        setLastXtreamError("Resposta vazia do servidor Xtream");
      }
    } catch (e) {
      setLastXtreamError("JSON inválido do servidor Xtream");
    }
    return String(bodyText || "");
  }

  function buildResponseLike(status, bodyText) {
    var normalized = normalizeXtreamLoginBody(bodyText);
    return {
      ok: status >= 200 && status < 300,
      status: status,
      text: function () {
        return Promise.resolve(normalized);
      },
      json: function () {
        return Promise.resolve(JSON.parse(String(normalized || "").replace(/^\uFEFF/, "").trim() || "{}"));
      }
    };
  }

  function isHttpsPage() {
    try {
      return global.location && global.location.protocol === "https:";
    } catch (e) {
      return false;
    }
  }

  function toBase64Utf8(str) {
    try {
      return global.btoa(unescape(encodeURIComponent(String(str || ""))));
    } catch (e) {
      return global.btoa(String(str || ""));
    }
  }

  function toBase64UrlUtf8(str) {
    return toBase64Utf8(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }


  /* ===== DNS público (DNS-over-HTTPS) =====
     O navegador/WebView não deixa o app trocar o DNS do sistema. Então, quando o cliente escolhe Google/Cloudflare/Quad9,
     o app resolve o nome do servidor Xtream por DoH e troca o nome pelo IP nas chamadas http://.
     Em servidores https:// não dá para trocar (o certificado é do nome), então esses seguem normal. */
  var DNS_PROVIDERS = {
    google: { url: "https://dns.google/resolve?type=A&name=", accept: "" },
    cloudflare: { url: "https://cloudflare-dns.com/dns-query?type=A&name=", accept: "application/dns-json" },
    quad9: { url: "https://dns.quad9.net:5053/dns-query?type=A&name=", accept: "application/dns-json" }
  };
  var dnsCache = {};
  var dnsPending = {};

  function dnsMode() {
    try {
      var m = global.localStorage.getItem("igc_dns");
      if (m && DNS_PROVIDERS[m]) return m;
    } catch (e) {}
    return "off";
  }
  /* servidores que so respondem pelo nome (hospedagem compartilhada / CDN): pelo IP mandam para outro site.
     Descoberto na primeira consulta; dai em diante esse servidor usa sempre o nome, na API e no video. */
  var DNS_NOIP_KEY = "igc_dns_noip", dnsNoIp = null, dnsIpOk = {};
  function dnsNoIpMap() {
    if (!dnsNoIp) { try { dnsNoIp = JSON.parse(global.localStorage.getItem(DNS_NOIP_KEY) || "{}") || {}; } catch (e) { dnsNoIp = {}; } }
    return dnsNoIp;
  }
  function dnsMarkNoIp(host, why) {
    dnsNoIpMap()[host] = 1;
    try { global.localStorage.setItem(DNS_NOIP_KEY, JSON.stringify(dnsNoIp)); } catch (e) {}
    try { if (global.__igcDbgLog) global.__igcDbgLog(["DNS_PUBLICO", { servidor: host, por_ip: why, agora: "usa o nome" }]); } catch (e) {}
  }
  function dnsParse(url) {
    var m = /^http:\/\/([^\/:?#]+)(:\d+)?([\/?#].*)?$/i.exec(String(url || ""));
    if (!m) return null;
    var host = m[1];
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.indexOf("[") !== -1) return null;
    if (dnsNoIpMap()[host.toLowerCase()]) return null;
    return { host: host.toLowerCase(), port: m[2] || "", rest: m[3] || "" };
  }
  function dnsLookup(host) {
    var mode = dnsMode();
    if (mode === "off") return Promise.resolve(null);
    var key = mode + "|" + host;
    var c = dnsCache[key];
    if (c && c.exp > Date.now()) return Promise.resolve(c.ip);
    if (dnsPending[key]) return dnsPending[key];
    var prov = DNS_PROVIDERS[mode];
    var ctl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 4000) : null;
    var opts = {};
    if (ctl) opts.signal = ctl.signal;
    if (prov.accept) opts.headers = { accept: prov.accept };
    var pr = global.fetch(prov.url + encodeURIComponent(host), opts).then(function (r) {
      return r.json();
    }).then(function (j) {
      var ip = null, ttl = 300;
      var ans = (j && j.Answer) || [];
      for (var i = 0; i < ans.length; i++) {
        if (ans[i] && ans[i].type === 1 && /^\d{1,3}(\.\d{1,3}){3}$/.test(String(ans[i].data || ""))) {
          ip = ans[i].data; ttl = Math.min(Math.max(Number(ans[i].TTL) || 300, 60), 600); break;
        }
      }
      dnsCache[key] = { ip: ip, exp: Date.now() + (ip ? ttl * 1000 : 60000) };
      return ip;
    }).catch(function () {
      dnsCache[key] = { ip: null, exp: Date.now() + 60000 };
      return null;
    }).then(function (ip) {
      if (timer) clearTimeout(timer);
      delete dnsPending[key];
      return ip;
    });
    dnsPending[key] = pr;
    return pr;
  }
  function dnsRewriteSync(url, startLookup) {
    if (dnsMode() === "off") return url;
    var p = dnsParse(url);
    if (!p) return url;
    var c = dnsCache[dnsMode() + "|" + p.host];
    if (c && c.exp > Date.now()) {
      return c.ip ? ("http://" + c.ip + p.port + p.rest) : url;
    }
    if (startLookup) dnsLookup(p.host);
    return url;
  }
  function dnsPrepareUrl(url) {
    var p = dnsParse(url);
    if (!p) return Promise.resolve();
    return dnsLookup(p.host).then(function () {}, function () {});
  }
  function dnsWarm() {
    try {
      if (dnsMode() === "off") return;
      var a = JSON.parse(global.localStorage.getItem("authData") || "null");
      if (!a || a.igc_mode !== "xtream") return;
      var list = [a.baseUrl].concat(a.dns_list || []);
      for (var i = 0; i < list.length; i++) { if (list[i]) dnsPrepareUrl(String(list[i])); }
    } catch (e) {}
  }
  function setDnsMode(mode) {
    try {
      if (mode && DNS_PROVIDERS[mode]) global.localStorage.setItem("igc_dns", mode);
      else global.localStorage.removeItem("igc_dns");
    } catch (e) {}
    dnsCache = {}; dnsNoIp = {}; dnsIpOk = {};
    try { global.localStorage.removeItem(DNS_NOIP_KEY); } catch (e) {}
    dnsWarm();
  }
  /* troca o nome pelo IP e mantém o endereço original logo depois (reserva) */
  function dnsExpandStreamUrls(urls) {
    if (!Array.isArray(urls) || dnsMode() === "off") return urls;
    var out = [];
    for (var i = 0; i < urls.length; i++) {
      var u = String(urls[i] || "");
      var r = dnsRewriteSync(u, true);
      if (r !== u) out.push(r);
      out.push(u);
    }
    return out;
  }

  function wrapStreamUrlsBase(urls, streamType) {
    if (!Array.isArray(urls)) return urls;
    var cfg = getConfig();
    // Filmes/séries: o servidor Xtream costuma redirecionar o vídeo para um IP http (ou https sem certificado válido).
    // Em página https isso dá "Erro 4". Por isso VOD passa pelo proxy do painel (que segue o redirecionamento),
    // mesmo com ENABLE_STREAM_PROXY:false (usado nas TVs, que só precisam do proxy para filmes/séries).
    var isVod = streamType === "movie" || streamType === "moviehls" || streamType === "series" || streamType === "serieshls";
    var vodProxy = isVod && cfg.PROXY_VOD === true;
    if ((cfg.ENABLE_STREAM_PROXY === false && !vodProxy) || !isHttpsPage() || cfg.DIRECT_HTTP_STREAMS === true || /[?&]directstream=1/.test(String((global.location && global.location.search) || ""))) {
      return urls;
    }
    var panelUrl = getPanelUrl();
    if (!panelUrl) return urls;
    var needsSuffixParam = streamType === "live" || streamType === "moviehls" || streamType === "serieshls";
    // Só passa pelo proxy o que for http:// (mixed content). Servidores https com CORS tocam direto,
    // sem gastar a banda da hospedagem. Para forçar o proxy também em https: WRAP_HTTPS_STREAMS: true no igc-config.js.
    var wrapHttps = cfg.WRAP_HTTPS_STREAMS === true || vodProxy;
    var out = [];
    for (var i = 0; i < urls.length; i++) {
      var u = String(urls[i] || "");
      var alreadyProxied = u.indexOf("/api/stream_proxy.php") !== -1;
      var shouldWrap = !alreadyProxied && (u.indexOf("http://") === 0 || (wrapHttps && u.indexOf("https://") === 0));
      if (shouldWrap) {
        var proxied = panelUrl + "/api/stream_proxy.php?b=" + encodeURIComponent(toBase64UrlUtf8(u));
        if (needsSuffixParam) proxied += "&u=";
        out.push(proxied);
      } else {
        out.push(u);
      }
    }
    return out;
  }

  function wrapStreamUrls(urls, streamType) {
    return dnsExpandStreamUrls(wrapStreamUrlsBase(urls, streamType));
  }

  function viaXtreamProxy(targetUrl) {
    var panelUrl = getPanelUrl();
    if (!panelUrl) {
      return Promise.reject(new Error("Painel não configurado para proxy Xtream."));
    }
    var proxyUrl = panelUrl + "/api/xtream_proxy.php";
    return requestText("POST", proxyUrl, { b: toBase64Utf8(targetUrl) }, 14000).then(function (res) {
      if (res.status >= 400) {
        var detail = "Proxy HTTP " + res.status;
        try {
          var j = JSON.parse(res.text);
          if (j && (j.curl_error || j.error)) {
            detail += " (" + (j.error || j.curl_error) + ")";
          }
        } catch (e) {}
        setLastXtreamError(detail);
      }
      return buildResponseLike(res.status, res.text);
    });
  }

  function tryDirectHttpsFallback(httpUrl) {
    if (typeof global.fetch !== "function" || String(httpUrl || "").indexOf("http://") !== 0) {
      return Promise.reject(new Error("no https fallback"));
    }
    var hostPart = httpUrl.slice(7).split("/")[0];
    if (hostPart.indexOf(":") !== -1) {
      return Promise.reject(new Error("custom port"));
    }
    var httpsUrl = "https://" + httpUrl.slice(7);
    var ctl = (typeof global.AbortController === "function") ? new global.AbortController() : null;
    var tmo = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 5000) : null;
    return global.fetch(httpsUrl, ctl ? { signal: ctl.signal } : undefined).then(function (r) {
      if (tmo) clearTimeout(tmo);
      if (!r || !r.ok) throw new Error("HTTPS " + (r ? r.status : 0));
      return r.text().then(function (t) { return buildResponseLike(r.status, t); });
    });
  }

  function isMultiDnsMode() {
    try {
      var raw = global.localStorage.getItem("authData");
      var m = raw ? (JSON.parse(raw) || {}).igc_mode : "";
      return m === "xtream" || m === "p2p_spark";
    } catch (e) {
      return false;
    }
  }

  function isCurrentModeXtream() {
    try {
      var raw = global.localStorage.getItem("authData");
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      return !!(parsed && parsed.igc_mode === "xtream");
    } catch (e) {
      return false;
    }
  }

  /* Servidores estilo IBO só respondem ao player_api com type=m3u_plus&output=ts (senão 404). */
  function withIboParams(u) {
    u = String(u || "");
    if (u.indexOf("/player_api.php") === -1) return u;
    var add = "";
    if (!/[?&]type=/.test(u)) add += "&type=m3u_plus";
    if (!/[?&]output=/.test(u)) add += "&output=ts";
    if (!add) return u;
    return u + (u.indexOf("?") === -1 ? "?" + add.slice(1) : add);
  }

  function fetchXtream(targetUrl, directFetchFn) {
    var dX = function (ev, d) { try { if (global.__igcDbgLog) global.__igcDbgLog([ev, d]); } catch (e) {} };
    var uX = String(targetUrl || ""), hX = (uX.match(/^(https?):\/\/([^\/?#]+)/) || []), aX = (uX.match(/action=([^&]*)/) || [])[1] || "login", tX = Date.now();
    dX("XT_REQ", { host: (hX[1] || "?") + "://" + (hX[2] || "?"), acao: aX });
    var pX;
    try { pX = fetchXtream0(targetUrl, directFetchFn); } catch (ex) { dX("XT_EXC", { acao: aX, erro: String((ex && ex.message) || ex).slice(0, 90) }); throw ex; }
    return pX.then(function (r) {
      dX("XT_FIM", { acao: aX, status: r ? r.status : "-", ok: !!(r && r.ok), ms: Date.now() - tX, ultimo_erro: lastXtreamError || "" });
      if (aX === "login" && r && r.clone) {
        try { r.clone().text().then(function (t) {
          var j = null; try { j = JSON.parse(String(t).replace(/^\uFEFF/, "").trim()); } catch (e) {}
          var ui = j && j.user_info;
          dX("XT_LOGIN", j ? { auth: ui ? JSON.stringify(ui.auth) : "sem user_info", status: ui ? ui.status : "-", chaves: Object.keys(j).join("/").slice(0, 40) } : { json: "invalido", inicio: String(t).slice(0, 50) });
        }, function () {}); } catch (e) {}
      }
      return r;
    }, function (er) {
      dX("XT_FIM", { acao: aX, erro: String((er && er.message) || er).slice(0, 80), ms: Date.now() - tX, ultimo_erro: lastXtreamError || "" }); throw er;
    });
  }
  function fetchXtream0(targetUrl, directFetchFn) {
    var origUrl = String(targetUrl || "");
    var fixedUrl = withIboParams(origUrl);
    if (fixedUrl !== origUrl) {
      targetUrl = fixedUrl;
      directFetchFn = function () { return global.fetch(fixedUrl); };
    }
    var urlForGood = String(targetUrl || "");
    return fetchXtreamRaw(targetUrl, directFetchFn).then(function (res) {
      try {
        if (res && res.ok && urlForGood.indexOf("/player_api.php") !== -1) {
          markDnsGood(baseOfUrl(urlForGood));
        }
      } catch (e) {}
      return res;
    });
  }

  /* ===== Modo direto: chamada saindo do IP do próprio cliente (como o Blik Web) ===== */
  function preferDirect() {
    try {
      var cfg = getConfig();
      var q = String((global.location && global.location.search) || "");
      if (/[?&]direct=0/.test(q)) return false;
      if (/[?&]direct=1/.test(q)) return true;
      return cfg.PREFER_DIRECT !== false;
    } catch (e) { return true; }
  }
  function directWithTimeout(url, ms) {
    var ctl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, ms) : null;
    return global.fetch(url, ctl ? { signal: ctl.signal } : undefined).then(function (r) {
      if (timer) clearTimeout(timer); return r;
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  /* debug: resumo da resposta de serie (para achar "Serie nao encontrada" em servidores com formato diferente) */
  function fetchXtreamRaw(targetUrl, directFetchFn) {
    var u0 = String(targetUrl || "");
    var p = fetchXtreamRaw0(targetUrl, directFetchFn);
    if (u0.indexOf("get_series_info") === -1 || !global.__igcDbgLog) return p;
    return p.then(function (res) {
      try {
        var sid = (u0.match(/series_id=([^&]*)/) || [])[1] || "?";
        res.clone().text().then(function (t) {
          var d = {}; try { d = JSON.parse(t); } catch (e) { global.__igcDbgLog(["SERIE_RESP", { id: sid, status: res.status, json: "invalido", inicio: String(t).slice(0, 60) }]); return; }
          var ep = d && d.episodes, tipo = Object.prototype.toString.call(ep).slice(8, -1), nt = 0, ne = 0, k;
          if (tipo === "Array") { ne = ep.length; } else if (ep && typeof ep === "object") { for (k in ep) if (ep.hasOwnProperty(k)) { nt++; ne += (ep[k] && ep[k].length) || 0; } }
          global.__igcDbgLog(["SERIE_RESP", { id: sid, status: res.status, info: !!(d && d.info && (d.info.name || d.info.title)), seasons: (d && d.seasons && d.seasons.length) || 0, episodios_tipo: tipo, temporadas_com_ep: nt, episodios: ne, chaves: Object.keys(d || {}).join("/").slice(0, 40) }]);
        }, function () {});
      } catch (e) {}
      return res;
    }, function (err) { try { global.__igcDbgLog(["SERIE_RESP", { erro: String((err && err.message) || err) }]); } catch (e) {} throw err; });
  }

  function fetchXtreamRaw0(targetUrl, directFetchFn) {
    var url = String(targetUrl || "");
    var isPlayerApi = url.indexOf("/player_api.php") !== -1;

    // Servidores Xtream padrão usam get_live_streams em vez de get_live_streams_ori
    if (isPlayerApi && isCurrentModeXtream() && url.indexOf("action=get_live_streams_ori") !== -1) {
      url = url.replace("action=get_live_streams_ori", "action=get_live_streams");
      var fixedUrl = url;
      directFetchFn = function () {
        return global.fetch(fixedUrl);
      };
    }

    // Modo direto primeiro (IP do cliente). Em página https com servidor http o navegador pode bloquear (mixed content):
    // nesse caso a chamada falha rápido e cai no proxy do painel.
    if (isPlayerApi && preferDirect() && url.indexOf("http") === 0) {
      if (dnsMode() !== "off" && dnsParse(url)) {
        var origUrl = url;
        return dnsPrepareUrl(origUrl).then(function () {
          var ipUrl = dnsRewriteSync(origUrl, false);
          if (ipUrl === origUrl) return fetchXtreamRawNoDns(origUrl, directFetchFn);
          var hostN = dnsParse(origUrl).host;
          var byName = function (why) {
            return fetchXtreamRawNoDns(origUrl, directFetchFn).then(function (r2) {
              if (r2 && r2.ok) dnsMarkNoIp(hostN, why);   /* pelo nome funcionou e pelo IP nao */
              return r2;
            });
          };
          return directWithTimeout(ipUrl, 7000).then(function (res) {
            if (!res || !res.ok) return byName("HTTP " + (res && res.status));
            if (dnsIpOk[hostN]) return res;
            /* so na primeira resposta (o login, pequena): confere se veio JSON e nao a pagina de outro site */
            return res.text().then(function (t) {
              if (!/^\uFEFF?\s*[\[{]/.test(t)) return byName("nao e JSON");
              dnsIpOk[hostN] = 1;
              return buildResponseLike(res.status, t);
            });
          }, function (e) {
            return byName("erro " + String((e && e.message) || e).slice(0, 40));
          });
        });
      }
      return raceDirectPanel(url, directFetchFn);
    }
    return fetchXtreamViaFallbacks(url, directFetchFn);
  }

  /* Servidor lento: em vez de esperar o direto estourar (7 s) e so depois ir pelo painel (mais 14 s),
     se o direto nao responder em 4 s pede tambem pelo painel e usa o que chegar primeiro. So para player_api (nunca video). */
  function raceDirectPanel(url, directFetchFn) {
    if (!getPanelUrl() || url.indexOf("/player_api.php") === -1 || isHttpsPage()) {
      var t1 = Date.now(), host1 = (url.match(/^https?:\/\/([^\/?#]+)/) || [])[1] || "?";
      var dl1 = function (d) { try { if (global.__igcDbgLog) global.__igcDbgLog(["XT_HTTPS", d]); } catch (e) {} };
      var viaFb = function (motivo) {
        return fetchXtreamViaFallbacks(url, directFetchFn).then(function (r2) {
          dl1({ host: host1, direto: motivo, alternativo: r2 ? ("HTTP " + r2.status) : "-", ms: Date.now() - t1 }); return r2;
        }, function (e2) { dl1({ host: host1, direto: motivo, alternativo: "erro " + String((e2 && e2.message) || e2).slice(0, 60), ms: Date.now() - t1 }); throw e2; });
      };
      return directWithTimeout(url, 7000).then(function (res) {
        if (res && res.ok) { dl1({ host: host1, direto: "ok", ms: Date.now() - t1 }); return res; }
        setLastXtreamError("Direto HTTP " + (res && res.status));
        return viaFb("HTTP " + (res && res.status));
      }, function (err) {
        setLastXtreamError("Direto erro: " + ((err && err.message) || "falha") + " (tentando proxy)");
        return viaFb("erro " + String((err && err.message) || "falha").slice(0, 50));
      });
    }
    return new Promise(function (resolve, reject) {
      var done = false, directDone = false, panelDone = false, panelStarted = false, lastRes = null, lastErr = null, t0 = Date.now(), tm = 0;
      function finish(res, via) {
        if (done) return;
        done = true; if (tm) clearTimeout(tm);
        try { if (global.__igcDbgLog) global.__igcDbgLog(["XT_VIA", { via: via, ms: Date.now() - t0 }]); } catch (e) {}
        resolve(res);
      }
      function maybeFail() {
        if (done || !directDone || (panelStarted && !panelDone)) return;
        if (!panelStarted) { startPanel(); return; }
        done = true;
        if (lastRes) resolve(lastRes); else reject(lastErr || new Error("falha"));
      }
      function startPanel() {
        if (panelStarted || done) return;
        panelStarted = true;
        viaXtreamProxy(url).then(function (res) {
          panelDone = true;
          if (res && res.ok) finish(res, "painel"); else { lastRes = lastRes || res; maybeFail(); }
        }, function (err) {
          panelDone = true; lastErr = lastErr || err;
          setLastXtreamError("Proxy erro: " + ((err && err.message) || "falha"));
          maybeFail();
        });
      }
      tm = setTimeout(startPanel, 4000);
      directWithTimeout(url, 20000).then(function (res) {
        directDone = true;
        if (res && res.ok) finish(res, "direto");
        else { setLastXtreamError("Direto HTTP " + (res && res.status)); lastRes = res; maybeFail(); }
      }, function (err) {
        directDone = true; lastErr = err;
        setLastXtreamError("Direto erro: " + ((err && err.message) || "falha") + " (tentando proxy)");
        maybeFail();
      });
    });
  }

  function fetchXtreamRawNoDns(url, directFetchFn) {
    return raceDirectPanel(url, directFetchFn);
  }

  function fetchXtreamViaFallbacks(url, directFetchFn) {
    var isPlayerApi = url.indexOf("/player_api.php") !== -1;
    // Se a página estiver em HTTPS e o DNS Xtream for HTTP, tenta o proxy e faz fallback para HTTPS/direto
    if (isPlayerApi && isHttpsPage() && url.indexOf("http://") === 0 && getPanelUrl()) {
      return viaXtreamProxy(url).then(function (proxyRes) {
        if (proxyRes && proxyRes.ok) return proxyRes;
        return tryDirectHttpsFallback(url).catch(function () {
          if (typeof directFetchFn === "function") {
            return directFetchFn().catch(function () { return proxyRes; });
          }
          return proxyRes;
        });
      }).catch(function (proxyErr) {
        setLastXtreamError("Proxy erro: " + ((proxyErr && proxyErr.message) || "falha"));
        return tryDirectHttpsFallback(url).catch(function () {
          if (typeof directFetchFn === "function") {
            return directFetchFn();
          }
          throw proxyErr;
        });
      });
    }

    if (typeof directFetchFn === "function") {
      return directFetchFn().then(function (res) {
        if (isPlayerApi && !res.ok && getPanelUrl()) {
          setLastXtreamError("Direto HTTP " + res.status);
          return viaXtreamProxy(url).catch(function () { return res; });
        }
        return res;
      }).catch(function (err) {
        if (isPlayerApi && getPanelUrl()) {
          return viaXtreamProxy(url);
        }
        setLastXtreamError("Direto erro: " + ((err && err.message) || "falha"));
        throw err;
      });
    }

    return viaXtreamProxy(url);
  }


  /* ===== Multi-DNS: memória do último DNS que funcionou ===== */
  var DNS_GOOD_KEY = "igc_dns_good";

  function baseOfUrl(u) {
    u = String(u || "");
    var m = u.match(/^(https?:\/\/[^\/?#]+)/i);
    return m ? m[1].replace(/\/+$/, "") : "";
  }

  function getGoodDns() {
    try { return global.localStorage.getItem(DNS_GOOD_KEY) || ""; } catch (e) { return ""; }
  }

  function orderByGood(urls) {
    var good = getGoodDns();
    if (!good || !urls || urls.length < 2) return urls;
    var idx = -1;
    for (var i = 0; i < urls.length; i++) {
      if (String(urls[i]).replace(/\/+$/, "") === good) { idx = i; break; }
    }
    if (idx <= 0) return urls;
    var out = urls.slice();
    var g = out.splice(idx, 1)[0];
    out.unshift(g);
    return out;
  }

  /* Marca um DNS como funcional e promove ele a baseUrl no authData (lido direto do localStorage pelo app). */
  function markDnsGood(base) {
    base = String(base || "").replace(/\/+$/, "");
    if (!base) return;
    try {
      global.localStorage.setItem(DNS_GOOD_KEY, base);
      var raw = global.localStorage.getItem("authData");
      if (!raw) return;
      var a = JSON.parse(raw);
      if (!a || typeof a !== "object" || (a.igc_mode !== "xtream" && a.igc_mode !== "p2p_spark")) return;
      var all = dedupUrls([a.baseUrl].concat(Array.isArray(a.dns_list) ? a.dns_list : []));
      var pos = -1;
      for (var i = 0; i < all.length; i++) {
        if (all[i].toLowerCase() === base.toLowerCase()) { pos = i; break; }
      }
      if (pos === 0) return;
      if (pos > 0) {
        var g = all.splice(pos, 1)[0];
        all.unshift(g);
        a.baseUrl = all[0];
        a.dns_list = all.slice(1);
        global.localStorage.setItem("authData", JSON.stringify(a));
      }
    } catch (e) {}
  }

  /* Usado pelo player: escolhe a URL do próximo retry. 1º retry mantém a mesma; depois gira entre os DNS. */
  function pickRetryUrl(urls, current, attempt) {
    try {
      if (!Array.isArray(urls) || urls.length < 2 || !isMultiDnsMode()) return current;
      if (Number(attempt) <= 1) return current;
      var idx = -1;
      for (var i = 0; i < urls.length; i++) {
        if (urls[i] === current) { idx = i; break; }
      }
      return urls[(idx + 1) % urls.length] || current;
    } catch (e) {
      return current;
    }
  }

  function dedupUrls(list) {
    var seen = {};
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var u = String(list[i] || "").trim().replace(/\/+$/, "");
      if (!u || seen[u]) continue;
      seen[u] = true;
      out.push(u);
    }
    return out;
  }

  function mergeUserSettings(panelResp, existingSettings) {
    var base = existingSettings && typeof existingSettings === "object" ? existingSettings : {};
    var basePlayer = base.player && typeof base.player === "object" ? base.player : {};
    var baseAdult = base.adult && typeof base.adult === "object" ? base.adult : {};

    var pin = panelResp.pin ? String(panelResp.pin) : (baseAdult.pin ? String(baseAdult.pin) : "0000");
    var adultBlock = typeof panelResp.adult_block === "boolean"
      ? panelResp.adult_block
      : (typeof baseAdult.block === "boolean" ? baseAdult.block : false);

    return {
      player: {
        type: panelResp.player_type || basePlayer.type || "m3u8",
        p2p: panelResp.mode === "xtream" ? false : typeof panelResp.p2p === "boolean"
          ? panelResp.p2p
          : (typeof basePlayer.p2p === "boolean" ? basePlayer.p2p : false)
      },
      adult: {
        block: adultBlock,
        pin: pin
      }
    };
  }

  function buildXtreamAuthResult(panelResp, mac, overrideUrls) {
    var urls = overrideUrls && overrideUrls.length
      ? dedupUrls(overrideUrls)
      : dedupUrls([panelResp.baseUrl].concat(Array.isArray(panelResp.dns_list) ? panelResp.dns_list : []));

    if (!urls.length) {
      return {
        success: false,
        registered: true,
        mac: panelResp.mac_address || mac,
        device_key: panelResp.device_key || "",
        error: "Nenhum DNS configurado para este cliente no painel."
      };
    }

    var token = "igc-" + (panelResp.device_key || "active");
    return {
      success: true,
      token: token,
      data: {
        mode: "xtream",
        igc_mode: "xtream",
        code: "11",
        username: panelResp.username,
        password: panelResp.password,
        baseUrl: urls[0],
        dns_list: urls.slice(1),
        identity: mac,
        mac_address: panelResp.mac_address || mac,
        device_key: panelResp.device_key || "",
        server_name: panelResp.server_name || "",
        apelido: panelResp.apelido || "",
        tmdb_key: panelResp.tmdb_key || "",
        user_settings: mergeUserSettings(panelResp, null)
      }
    };
  }

  function callPanel(action, extraPayload) {
    var panelUrl = getPanelUrl();
    if (!panelUrl) {
      return Promise.reject(new Error("Configure PANEL_URL no arquivo igc-config.js"));
    }
    var cfg = getConfig();
    var mac = getMac();
    var payload = assign({ action: action, mac: mac }, extraPayload || {});
    return requestJson("POST", panelUrl + "/api/msx.php", payload, cfg.REQUEST_TIMEOUT_MS || 10000)
      .then(function (res) { return res.data || {}; }, function (err) {
        try { if (global.__igcDbgLog) global.__igcDbgLog(["PAINEL_ERRO", { acao: action, erro: String((err && err.message) || err).slice(0, 80) }]); } catch (e) {}
        throw err;
      });
  }

  function dbgA(ev, d) { try { if (global.__igcDbgLog) global.__igcDbgLog([ev, d]); } catch (e) {} }
  function authenticateByMac(defaultValidateFn) {
    var mac = getMac();
    dbgA("AUTH_PAINEL", { mac: mac });
    return callPanel("auth").then(function (resp) {
      dbgA("AUTH_RESP", { ok: !!(resp && resp.ok), modo: (resp && resp.mode) || "-", registrado: !!(resp && resp.registered), bloqueado: !!(resp && resp.blocked), msg: (resp && (resp.message || resp.error)) || "" });
      if (resp && resp.device_key) {
        setDeviceKey(resp.device_key);
      }
      if (!resp || !resp.ok) {
        return {
          success: false,
          registered: !!(resp && resp.registered),
          blocked: !!(resp && resp.blocked),
          mac: (resp && resp.mac_address) || mac,
          device_key: (resp && resp.device_key) || "",
          valor: (resp && resp.valor) || "",
          error: (resp && (resp.message || resp.error)) || "Dispositivo não ativado no painel."
        };
      }

      if (resp.mode === "p2p_spark") {
        if (typeof defaultValidateFn !== "function") {
          return { success: false, error: "Função de autenticação padrão indisponível." };
        }
        return defaultValidateFn("11", resp.username, resp.password).then(function (sparkRes) {
          if (sparkRes && sparkRes.success && sparkRes.data && sparkRes.token) {
            var extraDns = Array.isArray(resp.extra_dns) ? resp.extra_dns : [];
            var mergedDns = dedupUrls((Array.isArray(sparkRes.data.dns_list) ? sparkRes.data.dns_list : []).concat(extraDns));
            var mergedData = assign({}, sparkRes.data, {
              igc_mode: "p2p_spark",
              identity: mac,
              mac_address: resp.mac_address || mac,
              device_key: resp.device_key || "",
              server_name: resp.server_name || "P2P Spark",
              apelido: resp.apelido || "",
              dns_list: mergedDns,
              user_settings: mergeUserSettings(resp, sparkRes.data.user_settings)
            });
            return {
              success: true,
              token: sparkRes.token,
              data: mergedData
            };
          }

          if (Array.isArray(resp.extra_dns) && resp.extra_dns.length > 0) {
            return buildXtreamAuthResult(resp, mac, resp.extra_dns);
          }

          return {
            success: false,
            registered: true,
            mac: resp.mac_address || mac,
            device_key: resp.device_key || "",
            error: (sparkRes && sparkRes.error) || "Falha ao autenticar no servidor P2P Spark."
          };
        });
      }

      return buildXtreamAuthResult(resp, mac, null);
    }).catch(function (err) {
      return {
        success: false,
        networkError: true,
        mac: mac,
        device_key: getDeviceKey(),
        error: (err && err.message) || "Erro de conexão com o painel."
      };
    });
  }

  function checkSession(authData, defaultCheckFn) {
    var mac = getMac();
    return callPanel("check").then(function (resp) {
      if (!resp || typeof resp.ok !== "boolean") {
        return { success: false, apiDown: true };
      }

      if (resp.device_key) {
        setDeviceKey(resp.device_key);
      }

      if (!resp.ok) {
        return {
          success: false,
          invalid: true,
          error: resp.message || resp.error || "Dispositivo bloqueado ou removido do painel."
        };
      }

      var currentMode = authData && authData.igc_mode ? authData.igc_mode : "";
      if (currentMode && currentMode !== resp.mode) {
        return { success: false, invalid: true, error: "Servidor atualizado no painel. Reconectando..." };
      }

      if (resp.mode === "p2p_spark") {
        if (authData && (authData.username !== resp.username || authData.password !== resp.password)) {
          return { success: false, invalid: true, error: "Credenciais atualizadas no painel. Reconectando..." };
        }
        if (typeof defaultCheckFn === "function") {
          return defaultCheckFn().then(function (chk) {
            if (chk && chk.invalid) {
              return chk;
            }
            var p = (chk && chk.payload && typeof chk.payload === "object") ? chk.payload : {};
            var extraDns = Array.isArray(resp.extra_dns) ? resp.extra_dns : [];
            var allSpark = orderByGood(dedupUrls([p.baseUrl || (authData && authData.baseUrl) || ""].concat(Array.isArray(p.dns_list) ? p.dns_list : (authData && authData.dns_list) || []).concat(extraDns)));
            var mergedDns = allSpark.slice(1);
            return {
              success: true,
              payload: assign({}, p, {
                baseUrl: allSpark[0] || p.baseUrl,
                igc_mode: "p2p_spark",
                device_key: resp.device_key || "",
                server_name: resp.server_name || "P2P Spark",
                dns_list: mergedDns,
                user_settings: mergeUserSettings(resp, p.user_settings || (authData && authData.user_settings))
              })
            };
          });
        }
        return {
          success: true,
          payload: {
            igc_mode: "p2p_spark",
            user_settings: mergeUserSettings(resp, authData && authData.user_settings)
          }
        };
      }

      var urls = orderByGood(dedupUrls([resp.baseUrl].concat(Array.isArray(resp.dns_list) ? resp.dns_list : [])));
      var newSettings = mergeUserSettings(resp, null);
      try {
        var rawCache = global.localStorage.getItem("authData");
        var cachedAuth = rawCache ? JSON.parse(rawCache) : {};
        if (cachedAuth && typeof cachedAuth === "object") {
          cachedAuth.mode = "xtream";
          cachedAuth.igc_mode = "xtream";
          cachedAuth.username = resp.username;
          cachedAuth.password = resp.password;
          cachedAuth.baseUrl = urls[0] || cachedAuth.baseUrl || "";
          cachedAuth.dns_list = urls.slice(1);
          cachedAuth.device_key = resp.device_key || "";
          cachedAuth.server_name = resp.server_name || "";
          cachedAuth.user_settings = newSettings;
          global.localStorage.setItem("authData", JSON.stringify(cachedAuth));
        }
      } catch (e) {}
      return {
        success: true,
        payload: {
          igc_mode: "xtream",
          username: resp.username,
          password: resp.password,
          baseUrl: urls[0] || (authData && authData.baseUrl) || "",
          dns_list: urls.slice(1),
          device_key: resp.device_key || "",
          server_name: resp.server_name || "",
          user_settings: newSettings
        }
      };
    }).catch(function () {
      return { success: false, apiDown: true };
    });
  }

  /* aquece o DNS escolhido (se houver) */
  dnsWarm();

  /* Xtream cadastrado no painel nunca usa P2P (nem pela chave nas configuracoes do app) */
  global.__IGC_NO_P2P__ = function () {
    try {
      var a = JSON.parse(global.localStorage.getItem("authData") || "{}");
      return !!a && a.igc_mode === "xtream";
    } catch (e) { return false; }
  };

  /* Batimento: avisa o painel a cada HEARTBEAT_MS (padrão 5 min) que o cliente está online (aba "Clientes Online") */
  try {
    var __hbMs = (getConfig().HEARTBEAT_MS === 0) ? 0 : (Number(getConfig().HEARTBEAT_MS) || 300000);
    if (__hbMs > 0) setInterval(function () {
      try {
        if (!getPanelUrl()) return;
        var a = JSON.parse(global.localStorage.getItem("authData") || "null");
        if (!a || (a.igc_mode !== "xtream" && a.igc_mode !== "p2p_spark")) return;
        callPanel("ping").catch(function () {});
      } catch (e) {}
    }, __hbMs);
  } catch (e) {}

  function updateUserSettings(authData, newSettings, defaultUpdateFn) {
    return callPanel("save_settings", { user_settings: newSettings }).then(function (resp) {
      if (authData && authData.igc_mode === "p2p_spark" && typeof defaultUpdateFn === "function") {
        try { defaultUpdateFn(newSettings); } catch (e) {}
      }
      if (resp && resp.ok) {
        return { success: true };
      }
      return { success: false, error: (resp && resp.error) || "Falha ao salvar no painel." };
    }).catch(function (err) {
      return { success: false, error: (err && err.message) || "Erro ao salvar configurações." };
    });
  }

  var xtreamCatalogCache = { key: "", promise: null };

  function fetchXtreamAction(authData, actionName, extraParams) {
    var urls = orderByGood(dedupUrls([authData && authData.baseUrl].concat((authData && authData.dns_list) || [])));
    var user = encodeURIComponent((authData && authData.username) || "");
    var pass = encodeURIComponent((authData && authData.password) || "");
    var queryTail = extraParams ? "&" + extraParams : "";
    var idx = 0;

    function next() {
      if (idx >= urls.length) {
        return Promise.resolve([]);
      }
      var base = urls[idx++];
      var url = base + "/player_api.php?username=" + user + "&password=" + pass + "&action=" + actionName + queryTail;
      return fetchXtream(url, function () {
        return requestText("GET", url, null, 20000).then(function (r) {
          return buildResponseLike(r.status, r.text);
        });
      }).then(function (res) {
        if (!res || !res.ok) return next();
        return res.text().then(function (txt) {
          var parsed = JSON.parse(String(txt || "").replace(/^\uFEFF/, "").trim() || "[]");
          return Array.isArray(parsed) ? parsed : [];
        });
      }).catch(function () {
        return next();
      });
    }

    return next();
  }

  function readCachedCategories(type) {
    try {
      var raw = global.localStorage.getItem("categories");
      if (!raw) return [];
      var obj = JSON.parse(raw);
      return Array.isArray(obj && obj[type]) ? obj[type] : [];
    } catch (e) {
      return [];
    }
  }

  function isAdultCatName(name) {
    return /(adulto|adult|\+18|18\+|xxx|porn|hentai|erot)/i.test(String(name || ""));
  }

  function pickHomeCategories(cats) {
    var safe = [];
    for (var i = 0; i < cats.length; i++) {
      if (!cats[i] || !cats[i].category_id || isAdultCatName(cats[i].category_name)) continue;
      safe.push(cats[i]);
    }
    var preferred = [];
    var rest = [];
    for (var j = 0; j < safe.length; j++) {
      var nm = String(safe[j].category_name || "").toLowerCase();
      if (/lan[cç]a|novo|recent|destaq|2025|2026|cinema|netflix|top/.test(nm)) {
        preferred.push(safe[j]);
      } else {
        rest.push(safe[j]);
      }
    }
    return preferred.concat(rest).slice(0, 3);
  }

  function loadSampleStreamsByCategories(authData, type, actionName) {
    var cats = pickHomeCategories(readCachedCategories(type));
    if (!cats.length) {
      return fetchXtreamAction(authData, actionName, "");
    }
    var acc = [];
    var idx = 0;
    function step() {
      if (idx >= cats.length || acc.length >= 25) {
        return Promise.resolve(acc);
      }
      var catId = encodeURIComponent(cats[idx++].category_id);
      return fetchXtreamAction(authData, actionName, "category_id=" + catId).then(function (list) {
        if (Array.isArray(list)) {
          for (var i = 0; i < list.length; i++) acc.push(list[i]);
        }
        return step();
      });
    }
    return step().then(function (res) {
      if (res.length > 0) return res;
      return fetchXtreamAction(authData, actionName, "");
    });
  }

  function loadXtreamCatalog(authData) {
    if (!authData || !authData.baseUrl || !authData.username || !authData.password) {
      return Promise.resolve({ vod: [], series: [], live: [] });
    }
    var cacheKey = [authData.baseUrl, authData.username, authData.password].join("|");
    if (xtreamCatalogCache.key === cacheKey && xtreamCatalogCache.promise) {
      return xtreamCatalogCache.promise;
    }
    xtreamCatalogCache.key = cacheKey;
    // Busca sequencialmente para evitar sobrecarga/timeout em servidores grandes
    var catalog = { vod: [], series: [], live: [] };
    xtreamCatalogCache.promise = fetchXtreamAction(authData, "get_vod_streams", "")
      .then(function (vods) {
        catalog.vod = vods || [];
        return fetchXtreamAction(authData, "get_series", "");
      })
      .then(function (series) {
        catalog.series = series || [];
        return fetchXtreamAction(authData, "get_live_streams", "");
      })
      .then(function (lives) {
        catalog.live = lives || [];
        return catalog;
      })
      .catch(function () {
        xtreamCatalogCache.key = "";
        xtreamCatalogCache.promise = null;
        return catalog;
      });
    return xtreamCatalogCache.promise;
  }

  function fetchSearchIndexFromXtream(authData) {
    if (!authData || !authData.baseUrl || !authData.username || !authData.password) {
      return Promise.resolve({ success: false, error: "Sessão inválida." });
    }
    return loadXtreamCatalog(authData).then(function (cat) {
      /* a tela de pesquisa espera {id,name,image}; o Xtream manda stream_id/series_id e stream_icon/cover */
      function mapList(list, kind) {
        var out = [];
        if (!Array.isArray(list)) return out;
        for (var i = 0; i < list.length; i++) {
          var it = list[i];
          if (!it) continue;
          var id = kind === "series" ? it.series_id : it.stream_id;
          if (id == null) id = it.id;
          out.push({
            id: id,
            name: it.name || it.title || "",
            image: (kind === "series" ? (it.cover || it.stream_icon) : (it.stream_icon || it.cover)) || it.image || "",
            category_id: it.category_id,
            rating: it.rating,
            added: it.added || it.last_modified,
            container_extension: it.container_extension,
            stream_id: it.stream_id,
            series_id: it.series_id
          });
        }
        return out;
      }
      return { success: true, data: { vod: mapList(cat.vod, "vod"), series: mapList(cat.series, "series"), live: mapList(cat.live, "live") } };
    });
  }

  function fetchHomeFromXtream(authData) {
    return Promise.all([
      loadSampleStreamsByCategories(authData, "vod", "get_vod_streams"),
      loadSampleStreamsByCategories(authData, "series", "get_series")
    ]).then(function (res) {
      var rawVods = Array.isArray(res[0]) ? res[0] : [];
      var rawSeries = Array.isArray(res[1]) ? res[1] : [];

      var sortedVods = rawVods.slice().sort(function (a, b) {
        return Number(b && b.added || 0) - Number(a && a.added || 0);
      });
      var sortedSeries = rawSeries.slice().sort(function (a, b) {
        return Number(b && b.last_modified || 0) - Number(a && a.last_modified || 0);
      });

      var vods = sortedVods.slice(0, 20).map(function (v) {
        return {
          id: v.stream_id,
          name: v.name || "",
          image: v.stream_icon || ""
        };
      });
      var series = sortedSeries.slice(0, 20).map(function (s) {
        return {
          id: s.series_id,
          name: s.name || "",
          image: s.cover || ""
        };
      });

      var slideVods = [];
      for (var i = 0; i < Math.min(4, sortedVods.length); i++) {
        var sv = sortedVods[i];
        if (!sv || !sv.stream_id || !sv.stream_icon) continue;
        var item = {};
        item[String(sv.stream_id)] = {
          name: sv.name || "",
          movie_image: sv.stream_icon || "",
          cover_big: sv.stream_icon || "",
          rating: sv.rating_5based || sv.rating || "",
          plot: ""
        };
        slideVods.push(item);
      }

      var slideSeries = [];
      for (var j = 0; j < Math.min(4, sortedSeries.length); j++) {
        var ss = sortedSeries[j];
        if (!ss || !ss.series_id || !ss.cover) continue;
        var sItem = {};
        sItem[String(ss.series_id)] = {
          title: ss.name || "",
          cover: ss.cover || "",
          rating: ss.rating_5based || ss.rating || "",
          plot: ss.plot || "",
          genre: ss.genre || ""
        };
        slideSeries.push(sItem);
      }

      return evWithTimeout(evGetModel(authData), 9000, null).then(function (model) {
          var events = (model && model.channels) || [];
          return {
            success: true,
            data: {
              slides: { vod: slideVods, series: slideSeries },
              vod: vods,
              series: series,
              events: events
            }
          };
      });
    }).catch(function () {
      return { success: true, data: { slides: { vod: [], series: [] }, vod: [], series: [], events: [] } };
    });
  }

  var PROVIDER_PATTERNS = {
    "8": /netflix/i,
    "119": /prime|amazon/i,
    "350": /apple/i,
    "283": /crunchy/i,
    "337": /disney/i,
    "307": /globo/i,
    "1899": /hbo|max/i,
    "531": /paramount/i
  };

  function fetchStreamingFromXtream(providerId, authData) {
    var rx = PROVIDER_PATTERNS[String(providerId)];
    if (!rx || !authData || !authData.baseUrl) {
      return Promise.resolve({ success: true, data: { vods: [], series: [], top10: { vods: [], series: [] } } });
    }
    var vodCats = readCachedCategories("vod").filter(function (c) { return c && rx.test(String(c.category_name || "")); }).slice(0, 3);
    var serCats = readCachedCategories("series").filter(function (c) { return c && rx.test(String(c.category_name || "")); }).slice(0, 3);

    function collect(cats, actionName, isSeries) {
      var out = [];
      var i = 0;
      function next() {
        if (i >= cats.length) return Promise.resolve(out);
        var cat = cats[i++];
        return fetchXtreamAction(authData, actionName, "category_id=" + encodeURIComponent(cat.category_id)).then(function (items) {
          if (Array.isArray(items)) {
            for (var k = 0; k < items.length; k++) {
              var it = items[k];
              if (!it) continue;
              out.push({
                id: isSeries ? it.series_id : it.stream_id,
                title: it.name || "",
                poster: isSeries ? (it.cover || "") : (it.stream_icon || ""),
                backdrop: isSeries ? ((Array.isArray(it.backdrop_path) && it.backdrop_path[0]) || it.cover || "") : (it.stream_icon || ""),
                logo: "",
                rate: it.rating_5based || it.rating || "",
                year: "",
                genre: cat.category_name || (isSeries ? "Séries" : "Filmes"),
                release: it.releaseDate || it.added || "",
                last: it.last_modified || it.added || ""
              });
            }
          }
          return next();
        });
      }
      return next();
    }

    return Promise.all([
      collect(vodCats, "get_vod_streams", false),
      collect(serCats, "get_series", true)
    ]).then(function (res) {
      return {
        success: true,
        data: {
          vods: res[0] || [],
          series: res[1] || [],
          top10: { vods: (res[0] || []).slice(0, 5), series: (res[1] || []).slice(0, 5) }
        }
      };
    }).catch(function () {
      return { success: true, data: { vods: [], series: [], top10: { vods: [], series: [] } } };
    });
  }


  // ====================== EVENTOS (jogos do dia) para modo Xtream ======================
  // Usa a API de jogos do painel (api/jogos.php) e casa com os canais ao vivo do Xtream,
  // no formato que o app original espera de /events/day.
  var CHANNEL_TRIGGERS = {
  // ── SporTV
  'sportv':          ['sportv', 'sport tv', 'sporttv'],
  'sportv 2':        ['sportv 2', 'sport tv 2', 'sporttv 2', 'sportv2'],
  'sportv 3':        ['sportv 3', 'sport tv 3', 'sporttv 3', 'sportv3'],
  // ── Premiere
  'premiere':        ['premiere', 'premier', 'premiere fc'],
  'premiere 2':      ['premiere 2', 'premier 2', 'premiere fc 2'],
  'premiere 3':      ['premiere 3', 'premier 3', 'premiere fc 3'],
  'premiere 4':      ['premiere 4', 'premier 4', 'premiere fc 4'],
  'premiere 5':      ['premiere 5', 'premier 5', 'premiere fc 5'],
  'premiere 6':      ['premiere 6', 'premier 6', 'premiere fc 6'],
  // ── ESPN
  'espn':            ['espn', 'espn brasil', 'espn br'],
  'espn 2':          ['espn 2', 'espn2', 'espn brasil 2'],
  'espn 3':          ['espn 3', 'espn3', 'espn brasil 3'],
  'espn 4':          ['espn 4', 'espn4', 'espn brasil 4'],
  // ── Fox / TNT Sports
  'fox sports':      ['fox sports', 'foxsports', 'fox sport'],
  'fox sports 2':    ['fox sports 2', 'foxsports 2', 'fox sport 2'],
  'tnt sports':      ['tnt sports', 'tnt sport', 'tntsports'],
  // ── Band / Flow
  'bandsports':      ['bandsports', 'band sports', 'band sport'],
  'flow sport':      ['flow sport', 'flowsport', 'flow'],
  // ── Cazé TV
  'caze tv':         ['caze tv', 'cazetv', 'caze', 'cazé tv', 'cazé'],
  'cazé tv':         ['caze tv', 'cazetv', 'caze', 'cazé'],
  // ── Globo / aberta
  'globo':           ['globo', 'tv globo', 'rede globo'],
  'sbt':             ['sbt'],
  'record':          ['record', 'recordtv', 'record tv', 'rede record'],
  'band':            ['band', 'bandeirantes', 'tv band'],
  'rede tv':         ['rede tv', 'redetv', 'rbtv'],
  'tv cultura':      ['cultura', 'tv cultura'],
  // ── Notícias
  'globonews':       ['globonews', 'globo news'],
  'cnn brasil':      ['cnn brasil', 'cnn br', 'cnn'],
  'band news':       ['band news', 'bandnews'],
  'jovem pan news':  ['jovem pan', 'jovempan', 'jp news'],
  // ── Entretenimento
  'tnt':             ['tnt'],
  'hbo':             ['hbo'],
  'max':             ['max', 'hbo max'],
  'multishow':       ['multishow'],
  'discovery':       ['discovery', 'discovery channel'],
  'animal planet':   ['animal planet', 'animal'],
  'nat geo':         ['nat geo', 'national geographic', 'natgeo'],
  'disney':          ['disney', 'disney+', 'disney plus'],
  'disney+':         ['disney', 'disney+', 'disney plus'],
  'star+':           ['star+', 'star plus', 'star'],
  'paramount':       ['paramount', 'paramount+', 'paramount network'],
  'sony':            ['sony', 'sony channel', 'sony pictures'],
  'fx':              ['fx', 'fx channel'],
  'universal':       ['universal', 'universal channel', 'universal tv'],
  // ── Futebol específico
  'dazn':            ['dazn'],
  'dazn 2':          ['dazn 2', 'dazn2'],
  'eleven sports':   ['eleven', 'eleven sports'],
  'canal + sport':   ['canal sport', 'canal+ sport', 'canal plus sport'],
  'space':           ['space', 'space channel'],
  // ── YouTube / Streaming gratuito
  'youtube':         ['youtube'],
  'twitch':          ['twitch']
    };

  var evCache = { key: "", at: 0, promise: null };

  function evNorm(s) {
    s = String(s || "").toLowerCase();
    try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {}
    return s.replace(/\(f\)/g, "").replace(/[^a-z0-9]/g, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  }
  function evNormCh(s) {
    s = String(s || "").toLowerCase();
    try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {}
    s = s.replace(/\[[^\]]*\]/g, " ").replace(/\([^\)]*\)/g, " ").replace(/[^a-z0-9 +]/g, " ");
    return s.replace(/^\s+|\s+$/g, "").replace(/\s+/g, " ");
  }
  function evStrip(s) {
    return s.replace(/\b(hd|fhd|sd|4k|uhd|vip|h264|h265|hevc|1080p|720p|alt|backup|bkp)\b/g, "")
      .replace(/\b(br|bra|pt|us|uk|ar|mx)\b/g, "").replace(/^\s+|\s+$/g, "").replace(/\s+/g, " ");
  }
  function evHash(str) {
    var h = 5381, i;
    for (i = 0; i < str.length; i++) { h = ((h << 5) + h + str.charCodeAt(i)) | 0; }
    return 100000 + (Math.abs(h) % 900000);
  }
  // ---- agrupa canais do MESMO jogo em qualidades diferentes (FHD/HD/SD/4K) num evento so ----
  var EV_SUP = { "\u1d34": "H", "\u1d30": "D", "\u1da0": "F", "\u1d41": "U", "\u2074": "4", "\u1d37": "K", "\u02e2": "S", "\u1d3f": "R", "\u1d2c": "A", "\u1d2e": "B", "\u1d40": "T" };
  function evUnsup(s) { return String(s || "").replace(/[\u1d34\u1d30\u1da0\u1d41\u2074\u1d37\u02e2\u1d3f\u1d2c\u1d2e\u1d40]/g, function (c) { return EV_SUP[c] || c; }); }
  var EV_Q = /\b(4k|uhd|2160p?|fhd|full\s*hd|1080p?|hd|720p?|sd|576p?|480p?|360p?|h\.?26[45]|hevc|60\s*fps|50\s*fps|alt|backup|bkp|vip|multi)\b/ig;
  function evQuality(name) {
    var n = evUnsup(name).toLowerCase(), lab = "HD", lite = !!global.__IGC_LITE__ || (!global.IGCNative && !!(global.Spark || global.Android));
    if (/\b(4k|uhd|2160)/.test(n)) lab = "4K";
    else if (/\b(fhd|full\s*hd|1080)/.test(n)) lab = "FHD";
    else if (/\b(sd|576|480|360)/.test(n)) lab = "SD";
    var r;
    if (lite) r = lab === "FHD" ? 0 : (lab === "HD" ? 1 : (lab === "SD" ? 2 : 3));      // aparelho fraco: 4K por ultimo
    else r = lab === "4K" ? 0 : (lab === "FHD" ? 1 : (lab === "HD" ? 2 : 3));           // aparelho bom: melhor imagem primeiro
    if (/h\.?265|hevc/.test(n)) r += lite ? 10 : 0.5;
    return { rank: r, label: lab };
  }
  function evDisplayName(name) {
    var s = evUnsup(name).replace(EV_Q, " ").replace(/^\s*[\[\(]?\s*(br|pt|bra)\s*[\]\)]?\s*[:|\-]\s*/i, "");
    return s.replace(/\s*[\[\(]\s*[\]\)]\s*/g, " ").replace(/\s+/g, " ").replace(/^[\s:|\-]+|[\s:|\-]+$/g, "");
  }
  // chave do jogo: "Time A x Time B" (ordem e canal de TV nao importam); se nao tiver "x", usa o nome sem qualidade
  function evGameKey(name) {
    var clean = evDisplayName(name).replace(/\[[^\]]*\]/g, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, ""), m = /^(.*?)\s+(?:x|vs\.?|v)\s+(.*)$/i.exec(clean);
    if (m) {
      var A = m[1].split(/[:|]/).pop(), B = m[2].split(/[\-\u2013|:(\[]/)[0];
      var a = evNorm(A), b = evNorm(B);
      if (a.length >= 2 && b.length >= 2) return [a, b].sort().join("|");
    }
    return evNorm(clean);
  }
  // raw: canais [{stream_id,name}] -> entradas {id,id_event,name}; variantes do mesmo jogo dividem o mesmo id_event
  function evGroupIptv(raw) {
    var groups = {}, order = [], i, k;
    for (i = 0; i < raw.length; i++) {
      var ch = raw[i];
      if (!ch || !ch.stream_id) continue;
      k = evGameKey(ch.name);
      if (!k) k = "id" + ch.stream_id;
      if (!groups[k]) { groups[k] = []; order.push(k); }
      var dup = false, g = groups[k];
      for (var d = 0; d < g.length; d++) if (String(g[d].stream_id) === String(ch.stream_id)) { dup = true; break; }
      if (!dup) g.push(ch);
    }
    var out = [];
    for (i = 0; i < order.length; i++) {
      var list = groups[order[i]];
      list.sort(function (x, y) { return evQuality(x.name).rank - evQuality(y.name).rank; });
      var eid = evHash("iptv|" + order[i]), title = evDisplayName(list[0].name) || String(list[0].name || "");
      for (var j = 0; j < list.length; j++) {
        out.push({
          id: list[j].stream_id, id_event: eid,
          name: j === 0 ? title : title + " [ALT] " + evQuality(list[j].name).label
        });
      }
    }
    return out;
  }
  // dentro de um jogo: o mesmo canal em varias qualidades (SporTV FHD/HD/SD) vira UMA opcao so (a melhor)
  function evCollapseQualities(list) {
    var groups = {}, order = [], i, k;
    for (i = 0; i < list.length; i++) {
      var ch = list[i];
      k = evStrip(evNormCh(evUnsup(ch.name))) || ("id" + ch.stream_id);
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(ch);
    }
    var out = [];
    for (i = 0; i < order.length; i++) {
      var g = groups[order[i]];
      g.sort(function (x, y) { return evQuality(x.name).rank - evQuality(y.name).rank; });
      var best = g[0];
      if (g.length > 1) {
        var labs = [], seenL = {}, q;
        for (q = 0; q < g.length; q++) { var lb = evQuality(g[q].name).label; if (!seenL[lb]) { seenL[lb] = 1; labs.push(lb); } }
        var copy = {}, key2;
        for (key2 in best) { if (Object.prototype.hasOwnProperty.call(best, key2)) copy[key2] = best[key2]; }
        copy.name = evDisplayName(best.name) + " (" + labs.join("/") + ")";
        best = copy;
      }
      out.push(best);
    }
    return out;
  }
  function evIsGamesCat(name) {
    var n = evNorm(name);
    return /jogos|esportes|futebol|sports|campeonatos|copa|liga|eventos/.test(n);
  }
  function evNums(s) { return s.match(/\d+/g) || []; }

  // Casa um nome de canal (ex.: "SporTV 2") com a lista de canais ao vivo.
  function evMatchChannels(target, list) {
    if (!target) return [];
    var tClean = evStrip(evNormCh(target));
    var tNums = evNums(tClean), cands = [], i, n, ok;
    for (i = 0; i < list.length; i++) {
      var ch = list[i], low = String(ch.name || "").toLowerCase();
      if (low.indexOf("|") !== -1 && /movie|serie|film|vod/.test(low)) continue;
      if (low.indexOf("temporada") !== -1) continue;
      var cc = evStrip(evNormCh(ch.name)), cn = evNums(cc);
      ok = true;
      for (n = 0; n < tNums.length; n++) { if (cn.indexOf(tNums[n]) === -1) { ok = false; break; } }
      if (ok && tNums.length > 0) { for (n = 0; n < cn.length; n++) { if (tNums.indexOf(cn[n]) === -1) { ok = false; break; } } }
      if (ok) cands.push({ ch: ch, c: cc });
    }
    if (!cands.length) return [];
    var tNo = tClean.replace(/\s+/g, ""), out = [];
    for (i = 0; i < cands.length; i++) { if (cands[i].c.replace(/\s+/g, "") === tNo) out.push(cands[i].ch); }
    if (out.length) return out;
    for (i = 0; i < cands.length; i++) { if (tNo && cands[i].c.replace(/\s+/g, "").indexOf(tNo) !== -1) out.push(cands[i].ch); }
    if (out.length) return out;
    for (i = 0; i < cands.length; i++) {
      var c = cands[i].c;
      if (c.length > 2 && tClean.indexOf(c) !== -1) {
        var re = new RegExp("\\b" + c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b");
        if (re.test(tClean)) out.push(cands[i].ch);
      }
    }
    return out;
  }
  function evMatchWithTriggers(target, list) {
    var direct = evMatchChannels(target, list);
    if (direct.length) return direct;
    var nt = evNormCh(target), aliases = null, key;
    for (key in CHANNEL_TRIGGERS) {
      if (!Object.prototype.hasOwnProperty.call(CHANNEL_TRIGGERS, key)) continue;
      var nk = evNormCh(key);
      if (nt === nk || nt.indexOf(nk) !== -1 || nk.indexOf(nt) !== -1) { aliases = CHANNEL_TRIGGERS[key]; break; }
    }
    if (!aliases) return [];
    var all = [], seen = {}, a, j;
    for (a = 0; a < aliases.length; a++) {
      var m = evMatchChannels(aliases[a], list);
      for (j = 0; j < m.length; j++) { if (!seen[m[j].stream_id]) { seen[m[j].stream_id] = 1; all.push(m[j]); } }
    }
    return all;
  }
  // Canais cujo proprio nome traz "Time A x Time B" (categorias de jogos do IPTV)
  function evTeamMatches(t1, t2, list, gameCatIds) {
    var n1 = evNorm(t1), n2 = evNorm(t2), out = [], i, w;
    if (n1.length < 3 || n2.length < 3) return out;
    var w1 = n1.split(" ").filter(function (x) { return x.length > 2; }); if (!w1.length) w1 = [n1];
    var w2 = n2.split(" ").filter(function (x) { return x.length > 2; }); if (!w2.length) w2 = [n2];
    for (i = 0; i < list.length; i++) {
      var ch = list[i];
      if (gameCatIds.length && gameCatIds.indexOf(String(ch.category_id)) === -1) continue;
      var cn = evNorm(ch.name);
      if (cn.indexOf(" x ") === -1 && cn.indexOf(" vs ") === -1) continue;
      var m1 = false, m2 = false;
      for (w = 0; w < w1.length; w++) { if (cn.indexOf(w1[w]) !== -1) { m1 = true; break; } }
      for (w = 0; w < w2.length; w++) { if (cn.indexOf(w2[w]) !== -1) { m2 = true; break; } }
      if (m1 && m2) out.push(ch);
    }
    return out;
  }

  /* ---------- jogosfut.top (pelo painel): escudos, placar, horario, campeonato e canais de cada jogo de hoje ---------- */
  function evFetchJf() {
    var panel = getPanelUrl();
    if (!panel || typeof global.DOMParser === "undefined") return Promise.resolve([]);
    return requestText("GET", panel + "/api/jogos.php?src=jf", null, 12000).then(function (r) {
      if (r.status !== 200 || !r.text || r.text.length < 500) { evLog({ jogosfut: "HTTP " + r.status }); return []; }
      return evParseJf(r.text);
    }).catch(function (e) { evLog({ jogosfut: "erro " + String((e && e.message) || e).slice(0, 40) }); return []; });
  }
  /* hora de Brasilia, a mesma da pasta do IPTV e do jogosfut: muita TV/emulador fica com o fuso errado */
  function evNow() {
    var t = new Date(new Date().getTime() - 3 * 3600000);
    return { day: t.getUTCDate(), mon: t.getUTCMonth() + 1, min: t.getUTCHours() * 60 + t.getUTCMinutes(),
      start: Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) / 1000 + 3 * 3600, key: t.getUTCFullYear() + "-" + (t.getUTCMonth() + 1) + "-" + t.getUTCDate() };
  }
  /* guarda os escudos ja vistos no jogosfut: servem para o jogo que so existe na pasta do IPTV */
  var evLogos = null;
  function evLogoMap() { if (!evLogos) { try { evLogos = JSON.parse(global.localStorage.getItem("igc_ev_logos") || "{}") || {}; } catch (e) { evLogos = {}; } } return evLogos; }
  function evLogoLearn(jf) {
    var m = evLogoMap(), i, ch = false;
    function put(n, u) { n = evNorm(n); if (n && u && m[n] !== u) { m[n] = u; ch = true; } }
    for (i = 0; i < jf.length; i++) { put(jf[i].t1, jf[i].l1); put(jf[i].t2, jf[i].l2); }
    var ks = Object.keys(m);
    for (i = 0; i < ks.length - 400; i++) delete m[ks[i]];
    if (ch) try { global.localStorage.setItem("igc_ev_logos", JSON.stringify(m)); } catch (e) {}
  }
  function evLog(d) { try { if (global.__igcDbgLog) global.__igcDbgLog(["JOGOS", d]); } catch (e) {} }
  function evTxt(el, sel) { var x = el.querySelector(sel); return x ? String(x.textContent || "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "") : ""; }
  function evParseJf(html) {
    var doc = new global.DOMParser().parseFromString(html, "text/html"), out = [], i, j;
    /* a pagina diz o dia ("hoje, 25/12"): copia velha guardada no painel nao vale */
    var dm = /(\d{1,2})\/(\d{1,2})/.exec(evTxt(doc, ".hoje")), now = evNow();
    if (dm && (parseInt(dm[1], 10) !== now.day || parseInt(dm[2], 10) !== now.mon)) { evLog({ jogosfut: "pagina de outro dia " + dm[0] }); return out; }
    function img(el) { var u = el ? String(el.getAttribute("src") || "") : ""; if (!u) return ""; if (/^https?:/.test(u)) return u; if (u.indexOf("//") === 0) return "https:" + u; return "https://jogosfut.top/" + u.replace(/^\/+/, ""); }
    var cards = doc.querySelectorAll(".match-card");
    for (i = 0; i < cards.length; i++) {
      var c = cards[i], teams = c.querySelectorAll(".team"), cls = " " + c.className + " ";
      if (teams.length < 2) continue;
      var g = { t1: evTxt(teams[0], ".team-name"), t2: evTxt(teams[1], ".team-name"), l1: img(teams[0].querySelector("img")), l2: img(teams[1].querySelector("img")),
        league: evTxt(c, ".match-header h3") || "Futebol", leagueLogo: img(c.querySelector(".competition-logo")), chs: [], score: null, status: null };
      if (!g.t1 || !g.t2) continue;
      var km = /(\d{1,2})[:h](\d{2})/.exec(evTxt(c, ".kickoff-corner") || evTxt(c, ".kick") || evTxt(c, ".match-time"));
      g.min = km ? parseInt(km[1], 10) * 60 + parseInt(km[2], 10) : -1;
      var sc = c.querySelectorAll(".score-num"), n1 = sc.length > 1 ? parseInt(sc[0].textContent, 10) : NaN, n2 = sc.length > 1 ? parseInt(sc[1].textContent, 10) : NaN;
      if (n1 >= 0 && n2 >= 0) g.score = { home: n1, away: n2 };
      if (cls.indexOf(" match-fim ") !== -1 || c.querySelector(".status-ended")) g.status = { code: "FT", class: "ended", label: "Finalizado", ended: true };
      else if (cls.indexOf(" match-vivo ") !== -1 || c.querySelector(".status-live")) {
        var mt = evTxt(c, ".minute") || evTxt(c, ".match-time"), mm = /(\d{1,3})/.exec(mt.replace(/\d{1,2}:\d{2}/, "")), el = mm ? parseInt(mm[1], 10) : undefined;
        if (/int|half|ht/i.test(mt) && !mm) g.status = { code: "HT", class: "break", label: "Intervalo" };
        else g.status = { code: el === undefined ? "LIVE" : (el > 45 ? "2H" : "1H"), class: "live", label: "Ao vivo", elapsed: el };
      }
      var chs = c.querySelectorAll(".channel, .channel-name");
      for (j = 0; j < chs.length; j++) { var nm = String(chs[j].textContent || "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, ""); if (nm) g.chs.push(nm); }
      out.push(g);
    }
    return out;
  }

  /* ---------- pasta "Jogos de hoje" do proprio IPTV: "13:00 Al-Ahli x Al-Nassr - BandSports" ---------- */
  function evIsTodayCat(name) { return /jogos?( d[eoa])?( futebol)?( d[eo])? (hoje|dia)|futebol.*(hoje|do dia)|jogos ao vivo/.test(evNorm(name)); }
  function evParseGame(name) {
    var s = evUnsup(name).replace(/[\u00d7\u2715\u2716]/g, " x "), r = { t1: "", t2: "", tv: "", min: -1, other: false }, m, now = evNow();
    m = /\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/.exec(s);
    if (m) {
      if (parseInt(m[1], 10) !== now.day || parseInt(m[2], 10) !== now.mon) r.other = true;
      s = s.replace(m[0], " ");
    }
    m = /\b([01]?\d|2[0-3])\s*(?::|h)\s*([0-5]\d)\b(?:\s*h(?:rs?)?\b)?/i.exec(s) || /\b([01]?\d|2[0-3])\s*h(?:rs?)?\b/i.exec(s);
    if (m) { r.min = parseInt(m[1], 10) * 60 + (m[2] ? parseInt(m[2], 10) : 0); s = s.replace(m[0], " "); }
    s = s.replace(EV_Q, " ").replace(/[^\w\s\u00c0-\u024f.'&\/()\[\]|:+\-\u2013]/g, " ").replace(/[\[(]\s*[\])]/g, " ").replace(/\s+/g, " ");
    m = /^(.*?)\s+(?:x|vs\.?)\s+(.*)$/i.exec(s);
    if (!m) return null;
    function clean(t) { return t.replace(/\((?!f\)|fem|sub|u\d)[^)]*\)?/ig, " ").replace(/^[\s\-\u2013|:.\])]+|[\s\-\u2013|:.\[(]+$/g, "").replace(/\s+/g, " "); }
    var left = m[1].split(/\s[\-\u2013]\s|[|:\]]/), right = m[2].split(/\s+[\-\u2013]\s+|\s*[|\[]\s*|:\s/);
    r.t1 = clean(left[left.length - 1]); r.t2 = clean(right[0]); r.tv = clean(right.slice(1).join(" "));
    m = /\(((?!f\)|fem|sub|u\d)[^)]{2,})\)/i.exec(right[0]); if (!r.tv && m) r.tv = clean(m[1]);   /* "Real Madrid x Barcelona (ESPN)" */
    if (evNorm(r.t1).length < 2 || evNorm(r.t2).length < 2) return null;
    return r;
  }
  var EV_GENERIC = /^(real|clube?|united|city|sport|sporting|atletico|athletic|saint|santa|santo|sao|deportivo|futebol|football|feminino|union|nacional|esporte|dynamo|dinamo|inter|racing)$/;
  function evSameTeam(a, b) {
    a = evNorm(a); b = evNorm(b);
    if (!a || !b) return false;
    if (a === b || (a.length > 2 && b.length > 2 && ((" " + b + " ").indexOf(" " + a + " ") !== -1 || (" " + a + " ").indexOf(" " + b + " ") !== -1))) return true;
    var x = a.split(" "), y = b.split(" "), i, j;
    for (i = 0; i < x.length; i++) for (j = 0; j < y.length; j++) {
      if (x[i].length < 4 || y[j].length < 4 || EV_GENERIC.test(x[i])) continue;
      if (x[i] === y[j] || (x[i].length > 5 && y[j].length > 5 && x[i].slice(0, 6) === y[j].slice(0, 6))) return true;   /* Olympiakos / Olympiacos */
    }
    return false;
  }
  function evSameGame(g, t1, t2, min) {
    if (g.min >= 0 && min >= 0 && Math.abs(g.min - min) > 60) return false;
    var a = evSameTeam(g.t1, t1), b = evSameTeam(g.t2, t2), c = evSameTeam(g.t1, t2), d = evSameTeam(g.t2, t1);
    if ((a && b) || (c && d)) return true;
    /* um time igual e o mesmo horario: o outro so esta escrito diferente (AEK Atenas / AEK Athens) */
    return (a || b || c || d) && g.min >= 0 && min >= 0 && Math.abs(g.min - min) <= 10;
  }
  global.__igcTag = function (name, tag) {
    if (String(tag || "").length > 1 || !isCurrentModeXtream()) return tag;
    return evNorm(name).replace(/ /g, "").toUpperCase().slice(0, 3) || tag;
  };
  /* time sem escudo: circulo com as iniciais */
  function evBadge(name) {
    var w = evNorm(name).split(" "), t = (w.length > 1 ? w[0].charAt(0) + w[1].charAt(0) : w[0].slice(0, 2)).toUpperCase(), h = evHash(evNorm(name)) % 360;
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="46" fill="hsl(' + h + ',45%,32%)" stroke="#fff" stroke-width="3"/><text x="48" y="62" font-family="sans-serif" font-size="38" font-weight="700" fill="#fff" text-anchor="middle">' + t + "</text></svg>");
  }

  var evLiveCache = { key: "", at: 0, promise: null };
  function evLive(authData) {
    var key = [authData && authData.baseUrl, authData && authData.username].join("|");
    var now = new Date().getTime();
    if (evLiveCache.promise && evLiveCache.key === key && now - evLiveCache.at < 300000) return evLiveCache.promise;
    evLiveCache.key = key; evLiveCache.at = now;
    evLiveCache.promise = Promise.all([
      fetchXtreamAction(authData, "get_live_streams", ""),
      fetchXtreamAction(authData, "get_live_categories", "")
    ]).then(function (r) {
      if (!r[0] || !r[0].length) { evLiveCache.promise = null; }
      return { live: r[0] || [], cats: r[1] || [] };
    }).catch(function () { evLiveCache.promise = null; return { live: [], cats: [] }; });
    return evLiveCache.promise;
  }
  function evWithTimeout(promise, ms, fallback) {
    return new Promise(function (resolve) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(fallback); } }, ms);
      promise.then(function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } },
                   function () { if (!done) { done = true; clearTimeout(t); resolve(fallback); } });
    });
  }

  /* Jogos de hoje: 1o os jogos da pasta "Jogos de hoje" do IPTV (ja vem com canal); o jogosfut completa com escudo, placar e
     outros canais, e acrescenta os jogos que nao estao na pasta mas passam em algum canal do cliente. */
  function evBuildModel(authData) {
    return Promise.all([evWithTimeout(evFetchJf(), 8000, []), evLive(authData)]).then(function (res) {
      var jf = res[0] || [], live = (res[1] && res[1].live) || [], cats = (res[1] && res[1].cats) || [];
      var today = {}, gamesCat = {}, tv = [], games = [], i, k, g;
      for (i = 0; i < cats.length; i++) {
        var cid0 = String(cats[i].category_id);
        if (evIsTodayCat(cats[i].category_name)) today[cid0] = 1;
        if (evIsGamesCat(cats[i].category_name)) gamesCat[cid0] = 1;
      }
      var now = evNow(), nowMin = now.min, dayStart = now.start, logos = evLogoMap();
      evLogoLearn(jf);
      var pass, nPasta = 0;
      for (pass = 0; pass < 2; pass++) for (i = 0; i < live.length; i++) {
        var ch = live[i], cc = String((ch && ch.category_id) || "");
        if (!ch || !ch.stream_id) continue;
        var isToday = !!today[cc], isGame = isToday || !!gamesCat[cc], p = isGame ? evParseGame(ch.name) : null;
        if (pass === 0 && !p) tv.push(ch);
        if (!p || p.other || (pass === 0) !== isToday || (!isToday && p.min < 0)) continue;   /* fora da pasta de hoje so vale com horario */
        g = null;
        for (k = 0; k < games.length; k++) if (evSameGame(games[k], p.t1, p.t2, p.min)) { g = games[k]; break; }
        if (!g) { g = { t1: p.t1, t2: p.t2, min: p.min, own: [], names: [], info: null }; games.push(g); }
        if (g.min < 0) g.min = p.min;
        g.own.push({ ch: ch, tv: p.tv }); nPasta++;
        if (p.tv) g.names.push(p.tv);
      }
      for (i = 0; i < jf.length; i++) {
        g = null;
        for (k = 0; k < games.length; k++) if (!games[k].info && evSameGame(games[k], jf[i].t1, jf[i].t2, jf[i].min)) { g = games[k]; break; }
        if (!g) { g = { t1: jf[i].t1, t2: jf[i].t2, min: jf[i].min, own: [], names: [], info: null }; games.push(g); }
        g.info = jf[i];
        if (evSameTeam(g.t1, jf[i].t1) || evSameTeam(g.t2, jf[i].t2) || !(evSameTeam(g.t1, jf[i].t2) || evSameTeam(g.t2, jf[i].t1))) { g.l1 = jf[i].l1; g.l2 = jf[i].l2; g.score = jf[i].score; }
        else { g.l1 = jf[i].l2; g.l2 = jf[i].l1; g.score = jf[i].score ? { home: jf[i].score.away, away: jf[i].score.home } : null; }   /* pasta com os times trocados */
        if (g.min < 0) g.min = jf[i].min;
        g.names = g.names.concat(jf[i].chs);
      }
      var leagues = {}, leagueIds = {}, events = [], channels = [], nFim = 0, nSem = 0;
      for (i = 0; i < games.length; i++) {
        g = games[i];
        var st = g.info && g.info.status;
        if (!st) {
          if (g.min >= 0 && nowMin >= g.min + 150) st = { ended: true };                                      /* sem placar: 2h30 depois do inicio ja acabou */
          else if (!g.info && g.min >= 0 && nowMin >= g.min) st = { code: "LIVE", class: "live", label: "Ao vivo" };
          else st = { code: "NS", class: "scheduled", label: "Em breve" };
        }
        if (st.ended) { nFim++; continue; }
        /* canais: primeiro os da pasta de jogos, depois os canais de TV que transmitem */
        var list = [], seen = {}, byTv = {}, tvOrder = [], q, x;
        g.own.sort(function (a, b) { return evQuality(a.ch.name).rank - evQuality(b.ch.name).rank; });
        for (k = 0; k < g.own.length; k++) { x = evNorm(g.own[k].tv); if (!byTv[x]) { byTv[x] = []; tvOrder.push(x); } byTv[x].push(g.own[k]); }
        for (k = 0; k < tvOrder.length; k++) {
          var grp = byTv[tvOrder[k]], labs = [], ls = {};
          for (q = 0; q < grp.length; q++) { seen[grp[q].ch.stream_id] = 1; x = evQuality(grp[q].ch.name).label; if (!ls[x]) { ls[x] = 1; labs.push(x); } }
          list.push({ stream_id: grp[0].ch.stream_id, name: (grp[0].tv ? grp[0].tv + " \u2022 " : "") + "Jogos de hoje" + (grp.length > 1 ? " (" + labs.join("/") + ")" : "") });
        }
        var extra = [];
        for (k = 0; k < g.names.length && extra.length < 24; k++) {
          var ms = evMatchWithTriggers(g.names[k], tv);
          for (q = 0; q < ms.length && q < 6; q++) if (!seen[ms[q].stream_id]) { seen[ms[q].stream_id] = 1; extra.push(ms[q]); }
        }
        list = list.concat(evCollapseQualities(extra)).slice(0, 8);
        if (!list.length) { nSem++; continue; }
        var comp = (g.info && g.info.league) || "Futebol", evId = evHash([evNorm(g.t1), evNorm(g.t2)].sort().join("|"));
        if (!leagueIds[comp]) { leagueIds[comp] = evHash("liga|" + comp); leagues[leagueIds[comp]] = { name: comp, logo: (g.info && g.info.leagueLogo) || "" }; }
        events.push({
          id: evId, leagueId: leagueIds[comp],
          teams: { home: { name: g.t1, logo: g.l1 || logos[evNorm(g.t1)] || evBadge(g.t1) }, away: { name: g.t2, logo: g.l2 || logos[evNorm(g.t2)] || evBadge(g.t2) } },
          kick: g.min >= 0 ? ("0" + Math.floor(g.min / 60)).slice(-2) + ":" + ("0" + g.min % 60).slice(-2) : "",
          ts: dayStart + Math.max(g.min, 0) * 60, venue: { name: "", city: "" },
          status: { code: st.code, class: st.class, label: st.label, elapsed: st.elapsed },
          score: st.code === "NS" ? null : (g.score || null)
        });
        for (k = 0; k < list.length; k++) {
          // o mesmo canal pode transmitir mais de um jogo: id unico por (evento, canal)
          channels.push({ id: list[k].stream_id, id_event: evId, raw: list[k].name, name: g.t1 + " x " + g.t2 + (k > 0 ? " [ALT] " + list[k].name : "") });
        }
      }
      evLog({ hora: Math.floor(nowMin / 60) + "h" + nowMin % 60, pasta: nPasta, jogosfut: jf.length, mostrados: events.length, encerrados: nFim, sem_canal: nSem });
      return { leagues: leagues, events: events, channels: channels };
    });
  }

  /* memoria baixa (chamado pelo app nativo): solta caches que podem ser refeitos */
  global.__igcFreeMem = function () {
    try { evCache.promise = null; evCache.at = 0; } catch (e) {}
  };
  global.__IGC_EV_DUMP = function (filtro) {
    if (!evCache.promise) return "abra a tela Eventos primeiro";
    return evCache.promise.then(function (m) {
      var f = String(filtro || "").toLowerCase(), out = [];
      for (var i = 0; i < m.events.length; i++) {
        var e = m.events[i], t = e.teams.home.name + " x " + e.teams.away.name;
        if (f && t.toLowerCase().indexOf(f) < 0) continue;
        out.push("## " + t + " (" + e.kick + ")");
        for (var k = 0; k < m.channels.length; k++) if (m.channels[k].id_event === e.id) out.push("  " + m.channels[k].id + " | " + (m.channels[k].raw || m.channels[k].name));
      }
      var txt = out.join("\n"); console.log(txt); return txt;
    });
  };
  // cache persistente do modelo de eventos: abre na hora (mesmo dia, ate 15 min) e atualiza por tras
  function evModelKey(authData) { return [authData && authData.baseUrl, authData && authData.username].join("|"); }
  function evDay() { return evNow().key; }
  function evLoadModel(key) {
    try {
      var o = JSON.parse(global.localStorage.getItem("igc_ev_model3") || "null");
      if (o && o.key === key && o.day === evDay() && new Date().getTime() - o.at < 900000 && o.model && o.model.events && o.model.events.length) return o.model;
    } catch (e) {}
    return null;
  }
  function evSaveModel(key, m) {
    try { if (m && m.events && m.events.length) global.localStorage.setItem("igc_ev_model3", JSON.stringify({ key: key, day: evDay(), at: new Date().getTime(), model: m })); } catch (e) {}
  }
  /* nome do canal de cada transmissao, para a lista (Xtream) */
  var evRaw = {};
  global.__igcTxName = function (ch) {
    var m = / \[ALT\] (.+)$/.exec(String((ch && ch.name) || ""));
    if (m) return m[1];
    return (ch && ch.id_event != null && evRaw[ch.id_event + "|" + ch.id]) || (ch && ch.raw) || String((ch && ch.name) || "");
  };
  function evGetModel(authData) {
    return evGetModel0(authData).then(function (m) {
      var i, c = (m && m.channels) || [];
      for (i = 0; i < c.length; i++) if (c[i].raw) evRaw[c[i].id_event + "|" + c[i].id] = c[i].raw;
      return m;
    });
  }
  function evGetModel0(authData) {
    var key = evModelKey(authData);
    var now = new Date().getTime();
    if (evCache.promise && evCache.key === key && now - evCache.at < 60000) return evCache.promise;
    var build = function () { return evBuildModel(authData).then(function (m) { evSaveModel(key, m); return m; }); };
    var cached = evLoadModel(key);
    evCache.key = key; evCache.at = now;
    if (cached) {
      evCache.promise = Promise.resolve(cached);
      build().then(function (m) {
        if (m && m.events && m.events.length) { evCache.promise = Promise.resolve(m); evCache.at = new Date().getTime(); }
      }, function () {});
      return evCache.promise;
    }
    evCache.promise = build().catch(function () {
      evCache.promise = null; return { leagues: {}, events: [], channels: [] };
    });
    return evCache.promise;
  }

  function wrapApi(apiObj, authData) {
    var origValidate = apiObj.validateLoginCode;
    var origCheck = apiObj.checkSession;
    var origUpdateSettings = apiObj.updateUserSettings;
    var origFetchHome = apiObj.fetchHome;
    var origFetchSearch = apiObj.fetchSearchIndex;
    var origFetchStreaming = apiObj.fetchStreaming;
    var origFetchEventsLive = apiObj.fetchEventsLive;
    var origFetchEventsAll = apiObj.fetchEventsAll;

    var isXtreamPanel = !!(authData && authData.igc_mode === "xtream");

    return {
      validateLoginCode: function () {
        return authenticateByMac(origValidate);
      },
      checkSession: function () {
        return checkSession(authData, origCheck);
      },
      updateUserSettings: function (settings) {
        return updateUserSettings(authData, settings, origUpdateSettings);
      },
      fetchHome: function (code) {
        if (isXtreamPanel) {
          return fetchHomeFromXtream(authData);
        }
        return origFetchHome(code);
      },
      fetchSearchIndex: function (code) {
        if (isXtreamPanel) {
          return fetchSearchIndexFromXtream(authData);
        }
        return origFetchSearch(code);
      },
      fetchSearch: function (code) {
        if (isXtreamPanel) {
          return fetchSearchIndexFromXtream(authData);
        }
        return origFetchSearch(code);
      },
      fetchStreaming: function (provider, code) {
        if (isXtreamPanel) {
          return fetchStreamingFromXtream(provider, authData);
        }
        return origFetchStreaming(provider, code);
      },
      fetchEventsLive: function (opts) {
        if (isXtreamPanel) {
          return evWithTimeout(evGetModel(authData), 20000, { leagues: {}, events: [], channels: [] }).then(function (m) {
            var live = [], i;
            for (i = 0; i < m.events.length; i++) {
              var c = m.events[i].status && m.events[i].status.class;
              if (c === "live" || c === "break") live.push(m.events[i]);
            }
            return { success: true, data: { leagues: m.leagues, events: live } };
          });
        }
        return origFetchEventsLive(opts);
      },
      fetchEventsAll: function (opts) {
        if (isXtreamPanel) {
          return evWithTimeout(evGetModel(authData), 20000, { leagues: {}, events: [], channels: [] }).then(function (m) {
            return { success: true, data: { leagues: m.leagues, events: m.events } };
          });
        }
        return origFetchEventsAll(opts);
      }
    };
  }

  global.__IGC_EV_TEST__ = { group: evGroupIptv, key: evGameKey, parse: evParseGame, same: evSameTeam, today: evIsTodayCat, jf: evParseJf };
  global.__IGC_BRIDGE__ = {
    getPanelUrl: getPanelUrl,
    getMac: getMac,
    getDeviceKey: getDeviceKey,
    setDeviceKey: setDeviceKey,
    getPollIntervalMs: function () {
      var cfg = getConfig();
      var ms = Number(cfg.POLL_INTERVAL_MS);
      return isFinite(ms) && ms >= 0 ? ms : 5000;
    },
    isAutoLoginEnabled: function () {
      var cfg = getConfig();
      return cfg.AUTO_LOGIN_BY_MAC !== false;
    },
    authenticateByMac: authenticateByMac,
    checkSession: checkSession,
    updateUserSettings: updateUserSettings,
    fetchXtream: fetchXtream,
    wrapStreamUrls: wrapStreamUrls,
    setDns: setDnsMode,
    getDns: dnsMode,
    pickRetryUrl: pickRetryUrl,
    markDnsGood: markDnsGood,
    getLastXtreamError: function () { return lastXtreamError; },
    wrapApi: wrapApi
  };

  // Inicializa MAC logo no carregamento para manter identity sincronizado
  getMac();
})(typeof window !== "undefined" ? window : this);

/* fileiras de streaming repetidas: a 1a fica com as chaves normais, as repetidas ganham "~1", "~2"... */
(function (global) {
  global.__igcRowKeyH = function (R, type, items) {
    var ref = R.useRef(null);
    if (ref.current === null) {
      var ids = [];
      for (var i = 0; i < Math.min(4, (items || []).length); i++) ids.push(items[i] && items[i].id);
      var sig = String(type) + ":" + ids.join(","), reg = global.__igcRowReg || (global.__igcRowReg = {});
      var used = reg[sig] || (reg[sig] = {}), n = 0;
      while (used[n]) n++;
      used[n] = 1;
      ref.current = { sig: sig, n: n, tag: n ? "~" + n : "" };
    }
    R.useEffect(function () {
      var r = ref.current;
      return function () { try { delete global.__igcRowReg[r.sig][r.n]; } catch (e) {} };
    }, []);
    return ref.current.tag;
  };
})(window);

/* Jogos de hoje: um cartao por jogo; ao apertar OK num jogo com varias transmissoes abre esta lista */
(function (global) {
  var open = null;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  /* jogo que ja esta tocando: OK = tela cheia; SETA DIREITA (ou toque em "N transmissoes") = trocar de transmissao */
  function altRow(el) {
    var t = global.__igcTxAlt, row = el && el.closest ? el.closest('[data-focus-key^="tx-"]') : null;
    return t && row && row.getAttribute("data-playing") === "true" && row.getAttribute("data-focus-key") === t.key ? t : null;
  }
  global.addEventListener("keydown", function (e) {
    if (open || (e.keyCode || e.which) !== 39) return;
    var t = altRow(global.document.querySelector('.tx-row[data-playing="true"]')), f = global.document.activeElement, foc = global.document.querySelector('[data-focused="true"]');
    if (!t || !((f && f.getAttribute && f.getAttribute("data-focus-key") === t.key) || (foc && foc.getAttribute("data-focus-key") === t.key))) return;
    if (!global.document.querySelector('.tx-row[data-playing="true"] .tx-alt')) return;
    e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    t.open();
  }, true);
  global.addEventListener("click", function (e) {
    var el = e.target; if (open || !el || !el.className || String(el.className).indexOf("tx-alt") === -1) return;
    var t = altRow(el); if (!t) return;
    e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    t.open();
  }, true);
  global.__igcPickChannel = function (item, list, currentId, cb) {
    if (open) return;
    var doc = global.document, t0 = Date.now();
    var sel = 0, i;
    for (i = 0; i < list.length; i++) if (currentId != null && Number(list[i].id) === Number(currentId)) sel = i;
    var ov = doc.createElement("div");
    ov.className = "igc-pick";
    /* no app da box o video da janelinha fica por cima da pagina: a lista vai para a esquerda, sobre a coluna dos jogos */
    var nativeBox = !!(global.IGCNative && global.IGCNative.playRect);
    ov.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483000;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:" + (nativeBox ? "flex-start;padding-left:2vw" : "center");
    var title = item && item.home ? esc(item.home) + " x " + esc(item.away || "") : "Transmiss\u00f5es";
    var sub = item && (item.timeTopRight || item.kick) ? esc(item.timeTopRight || item.kick) + (item.league ? " \u2022 " + esc(item.league) : "") : "";
    var html = '<div style="background:#16171c;border:2px solid #93010b;border-radius:14px;width:' + (nativeBox ? "44vw" : "min(640px,86vw)") + ';max-height:78vh;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.6);font-family:inherit">' +
      '<div style="padding:16px 20px 6px;color:#fff;font-size:22px;font-weight:700">' + title + '</div>' +
      '<div style="padding:0 20px 10px;color:#aaa;font-size:15px">' + (sub ? sub + " \u2022 " : "") + list.length + ' transmiss\u00f5es \u2022 OK assiste, VOLTAR fecha</div>' +
      '<div class="igc-pick-list" style="overflow:auto;padding:4px 12px 14px">';
    for (i = 0; i < list.length; i++) {
      html += '<div class="igc-pick-it" data-i="' + i + '" style="display:flex;align-items:center;margin:4px 0;padding:12px 14px;border-radius:10px;color:#fff;font-size:18px;cursor:pointer;border:2px solid transparent">' +
        '<span style="min-width:28px;margin-right:6px;color:#f33;font-weight:700">' + (currentId != null && Number(list[i].id) === Number(currentId) ? "\u25b6" : "") + '</span>' +
        '<span style="font-weight:600;white-space:nowrap;margin-right:12px">Transmiss\u00e3o ' + (i + 1) + '</span>' +
        '<span style="color:#bbb;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(global.__igcTxName ? global.__igcTxName(list[i].id_event == null && item && item.id_event != null ? { id: list[i].id, id_event: item.id_event, name: list[i].name } : list[i]) : list[i].name) + '</span></div>';
    }
    html += "</div></div>";
    ov.innerHTML = html;
    (doc.body || doc.documentElement).appendChild(ov);
    var items = ov.querySelectorAll(".igc-pick-it"), box = ov.querySelector(".igc-pick-list");
    function paint() {
      for (var k = 0; k < items.length; k++) {
        var on = k === sel;
        items[k].style.background = on ? "linear-gradient(90deg,#6e0108,#93010b 72%,#b8101c)" : "rgba(255,255,255,.05)";
        items[k].style.borderColor = on ? "#fff" : "transparent";
      }
      var it = items[sel];
      if (it && box) {
        var top = it.offsetTop, bot = top + it.offsetHeight;
        if (top < box.scrollTop) box.scrollTop = top - 8;
        else if (bot > box.scrollTop + box.clientHeight) box.scrollTop = bot - box.clientHeight + 8;
      }
    }
    function close() {
      global.removeEventListener("keydown", onKey, true);
      global.removeEventListener("keyup", onUp, true);
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      open = null;
    }
    function choose(k) { var ch = list[k]; close(); if (ch) { try { cb(ch.id); } catch (e) {} } }
    function stop(e) { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }
    function onUp(e) { stop(e); }
    function onKey(e) {
      var k = e.keyCode || e.which || 0, key = String(e.key || "");
      stop(e);
      if (k === 38) { sel = (sel - 1 + list.length) % list.length; paint(); }
      else if (k === 40) { sel = (sel + 1) % list.length; paint(); }
      else if (k === 33 || k === 37) { sel = Math.max(0, sel - 5); paint(); }
      else if (k === 34 || k === 39) { sel = Math.min(list.length - 1, sel + 5); paint(); }
      else if (k === 13) { if (!e.repeat && Date.now() - t0 > 350) choose(sel); }
      else if (k === 27 || k === 8 || k === 10009 || k === 461 || key === "GoBack" || key === "XF86Back" || key === "BrowserBack" || key === "Back") close();
    }
    for (i = 0; i < items.length; i++) {
      (function (k) {
        items[k].addEventListener("click", function (e) { e.stopPropagation(); choose(k); });
        items[k].addEventListener("mouseenter", function () { sel = k; paint(); });
      })(i);
    }
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    global.addEventListener("keydown", onKey, true);
    global.addEventListener("keyup", onUp, true);
    open = { close: close };
    paint();
  };
})(window);

/* ===== IGC Lite (aparelhos lentos) + Diagnostico de video — ES5 ===== */
(function (global) {
  "use strict";
  var doc = global.document;
  var cfg = global.__IGC_CONFIG__ || {};
  var ua = (global.navigator && global.navigator.userAgent) || "";

  function chromeVer() { var m = /Chrome\/(\d+)/.exec(ua); return m ? parseInt(m[1], 10) : 0; }
  function androidVer() { var m = /Android (\d+)/.exec(ua); return m ? parseInt(m[1], 10) : 0; }

  function isLite() {
    if (cfg.LITE === true) return true;
    if (cfg.LITE === false) return false;
    /* "auto": Android 7 ou menor, Chrome/WebView antigo, 2 nucleos ou menos, ate 1 GB */
    var av = androidVer(), cv = chromeVer();
    var hc = global.navigator.hardwareConcurrency || 4, dm = global.navigator.deviceMemory || 4;
    return (av && av <= 7) || (cv && cv < 70) || hc <= 2 || dm <= 1;
  }

  var LITE = isLite();
  global.__IGC_LITE__ = LITE;

  function applyLite() {
    if (!LITE || !doc.head) return;
    if (doc.getElementById("igc-lite")) return;
    var st = doc.createElement("style");
    st.id = "igc-lite";
    st.appendChild(doc.createTextNode(
      "*,*:before,*:after{animation-duration:.001s!important;animation-delay:0s!important;animation-iteration-count:1!important;" +
      "transition-duration:.001s!important;transition-delay:0s!important;text-shadow:none!important;" +
      "-webkit-backdrop-filter:none!important;backdrop-filter:none!important;scroll-behavior:auto!important;will-change:auto!important}" +
      /* desfoques e zoom de fundo pesam muito em TV box fraca. (box-shadow fica: e o contorno vermelho do foco) */
      ".hero-bg-zoom,.hero-bg-layer,.hero-bg-fit,.hero-bg{animation:none!important;transform:none!important;filter:none!important}" +
      "[class*=blur],[class*=Blur]{filter:none!important}"));
    doc.head.appendChild(st);
    try { doc.documentElement.className += " igc-lite"; } catch (e) {}
  }
  if (doc.head) applyLite(); else doc.addEventListener("DOMContentLoaded", applyLite);

  /* ---------- Diagnostico de video ---------- */
  var box = null, timer = null, last = { t: 0, f: 0 };

  function sup(t) {
    try { return global.MediaSource && global.MediaSource.isTypeSupported(t) ? "SIM" : "nao"; } catch (e) { return "?"; }
  }
  function activeVideo() {
    var v = doc.getElementsByTagName("video"), best = null;
    for (var i = 0; i < v.length; i++) { if (v[i].videoWidth > 0) { best = v[i]; break; } }
    return best || v[0] || null;
  }
  function render() {
    if (!box) return;
    var v = activeVideo(), lines = [];
    var c = global.navigator, hw = "?";
    lines.push("<b>DIAGNOSTICO DE VIDEO</b>");
    lines.push("Android " + (androidVer() || "?") + " | WebView/Chrome " + (chromeVer() || "?") + " | Lite: " + (LITE ? "LIGADO" : "desligado"));
    lines.push("Nucleos: " + (c.hardwareConcurrency || "?") + " | RAM aprox.: " + (c.deviceMemory ? c.deviceMemory + " GB" : "?"));
    lines.push("MSE H.264 1080p: " + sup('video/mp4; codecs="avc1.640028,mp4a.40.2"') +
      " | H.264 4K: " + sup('video/mp4; codecs="avc1.640033"') +
      " | H.265 4K: " + sup('video/mp4; codecs="hvc1.1.6.L153.B0"') +
      " | VP9: " + sup('video/mp4; codecs="vp09.00.51.08"'));
    var ns = null;
    try { if (global.IGCNative && global.IGCNative.stats) ns = JSON.parse(global.IGCNative.stats()); } catch (e) { ns = null; }
    if (ns) {
      var now2 = +new Date();
      lines.push("<b>PLAYER NATIVO (ExoPlayer)</b> | estado: " + ns.state);
      lines.push("Decodificador: " + (ns.decoder || "-") + " -> " + (ns.decoder ? (ns.hw ? "<span style='color:#7dff9a'>HARDWARE</span>" : "<span style='color:#ff6b75'>SOFTWARE (lento)</span>") : "?"));
      lines.push("Video: " + ns.w + "x" + ns.h + " | quadros perdidos: " + ns.dropped);
    } else if (v) {
      var q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : null;
      var now = +new Date(), fps = "?";
      if (q) {
        if (last.t && now > last.t) fps = Math.round(((q.totalVideoFrames - last.f) * 1000) / (now - last.t));
        last.t = now; last.f = q.totalVideoFrames;
      }
      lines.push("Video: " + v.videoWidth + "x" + v.videoHeight + " | estado " + v.readyState + (v.paused ? " | PAUSADO" : ""));
      if (q) {
        var pct = q.totalVideoFrames ? Math.round((q.droppedVideoFrames * 1000) / q.totalVideoFrames) / 10 : 0;
        lines.push("Quadros: " + q.totalVideoFrames + " | perdidos: " + q.droppedVideoFrames + " (" + pct + "%) | " + fps + " fps agora");
        lines.push(pct > 5 ? "<span style='color:#ff6b75'>MUITOS QUADROS PERDIDOS: use FHD/HD neste aparelho.</span>"
          : "<span style='color:#7dff9a'>Reproducao fluida.</span>");
      } else lines.push("Este WebView nao informa quadros perdidos.");
    } else lines.push("Nenhum video aberto: abra um canal e repita (Info x3).");
    lines.push("<small>Qualquer tecla fecha.</small>");
    box.innerHTML = lines.join("<br>");
  }
  function show() {
    if (box) return;
    box = doc.createElement("div");
    box.id = "igc-diag";
    box.setAttribute("style", "position:fixed;left:2vw;top:2vh;z-index:2147483647;background:rgba(0,0,0,.88);color:#fff;" +
      "font:16px/1.5 sans-serif;padding:14px 18px;border:2px solid #93010b;border-radius:8px;max-width:92vw");
    doc.body.appendChild(box);
    last = { t: 0, f: 0 };
    render();
    timer = global.setInterval(render, 1000);
  }
  function hide() {
    if (!box) return;
    global.clearInterval(timer); timer = null;
    if (box.parentNode) box.parentNode.removeChild(box);
    box = null;
  }
  global.__IGC_DIAG__ = function () { if (box) hide(); else show(); };

  var taps = [], infos = [];
  global.addEventListener("keydown", function (e) {
    if (box) { hide(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    var k = e.keyCode;
    if (k === 457 || k === 458 || k === 73) {
      var now = +new Date();
      infos.push(now);
      /* no Modo Simplificado o INFO troca a qualidade: ai o diagnostico pede 6 toques em 3 s */
      var need = global.__IGC_KEYHOOK__ ? 6 : 3, win = global.__IGC_KEYHOOK__ ? 3000 : 2000;
      while (infos.length && now - infos[0] > win) infos.shift();
      if (infos.length >= need) { infos = []; show(); }
    }
  }, true);
  /* toque: 5 toques no canto superior esquerdo em 3 s */
  global.addEventListener("click", function (e) {
    if (box) { hide(); return; }
    if (e.clientX < 90 && e.clientY < 90) {
      var now = +new Date();
      taps.push(now);
      while (taps.length && now - taps[0] > 3000) taps.shift();
      if (taps.length >= 5) { taps = []; show(); }
    }
  }, true);
})(window);

/* ===== Menu lateral no celular Android: 1o toque expande, 2o toque abre ===== */
(function (global) {
  "use strict";
  var doc = global.document, wasCollapsed = false, touched = false;

  function isAndroidApp() {
    var ua = (global.navigator && global.navigator.userAgent) || "";
    return !!(global.Spark || global.Android || global.IGCNative || /Android/.test(ua));
  }
  function pref() { try { return global.localStorage.getItem("igc_touch") || ""; } catch (e) { return ""; } }

  doc.addEventListener("touchstart", function (e) {
    touched = true;
    var t = e.target, inMenu = false;
    while (t && t !== doc) { if (t.classList && t.classList.contains("navigation-menu")) { inMenu = true; break; } t = t.parentNode; }
    wasCollapsed = inMenu && !doc.body.classList.contains("menu-expanded");
  }, true);

  /* chamado pelo clique de cada item do menu; true = nao navegar (so expandiu) */
  global.__igcMenuTap = function () {
    if (!touched || pref() === "off" || !isAndroidApp()) return false;
    if (!wasCollapsed) return false;
    wasCollapsed = false;
    try {
      var nav = doc.querySelector(".navigation-menu");
      if (nav && nav.className.indexOf("expanded") < 0) nav.focus();
    } catch (e) {}
    return true;
  };
})(window);

/* ===== IGC Modo Simplificado (Ao vivo estilo receptor) — ES5 ===== */
(function (global) {
  "use strict";
  /* unidade de tamanho (substitui min() do CSS, que WebViews antigos nao entendem) */
  function setU() {
    try {
      var u = Math.min(global.innerHeight / 100, global.innerWidth * 0.0056);
      if (u > 0) global.document.documentElement.style.setProperty("--u", u + "px");
    } catch (e) {}
  }
  setU();
  try { global.addEventListener("resize", setU); } catch (e) {}

  /* legenda dos botoes coloridos (vermelho/verde/amarelo/azul) mostrada no HUD */
  function colorLegend(h) {
    var items = [["r", "Favoritos"], ["g", "Letras A-Z"], ["y", "Favoritar"], ["b", "Qualidade"]], out = [];
    for (var i = 0; i < items.length; i++) {
      out.push(h("span", { key: "d" + i, className: "igcs-dot " + items[i][0] }));
      out.push(h("span", { key: "t" + i }, items[i][1]));
    }
    return h("div", { className: "igcs-leg" }, out);
  }
  /* identifica o botao colorido em qualquer marca: LG/Samsung/Philips (403-406), Android (183-186), teclado F1-F4 */
  function colorKey(k, key) {
    if (k === 403 || k === 183 || k === 112 || key === "ColorF0Red" || key === "Red") return "red";
    if (k === 404 || k === 184 || k === 113 || key === "ColorF1Green" || key === "Green") return "green";
    if (k === 405 || k === 185 || k === 114 || key === "ColorF2Yellow" || key === "Yellow") return "yellow";
    if (k === 406 || k === 186 || k === 115 || key === "ColorF3Blue" || key === "Blue") return "blue";
    if (key.length === 1) {   /* teclado sem botoes coloridos: R, G, Y, B */
      var lk = key.toLowerCase();
      if (lk === "r") return "red";
      if (lk === "g") return "green";
      if (lk === "y") return "yellow";
      if (lk === "b") return "blue";
    }
    return "";
  }
  /* Samsung (Tizen) so entrega os botoes coloridos se forem registrados */
  try {
    if (global.tizen && global.tizen.tvinputdevice) {
      var tk = ["ColorF0Red", "ColorF1Green", "ColorF2Yellow", "ColorF3Blue", "ChannelUp", "ChannelDown", "Info"];
      for (var ti = 0; ti < tk.length; ti++) { try { global.tizen.tvinputdevice.registerKey(tk[ti]); } catch (e1) {} }
    }
  } catch (e0) {}

  /* player NATIVO (ExoPlayer) - so existe no APK "Native"; no resto usa o player web */
  function nativeAvail() {
    try {
      var c = global.__IGC_CONFIG__ || {};
      var pref = "";
      try { pref = global.localStorage.getItem("igc_live_player") || ""; } catch (e2) {}
      return !!(global.IGCNative && global.IGCNative.play) && c.NATIVE_PLAYER !== false && pref !== "web";
    } catch (e) { return false; }
  }
  /* deixa a pagina transparente para o video nativo aparecer por tras */
  function makeTransparent() {
    var d = global.document, saved = [];
    var root = d.querySelector(".igcs-root");
    try { d.documentElement.className += " igc-native"; } catch (e) {}
    if (root) {
      var node = root;
      while (node && node !== d.documentElement && node.parentNode) {
        var par = node.parentNode;
        if (par.children) {
          for (var i = 0; i < par.children.length; i++) {
            var sib = par.children[i];
            if (sib !== node && sib.style) { saved.push([sib, "visibility", sib.style.visibility]); sib.style.visibility = "hidden"; }
          }
        }
        if (par.style && par !== d.documentElement) { saved.push([par, "background", par.style.background]); par.style.background = "transparent"; }
        node = par;
      }
    }
    saved.push([d.documentElement, "background", d.documentElement.style.background]);
    d.documentElement.style.background = "transparent";
    return function () {
      try { d.documentElement.className = d.documentElement.className.replace(/ ?igc-native/g, ""); } catch (e) {}
      for (var j = 0; j < saved.length; j++) { try { saved[j][0].style[saved[j][1]] = saved[j][2]; } catch (e2) {} }
      try { global.IGCNative.stop(); } catch (e3) {}
    };
  }

  var LETTERS = ["*", "#", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z"];
  var ROWS = 9;

  function fold(s) {
    s = String(s || "");
    try { if (s.normalize) s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {}
    return s;
  }

  /* tira prefixos de país do tipo "[BR] ", "(BR) ", "BR| ", "BR: " e símbolos do começo */
  function cleanTitle(t) {
    var o = String(t || "").replace(/^\s+/, "");
    var c = o
      .replace(/^[\[\(]\s*[A-Za-z]{2,3}\s*[\]\)]\s*/, "")
      .replace(/^[A-Za-z]{2,3}\s*\|\s*/, "")
      .replace(/^[A-Za-z]{2}\s*:\s+/, "")
      .replace(/^[^A-Za-z0-9\u00c0-\u024f]+/, "");
    return c || o;
  }

  function letterOf(key) {
    var c = key.charAt(0);
    return (c >= "A" && c <= "Z") ? c : "#";
  }

  var SUP = { "\u1d34": "H", "\u1d30": "D", "\u1da0": "F", "\u1d41": "U", "\u2074": "4", "\u1d37": "K", "\u02e2": "S" };

  /* reconhece a qualidade pelo nome: FHD, HD, SD, 4K e H265 */
  function parseQuality(title) {
    var t = String(title || "");
    t = t.replace(/[\u1d34\u1d30\u1da0\u1d41\u2074\u1d37\u02e2]/g, function (c) { return SUP[c] || c; });
    var u = fold(t).toUpperCase();
    var hevc = /(^|[^A-Z0-9])(H\.?265|HEVC)([^A-Z0-9]|$)/.test(u);
    var q = "";
    if (/(^|[^A-Z0-9])(4K|UHD|2160P?)([^A-Z0-9]|$)/.test(u)) q = "4K";
    else if (/(^|[^A-Z0-9])(FHD|FULL\s?HD|1080[PI]?)([^A-Z0-9]|$)/.test(u)) q = "FHD";
    else if (/(^|[^A-Z0-9])(HD|720P?)([^A-Z0-9]|$)/.test(u)) q = "HD";
    else if (/(^|[^A-Z0-9])(SD|576P?|480P?|360P?)([^A-Z0-9]|$)/.test(u)) q = "SD";
    var rank;
    if (global.__IGC_LITE__) {
      /* aparelho fraco (MXQ): FHD, HD, SD e so por ultimo 4K; H265 depois de tudo */
      rank = q === "FHD" ? 0 : (q === "HD" || q === "" ? 1 : (q === "SD" ? 2 : 3));
      if (hevc) rank += 10;
    } else {
      /* aparelho bom (Google TV...): 4K, FHD, HD, SD; H265 logo depois do mesmo nivel se o aparelho decodifica */
      rank = q === "4K" ? 0 : (q === "FHD" ? 1 : (q === "HD" || q === "" ? 2 : 3));
      if (hevc) rank += hevcOk() ? 0.5 : 10;
      /* modo seguro (o app fechou ao abrir o ultimo canal): automatico evita 4K e H265 */
      if (safeMode()) { if (q === "4K") rank += 20; if (hevc) rank += 20; }
      if (q === "4K" && !hevc && no4k()) rank += 50;
    }
    var label = (q || "Padr\u00e3o") + (hevc ? " H265" : "");
    var base = t.replace(/(^|[^A-Za-z0-9])(4K|UHD|2160P?|FHD|FULL\s?HD|1080[PI]?|HD|720P?|SD|576P?|480P?|360P?|H\.?265|HEVC|H\.?264|50FPS|60FPS)(?=[^A-Za-z0-9]|$)/gi, "$1");
    base = base.replace(/[\[\(]\s*[\]\)]/g, " ").replace(/\s{2,}/g, " ").replace(/[\s\-|:\u00b7\u2022]+$/g, "").replace(/^[\s\-|:\u00b7\u2022]+/g, "");
    return { q: q || "Padr\u00e3o", label: label, rank: rank, base: base };
  }

  /* agrupa as versoes (FHD/HD/SD/4K) do mesmo canal numa linha so */
  function prepare(list) {
    var groups = {}, order = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c || c.id === undefined || c.id === null) continue;
      var shown = cleanTitle(c.title);
      var pq = parseQuality(shown);
      var base = pq.base || shown;
      var key = fold(base).toUpperCase().replace(/\s+/g, " ");
      var g = groups[key];
      if (!g) {
        g = groups[key] = { id: c.id, title: base, image: c.image || "", key: key, letter: letterOf(key), variants: [], idx: i, cats: {} };
        order.push(g);
      }
      if (!g.image && c.image) g.image = c.image;
      if (c.cat) g.cats[c.cat] = 1;
      g.variants.push({ id: c.id, label: pq.label, q: pq.q, rank: pq.rank, n: i, title: shown });
    }
    for (var k = 0; k < order.length; k++) {
      var gg = order[k];
      gg.variants.sort(function (x, y) { return (x.rank - y.rank) || (x.n - y.n); });
      var seen = {};
      for (var v = 0; v < gg.variants.length; v++) {
        var lb = gg.variants[v].label;
        seen[lb] = (seen[lb] || 0) + 1;
        if (seen[lb] > 1) gg.variants[v].label = lb + " (" + seen[lb] + ")";
      }
      gg.id = gg.variants[0].id;
    }
    order.sort(function (a, b) { return a.key < b.key ? -1 : (a.key > b.key ? 1 : 0); });
    for (var j = 0; j < order.length; j++) order[j].pos = j + 1;
    return order;
  }

  /* APK Android sem player nativo: o WebView demuxa o video em JS e o 4K/H265 derruba a TV (visto na TCL).
     Ai o automatico nunca escolhe 4K/H265; o cliente ainda pode escolher pelo botao azul / aba Qualidade. */
  function androidWebPlayer() {
    try { return !global.IGCNative && !!(global.Spark || global.Android); } catch (e) { return false; }
  }
  function no4k() { try { return global.localStorage.getItem("igc_no4k") === "1"; } catch (e) { return false; } }
  function safeMode() {
    if (androidWebPlayer()) return true;
    try { return global.localStorage.getItem("igc_safe") === "1"; } catch (e) { return false; }
  }
  var hevcCache = null;
  function hevcOk() {
    if (hevcCache !== null) return hevcCache;
    var ok = false;
    try { ok = !!(global.IGCNative && global.IGCNative.play) || !!(global.MediaSource && global.MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L153.B0"')); } catch (e) { ok = false; }
    hevcCache = ok;
    return ok;
  }
  /* qualidade escolhida pelo cliente (botao azul); vazio = automatico pelo tipo de aparelho */
  function prefQuality() {
    try { return global.localStorage.getItem("igc_simple_q") || ""; } catch (e) { return ""; }
  }

  function pickVariant(g) {
    var want = prefQuality();
    for (var i = 0; i < g.variants.length; i++) if (g.variants[i].label === want) return g.variants[i];
    return g.variants[0];
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function qparam(name) {
    var src = String(global.location.search || "") + "&" + String((global.location.hash || "").split("?")[1] || "");
    var m = new RegExp("[?&]" + name + "=([^&]*)").exec(src);
    return m ? decodeURIComponent(m[1]) : "";
  }

  var CSS = [
    ".igcs-root{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483000;background:#000;color:#fff;font-family:inherit;overflow:hidden;}",
    "html.igc-native .igcs-root,html.igc-native .igcs-video{background:transparent!important}",
    ".igcs-video{z-index:1;position:absolute;left:0;top:0;right:0;bottom:0;background:#000}",
    ".igcs-video .live-video-player{position:absolute;left:0;top:0;width:100%;height:100%}",
    ".igcs-video video{width:100%;height:100%;object-fit:contain}",
    ".igcs-msg{z-index:50;position:absolute;left:0;right:0;top:40%;text-align:center;font-size:calc(var(--u)*3.4);text-shadow:0 2px 8px #000;padding:0 6vw}",
    ".igcs-msg small{display:block;margin-top:calc(var(--u)*1.6);font-size:calc(var(--u)*2.4);opacity:.85}",
    ".igcs-banner{z-index:50;position:absolute;left:3vw;right:3vw;bottom:4vh;border-radius:calc(var(--u)*1.6);background:linear-gradient(180deg,rgba(12,12,16,.88),rgba(0,0,0,.94));border:2px solid rgba(255,255,255,.12);padding:calc(var(--u)*2) calc(var(--u)*3);display:flex;align-items:center;gap:calc(var(--u)*3)}",
    ".igcs-logo{flex:0 0 auto;width:calc(var(--u)*11);height:calc(var(--u)*11);border-radius:calc(var(--u)*1.2);background:#1b1b22;display:flex;align-items:center;justify-content:center;overflow:hidden}",
    ".igcs-logo img{max-width:100%;max-height:100%;object-fit:contain}",
    ".igcs-logo span{font-size:calc(var(--u)*5);font-weight:700;color:#b8101c}",
    ".igcs-bmain{flex:1 1 auto;min-width:0}",
    ".igcs-bnum{font-size:calc(var(--u)*2.4);color:#ff6b75;font-weight:700;letter-spacing:.05em}",
    ".igcs-bname{font-size:calc(var(--u)*4.6);font-weight:700;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".igcs-bepg{font-size:calc(var(--u)*2.4);opacity:.9;margin-top:calc(var(--u)*.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".igcs-leg{display:flex;flex-wrap:wrap;align-items:center;margin-top:calc(var(--u)*.8);font-size:calc(var(--u)*2.2);font-weight:700;opacity:.95}",
    ".igcs-dot{display:inline-block;width:calc(var(--u)*1.9);height:calc(var(--u)*1.9);border-radius:50%;margin:0 calc(var(--u)*.7) 0 calc(var(--u)*2.2)}",
    ".igcs-dot:first-child{margin-left:0}",
    ".igcs-dot.r{background:#e53935}.igcs-dot.g{background:#2ecc71}.igcs-dot.y{background:#f4d03f}.igcs-dot.b{background:#2196f3}",
    ".igcs-bhint{font-size:calc(var(--u)*2.1);opacity:.7;margin-top:calc(var(--u)*1)}",
    ".igcs-bside{flex:0 0 auto;text-align:right}",
    ".igcs-clock{font-size:calc(var(--u)*4);font-weight:700}",
    ".igcs-star{font-size:calc(var(--u)*3.4);color:#ffc233;margin-top:calc(var(--u)*.6)}",
    ".igcs-num{z-index:50;position:absolute;right:4vw;top:5vh;background:rgba(0,0,0,.8);border:2px solid #b8101c;border-radius:calc(var(--u)*1.4);padding:calc(var(--u)*1.4) calc(var(--u)*3);font-size:calc(var(--u)*9);font-weight:700;letter-spacing:.1em}",
    ".igcs-toast{z-index:50;position:absolute;right:3vw;top:6vh;background:rgba(0,0,0,.88);border:2px solid #b8101c;border-radius:calc(var(--u)*1.4);padding:calc(var(--u)*1.2) calc(var(--u)*3);font-size:calc(var(--u)*3);white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis}",
    ".igcs-panel{z-index:50;position:absolute;left:0;top:0;bottom:0;width:46vw;min-width:min(100vw,340px);background:linear-gradient(90deg,rgba(8,8,12,.97) 80%,rgba(8,8,12,.0));padding:3vh 2vw 14vh 2.2vw;display:flex;flex-direction:column}",
    ".igcs-tabs{display:flex;gap:calc(var(--u)*1.4);margin-bottom:calc(var(--u)*1.6)}",
    ".igcs-tab{flex:1 1 0;text-align:center;padding:calc(var(--u)*1.4) calc(var(--u)*1);border-radius:calc(var(--u)*1.2);background:#1b1b22;font-size:calc(var(--u)*2.9);font-weight:700;border:3px solid transparent;opacity:.8;cursor:pointer}",
    ".igcs-tab.on{background:#93010b;opacity:1}",
    ".igcs-tab.foc{border-color:#fff;opacity:1}",
    ".igcs-list{flex:none;height:calc(var(--u)*7.4*" + ROWS + ");position:relative;overflow:hidden}",
    ".igcs-row{display:flex;align-items:center;gap:calc(var(--u)*1.6);height:calc(var(--u)*7.4);padding:0 calc(var(--u)*1.6);border-radius:calc(var(--u)*1.2);border:3px solid transparent;box-sizing:border-box;cursor:pointer}",
    ".igcs-row.sel{background:#93010b;border-color:#fff}",
    ".igcs-row.sel.dim{border-color:transparent;background:#5e0007}",
    ".igcs-rnum{flex:0 0 auto;width:calc(var(--u)*6.2);text-align:right;font-size:calc(var(--u)*2.4);opacity:.75}",
    ".igcs-rlogo{flex:0 0 auto;width:calc(var(--u)*6);height:calc(var(--u)*5);display:flex;align-items:center;justify-content:center}",
    ".igcs-rlogo img{max-width:100%;max-height:100%;object-fit:contain}",
    ".igcs-rname{flex:1 1 auto;min-width:0;font-size:calc(var(--u)*3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".igcs-rplay{flex:0 0 auto;color:#7dff9a;font-size:calc(var(--u)*2.4)}",
    ".igcs-rfav{flex:0 0 auto;width:calc(var(--u)*4.4);text-align:center;font-size:calc(var(--u)*3.4);color:#ffc233;cursor:pointer}",
    ".igcs-rfav.off{color:rgba(255,255,255,.28)}",
    ".igcs-empty{padding:calc(var(--u)*4) calc(var(--u)*2);font-size:calc(var(--u)*3);opacity:.85;text-align:center}",
    ".igcs-foot{margin-top:calc(var(--u)*1.2);font-size:calc(var(--u)*2.1);opacity:.75;display:flex;justify-content:space-between;gap:calc(var(--u)*2)}",
    ".igcs-letters{z-index:50;position:absolute;left:0;right:0;bottom:0;padding:calc(var(--u)*1.6) 1.5vw calc(var(--u)*2.2);background:linear-gradient(0deg,rgba(0,0,0,.96) 70%,rgba(0,0,0,0));display:flex;justify-content:center;gap:calc(var(--u)*.6);flex-wrap:nowrap}",
    ".igcs-let{flex:0 1 auto;min-width:calc(var(--u)*4.4);text-align:center;padding:calc(var(--u)*1.2) calc(var(--u)*.8);border-radius:calc(var(--u)*1);background:#1b1b22;font-size:calc(var(--u)*2.9);font-weight:700;border:3px solid transparent;cursor:pointer}",
    ".igcs-let.wide{padding:calc(var(--u)*1.2) calc(var(--u)*1.8)}",
    ".igcs-let.none{opacity:.28}",
    ".igcs-let.on{background:#93010b}",
    ".igcs-let.foc{border-color:#fff}",
    ".igcs-tbtn{z-index:50;position:absolute;background:rgba(0,0,0,.72);border:2px solid rgba(255,255,255,.35);color:#fff;border-radius:calc(var(--u)*1.4);font-size:calc(var(--u)*2.8);padding:calc(var(--u)*1.2) calc(var(--u)*2.2);cursor:pointer;user-select:none}",
    ".igcs-tback{right:2vw;top:2vh}",
    ".igcs-tup{right:2vw;top:34vh}",
    ".igcs-tdn{right:2vw;top:48vh}",
    ".igcs-tlist{right:2vw;top:62vh}",
    ".igcs-tq{right:2vw;top:20vh}",
    ".igcs-bq{margin-top:calc(var(--u)*.8);display:flex;flex-wrap:wrap;align-items:center;gap:calc(var(--u)*1)}",
    ".igcs-chip{background:#1b1b22;border:2px solid rgba(255,255,255,.2);border-radius:calc(var(--u)*1);padding:calc(var(--u)*.3) calc(var(--u)*1.4);font-size:calc(var(--u)*2.3);font-weight:700;opacity:.8}",
    ".igcs-chip.on{background:#93010b;border-color:#fff;opacity:1}",
    ".igcs-qh{font-size:calc(var(--u)*2);opacity:.6;margin-left:calc(var(--u)*1)}",
    ".igcs-rq{flex:0 0 auto;font-size:calc(var(--u)*2.1);opacity:.7;white-space:nowrap}"
  ].join("\n");

  function injectCss() {
    try {
      if (global.document.getElementById("igcs-style")) return;
      var st = global.document.createElement("style");
      st.id = "igcs-style";
      st.appendChild(global.document.createTextNode(CSS));
      global.document.head.appendChild(st);
    } catch (e) {}
  }

  /* registrado cedo (antes do app) para ter prioridade sobre as teclas globais do app */
  try {
    global.addEventListener("keydown", function (e) {
      var fn = global.__IGC_KEYHOOK__;
      if (fn) fn(e);
    }, true);
    global.addEventListener("keyup", function (e) {
      var fn = global.__IGC_KEYUPHOOK__;
      if (fn) fn(e);
    }, true);
  } catch (e0) {}

  /* ao abrir o app (launcher): no Modo Simplificado entra direto no Ao vivo (ultimo canal) */
  var startRouteCache = null;
  global.__igcStartRoute = function () {
    if (startRouteCache) return startRouteCache;
    startRouteCache = computeStartRoute();
    return startRouteCache;
  };
  function computeStartRoute() {
    try {
      var ls = global.localStorage;
      /* se na ultima abertura o app morreu antes de estabilizar o canal, nao reabre o canal: vai pro menu e liga o modo seguro */
      var bt = parseInt(ls.getItem("igc_boot_try") || "0", 10) || 0;
      if (bt) {
        ls.removeItem("igc_boot_try");
        if (new Date().getTime() - bt < 300000) {
          ls.setItem("igc_safe", "1"); ls.setItem("igc_boot_msg", "1");
          return "/home";
        }
      }
      var uiq = ls.getItem("igc_ui");
      /* Box (ExoPlayer): Modo Simplificado e o padrao, porque o D-pad da lista normal falha no WebView antigo */
      if (uiq === "simple" || (!uiq && global.IGCNative && global.IGCNative.playFull)) { global.__igcBootLive = true; return "/live"; }
    } catch (e) {}
    return "/home";
  }
  /* saida normal (Home/Voltar/segundo plano) nao conta como travamento */
  function bootClear() { try { global.localStorage.removeItem("igc_boot_try"); } catch (e) {} }
  try {
    global.addEventListener("pagehide", bootClear, false);
    global.addEventListener("blur", bootClear, false);
    global.document.addEventListener("freeze", bootClear, false);
    global.document.addEventListener("visibilitychange", function () { if (global.document.hidden) bootClear(); }, false);
  } catch (e) {}
  /* aviso unico depois de um travamento */
  try {
    if (global.localStorage.getItem("igc_boot_msg") === "1") {
      global.localStorage.removeItem("igc_boot_msg");
      global.setTimeout(function () {
        try {
          var d = global.document.createElement("div");
          d.style.cssText = "position:fixed;left:50%;top:6%;transform:translateX(-50%);z-index:2147483600;background:rgba(0,0,0,.9);color:#fff;border:2px solid #93010b;border-radius:12px;padding:14px 22px;font:600 18px sans-serif;max-width:80vw;text-align:center";
          d.textContent = "O app fechou ao abrir o ultimo canal. Modo seguro: 4K e H265 so se voce escolher (botao azul).";
          global.document.body.appendChild(d);
          global.setTimeout(function () { try { d.parentNode.removeChild(d); } catch (e2) {} }, 9000);
        } catch (e1) {}
      }, 2500);
    }
  } catch (e) {}

  global.__IGC_SIMPLE__ = function (env) {
    var R = env.R;
    var h = R.createElement;
    injectCss();

    function NativeVideo(props) {
      var st = R.useState("loading"), state = st[0], setState = st[1];
      R.useEffect(function () {
        var alive = true;
        global.__igcNative = { playing: false, state: "loading" };
        global.__igcNativeEvent = function (ev) {
          if (!alive) return;
          global.__igcNative = { playing: ev === "playing", state: ev };
          setState(ev);
        };
        try {
          var list = [];
          for (var i = 0; i < props.urls.length; i++) list.push(props.urls[i] + "." + props.ext);
          global.IGCNative.play(JSON.stringify(list), props.ext);
        } catch (e) { setState("error"); }
        return function () { alive = false; global.__igcNativeEvent = null; };
      }, []);
      var msg = state === "playing" ? "" : (state === "error" ? "Canal offline" : "Carregando...");
      return h("div", { className: "live-video-player" },
        h("div", { className: "player-overlay" }, h("div", { className: "message-container", style: { color: "#fff", textAlign: "center", position: "absolute", left: 0, right: 0, top: "46%", fontSize: "2.4vh" } }, msg)));
    }

    return function IgcSimpleLive() {
      var appCtx = R.useContext(env.appCtx) || {};
      var auth = (R.useContext(env.authCtx) || {}).authData;
      var favApi = env.favHook();
      var navigate = env.nav ? env.nav() : null;
      /* botoes na tela: so aparecem quando alguem TOCA na tela (celular). Na TV (controle remoto) ficam escondidos.
         Ajuste manual em Configuracoes > Interface > Botoes na tela: Automatico / Sempre / Nunca. */
      var tsx = R.useState(false), touchSeen = tsx[0], setTouchSeen = tsx[1];
      R.useEffect(function () {
        function f() { setTouchSeen(true); }
        global.addEventListener("touchstart", f, true);
        return function () { global.removeEventListener("touchstart", f, true); };
      }, []);
      var touchPref = "";
      try { touchPref = global.localStorage.getItem("igc_touch") || ""; } catch (e) {}
      var canTap = touchPref === "on" ? true : (touchPref === "off" ? false : !!(appCtx.enableClick || touchSeen));

      var ps = (auth && auth.user_settings && auth.user_settings.player) || {};
      var ptype = String(ps.type || "").toLowerCase();
      var ext = (ptype === "ts" || ptype === "m3u8") ? ptype : "m3u8";
      var feed = ext === "ts" ? "live" : "live_ori";
      var p2p = typeof ps.p2p === "boolean" ? ps.p2p : true;

      var s1 = R.useState([]), all = s1[0], setAll = s1[1];
      var s2 = R.useState("loading"), status = s2[0], setStatus = s2[1];
      var s3 = R.useState([]), favItems = s3[0], setFavItems = s3[1];
      var s4 = R.useState(null), curId = s4[0], setCurId = s4[1];
      var s5 = R.useState(function () { try { return global.localStorage.getItem("igc_simple_zap") === "fav" ? "fav" : "all"; } catch (e) { return "all"; } }), zapTab0 = s5[0], setZapTab0 = s5[1];
      function setZapTab(v) { try { global.localStorage.setItem("igc_simple_zap", v); } catch (e) {} setZapTab0(v); }
      var s6 = R.useState(false), panel = s6[0], setPanel = s6[1];
      var s7 = R.useState("list"), zone = s7[0], setZone = s7[1];
      var sQ = R.useState(false), qualFoc = sQ[0], setQualFoc = sQ[1];
      var okHold = R.useRef(null);
      var s8 = R.useState("all"), tab = s8[0], setTab = s8[1];
      var s9 = R.useState("*"), letter = s9[0], setLetter = s9[1];
      var s10 = R.useState(0), sel = s10[0], setSel = s10[1];
      var s11 = R.useState(false), banner = s11[0], setBanner = s11[1];
      var s12 = R.useState(""), numBuf = s12[0], setNumBuf = s12[1];
      var s13 = R.useState(""), toast = s13[0], setToast = s13[1];
      var s14 = R.useState(null), epg = s14[0], setEpg = s14[1];
      var s15 = R.useState(0), nonce = s15[0], setNonce = s15[1];
      var s16 = R.useState(0), reloadKey = s16[0], setReloadKey = s16[1];
      var s17 = R.useState(function () { try { return global.localStorage.getItem("igc_simple_cat") || null; } catch (e) { return null; } }), cat = s17[0], setCat0 = s17[1];
      function setCat(v) { try { if (v) global.localStorage.setItem("igc_simple_cat", v); else global.localStorage.removeItem("igc_simple_cat"); } catch (e) {} setCat0(v); }
      var s18 = R.useState(false), catPick = s18[0], setCatPick = s18[1];

      var timers = R.useRef({});
      var ref = R.useRef({});

      /* favoritos como lista de canais (na ordem salva) */
      var byId = R.useMemo(function () {
        var m = {};
        for (var i = 0; i < all.length; i++) {
          for (var v = 0; v < all[i].variants.length; v++) m[String(all[i].variants[v].id)] = all[i];
        }
        return m;
      }, [all]);

      /* favoritos respeitam o canal EXATO salvo (mesmo se ele for uma das versoes de um canal agrupado) */
      var favList = R.useMemo(function () {
        var out = [], seen = {};
        for (var i = 0; i < favItems.length; i++) {
          var fid = String(favItems[i].id), c = byId[fid];
          if (!c || seen[fid]) continue;
          seen[fid] = true;
          var item = {}, k;
          for (k in c) { if (Object.prototype.hasOwnProperty.call(c, k)) item[k] = c[k]; }
          item.favId = fid;
          if (c.variants.length > 1) {
            for (var v = 0; v < c.variants.length; v++) if (String(c.variants[v].id) === fid) { item.title = c.variants[v].title || c.title; break; }
          }
          out.push(item);
        }
        return out;
      }, [favItems, byId]);

      var favSet = R.useMemo(function () {
        var m = {};
        for (var i = 0; i < favItems.length; i++) {
          var c = byId[String(favItems[i].id)];
          if (c) m[c.key] = true;
        }
        return m;
      }, [favItems, byId]);

      /* categorias (guia): nomes vindos da lista de categorias que o app ja guardou */
      var catList = R.useMemo(function () {
        var cnt = {}, i, k;
        for (i = 0; i < all.length; i++) for (k in all[i].cats) cnt[k] = (cnt[k] || 0) + 1;
        var out = [{ id: null, name: "Todos os canais", n: all.length }], used = {};
        var cached = [];
        try { var o = JSON.parse(global.localStorage.getItem("categories") || "{}"); cached = Array.isArray(o && o.live) ? o.live : []; } catch (e) {}
        for (i = 0; i < cached.length; i++) {
          var cc = cached[i] || {}, id = String(cc.category_id != null ? cc.category_id : (cc.id != null ? cc.id : ""));
          if (!id || !cnt[id] || used[id]) continue;
          used[id] = 1;
          out.push({ id: id, name: String(cc.category_name || cc.name || cc.title || ("Categoria " + id)), n: cnt[id] });
        }
        for (k in cnt) if (!used[k]) out.push({ id: k, name: "Categoria " + k, n: cnt[k] });
        return out;
      }, [all]);
      var catOk = false;
      for (var ci = 0; ci < catList.length; ci++) if (catList[ci].id === cat) { catOk = true; break; }
      var catNow = catOk ? cat : null;
      var catName = "Todos os canais";
      for (var cj = 0; cj < catList.length; cj++) if (catList[cj].id === catNow) catName = catList[cj].name;
      var catAll = R.useMemo(function () {
        if (!catNow) return all;
        var out = [];
        for (var i = 0; i < all.length; i++) if (all[i].cats[catNow]) out.push(all[i]);
        return out;
      }, [all, catNow]);

      var counts = R.useMemo(function () {
        var m = { "*": catAll.length };
        for (var i = 0; i < catAll.length; i++) m[catAll[i].letter] = (m[catAll[i].letter] || 0) + 1;
        return m;
      }, [catAll]);

      var viewList = R.useMemo(function () {
        if (tab === "fav") return favList;
        if (letter === "*") return catAll;
        var out = [];
        for (var i = 0; i < catAll.length; i++) if (catAll[i].letter === letter) out.push(catAll[i]);
        return out;
      }, [tab, letter, catAll, favList]);

      var cur = curId !== null && byId[String(curId)] ? byId[String(curId)] : null;
      var zapTab = (zapTab0 === "fav" && favList.length && cur && favSet[cur.key]) ? "fav" : "all";
      var curInCat = false;
      if (cur && catNow) for (var zi = 0; zi < catAll.length; zi++) if (catAll[zi].key === cur.key) { curInCat = true; break; }
      var zapList = zapTab === "fav" ? favList : (curInCat ? catAll : all);
      var curVar = null;
      if (cur) for (var cv = 0; cv < cur.variants.length; cv++) if (String(cur.variants[cv].id) === String(curId)) { curVar = cur.variants[cv]; break; }
      var triedRef = R.useRef({ key: "", ids: {} });

      /* o último estado, sempre disponível para o teclado */
      ref.current = {
        navigate: navigate, favItems: favItems, byId: byId, curVar: curVar, all: all, status: status, cur: cur, curId: curId, zapList: zapList, zapTab: zapTab, panel: panel, zone: zone, tab: tab, qualFoc: qualFoc,
        catList: catList, catAll: catAll, catNow: catNow, catPick: catPick,
        letter: letter, sel: sel, viewList: viewList, favList: favList, favSet: favSet, counts: counts, numBuf: numBuf, banner: banner
      };

      function later(name, fn, ms) {
        try { clearTimeout(timers.current[name]); } catch (e) {}
        timers.current[name] = setTimeout(fn, ms);
      }

      function showBanner() {
        setBanner(true);
        later("banner", function () { setBanner(false); }, 5000);
      }

      function say(msg) {
        setToast(msg);
        later("toast", function () { setToast(""); }, 2200);
      }

      function loadFavs() {
        try {
          favApi.listFavoriteLive().then(function (arr) {
            setFavItems(Array.isArray(arr) ? arr : []);
          }).catch(function () {});
        } catch (e) {}
      }

      function loadChannels() {
        setStatus("loading");
        var p;
        try { p = env.fetchLive(feed, null); } catch (e) { p = Promise.reject(e); }
        p.then(function (arr) {
          var list = [];
          var raw = Array.isArray(arr) ? arr : [];
          for (var i = 0; i < raw.length; i++) {
            var m = env.mapCh(raw[i]);
            if (m) { m.cat = raw[i] && raw[i].category_id != null ? String(raw[i].category_id) : ""; list.push(m); }
          }
          var prepared = prepare(list);
          setAll(prepared);
          setStatus(prepared.length ? "ready" : "empty");
        }).catch(function () { setStatus("error"); });
      }

      R.useEffect(function () {
        loadChannels();
        loadFavs();
        if (p2p && ext !== "ts" && env.p2pPre) { try { env.p2pPre(); } catch (e) {} }
        return function () {
          var t = timers.current;
          for (var k in t) { try { clearTimeout(t[k]); } catch (e) {} }
        };
      }, [reloadKey]);

      /* player nativo: pagina transparente enquanto o modo simplificado esta aberto */
      R.useEffect(function () {
        if (!nativeAvail()) return;
        return makeTransparent();
      }, []);

      /* canal inicial: ?stream_id=, último assistido, ou o primeiro */
      R.useEffect(function () {
        if (status !== "ready" || curId !== null || !all.length) return;
        var want = qparam("stream_id");
        var last = "";
        try { last = global.localStorage.getItem("igc_simple_last") || ""; } catch (e) {}
        var vid;
        if (want && byId[String(want)]) vid = want;
        else if (last && byId[String(last)]) vid = pickVariant(byId[String(last)]).id;
        else vid = pickVariant(all[0]).id;
        var g0 = byId[String(vid)];
        triedRef.current = { key: g0.key, ids: {} };
        triedRef.current.ids[vid] = 1;
        if (global.__igcBootLive) {
          global.__igcBootLive = false;
          try { global.localStorage.setItem("igc_boot_try", String(new Date().getTime())); } catch (e) {}
          global.setTimeout(bootClear, 8000);
        }
        setCurId(vid);
        showBanner();
      }, [status, all]);

      /* ao trocar de canal: guarda, mostra o banner e busca a programação */
      R.useEffect(function () {
        if (curId === null) return;
        try { global.localStorage.setItem("igc_simple_last", String(curId)); } catch (e) {}
        setEpg(null);
        if (!env.epgFetch) return;
        var alive = true;
        try {
          env.epgFetch(curId).then(function (res) {
            if (!alive || !res) return;
            var rows = [];
            var src = Array.isArray(res.epg_listings) ? res.epg_listings : [];
            for (var i = 0; i < src.length; i++) { var m = env.epgMap(src[i]); if (m) rows.push(m); }
            var tms = function (r, ts, str) { var v = Number(r[ts]); if (v > 0) return v * 1000; var d = new Date(String(r[str] || "").replace(" ", "T")).getTime(); return d > 0 ? d : 0; };
            for (i = 0; i < rows.length; i++) { rows[i]._s = tms(rows[i], "start_timestamp", "start"); rows[i]._e = tms(rows[i], "stop_timestamp", "end"); }
            rows.sort(function (a, b) { return a._s - b._s; });
            var now = new Date().getTime(), idx = -1, i2;
            for (i2 = 0; i2 < rows.length; i2++) { if (rows[i2]._s <= now && now < rows[i2]._e) { idx = i2; break; } }
            if (idx < 0) for (i2 = 0; i2 < rows.length; i2++) { if (rows[i2].now_playing === 1) { idx = i2; break; } }
            if (idx < 0) for (i2 = 0; i2 < rows.length; i2++) { if (now < rows[i2]._e) { idx = i2; break; } }
            if (idx < 0) return;
            setEpg({ now: rows[idx].title, next: rows[idx + 1] ? rows[idx + 1].title : "" });
          }).catch(function () {});
        } catch (e) {}
        return function () { alive = false; };
      }, [curId]);

      var leaving = false;
      function exitToHome() {
        if (leaving) return;
        leaving = true;
        bootClear();
        /* desliga o video com calma antes de sair: derrubar o decodificador 4K de uma vez trava algumas TVs */
        try {
          var vs = global.document.querySelectorAll(".igcs-video video");
          for (var i = 0; i < vs.length; i++) { try { vs[i].pause(); vs[i].muted = true; vs[i].removeAttribute("src"); vs[i].load(); } catch (e3) {} }
        } catch (e4) {}
        try { if (global.IGCNative && global.IGCNative.stop) global.IGCNative.stop(); } catch (e5) {}
        global.setTimeout(function () {
          try {
            var nv = ref.current.navigate;
            if (nv) { nv("/home"); return; }
          } catch (e) {}
          try { global.location.hash = "#/home"; } catch (e2) {}
        }, 300);
      }

      function indexOfCur(list, s) {
        var i;
        for (i = 0; i < list.length; i++) if (list[i].favId && String(list[i].favId) === String(s.curId)) return i;
        for (i = 0; i < list.length; i++) if (s.cur && list[i].key === s.cur.key) return i;
        return -1;
      }

      function playChannel(c, fromTab) {
        if (!c) return;
        var v = null;
        if (c.favId) for (var fv = 0; fv < c.variants.length; fv++) if (String(c.variants[fv].id) === String(c.favId)) { v = c.variants[fv]; break; }
        if (!v) v = pickVariant(c);
        triedRef.current = { key: c.key, ids: {} };
        triedRef.current.ids[v.id] = 1;
        setCurId(v.id);
        setNonce(function (n) { return n + 1; });
        if (fromTab) setZapTab(fromTab);
        setPanel(false);
        showBanner();
      }

      function zap(delta) {
        var s = ref.current, list = s.zapList;
        if (!list.length) return;
        var idx = indexOfCur(list, s);
        var next = idx < 0 ? 0 : (idx + delta + list.length) % list.length;
        playChannel(list[next]);
      }

      function toggleFav(c) {
        if (!c) return;
        var st = ref.current, isFav = c.favId ? true : !!st.favSet[c.key];
        var p;
        try {
          if (c.favId) {
            var rid = c.favId; for (var fi = 0; fi < st.favItems.length; fi++) if (String(st.favItems[fi].id) === String(c.favId)) { rid = st.favItems[fi].id; break; }
            p = favApi.removeFavoriteLive(rid);
          } else if (isFav) {
            var calls = [];
            for (var i = 0; i < st.favItems.length; i++) {
              var g = st.byId[String(st.favItems[i].id)];
              if (g && g.key === c.key) calls.push(favApi.removeFavoriteLive(st.favItems[i].id));
            }
            p = Promise.all(calls);
          } else {
            p = favApi.addFavoriteLive({ id: c.id, title: c.title, image: c.image });
          }
        } catch (e) { return; }
        p.then(function () {
          say(isFav ? "Removido dos favoritos" : "\u2605 Adicionado aos favoritos");
          loadFavs();
        }).catch(function () { say("N\u00e3o foi poss\u00edvel salvar o favorito"); });
      }

      /* troca a qualidade do canal atual (FHD, HD, SD, 4K) */
      function cycleQuality() {
        var st = ref.current, g = st.cur;
        if (!g) return;
        if (g.variants.length < 2) { say("Este canal s\u00f3 tem uma qualidade"); showBanner(); return; }
        var idx = 0;
        for (var i = 0; i < g.variants.length; i++) if (String(g.variants[i].id) === String(st.curId)) { idx = i; break; }
        var nv = g.variants[(idx + 1) % g.variants.length];
        for (var sk = 1; sk < g.variants.length && no4k() && nv.q === "4K" && !/H265/.test(nv.label); sk++) nv = g.variants[(idx + 1 + sk) % g.variants.length];
        try { global.localStorage.setItem("igc_simple_q", nv.label.replace(/ \(\d+\)$/, "")); } catch (e) {}
        triedRef.current = { key: g.key, ids: {} };
        triedRef.current.ids[nv.id] = 1;
        setCurId(nv.id);
        setNonce(function (n) { return n + 1; });
        say("Qualidade: " + nv.label);
        showBanner();
      }

      /* se a qualidade nao abre, tenta a proxima sozinho */
      function tryFallback(reason) {
        var st = ref.current, g = st.cur;
        if (!g) return;
        var t = triedRef.current;
        if (!t || t.key !== g.key) { t = triedRef.current = { key: g.key, ids: {} }; t.ids[st.curId] = 1; }
        for (var i = 0; i < g.variants.length; i++) {
          var v = g.variants[i];
          if (!t.ids[v.id]) {
            t.ids[v.id] = 1;
            say(((st.curVar && st.curVar.label) || "Canal") + (reason === "nopic" ? " sem imagem. Tentando " : (reason === "format" ? " n\u00e3o suportado nesta TV. Tentando " : " fora do ar. Tentando ")) + v.label + "...");
            setCurId(v.id);
            setNonce(function (n) { return n + 1; });
            showBanner();
            return;
          }
        }
      }

      function noPicture() {
        var st = ref.current, g = st.cur;
        if (!g || g.variants.length < 2) return;
        var lab = (st.curVar && st.curVar.label) || "";
        if (/4K|H265/.test(lab)) {
          try { global.localStorage.setItem("igc_safe", "1"); } catch (e) {}
          var t = triedRef.current;
          if (!t || t.key !== g.key) { t = triedRef.current = { key: g.key, ids: {} }; t.ids[st.curId] = 1; }
          for (var i = 0; i < g.variants.length; i++) if (/4K|H265/.test(g.variants[i].label)) t.ids[g.variants[i].id] = 1;
        }
        tryFallback("nopic");
      }

      R.useEffect(function () {
        if (curId === null) return;
        var started = new Date().getTime(), alive = true, iv = null, errSince = 0, okSince = 0;
        iv = setInterval(function () {
          if (!alive) return;
          var root = global.document.querySelector(".igcs-video");
          if (!root) return;
          var vd = root.querySelector("video");
          if (global.__igcNative && global.__igcNative.playing) { bootClear(); clearInterval(iv); later("banner", function () { setBanner(false); }, 5000); return; }
          var mcs = root.querySelectorAll(".message-container"), txt = "";
          for (var mi = 0; mi < mcs.length; mi++) txt += " " + String(mcs[mi].textContent || "");
          var nowT = new Date().getTime();
          if (vd && vd.readyState >= 2 && vd.currentTime > 0) {
            /* tem som mas nao tem imagem (ex.: 4K/H265 que o aparelho nao desenha): troca de qualidade */
            if (!okSince) okSince = nowT;
            var fr = -1;
            try { var vq = vd.getVideoPlaybackQuality && vd.getVideoPlaybackQuality(); if (vq) fr = vq.totalVideoFrames; } catch (e5) {}
            var noPic = vd.videoWidth === 0;
            if (!noPic) { bootClear(); clearInterval(iv); later("banner", function () { setBanner(false); }, 5000); return; }
            if (nowT - okSince > 5000) { clearInterval(iv); noPicture(); }
            return;
          }
          /* erro de formato (ex.: TV que nao decodifica 4K H.264): troca na hora, sem esperar */
          if (/Erro 4|not supported|n\u00e3o suportad/i.test(txt)) {
            var stF = ref.current;
            if (stF.curVar && stF.curVar.q === "4K" && !/H265/.test(stF.curVar.label)) { try { global.localStorage.setItem("igc_no4k", "1"); } catch (e6) {} }
            clearInterval(iv); tryFallback("format"); return;
          }
          if (/offline|falha|erro/i.test(txt)) { if (!errSince) errSince = nowT; } else { errSince = 0; }
          var stuck = errSince && (nowT - errSince > 8000);   /* erro que dura 8s, nao um solavanco */
          var slow = nowT - started > 25000;
          if (stuck || slow) { clearInterval(iv); tryFallback(); }
        }, 1500);
        return function () { alive = false; if (iv) clearInterval(iv); };
      }, [curId, nonce]);

      function openPanel(which) {
        var s = ref.current;
        var t = which || s.zapTab;
        if (t === "fav" && !s.favList.length) { say("Voc\u00ea ainda n\u00e3o tem favoritos. Abra a lista e segure OK (ou o bot\u00e3o amarelo) para favoritar."); t = "all"; }
        var list = t === "fav" ? s.favList : s.catAll;
        var at = Math.max(0, indexOfCur(list, s));
        setCatPick(false);
        setTab(t);
        setLetter("*");
        setSel(at);
        setZone("list");
        setPanel(true);
        setBanner(false);
      }

      function jumpToNumber(n) {
        var s = ref.current;
        var c = s.all[n - 1];
        if (!c) { say("Canal " + n + " n\u00e3o existe"); return; }
        playChannel(c, "all");
      }

      function moveLetter(dir) {
        var s = ref.current, i = LETTERS.indexOf(s.letter), n = LETTERS.length, k;
        for (k = 1; k <= n; k++) {
          var j = (i + dir * k + n * 2) % n;
          if (s.counts[LETTERS[j]] > 0) { setLetter(LETTERS[j]); setSel(0); return; }
        }
      }

      function chooseTab(t) {
        var s = ref.current;
        if (t === "fav" && !s.favList.length) { say("Voc\u00ea ainda n\u00e3o tem favoritos"); return; }
        setTab(t);
        setLetter("*");
        var list = t === "fav" ? s.favList : s.catAll, at = Math.max(0, indexOfCur(list, s));
        setSel(at);
      }

      /* guia de categorias: abre a lista de categorias no lugar dos canais */
      function openCats() {
        var s = ref.current, at = 0;
        for (var i = 0; i < s.catList.length; i++) if (s.catList[i].id === s.catNow) { at = i; break; }
        setTab("all"); setCatPick(true); setZone("list"); setSel(at);
      }
      function chooseCat(c) {
        if (!c) return;
        setCat(c.id); setCatPick(false); setTab("all"); setLetter("*"); setZone("list");
        var s = ref.current, list = [], i;
        if (!c.id) list = s.all; else for (i = 0; i < s.all.length; i++) if (s.all[i].cats[c.id]) list.push(s.all[i]);
        setSel(Math.max(0, indexOfCur(list, s)));
      }

      /* ---- teclado (receptor/controle remoto) ---- */
      R.useEffect(function () {
        function onKey(e) {
          var k = e.keyCode || e.which || 0, key = String(e.key || "");
          var s = ref.current, handled = true;
          var isBack = k === 27 || k === 10009 || k === 461 || k === 8 || key === "GoBack" || key === "XF86Back" || key === "BrowserBack" || key === "Back";
          var digit = (k >= 48 && k <= 57) ? k - 48 : ((k >= 96 && k <= 105) ? k - 96 : -1);

          if (digit >= 0) {
            var nb = (s.numBuf + digit).slice(0, 4);
            setNumBuf(nb);
            later("num", function () { var v = parseInt(ref.current.numBuf, 10); setNumBuf(""); if (v) jumpToNumber(v); }, 1800);
          } else if (isBack) {
            if (s.numBuf) { setNumBuf(s.numBuf.slice(0, -1)); }
            else if (s.panel && s.catPick) setCatPick(false);
            else if (s.panel) setPanel(false);
            else exitToHome();
          } else if (k === 427 || key === "ChannelUp" || (k === 33 && !s.panel)) {
            zap(+1);
          } else if (k === 428 || key === "ChannelDown" || (k === 34 && !s.panel)) {
            zap(-1);
          } else if (colorKey(k, key) === "red") { openPanel("fav"); }
          else if (colorKey(k, key) === "blue") { cycleQuality(); }
          else if (colorKey(k, key) === "green") { if (!s.panel) openPanel("all"); setTab("all"); setZone("letters"); }
          else if (colorKey(k, key) === "yellow") { toggleFav(s.panel ? s.viewList[s.sel] : s.cur); }
          else if (k === 457 || k === 458 || key === "Info") {
            /* INFO: abre o HUD; com o HUD aberto, cada INFO troca para a proxima qualidade do canal */
            if (s.banner && !s.panel && s.cur && s.cur.variants.length > 1) cycleQuality(); else showBanner();
          }
          else if (!s.panel) {
            if (s.status === "error" && k === 13) { setReloadKey(function (v) { return v + 1; }); }
            else if (k === 38) zap(+1);
            else if (k === 40) zap(-1);
            else if (k === 13) openPanel();
            else if (k === 37) openPanel("fav");
            else if (k === 39) openPanel("all");
            else handled = false;
          } else if (s.catPick) {
            var nc = s.catList.length;
            if (k === 38) { if (s.sel > 0) setSel(s.sel - 1); else { setCatPick(false); setZone("tabs"); } }
            else if (k === 40) setSel(clamp(s.sel + 1, 0, Math.max(0, nc - 1)));
            else if (k === 33 || k === 37) setSel(clamp(s.sel - ROWS, 0, Math.max(0, nc - 1)));
            else if (k === 34 || k === 39) setSel(clamp(s.sel + ROWS, 0, Math.max(0, nc - 1)));
            else if (k === 13) chooseCat(s.catList[s.sel]);
            else handled = false;
          } else {
            var n = s.viewList.length;
            if (s.zone === "list") {
              if (k === 38) { if (s.sel > 0) setSel(s.sel - 1); else setZone("tabs"); }
              else if (k === 40) { if (s.sel < n - 1) setSel(s.sel + 1); else if (s.tab === "all") setZone("letters"); }
              else if (k === 33) setSel(clamp(s.sel - ROWS, 0, Math.max(0, n - 1)));
              else if (k === 34) setSel(clamp(s.sel + ROWS, 0, Math.max(0, n - 1)));
              else if (k === 13) {
                /* OK curto = assistir; OK segurado (0,8 s) = favoritar (controle sem botoes coloridos) */
                if (!okHold.current) {
                  var item = s.viewList[s.sel], tabNow = s.tab;
                  okHold.current = { item: item, tab: tabNow, done: false };
                  okHold.current.t = setTimeout(function () {
                    var o = okHold.current; if (!o) return;
                    o.done = true; toggleFav(o.item);
                  }, 800);
                }
              }
              else if (k === 39) setSel(clamp(s.sel + ROWS, 0, Math.max(0, n - 1)));   /* direita: proxima pagina */
              else if (k === 37) setSel(clamp(s.sel - ROWS, 0, Math.max(0, n - 1)));   /* esquerda: pagina anterior */
              else handled = false;
            } else if (s.zone === "tabs") {
              if (s.qualFoc) {
                if (k === 37) setQualFoc(false);
                else if (k === 13) cycleQuality();
                else if (k === 40) { setQualFoc(false); setZone("list"); }
                else if (k === 38 || k === 39) { handled = true; }
                else handled = false;
              }
              else if (k === 37) chooseTab("all");
              else if (k === 39) { if (s.tab === "fav" || !s.favList.length) setQualFoc(true); else chooseTab("fav"); }
              else if (k === 13 && s.tab === "all") openCats();
              else if (k === 40 || k === 13) setZone("list");
              else if (k === 38) { handled = true; }
              else handled = false;
            } else {
              if (k === 37) moveLetter(-1);
              else if (k === 39) moveLetter(+1);
              else if (k === 38 || k === 13) setZone("list");
              else if (k === 40) { handled = true; }
              else handled = false;
            }
          }

          if (handled) {
            try { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); } catch (x) {}
          }
        }
        function onKeyUp(e) {
          var k = e.keyCode || e.which || 0;
          if (k !== 13 || !okHold.current) return;
          var o = okHold.current; okHold.current = null;
          clearTimeout(o.t);
          if (!o.done) playChannel(o.item, o.tab);
          try { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); } catch (x) {}
        }
        global.__IGC_KEYHOOK__ = onKey;
        global.__IGC_KEYUPHOOK__ = onKeyUp;
        return function () {
          if (global.__IGC_KEYHOOK__ === onKey) global.__IGC_KEYHOOK__ = null;
          if (global.__IGC_KEYUPHOOK__ === onKeyUp) global.__IGC_KEYUPHOOK__ = null;
        };
      }, []);

      /* ---- vídeo ---- */
      var urls = R.useMemo(function () {
        if (curId === null) return [];
        try { return env.buildUrls({ streamId: curId, extension: "ts", type: "live" }); } catch (e) { return []; }
      }, [curId]);

      var p2pOptions = R.useMemo(function () {
        return {
          trackers: appCtx.DEFAULT_WSS_TRACKERS,
          turnServers: appCtx.DEFAULT_STUN_SERVERS,
          swarmId: curId !== null ? "live-streamfire-spark:" + curId : undefined
        };
      }, [curId]);

      var useNative = nativeAvail();
      var video = (curId !== null && cur && useNative) ? h(NativeVideo, { key: "n" + curId + "-" + nonce, urls: urls, ext: ext })
        : (curId !== null && cur) ? h(env.VA, {
        key: "v" + curId + "-" + nonce,
        urls: urls,
        extension: ext,
        enableP2P: p2p,
        p2pOptions: p2pOptions,
        enableClick: false,
        isFullScreen: false,
        selectedChannel: cur,
        epgItems: []
      }) : null;

      /* ---- tela ---- */
      var kids = [];
      kids.push(h("div", { key: "vid", className: "igcs-video", onClick: function () { if (ref.current.panel) setPanel(false); else if (canTap) openPanel(); else showBanner(); } }, video));

      if (status === "loading") kids.push(h("div", { key: "m", className: "igcs-msg" }, "Carregando canais..."));
      else if (status === "error") kids.push(h("div", { key: "m", className: "igcs-msg" }, "N\u00e3o foi poss\u00edvel carregar os canais.", h("small", null, "Verifique a internet e aperte OK para tentar de novo.")));
      else if (status === "empty") kids.push(h("div", { key: "m", className: "igcs-msg" }, "Nenhum canal dispon\u00edvel."));

      if (banner && !panel && cur) {
        var now = new Date();
        var line = epg ? ("Agora: " + epg.now + (epg.next ? "   \u2022   Depois: " + epg.next : "")) : "";
        kids.push(h("div", { key: "b", className: "igcs-banner" },
          h("div", { className: "igcs-logo" }, cur.image ? h("img", { src: cur.image, alt: "", onError: function (e) { try { e.target.style.display = "none"; } catch (x) {} } }) : h("span", null, cur.title.charAt(0))),
          h("div", { className: "igcs-bmain" },
            h("div", { className: "igcs-bnum" }, "CANAL " + cur.pos + (zapTab === "fav" ? "  \u2022  FAVORITOS" : "")),
            h("div", { className: "igcs-bname" }, cur.title),
            line ? h("div", { className: "igcs-bepg" }, line) : null,
            cur.variants.length > 1 ? h("div", { className: "igcs-bq" }, (function () {
              var chips = [];
              for (var qi = 0; qi < cur.variants.length; qi++) {
                chips.push(h("span", { key: "q" + qi, className: "igcs-chip" + (String(cur.variants[qi].id) === String(curId) ? " on" : "") }, cur.variants[qi].label));
              }
              
              return chips;
            })()) : null,
            h("div", { className: "igcs-bhint" }, "\u25b2 pr\u00f3ximo   \u25bc anterior   OK lista   0-9 n\u00famero do canal"),
            colorLegend(h)
          ),
          h("div", { className: "igcs-bside" },
            h("div", { className: "igcs-clock" }, pad2(now.getHours()) + ":" + pad2(now.getMinutes())),
            favSet[cur.key] ? h("div", { className: "igcs-star" }, "\u2605 favorito") : null
          )
        ));
      }

      if (numBuf) kids.push(h("div", { key: "n", className: "igcs-num" }, numBuf));
      if (toast) kids.push(h("div", { key: "t", className: "igcs-toast" }, toast));

      if (panel && catPick) {
        var nC = catList.length, startC = clamp(sel - 4, 0, Math.max(0, nC - ROWS)), rowsC = [];
        for (var ic = startC; ic < Math.min(nC, startC + ROWS); ic++) {
          (function (c, idx) {
            rowsC.push(h("div", { key: "c" + idx, className: "igcs-row" + (idx === sel ? " sel" : ""), onClick: function () { chooseCat(c); } },
              h("div", { className: "igcs-rnum" }, c.id === catNow ? "\u25b6" : ""),
              h("div", { className: "igcs-rname" }, c.name),
              h("div", { className: "igcs-rq" }, String(c.n))
            ));
          })(catList[ic], ic);
        }
        kids.push(h("div", { key: "p", className: "igcs-panel" },
          h("div", { className: "igcs-tabs" }, h("div", { className: "igcs-tab on" }, "Categorias (" + (nC - 1) + ")")),
          h("div", { className: "igcs-list" }, rowsC),
          h("div", { className: "igcs-foot" },
            h("span", null, "OK escolher categoria   \u25c4 \u25ba p\u00e1gina   Voltar fechar"),
            h("span", null, (sel + 1) + " / " + nC)
          )
        ));
      } else if (panel) {
        var n = viewList.length;
        var start = clamp(sel - 4, 0, Math.max(0, n - ROWS));
        var rows = [];
        for (var i = start; i < Math.min(n, start + ROWS); i++) {
          (function (c, idx) {
            var on = idx === sel;
            rows.push(h("div", {
              key: "r" + (c.favId || c.id),
              className: "igcs-row" + (on ? " sel" : "") + (on && zone !== "list" ? " dim" : ""),
              onClick: function () { setSel(idx); playChannel(c, ref.current.tab); }
            },
              h("div", { className: "igcs-rnum" }, String(c.pos)),
              h("div", { className: "igcs-rlogo" }, c.image ? h("img", { src: c.image, alt: "", onError: function (e) { try { e.target.style.display = "none"; } catch (x) {} } }) : null),
              h("div", { className: "igcs-rname" }, c.title),
              c.variants.length > 1 ? h("div", { className: "igcs-rq" }, (function () { var o = []; for (var z = 0; z < c.variants.length && z < 3; z++) o.push(c.variants[z].label.replace(" H265", "\u00b9")); return o.join(" \u00b7 "); })()) : null,
              (cur && c.key === cur.key) ? h("div", { className: "igcs-rplay" }, "\u25b6") : null,
              h("div", {
                className: "igcs-rfav" + (favSet[c.key] ? "" : " off"),
                onClick: function (e) { try { e.stopPropagation(); } catch (x) {} toggleFav(c); }
              }, "\u2605")
            ));
          })(viewList[i], i);
        }

        var listBody = rows.length ? rows : [h("div", { key: "e", className: "igcs-empty" }, tab === "fav" ? "Nenhum favorito ainda." : "Nenhum canal com essa letra.")];

        kids.push(h("div", { key: "p", className: "igcs-panel" },
          h("div", { className: "igcs-tabs" },
            h("div", { className: "igcs-tab" + (tab === "all" ? " on" : "") + (zone === "tabs" && !qualFoc && tab === "all" ? " foc" : ""), onClick: function () { if (ref.current.tab === "all") openCats(); else chooseTab("all"); } }, catName + " (" + catAll.length + ") \u25be"),
            h("div", { className: "igcs-tab" + (tab === "fav" ? " on" : "") + (zone === "tabs" && !qualFoc && tab === "fav" ? " foc" : ""), onClick: function () { chooseTab("fav"); } }, "\u2605 Favoritos (" + favList.length + ")"),
            h("div", { className: "igcs-tab" + (zone === "tabs" && qualFoc ? " foc" : ""), onClick: function () { cycleQuality(); } }, "Qualidade: " + (curVar ? curVar.label : "Auto"))
          ),
          h("div", { className: "igcs-list" }, listBody),
          h("div", { className: "igcs-foot" },
            h("span", null, zone === "tabs" && !qualFoc && tab === "all" ? "OK: escolher categoria" : "OK assistir   segure OK favoritar   \u25c4 \u25ba p\u00e1gina   Voltar fechar"),
            h("span", null, n ? ((sel + 1) + " / " + n) : "")
          ),
          colorLegend(h)
        ));

        if (tab === "all") {
          var lets = [];
          for (var q = 0; q < LETTERS.length; q++) {
            (function (L) {
              var cnt = counts[L] || 0;
              lets.push(h("div", {
                key: "l" + L,
                className: "igcs-let" + (L === "*" ? " wide" : "") + (cnt ? "" : " none") + (letter === L ? " on" : "") + (zone === "letters" && letter === L ? " foc" : ""),
                onClick: function () { if (cnt) { setLetter(L); setSel(0); setZone("list"); } }
              }, L === "*" ? "Todos" : L));
            })(LETTERS[q]);
          }
          kids.push(h("div", { key: "lt", className: "igcs-letters" }, lets));
        }
      }

      if (canTap) {
        if (banner || panel) {
          kids.push(h("div", { key: "bk", className: "igcs-tbtn igcs-tback", onClick: function () { if (ref.current.panel) setPanel(false); else exitToHome(); } }, "\u25c4 Voltar"));
        }
        if (!panel) {
          kids.push(h("div", { key: "up", className: "igcs-tbtn igcs-tup", onClick: function () { zap(+1); } }, "\u25b2 Canal +"));
          kids.push(h("div", { key: "dn", className: "igcs-tbtn igcs-tdn", onClick: function () { zap(-1); } }, "\u25bc Canal \u2212"));
          kids.push(h("div", { key: "ls", className: "igcs-tbtn igcs-tlist", onClick: function () { openPanel(); } }, "\u2630 Lista"));
          if (cur && cur.variants.length > 1) kids.push(h("div", { key: "qt", className: "igcs-tbtn igcs-tq", onClick: function () { cycleQuality(); } }, "\u2699 Qualidade"));
        }
      }

      return h("div", { className: "igcs-root" }, kids);
    };
  };
})(window);

/* Tela de carregamento do player web (P2P): fundo escuro, logo IGC Media e barrinha animada.
   Tambem tira o "play" cinza gigante que o WebView do Android mostra no video sem imagem. */
(function (global) {
  try {
    var doc = global.document; if (!doc) return;
    var BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    var LOGO = "assets/logo-B2i-VKI5.png";
    var css = doc.createElement("style");
    css.textContent =
      ".igc-vload{position:absolute;background:#0d0d10;display:none;pointer-events:none;overflow:hidden}" +
      ".igc-vload.on{display:block}" +
      ".igc-vload img{position:absolute;left:50%;top:40%;width:34%;max-width:520px;-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%)}" +
      ".igc-vload .igc-vbar{position:absolute;left:50%;top:64%;width:22%;height:6px;margin-left:-11%;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden}" +
      ".igc-vload .igc-vbar i{position:absolute;top:0;left:-40%;width:40%;height:100%;border-radius:3px;background:#d0101c;-webkit-animation:igcvb 1.2s ease-in-out infinite;animation:igcvb 1.2s ease-in-out infinite}" +
      ".igc-vload .igc-vtx{position:absolute;left:0;right:0;top:69%;text-align:center;color:#bbb;font:600 18px sans-serif}" +
      "@-webkit-keyframes igcvb{0%{left:-40%}100%{left:100%}}@keyframes igcvb{0%{left:-40%}100%{left:100%}}";
    (doc.head || doc.documentElement).appendChild(css);

    function big(v) {
      var w = global.innerWidth || doc.documentElement.clientWidth, h = global.innerHeight || doc.documentElement.clientHeight;
      return v.offsetWidth >= w * 0.6 && v.offsetHeight >= h * 0.5;
    }
    function cover(v) {
      var o = v.__igcLoad;
      if (!o) {
        o = doc.createElement("div"); o.className = "igc-vload";
        o.innerHTML = '<img src="' + LOGO + '" alt=""><div class="igc-vbar"><i></i></div><div class="igc-vtx">Carregando canal...</div>';
        v.__igcLoad = o;
      }
      if (o.parentNode !== v.parentNode || o.previousSibling !== v) { try { v.parentNode.insertBefore(o, v.nextSibling); } catch (e) { return null; } }
      o.style.left = v.offsetLeft + "px"; o.style.top = v.offsetTop + "px";
      o.style.width = v.offsetWidth + "px"; o.style.height = v.offsetHeight + "px";
      var z = (global.getComputedStyle && global.getComputedStyle(v).zIndex) || "auto";
      o.style.zIndex = z === "auto" ? "" : z;
      return o;
    }
    function show(v) { if (!v.parentNode || !big(v)) return; var o = cover(v); if (o) o.className = "igc-vload on"; v.__igcShown = 1; }
    function hide(v) { var o = v.__igcLoad; if (o) o.className = "igc-vload"; v.__igcShown = 0; }
    function hook(v) {
      if (v.__igcHooked) return; v.__igcHooked = 1;
      try { if (!v.getAttribute("poster")) v.setAttribute("poster", BLANK); } catch (e) {}
      var on = function () { show(v); }, off = function () { hide(v); };
      v.addEventListener("loadstart", on); v.addEventListener("emptied", on);
      v.addEventListener("playing", off); v.addEventListener("error", off);
      v.addEventListener("timeupdate", function () { if (v.__igcShown && v.currentTime > 0 && !v.paused && v.readyState >= 3) hide(v); });
      if (v.readyState < 2 && (v.currentSrc || v.src)) show(v);
    }
    function scan() {
      var vs = doc.getElementsByTagName("video"), i;
      for (i = 0; i < vs.length; i++) {
        hook(vs[i]);
        if (vs[i].__igcShown) { if (!vs[i].parentNode || !big(vs[i])) hide(vs[i]); else cover(vs[i]); }
      }
    }
    global.setInterval(scan, 400);
  } catch (e) {}
})(typeof window !== "undefined" ? window : this);

/* IGC: player nativo (ExoPlayer) em tela cheia para filmes, series, ao vivo do modo normal e eventos.
   So age no app Android com ExoPlayer (window.IGCNative.playFull). Nos outros aparelhos nao faz nada. */
(function (global) {
  "use strict";
  function getEnv() { try { return global.__IGC_ENV_F__ ? global.__IGC_ENV_F__() : null; } catch (e) { return null; } }
  function urlOf(s) { return typeof s === "string" ? s : (s && (s.src || s.url || s.file)) || ""; }
  function isSeriesRoute() { try { return /playerSerie/i.test(global.location.pathname + global.location.hash); } catch (e) { return false; } }

  var VodC = null, LiveC = null, ENV = null;

  /* Extensao que funcionou para cada filme (o "Continuar assistindo" nao guarda a extensao e abria .mp4 errado) */
  function extMap() { try { return JSON.parse(global.localStorage.getItem("igc_vod_ext") || "{}"); } catch (e) { return {}; } }
  function saveExt(id, url) {
    try {
      var m = /\/movie\/[^?]*\.([a-z0-9]{2,4})(\?|$)/i.exec(url || ""), mm = extMap();
      if (!id || !m) return;
      mm[String(id)] = m[1].toLowerCase();
      global.localStorage.setItem("igc_vod_ext", JSON.stringify(mm));
    } catch (e) {}
  }
  /* para cada endereco de filme, tenta tambem as outras extensoes comuns (a que funcionou antes vem primeiro) */
  function expandVod(urls, id) {
    var known = extMap()[String(id || "")], exts = ["mp4", "mkv", "avi", "m4v", "ts"], out = [], seen = {}, i, j;
    function add(u) { if (u && !seen[u]) { seen[u] = 1; out.push(u); } }
    for (i = 0; i < urls.length; i++) {
      var m = /^(.*\/movie\/[^?]*?)\.([a-z0-9]{2,4})(\?.*)?$/i.exec(urls[i]);
      if (!m) { add(urls[i]); continue; }
      if (known) add(m[1] + "." + known + (m[3] || ""));
      add(urls[i]);
    }
    for (i = 0; i < urls.length; i++) {
      var m2 = /^(.*\/movie\/[^?]*?)\.([a-z0-9]{2,4})(\?.*)?$/i.exec(urls[i]);
      if (!m2) continue;
      for (j = 0; j < exts.length; j++) add(m2[1] + "." + exts[j] + (m2[3] || ""));
    }
    return out;
  }

  function box(h, text) {
    return h("div", { style: { position: "fixed", left: 0, top: 0, right: 0, bottom: 0, background: "#000", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "3.2vh", zIndex: 5, textAlign: "center", padding: "0 6vw" } }, text);
  }

  function build() {
    var E = getEnv(); if (!E) return false;
    ENV = E;
    var R = E.R, h = R.createElement;

    /* filmes e series: abre o ExoPlayer em tela cheia com os controles dele (play/pausa/avancar) */
    VodC = function (p) {
      var api = E.favHook() || {};
      var nav = E.nav ? E.nav() : null;
      var st = R.useState("Abrindo player..."), msg = st[0], setMsg = st[1];
      var started = R.useRef("");
      var pRef = R.useRef(p); pRef.current = p;
      var nxS = R.useState(null), nx = nxS[0], setNx = nxS[1];
      var nxFoc = R.useState(0), foc = nxFoc[0], setFoc = nxFoc[1];
      /* proximo episodio pela lista da serie (mesma ordem do player do app: temporadas em ordem, episodios na ordem da lista) */
      function nextEp() {
        var op = null; try { op = pRef.current.overlayProps ? pRef.current.overlayProps(null, {}) : null; } catch (e) {}
        if (!op || !op.episodes || op.currentEpisodeId == null) return null;
        var eps = op.episodes, flat = [], keys = [], k, j;
        if (Object.prototype.toString.call(eps) === "[object Array]") { for (j = 0; j < eps.length; j++) flat.push({ s: eps[j] && eps[j].season, e: eps[j] }); }
        else {
          for (k in eps) if (Object.prototype.hasOwnProperty.call(eps, k)) keys.push(k);
          keys.sort(function (a, b) { return Number(a) - Number(b); });
          for (j = 0; j < keys.length; j++) { var arr = eps[keys[j]] || [], q; for (q = 0; q < arr.length; q++) flat.push({ s: keys[j], e: arr[q] }); }
        }
        for (j = 0; j < flat.length; j++) if (flat[j].e && String(flat[j].e.id) === String(op.currentEpisodeId)) {
          var n = flat[j + 1]; if (!n || !n.e) return null;
          return { season: n.e.season != null ? n.e.season : n.s, id: n.e.id, num: n.e.episode_num != null ? n.e.episode_num : (n.e.episode_number != null ? n.e.episode_number : ""), title: String(n.e.title || n.e.name || ""), sel: op.onSelectEpisode };
        }
        return null;
      }
      var urls = [], i;
      for (i = 0; i < (p.sources || []).length; i++) { var u0 = urlOf(p.sources[i]); if (u0) urls.push(u0); }
      var srcKey = urls.join(",");
      R.useEffect(function () {
        /* a lista de enderecos chega um instante depois: espera ela e abre uma vez so */
        if (!urls.length || started.current === srcKey) return;
        started.current = srcKey;
        setNx(null);
        var alive = true, d = p.details || {}, id = d.id || d.stream_id || d.episodeId;
        /* episodio de serie: o app nao muda o endereco da pagina, entao reconhece pelos dados/endereco do video */
        var series = isSeriesRoute() || !!d.serie || /\/series(hls)?\//i.test(urls[0] || "");
        var sId = d.serie && d.serie.id, sSeason = d.seasonNumber, sEp = d.episode_number != null ? d.episode_number : (d.episode_num != null ? d.episode_num : (d.number != null ? d.number : d.num));
        var sOk = series && sId != null && sSeason != null && sEp != null;
        if (!series) urls = expandVod(urls, id);
        function back() { try { if (nav) nav(-1); else global.history.back(); } catch (e) { try { global.history.back(); } catch (e2) {} } }
        global.__igcFullEvent = function (state, info) {
          if (!alive) return;
          var parts = String(info || "0|0").split("|"), pos = parseInt(parts[0], 10) || 0, dur = parseInt(parts[1], 10) || 0;
          if (!series && id && pos > 5 && parts[2]) saveExt(id, parts[2]);
          if (!series && id && api.setVodProgress) {
            try {
              if (state === "ended" || (dur > 0 && pos >= Math.floor(dur * 0.95))) { if (api.removeVodProgress) api.removeVodProgress(id); }
              else if (pos > 15) api.setVodProgress({ id: id, title: d.title || d.name || "", image: d.backdrop || d.cover || d.logo || "", totalDurationSec: dur, lastPositionSec: pos, hls: /m3u8|hls/i.test(urls[0] || "") });
            } catch (e) {}
          }
          if (sOk) {
            try {
              var sv = d.serie || {}, img = sv.backdrop || sv.cover || sv.logo || "";
              var done = state === "ended" || (dur > 0 && pos >= Math.max(Math.floor(dur * 0.95), dur - 60));
              if (done) { if (api.removeSeriesEpisodeProgress) api.removeSeriesEpisodeProgress(sId, sSeason, sEp); }
              else if (pos > 15) {
                if (api.setSeriesState) api.setSeriesState({ id: sId, title: sv.title || "", image: img, currentSeason: sSeason, currentEpisode: sEp });
                if (api.setSeriesEpisodeProgress) api.setSeriesEpisodeProgress({ seriesId: sId, season: sSeason, episode: sEp, totalDurationSec: dur, lastPositionSec: pos, hls: /m3u8|hls/i.test(urls[0] || "") });
              }
            } catch (e) {}
          }
          if (state === "error") { setMsg("N\u00e3o foi poss\u00edvel abrir este v\u00eddeo"); global.setTimeout(back, 2500); return; }
          if (state === "ended" && series) {
            var ne = nextEp();
            if (ne && ne.sel) { setFoc(0); setNx({ ep: ne, left: 10 }); return; }
            if (p.onEnd) { try { p.onEnd(); return; } catch (e3) {} }
          }
          back();
        };
        var startP = (!series && id && api.getVodProgress) ? api.getVodProgress(id) : ((sOk && api.getSeriesEpisodeProgress) ? api.getSeriesEpisodeProgress(sId, sSeason, sEp) : null);
        Promise.resolve(startP).then(function (pr) {
          if (!alive) return;
          var pos = Number(pr && pr.lastPositionSec) || 0, tot = Number(pr && pr.totalDurationSec) || 0;
          if (pos < 15 || (tot > 0 && pos >= Math.max(tot * 0.95, tot - 60))) pos = 0;
          try { global.IGCNative.playFull(JSON.stringify(urls), String(d.title || d.name || ""), String(pos * 1000), "0"); }
          catch (e) { setMsg("Player nativo indispon\u00edvel"); }
        }, function () {
          try { global.IGCNative.playFull(JSON.stringify(urls), String(d.title || d.name || ""), "0", "0"); } catch (e) {}
        });
        return function () { alive = false; };
      }, [srcKey]);
      R.useEffect(function () { return function () { global.__igcFullEvent = null; try { global.IGCNative.stopFull(); } catch (e) {} }; }, []);
      /* contagem do proximo episodio: 10 s e abre sozinho; OK = escolhido, VOLTAR = cancela */
      function goNext() {
        var cur = nx; if (!cur) return;
        setNx(null); setMsg("Abrindo pr\u00f3ximo epis\u00f3dio...");
        try { cur.ep.sel({ season: cur.ep.season, id: cur.ep.id }); } catch (e) { try { global.history.back(); } catch (e2) {} }
      }
      function cancelNext() { setNx(null); try { var nv = E.nav ? E.nav() : null; if (nv) nv(-1); else global.history.back(); } catch (e) { try { global.history.back(); } catch (e2) {} } }
      var goRef = R.useRef(null), cancelRef = R.useRef(null), focRef = R.useRef(0);
      goRef.current = goNext; cancelRef.current = cancelNext; focRef.current = foc;
      R.useEffect(function () {
        if (!nx) return;
        var t = global.setTimeout(function () { if (nx.left <= 1) goRef.current(); else setNx({ ep: nx.ep, left: nx.left - 1 }); }, 1000);
        return function () { global.clearTimeout(t); };
      }, [nx]);
      var on = !!nx;
      R.useEffect(function () {
        if (!on) return;
        function kd(ev) {
          var c = ev.keyCode || ev.which, k = ev.key || "";
          var isBack = c === 8 || c === 27 || c === 461 || c === 10009 || k === "Escape" || k === "Backspace" || k === "GoBack" || k === "BrowserBack";
          var isOk = c === 13 || c === 23 || k === "Enter";
          var isLR = c === 37 || c === 39 || c === 38 || c === 40;
          if (!isBack && !isOk && !isLR) return;
          try { ev.preventDefault(); ev.stopPropagation(); if (ev.stopImmediatePropagation) ev.stopImmediatePropagation(); } catch (e) {}
          if (ev.type !== "keydown") return;
          if (isBack) cancelRef.current();
          else if (isOk) { if (focRef.current === 0) goRef.current(); else cancelRef.current(); }
          else setFoc(focRef.current === 0 ? 1 : 0);
        }
        global.addEventListener("keydown", kd, true); global.addEventListener("keyup", kd, true);
        return function () { global.removeEventListener("keydown", kd, true); global.removeEventListener("keyup", kd, true); };
      }, [on]);
      if (nx) {
        var dd = p.details || {}, sv2 = dd.serie || {}, bg = sv2.backdrop || sv2.cover || "", lg = sv2.logo || "";
        var btn = function (i, label, fn) {
          return h("div", { key: i, onClick: fn, style: { display: "inline-block", margin: "0 1.2vw", padding: "1.4vh 2.6vw", borderRadius: "1vh", fontSize: "2.8vh", fontWeight: 700, cursor: "pointer",
            background: foc === i ? "#d0101c" : "rgba(255,255,255,.12)", color: "#fff", border: foc === i ? "0.3vh solid #fff" : "0.3vh solid transparent" } }, label);
        };
        return h("div", { style: { position: "fixed", left: 0, top: 0, right: 0, bottom: 0, zIndex: 6, background: "#0d0d10", color: "#fff", textAlign: "center", overflow: "hidden" } },
          bg ? h("div", { style: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, backgroundImage: "url(" + bg + ")", backgroundSize: "cover", backgroundPosition: "center", opacity: 0.25 } }) : null,
          h("div", { style: { position: "absolute", left: 0, right: 0, top: "50%", WebkitTransform: "translateY(-50%)", transform: "translateY(-50%)" } },
            lg ? h("img", { src: lg, alt: "", style: { maxHeight: "16vh", maxWidth: "40vw", marginBottom: "3vh" } }) : null,
            h("div", { style: { fontSize: "2.6vh", color: "#d6404b", fontWeight: 700, letterSpacing: "0.2vh" } }, "PR\u00d3XIMO EPIS\u00d3DIO"),
            h("div", { style: { fontSize: "4.4vh", fontWeight: 800, margin: "1.2vh 6vw" } }, "T" + nx.ep.season + " \u2022 Epis\u00f3dio " + nx.ep.num + (nx.ep.title && !/^epis/i.test(nx.ep.title) ? " - " + nx.ep.title : "")),
            h("div", { style: { fontSize: "2.8vh", color: "#bbb", marginBottom: "4vh" } }, "Come\u00e7a em " + nx.left + " s"),
            h("div", null, btn(0, "\u25b6  Assistir agora", goNext), btn(1, "Cancelar", cancelNext))));
      }
      return box(h, msg);
    };

    /* ao vivo do modo normal e eventos: escolher o canal ja abre em tela cheia nativa; VOLTAR volta para a lista */
    LiveC = function (p) {
      var ch = p.selectedChannel || null;
      var chId = ch && (ch.stream_id || ch.id || ch.name);
      var ref = R.useRef(null);
      var list = [], i, ext = p.extension ? "." + p.extension : "";
      for (i = 0; i < (p.urls || []).length; i++) { var u = urlOf(p.urls[i]); if (u) list.push(/\.(ts|m3u8)(\?|$)/i.test(u) || !ext ? u : u + ext); }
      var key = String(chId || "") + "|" + list.join(",");
      R.useEffect(function () {
        if (!chId || !list.length) return;
        var alive = true, tm = 0;
        if (p.isFullScreen) {
          /* 2o OK no mesmo canal: tela cheia (continua o mesmo video da janelinha) */
          global.__igcFullEvent = function () {
            if (!alive) return;
            try { if (p.onExitFullscreen) p.onExitFullscreen(); } catch (e) {}
          };
          try { global.IGCNative.playFull(JSON.stringify(list), String((ch && (ch.name || ch.title || ch.stream_name || ch.label)) || (function(){try{var f=global.document.querySelector(".channel-row.selected");return f?String(f.textContent||"").replace(/\s+/g," ").trim():""}catch(e){return ""}})()), "0", "1"); } catch (e) {}
          /* faixa do canal na tela cheia (igual a do Modo Simplificado): numero, programa agora e depois */
          try {
            var envE = getEnv(), sid = ch && (ch.stream_id || ch.id), num = ch && (ch.num || ch.number || "");
            var icon = ch && (ch.stream_icon || ch.logo || ch.image || ch.icon || "");
            var sendInfo = function (epgLine, ex) {
              ex = ex || {};
              try {
                if (global.IGCNative.setLiveInfo) global.IGCNative.setLiveInfo(JSON.stringify({
                  num: String(num || ""), epg: epgLine || "", icon: String(icon || ""),
                  now: ex.now || "", next: ex.next || "", start: ex.start || 0, end: ex.end || 0
                }));
              } catch (e) {}
            };
            sendInfo("");
            if (envE && envE.epgFetch && sid != null) {
              var dl = function (m) { try { if (global.__igcDbgLog) global.__igcDbgLog(["HUD_EPG", m]); } catch (e) {} };
              dl({ pedido: String(sid) });
              envE.epgFetch(sid).then(function (res) {
                if (!res) { dl({ resposta: "vazia" }); return; }
                var rows = [], src = Array.isArray(res.epg_listings) ? res.epg_listings : [], k2;
                for (k2 = 0; k2 < src.length; k2++) { var mm = envE.epgMap(src[k2]); if (mm) rows.push(mm); }
                /* horarios pelos timestamps (segundos): o WebView antigo nao entende "2026-12-24 11:00:00" */
                var tms = function (r, ts, str) { var v = Number(r[ts]); if (v > 0) return v * 1000; var d = new Date(String(r[str] || "").replace(" ", "T")).getTime(); return d > 0 ? d : 0; };
                for (k2 = 0; k2 < rows.length; k2++) { rows[k2]._s = tms(rows[k2], "start_timestamp", "start"); rows[k2]._e = tms(rows[k2], "stop_timestamp", "end"); }
                rows.sort(function (a, b) { return a._s - b._s; });
                var nowT = new Date().getTime(), ix = -1;
                for (k2 = 0; k2 < rows.length; k2++) if (rows[k2]._s <= nowT && nowT < rows[k2]._e) { ix = k2; break; }
                if (ix < 0) for (k2 = 0; k2 < rows.length; k2++) if (rows[k2].now_playing === 1) { ix = k2; break; }
                if (ix < 0) for (k2 = 0; k2 < rows.length; k2++) if (nowT < rows[k2]._e) { ix = k2; break; }
                try { if (global.__igcDbgLog) global.__igcDbgLog(["HUD_EPG", { linhas: rows.length, atual: ix >= 0 ? rows[ix].title : "-" }]); } catch (e) {}
                if (ix >= 0) sendInfo("Agora: " + rows[ix].title + (rows[ix + 1] ? "   \u2022   Depois: " + rows[ix + 1].title : ""), {
                  now: rows[ix].title, next: rows[ix + 1] ? rows[ix + 1].title : "",
                  start: rows[ix]._s || 0, end: rows[ix]._e || 0
                });
              }).catch(function (er) { dl({ erro: String((er && er.message) || er) }); });
            }
          } catch (e) {}
          return function () { alive = false; global.__igcFullEvent = null; };
        }
        /* 1o OK: toca na janelinha da direita */
        var hls = /\.m3u8(\?|$)/i.test(list[0]) ? "m3u8" : "ts";
        function place() {
          tm = 0;
          if (!alive) return;
          var el = ref.current; if (!el || !el.getBoundingClientRect) return;
          var r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4) { tm = global.setTimeout(place, 200); return; }
          try { global.IGCNative.playRect(JSON.stringify(list), hls, String(r.left), String(r.top), String(r.width), String(r.height), String(global.innerWidth || global.document.documentElement.clientWidth)); } catch (e) {}
        }
        tm = global.setTimeout(place, 60);
        function onRes() { if (!tm) tm = global.setTimeout(place, 150); }
        global.addEventListener("resize", onRes);
        return function () { alive = false; if (tm) global.clearTimeout(tm); global.removeEventListener("resize", onRes); };
      }, [key, p.isFullScreen]);
      R.useEffect(function () { return function () { try { global.IGCNative.stopFull(); } catch (e) {} try { global.IGCNative.stop(); } catch (e) {} }; }, []);
      return h("div", { ref: ref, style: { width: "100%", height: "100%", minHeight: "20vh", background: "#000", color: "#bbb", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "2.2vh", textAlign: "center" } },
        chId ? "Carregando..." : "Escolha um canal");
    };
    return true;
  }

  /* avisa o app nativo quando um campo de texto tem foco (ai as setas movem o cursor em vez de navegar) */
  try {
    if (global.IGCNative && global.IGCNative.typing) {
      var isTxt = function (el) { var t = el && el.tagName; return t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || !!(el && el.isContentEditable); };
      global.document.addEventListener("focusin", function (e) { try { global.IGCNative.typing(isTxt(e.target)); } catch (x) {} }, true);
      global.document.addEventListener("focusout", function () { global.setTimeout(function () { try { global.IGCNative.typing(isTxt(global.document.activeElement)); } catch (x) {} }, 0); }, true);
    }
  } catch (e) {}

  /* Configuracoes > Player dos canais: "exo" (padrao) ou "web" (player do app). Filmes/series seguem no ExoPlayer. */
  global.__igcLiveExo = function () { try { return global.localStorage.getItem("igc_live_player") !== "web"; } catch (e) { return true; } };

  global.__igcVodNative = function (props) {
    if (!VodC && !build()) return null;
    return ENV.R.createElement(VodC, props);
  };
  global.__igcLiveNative = function (props) {
    if (!LiveC && !build()) return null;
    return ENV.R.createElement(LiveC, props);
  };
})(window);
