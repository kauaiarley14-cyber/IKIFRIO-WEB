const $ = (id) => document.getElementById(id);
const transcript = $("transcript");
let recognition = null;
let listening = false;
let paused = false;
let shouldContinue = false;
let restartTimer = null;
let finalText = "";

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function setStatus(message, active=false) {
  $("status").textContent = message;
  $("status").classList.toggle("on", active);
}
function appendText(value) {
  const clean = (value || "").trim();
  if (!clean) return;
  const current = transcript.value.trim();
  transcript.value = current ? current + " " + clean : clean;
  transcript.scrollTop = transcript.scrollHeight;
}
function makeRecognition() {
  if (!SpeechRecognition) {
    setStatus("Este navegador não oferece reconhecimento de voz. Abra pelo Google Chrome atualizado.");
    $("mic").disabled = true;
    return null;
  }
  const r = new SpeechRecognition();
  r.lang = "pt-BR";
  r.continuous = true;
  r.interimResults = false;
  r.maxAlternatives = 1;
  r.onstart = () => {
    listening = true;
    paused = false;
    $("mic").classList.add("listening");
    $("micText").textContent = "ESTOU OUVINDO — TOQUE PARA PARAR";
    $("pause").disabled = false;
    $("pause").textContent = "Pausar";
    setStatus("Ouvindo sua fala…", true);
  };
  r.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (event.results[i].isFinal) appendText(event.results[i][0].transcript);
    }
  };
  r.onerror = (event) => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      shouldContinue = false;
      setStatus("Permita o uso do microfone nas configurações do navegador.");
    } else if (event.error === "network") {
      setStatus("Conexão instável. O texto reconhecido foi mantido; tentando continuar…", true);
    } else if (event.error !== "no-speech" && event.error !== "aborted") {
      setStatus("A escuta foi interrompida. Toque no microfone para continuar.");
    }
  };
  r.onend = () => {
    listening = false;
    if (shouldContinue && !paused) {
      clearTimeout(restartTimer);
      restartTimer = setTimeout(() => {
        try { r.start(); } catch (_) {}
      }, 350);
    } else {
      $("mic").classList.remove("listening");
      $("micText").textContent = "COMEÇAR A FALAR";
      $("pause").disabled = true;
      if (!paused) setStatus("Escuta encerrada. O texto continua salvo nesta página.");
    }
  };
  return r;
}
function startListening() {
  if (!SpeechRecognition) {
    setStatus("Use o Google Chrome atualizado e permita o microfone.");
    return;
  }
  if (!recognition) recognition = makeRecognition();
  if (!recognition) return;
  shouldContinue = true;
  paused = false;
  try { recognition.start(); }
  catch (_) { setStatus("Aguarde um instante e toque novamente para iniciar."); }
}
function stopListening() {
  shouldContinue = false;
  paused = false;
  clearTimeout(restartTimer);
  if (recognition && listening) recognition.stop();
  listening = false;
  $("mic").classList.remove("listening");
  $("micText").textContent = "COMEÇAR A FALAR";
  $("pause").disabled = true;
  setStatus("Gravação finalizada. Tudo que foi reconhecido continua no texto.");
}
$("mic").addEventListener("click", () => {
  if (listening || shouldContinue) stopListening();
  else startListening();
});
$("pause").addEventListener("click", () => {
  if (!shouldContinue) return;
  if (!paused) {
    paused = true;
    shouldContinue = false;
    if (recognition && listening) recognition.stop();
    $("pause").textContent = "Continuar";
    $("micText").textContent = "GRAVAÇÃO PAUSADA";
    setStatus("Pausado. Toque em Continuar para seguir.", false);
  } else {
    startListening();
  }
});
$("clear").addEventListener("click", () => {
  if (!confirm("Apagar todo o texto deste orçamento?")) return;
  transcript.value = "";
});
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function generatePdf() {
  stopListening();
  const content = transcript.value.trim();
  if (!content) {
    setStatus("Ainda não há fala registrada. Toque no microfone e dite as informações.");
    return;
  }
  const now = new Date().toLocaleString("pt-BR");
  const lines = content.split(/\n|(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
  const doc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Orçamento IKIFRIO</title><style>
  body{font-family:Arial,sans-serif;color:#172536;margin:35px;line-height:1.55}.head{background:#10243b;color:#fff;padding:22px;border-radius:10px}.brand{font-size:28px;font-weight:900;letter-spacing:1px}.brand span{color:#56c5e8}.tag{font-size:11px;letter-spacing:2px;color:#d5e5f0;margin-top:4px}h1{font-size:21px;margin:26px 0 4px}.date{color:#647487;font-size:12px}.content{margin-top:22px;white-space:pre-wrap;font-size:15px}.line{padding:8px 0;border-bottom:1px solid #e2e8ee}.foot{margin-top:35px;border-top:1px solid #ccd6df;padding-top:12px;color:#6d7c8b;font-size:11px}@page{margin:18mm}
  </style></head><body><header class="head"><div class="brand">IK<span>I</span>FRIO</div><div class="tag">ORÇAMENTO / REGISTRO DE SERVIÇO</div></header><h1>Informações do orçamento</h1><div class="date">Gerado em ${escapeHtml(now)}</div><section class="content">${lines.map(x=>`<div class="line">${escapeHtml(x)}</div>`).join("")}</section><div class="foot">IKIFRIO · Documento preparado a partir das informações ditadas por voz.</div><script>window.onload=()=>setTimeout(()=>window.print(),400);</script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) {
    setStatus("O navegador bloqueou a janela do PDF. Permita pop-ups para este site e tente novamente.");
    return;
  }
  w.document.open(); w.document.write(doc); w.document.close();
}
$("finish").addEventListener("click", generatePdf);
$("pdf").addEventListener("click", generatePdf);
window.addEventListener("beforeunload", () => { shouldContinue = false; clearTimeout(restartTimer); });
