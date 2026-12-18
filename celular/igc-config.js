/**
 * Configuração de conexão com o painel IGCIB.
 * Altere PANEL_URL para o endereço completo onde a pasta "igcib" está hospedada.
 * Exemplo: "https://painel.seudominio.com/igcib"
 *
 * Dica: também é possível testar rapidamente passando ?panel=https://... na URL.
 */
window.__IGC_CONFIG__ = {
  PANEL_URL: "https://apps.intensiofit.link/painel",
  AUTO_LOGIN_BY_MAC: true,
  POLL_INTERVAL_MS: 5000,
  REQUEST_TIMEOUT_MS: 10000,
  // Modo direto: chama o servidor Xtream do IP do cliente (como o Blik). Cai no proxy se falhar.
  // Batimento para a aba "Clientes Online" (ms). 300000 = 5 min (~0,3 KB por aviso). 0 = desligado.
  HEARTBEAT_MS: 300000,
  PREFER_DIRECT: true,
  // true = toca streams http direto (use se a TV/WebView permitir conteudo misto ou o MSX estiver em http://)
  DIRECT_HTTP_STREAMS: false
};

