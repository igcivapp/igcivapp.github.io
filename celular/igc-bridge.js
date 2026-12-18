(function (global) {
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
        xhr.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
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

  function wrapStreamUrls(urls, streamType) {
    if (!Array.isArray(urls)) return urls;
    var cfg = getConfig();
    if (cfg.ENABLE_STREAM_PROXY === false || !isHttpsPage() || cfg.DIRECT_HTTP_STREAMS === true || /[?&]directstream=1/.test(String((global.location && global.location.search) || ""))) {
      return urls;
    }
    var panelUrl = getPanelUrl();
    if (!panelUrl) return urls;
    var needsSuffixParam = streamType === "live" || streamType === "moviehls" || streamType === "serieshls";
    // Só passa pelo proxy o que for http:// (mixed content). Servidores https com CORS tocam direto,
    // sem gastar a banda da hospedagem. Para forçar o proxy também em https: WRAP_HTTPS_STREAMS: true no igc-config.js.
    var wrapHttps = cfg.WRAP_HTTPS_STREAMS === true;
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

  function fetchXtreamRaw(targetUrl, directFetchFn) {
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
      return directWithTimeout(url, 7000).then(function (res) {
        if (res && res.ok) return res;
        setLastXtreamError("Direto HTTP " + (res && res.status));
        return fetchXtreamViaFallbacks(url, directFetchFn);
      }, function (err) {
        setLastXtreamError("Direto erro: " + ((err && err.message) || "falha") + " (tentando proxy)");
        return fetchXtreamViaFallbacks(url, directFetchFn);
      });
    }
    return fetchXtreamViaFallbacks(url, directFetchFn);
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
      .then(function (res) { return res.data || {}; });
  }

  function authenticateByMac(defaultValidateFn) {
    var mac = getMac();
    return callPanel("auth").then(function (resp) {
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
      return { success: true, data: cat };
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

      var liveCats = readCachedCategories("live");
      var jogosCat = null;
      for (var lc = 0; lc < liveCats.length; lc++) {
        if (liveCats[lc] && /jogos\s*de\s*hoje|eventos|futebol/i.test(String(liveCats[lc].category_name || ""))) {
          jogosCat = liveCats[lc];
          break;
        }
      }

      var eventsPromise = jogosCat
        ? fetchXtreamAction(authData, "get_live_streams", "category_id=" + encodeURIComponent(jogosCat.category_id))
        : Promise.resolve([]);

      return eventsPromise.then(function (evChs) {
        var events = [];
        if (Array.isArray(evChs)) {
          for (var ei = 0; ei < evChs.length; ei++) {
            var ch = evChs[ei];
            if (!ch || !ch.stream_id) continue;
            events.push({
              id: ch.stream_id,
              id_event: ch.stream_id,
              name: ch.name || ""
            });
          }
        }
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
          return Promise.resolve({ success: true, data: { leagues: {}, events: [] } });
        }
        return origFetchEventsLive(opts);
      },
      fetchEventsAll: function (opts) {
        if (isXtreamPanel) {
          return Promise.resolve({ success: true, data: { leagues: {}, events: [] } });
        }
        return origFetchEventsAll(opts);
      }
    };
  }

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
    pickRetryUrl: pickRetryUrl,
    markDnsGood: markDnsGood,
    getLastXtreamError: function () { return lastXtreamError; },
    wrapApi: wrapApi
  };

  // Inicializa MAC logo no carregamento para manter identity sincronizado
  getMac();
})(typeof window !== "undefined" ? window : this);
