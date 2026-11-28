// ============================================================================
// DEMAN · PWA — registro do service worker, aviso de atualização,
// faixa "sem conexão" e convite para instalar o app.
// ============================================================================
(function(){
  'use strict';

  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;

  // ─── Estilos (injetados aqui para não mexer no style.css) ──────────────────
  var st = document.createElement('style');
  st.textContent =
    '.pwa-bar{position:fixed;left:50%;transform:translateX(-50%);z-index:10050;display:flex;align-items:center;gap:10px;' +
      'background:#1D2530;border:1px solid #303A47;color:#E7ECF2;border-radius:12px;padding:10px 12px;' +
      'font:500 13px/1.35 Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.55);max-width:calc(100vw - 24px);}' +
    '.pwa-bar.baixo{bottom:calc(12px + env(safe-area-inset-bottom,0px));}' +
    '.pwa-bar b{color:#E8A93A;}' +
    '.pwa-bar button{font:600 12px Inter,system-ui,sans-serif;border-radius:8px;padding:7px 12px;cursor:pointer;border:1px solid #303A47;background:#252E3B;color:#E7ECF2;touch-action:manipulation;}' +
    '.pwa-bar button.primario{background:#E8A93A;border-color:#E8A93A;color:#10141A;}' +
    '.pwa-bar button.fechar{background:transparent;border:none;color:#93A0B0;font-size:16px;padding:4px 6px;}' +
    '#pwaOffline{top:calc(8px + env(safe-area-inset-top,0px));background:#3a2a12;border-color:#E8A93A;display:none;}' +
    '@media print{.pwa-bar{display:none !important;}}';
  document.head.appendChild(st);

  function barra(id, html, classe){
    var el = document.createElement('div');
    el.id = id; el.className = 'pwa-bar ' + (classe || 'baixo'); el.setAttribute('role', 'status');
    el.innerHTML = html;
    document.body.appendChild(el);
    return el;
  }

  // ─── Faixa "sem conexão" ───────────────────────────────────────────────────
  var offline = barra('pwaOffline', '<span>📡 <b>Sem conexão</b> — mostrando os últimos dados salvos.</span>', 'topo');
  function atualizarRede(){ offline.style.display = navigator.onLine ? 'none' : 'flex'; }
  window.addEventListener('online', atualizarRede);
  window.addEventListener('offline', atualizarRede);
  atualizarRede();

  // ─── Service worker + aviso de nova versão ────────────────────────────────
  var atualizacaoSolicitada = false;
  function mostrarAtualizacao(worker){
    if(document.getElementById('pwaUpdate')) return;
    var el = barra('pwaUpdate', '<span>🔄 <b>Nova versão disponível.</b></span>' +
      '<button class="primario" id="pwaUpdateBtn" type="button">Atualizar</button>' +
      '<button class="fechar" id="pwaUpdateX" type="button" aria-label="Dispensar">✕</button>');
    document.getElementById('pwaUpdateBtn').onclick = function(){
      atualizacaoSolicitada = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    };
    document.getElementById('pwaUpdateX').onclick = function(){ el.remove(); };
  }

  if('serviceWorker' in navigator){
    window.addEventListener('load', function(){
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(function(reg){
        if(reg.waiting && navigator.serviceWorker.controller) mostrarAtualizacao(reg.waiting);
        reg.addEventListener('updatefound', function(){
          var novo = reg.installing; if(!novo) return;
          novo.addEventListener('statechange', function(){
            if(novo.state === 'installed' && navigator.serviceWorker.controller) mostrarAtualizacao(novo);
          });
        });
        // procura versão nova ao voltar para o app e a cada 30 minutos
        document.addEventListener('visibilitychange', function(){ if(!document.hidden) reg.update().catch(function(){}); });
        setInterval(function(){ reg.update().catch(function(){}); }, 30 * 60 * 1000);
      }).catch(function(e){ console.warn('Service worker não registrado:', e); });

      // só recarrega quando o usuário clicou em "Atualizar" (evita recarga na 1ª instalação)
      navigator.serviceWorker.addEventListener('controllerchange', function(){
        if(atualizacaoSolicitada) location.reload();
      });
    });
  }

  // ─── Convite para instalar ────────────────────────────────────────────────
  var CHAVE = 'deman_pwa_dispensado';
  function dispensado(dias){
    try{ var t = Number(localStorage.getItem(CHAVE) || 0); return t && (Date.now() - t) < dias * 86400000; }catch(e){ return false; }
  }
  function dispensar(){ try{ localStorage.setItem(CHAVE, String(Date.now())); }catch(e){} }

  if(!standalone){
    var adiado = null;
    window.addEventListener('beforeinstallprompt', function(e){
      e.preventDefault(); adiado = e;
      if(dispensado(14)) return;
      setTimeout(function(){
        if(!adiado || document.getElementById('pwaInstall')) return;
        var el = barra('pwaInstall', '<span>📲 Instalar o <b>DEMAN</b> no aparelho?</span>' +
          '<button class="primario" id="pwaInstallBtn" type="button">Instalar</button>' +
          '<button class="fechar" id="pwaInstallX" type="button" aria-label="Dispensar">✕</button>');
        document.getElementById('pwaInstallBtn').onclick = function(){
          el.remove();
          adiado.prompt();
          adiado.userChoice.finally(function(){ adiado = null; });
        };
        document.getElementById('pwaInstallX').onclick = function(){ dispensar(); el.remove(); };
      }, 4000);
    });
    window.addEventListener('appinstalled', function(){
      var el = document.getElementById('pwaInstall'); if(el) el.remove(); adiado = null;
    });

    // iPhone/iPad (Safari): não há botão automático, então mostramos a instrução
    var ua = navigator.userAgent || '';
    var ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var safari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    if(ios && safari && !dispensado(30)){
      setTimeout(function(){
        if(document.getElementById('pwaInstall')) return;
        var el = barra('pwaInstall', '<span>📲 Para instalar: toque em <b>Compartilhar</b> ⬆️ e depois em <b>Adicionar à Tela de Início</b>.</span>' +
          '<button class="fechar" id="pwaInstallX" type="button" aria-label="Dispensar">✕</button>');
        document.getElementById('pwaInstallX').onclick = function(){ dispensar(); el.remove(); };
      }, 5000);
    }
  }
})();

