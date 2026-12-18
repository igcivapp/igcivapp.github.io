/**
 * Configuracao de conexao com o painel (TV).
 * A TV so usa o servidor P2P padrao. Login e feito pelo MAC mostrado na tela.
 * Para testar outro painel: abra a pagina com ?panel=https://...
 */
window.__IGC_CONFIG__ = {
  PANEL_URL: "https://apps.intensiofit.link/painel",
  AUTO_LOGIN_BY_MAC: true,
  POLL_INTERVAL_MS: 5000,
  REQUEST_TIMEOUT_MS: 10000,
  // Aviso de "online" para o painel (ms). 300000 = 5 min. 0 = desligado.
  HEARTBEAT_MS: 300000,
  // TV nao usa Xtream: sem proxy de stream.
  ENABLE_STREAM_PROXY: false
};