// ============================================================================
// DEMAN · Puxar para atualizar (equivale ao F5)
// O CSS tem overscroll-behavior:contain (evita rolagem "elástica"), o que desliga o
// gesto nativo do Chrome. Aqui ele é refeito de forma controlada, só com a tela no topo.
// ============================================================================
(function(){
  'use strict';
  if(!('ontouchstart' in window) && !(navigator.maxTouchPoints > 0)) return;   // só aparelhos com toque

  var LIMITE = 60;    // distância (já com "resistência") que dispara a atualização (~120px de arrasto)
  var MAXIMO = 100;

  var st = document.createElement('style');
  st.textContent =
    '#pwaPtr{position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;width:40px;height:40px;margin-left:-20px;' +
      'border-radius:50%;background:#1D2530;border:1px solid #303A47;color:#93A0B0;display:flex;align-items:center;justify-content:center;' +
      'font-size:20px;line-height:1;z-index:10040;pointer-events:none;opacity:0;transform:translateY(-64px);box-shadow:0 6px 20px rgba(0,0,0,.5);}' +
    '#pwaPtr.pronto{border-color:#E8A93A;color:#E8A93A;}' +
    '#pwaPtr .seta{display:inline-block;transition:transform .15s;}' +
    '#pwaPtr.pronto .seta{transform:rotate(180deg);}' +
    '#pwaPtr.girando .seta{animation:pwaGira .8s linear infinite;}' +
    '@keyframes pwaGira{to{transform:rotate(360deg);}}' +
    '@media print{#pwaPtr{display:none !important;}}';
  document.head.appendChild(st);

  var chip = document.createElement('div');
  chip.id = 'pwaPtr'; chip.setAttribute('aria-hidden', 'true');
  chip.innerHTML = '<span class="seta">↓</span>';
  document.body.appendChild(chip);
  var seta = chip.firstChild;

  var y0 = 0, x0 = 0, puxando = false, ativo = false, dist = 0, vibrou = false;

  function noTopo(){ return (window.pageYOffset || document.documentElement.scrollTop || 0) <= 0; }

  // Locais em que o gesto NÃO deve valer (menu lateral, janelas, listas roláveis, campos...)
  function bloqueado(alvo){
    if(!alvo || !alvo.closest) return true;
    if(alvo.closest('.modal-overlay, .sidebar, .pf-dropdown, .ms-panel, .pwa-bar, input, textarea, select')) return true;
    var app = document.getElementById('app');
    if(app && app.classList.contains('sidebar-open')) return true;
    var modais = document.querySelectorAll('.modal-overlay');
    for(var i = 0; i < modais.length; i++){
      if(getComputedStyle(modais[i]).display !== 'none') return true;      // há uma janela aberta
    }
    for(var el = alvo; el && el !== document.body; el = el.parentElement){
      var cs = getComputedStyle(el);
      if((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1 && el.scrollTop > 0) return true;
    }
    return false;
  }

  // Há algo digitado e ainda não salvo? (filtros e buscas não contam)
  function temDadosNaoSalvos(){
    var campos = document.querySelectorAll('#app input[type="text"], #app input[type="number"], #app input[type="tel"], #app input[type="email"], #app textarea');
    for(var i = 0; i < campos.length; i++){
      var c = campos[i];
      if(!c.value || !c.value.trim() || c.readOnly || c.disabled || c.offsetParent === null) continue;
      if(/busca|search|filtro|filter/i.test((c.id || '') + ' ' + (c.className || '') + ' ' + (c.placeholder || ''))) continue;
      if(c.closest('.report-filters, .modal-overlay')) continue;
      return true;
    }
    return false;
  }

  function mostrar(d){
    chip.style.transition = 'none';
    chip.style.opacity = String(Math.min(1, d / (LIMITE * 0.8)));
    chip.style.transform = 'translateY(' + (d - 64) + 'px)';
    var pronto = d >= LIMITE;
    chip.classList.toggle('pronto', pronto);
    if(pronto && !vibrou){ vibrou = true; try{ if(navigator.vibrate) navigator.vibrate(12); }catch(e){} }
    if(!pronto) vibrou = false;
  }

  function cancelar(){
    puxando = false; ativo = false; dist = 0; vibrou = false;
    chip.style.transition = 'transform .2s, opacity .2s';
    chip.style.opacity = '0';
    chip.style.transform = 'translateY(-64px)';
    chip.classList.remove('pronto');
  }

  document.addEventListener('touchstart', function(e){
    if(e.touches.length !== 1 || !noTopo() || bloqueado(e.target)){ puxando = false; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
    puxando = true; ativo = false; dist = 0; vibrou = false;
  }, { passive: true });

  document.addEventListener('touchmove', function(e){
    if(!puxando) return;
    var dy = e.touches[0].clientY - y0;
    var dx = e.touches[0].clientX - x0;
    if(!ativo){
      if(dy < -8 || Math.abs(dx) > 14){ puxando = false; return; }          // rolou para cima ou para o lado
      if(dy <= 10 || Math.abs(dx) > dy * 0.7) return;                         // ainda não é um puxão vertical
      ativo = true;
    }
    if(!noTopo()){ cancelar(); return; }
    dist = Math.min(MAXIMO, dy * 0.5);
    mostrar(dist);
  }, { passive: true });

  function soltar(){
    if(!puxando) return;
    var disparar = ativo && dist >= LIMITE;
    if(!disparar){ cancelar(); return; }
    puxando = false;
    if(temDadosNaoSalvos() && !window.confirm('Há dados digitados que ainda não foram salvos.\n\nAtualizar mesmo assim?')){ cancelar(); return; }
    seta.textContent = '⟳';
    chip.classList.add('girando');
    chip.style.transition = 'transform .15s';
    chip.style.opacity = '1';
    chip.style.transform = 'translateY(8px)';
    setTimeout(function(){ location.reload(); }, 200);
  }
  document.addEventListener('touchend', soltar, { passive: true });
  document.addEventListener('touchcancel', function(){ if(puxando) cancelar(); }, { passive: true });
})();
