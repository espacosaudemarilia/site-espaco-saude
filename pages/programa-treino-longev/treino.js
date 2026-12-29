/* Programa de Treino LONGEV 60+ — Estúdio Funcional Espaço Saúde
 *
 * Aluno: entra com usuário e senha criados pelo profissional e vê o guia do dia.
 * Profissional e administrador: mesmo acesso da Área do Profissional (coleção
 * "usuarios"). O profissional cria o aluno, monta o plano semanal do zero,
 * puxa a avaliação do Programa Longev e responde as mensagens.
 *
 * Dados no Firestore do site (coleções treino60_*). Para testar sem gravar no
 * banco, abra a página com ?modo=teste (os dados ficam só neste navegador).
 */
(function () {
  'use strict';

  /* ───────────────────────── Configuração ───────────────────────── */
  var firebaseConfig = {
    apiKey: 'AIzaSyAl2-ZsiA-CH516vPT0S_c-ep4lt-r8HmY',
    authDomain: 'siteespacosaude-a8f6c.firebaseapp.com',
    projectId: 'siteespacosaude-a8f6c',
    storageBucket: 'siteespacosaude-a8f6c.firebasestorage.app',
    messagingSenderId: '957459647178',
    appId: '1:957459647178:web:22d68c5875433dd6a88233'
  };
  var LONGEV_API = 'https://programalongev.com.br/api/integracao/espaco';
  var WHATS = '5514998112025';
  var SESSAO = 'treino60_sessao';
  var SESSAO_ESPACO = 'espaco_user';
  var TESTE = /[?&]modo=teste\b/.test(location.search);

  var DIAS = [
    { id: 'dom', nome: 'Domingo', curto: 'Dom' },
    { id: 'seg', nome: 'Segunda-feira', curto: 'Seg' },
    { id: 'ter', nome: 'Terça-feira', curto: 'Ter' },
    { id: 'qua', nome: 'Quarta-feira', curto: 'Qua' },
    { id: 'qui', nome: 'Quinta-feira', curto: 'Qui' },
    { id: 'sex', nome: 'Sexta-feira', curto: 'Sex' },
    { id: 'sab', nome: 'Sábado', curto: 'Sáb' }
  ];
  var ORDEM_DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];

  /* Partes do dia, na ordem em que aparecem para o aluno. */
  var BLOCOS = [
    { id: 'coluna', titulo: 'Ao acordar', sub: 'Aquecimento da coluna antes de sair da cama', icone: '🌅', cor: '#fff1dc' },
    { id: 'respiracao', titulo: 'Respiração', sub: 'Exercícios respiratórios do dia', icone: '🌬️', cor: '#e3f1fb' },
    { id: 'treino', titulo: 'Treino do dia', sub: 'Aquecimento multifuncional, parte principal e relaxamento', icone: '💪', cor: '#e3f3f2',
      partes: [
        { id: 'aquecimento', titulo: 'Aquecimento multifuncional' },
        { id: 'principal', titulo: 'Parte principal' },
        { id: 'relaxamento', titulo: 'Relaxamento' }
      ] },
    { id: 'caminhada', titulo: 'Caminhada leve', sub: 'Uma caminhada simples, no seu ritmo', icone: '🚶', cor: '#e8f5e3' },
    { id: 'noite', titulo: 'À noite', sub: 'Relaxamento para acalmar e descansar', icone: '🌙', cor: '#ece8fb' }
  ];
  /* Listas que guardam exercícios (o treino tem três). */
  var LISTAS = [
    { id: 'coluna', titulo: 'Ao acordar · coluna na cama' },
    { id: 'respiracao', titulo: 'Respiração' },
    { id: 'aquecimento', titulo: 'Treino · aquecimento multifuncional' },
    { id: 'principal', titulo: 'Treino · parte principal' },
    { id: 'relaxamento', titulo: 'Treino · relaxamento' },
    { id: 'caminhada', titulo: 'Caminhada leve' },
    { id: 'noite', titulo: 'À noite · relaxamento' }
  ];
  var TIPOS_DICA = { agua: 'Água', saude: 'Saúde', bemestar: 'Bem-estar' };

  /* ───────────────────────── Utilidades ───────────────────────── */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>'"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c];
    });
  }
  function norm(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function normUsuario(v) { return norm(v).replace(/\s+/g, ''); }
  function iniciais(nome) {
    var p = String(nome || '?').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
  function hojeISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dataLonga(d) {
    var t = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function quando(ms) {
    if (!ms) return '';
    var d = new Date(ms);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
  function uid(prefixo) { return (prefixo || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function primeiroNome(n) { return String(n || '').trim().split(/\s+/)[0] || ''; }
  function deepCopy(o) { return JSON.parse(JSON.stringify(o || null)); }

  async function hashSenha(senha, sal) {
    var data = new TextEncoder().encode(sal + '::' + senha);
    var buf = await crypto.subtle.digest('SHA-256', data);
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 3200);
  }
  function loading(on) { $('#loading').hidden = !on; }

  /* Vídeo: YouTube (watch, youtu.be, shorts) ou Google Drive. */
  function videoInfo(url) {
    url = String(url || '').trim();
    if (!url) return null;
    var m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (m) return { tipo: 'yt', id: m[1], embed: 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0&playsinline=1', thumb: 'https://i.ytimg.com/vi/' + m[1] + '/hqdefault.jpg' };
    var d = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([A-Za-z0-9_-]{10,})/);
    if (d) return { tipo: 'drive', id: d[1], embed: 'https://drive.google.com/file/d/' + d[1] + '/preview', thumb: '' };
    if (/^https:\/\//.test(url)) return { tipo: 'link', embed: url, thumb: '' };
    return null;
  }
  function videoHtml(url, nome) {
    var v = videoInfo(url);
    if (!v) return '';
    if (v.tipo === 'link')
      return '<a class="btn btn--ghost btn--small" href="' + esc(v.embed) + '" target="_blank" rel="noopener">▶ Ver o vídeo</a>';
    return '<div class="ex__media"><button type="button" class="ex__play" data-play="' + esc(v.embed) + '"' +
      (v.thumb ? ' style="background-image:url(\'' + esc(v.thumb) + '\')"' : '') +
      ' aria-label="Assistir ao vídeo: ' + esc(nome) + '"><span>▶</span><em>Toque para assistir</em></button></div>';
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-play]');
    if (!b) return;
    var f = document.createElement('iframe');
    f.src = b.getAttribute('data-play');
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.title = b.getAttribute('aria-label') || 'Vídeo';
    b.replaceWith(f);
  });
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-toggle-pass]');
    if (!b) return;
    var i = document.getElementById(b.getAttribute('data-toggle-pass'));
    var mostrar = i.type === 'password';
    i.type = mostrar ? 'text' : 'password';
    b.textContent = mostrar ? 'Esconder' : 'Mostrar';
  });

  /* ───────────────────────── Banco de dados ───────────────────────── */
  var DB = (function () {
    if (TESTE) {
      var KEY = 'treino60_teste_db';
      var mem = {};
      try { mem = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { mem = {}; }
      var salvar = function () { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} };
      var col = function (c) { return (mem[c] = mem[c] || {}); };
      return {
        get: async function (c, id) { var d = col(c)[id]; return d ? Object.assign({ id: id }, deepCopy(d)) : null; },
        set: async function (c, id, data, merge) { col(c)[id] = merge ? Object.assign({}, col(c)[id] || {}, deepCopy(data)) : deepCopy(data); salvar(); },
        del: async function (c, id) { delete col(c)[id]; salvar(); },
        list: async function (c, campo, valor) {
          return Object.keys(col(c)).map(function (id) { return Object.assign({ id: id }, deepCopy(col(c)[id])); })
            .filter(function (d) { return campo ? d[campo] === valor : true; });
        }
      };
    }
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
    var fs = firebase.firestore();
    return {
      get: async function (c, id) { var s = await fs.collection(c).doc(id).get(); return s.exists ? Object.assign({ id: s.id }, s.data()) : null; },
      set: async function (c, id, data, merge) { await fs.collection(c).doc(id).set(data, merge ? { merge: true } : {}); },
      del: async function (c, id) { await fs.collection(c).doc(id).delete(); },
      list: async function (c, campo, valor) {
        var q = fs.collection(c);
        if (campo) q = q.where(campo, '==', valor);
        var s = await q.get();
        return s.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
      }
    };
  })();
  var C = {
    alunos: 'treino60_alunos', planos: 'treino60_planos', exercicios: 'treino60_exercicios',
    dicas: 'treino60_dicas', mensagens: 'treino60_mensagens', registros: 'treino60_registros'
  };
  function falhaBanco(e) {
    console.error(e);
    var perm = e && (e.code === 'permission-denied' || /permission/i.test(String(e.message || '')));
    toast(perm ? 'O banco de dados ainda não liberou o Programa de Treino. Avise a administração.' : 'Não foi possível salvar agora. Confira a internet e tente de novo.');
  }

  /* Usuários da equipe: os mesmos da Área do Profissional. */
  async function usuariosEquipe() {
    if (TESTE) return [{ id: 'u_teste', nome: 'Profissional Teste', usuario: 'teste', senha: 'teste', roles: ['adm', 'profissional'], ativo: true }];
    var lista = await DB.list('usuarios');
    return lista.map(function (d) {
      var roles = [];
      if (d.perfil && d.perfil.administrador) roles.push('adm');
      if (d.perfil && d.perfil.profissional) roles.push('profissional');
      if (!roles.length && Array.isArray(d.roles)) roles = d.roles;
      if (!roles.length && d.administrador === true) roles.push('adm');
      if (!roles.length && d.profissional === true) roles.push('profissional');
      return { id: d.id, nome: d.nome || d.name || '', usuario: d.usuario || d.login || '', senha: d.senha || d.password || '', roles: roles, ativo: d.ativo !== false };
    });
  }

  /* ───────────────────────── Estado ───────────────────────── */
  var S = {
    sessao: null,          // { tipo:'aluno'|'prof', id, nome, usuario, roles }
    aluno: null,           // aluno logado (visão do aluno)
    plano: null,
    dicas: [],
    diaSel: null,
    registro: null,
    // visão do profissional
    alunos: [],
    exercicios: [],
    mensagens: [],
    atual: null,           // aluno aberto no painel
    planoEdit: null,
    planoSujo: false,
    diaEdit: 'seg'
  };
  function salvarSessao(s) { S.sessao = s; try { localStorage.setItem(SESSAO, JSON.stringify(s)); } catch (e) {} }
  function lerSessao() { try { return JSON.parse(localStorage.getItem(SESSAO)); } catch (e) { return null; } }
  function isAdm() { return !!(S.sessao && S.sessao.roles && S.sessao.roles.indexOf('adm') >= 0); }

  function mostrar(view) {
    ['view-login', 'view-aluno', 'view-prof'].forEach(function (v) { $('#' + v).hidden = v !== view; });
    window.scrollTo(0, 0);
  }

  /* ───────────────────────── Entrada ───────────────────────── */
  var tipoLogin = 'aluno';
  $$('[data-login-tab]').forEach(function (b) {
    b.addEventListener('click', function () {
      tipoLogin = b.getAttribute('data-login-tab');
      $$('[data-login-tab]').forEach(function (x) { var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-selected', on); });
      $('#login-hint').textContent = tipoLogin === 'aluno'
        ? 'Use o usuário e a senha que o seu professor entregou.'
        : 'Use o mesmo usuário e senha da Área do Profissional Espaço Saúde.';
      $('#login-help').hidden = tipoLogin !== 'aluno';
      $('#login-erro').hidden = true;
      $('#login-usuario').focus();
    });
  });

  $('#form-login').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var erro = $('#login-erro'); erro.hidden = true;
    var usuario = normUsuario($('#login-usuario').value);
    var senha = $('#login-senha').value.trim();
    if (!usuario || !senha) { erro.textContent = 'Informe o usuário e a senha.'; erro.hidden = false; return; }
    loading(true);
    try {
      if (tipoLogin === 'aluno') {
        var lista = await DB.list(C.alunos, 'usuario', usuario);
        var a = lista[0];
        if (!a || !a.senhaHash || (await hashSenha(senha, a.sal || '')) !== a.senhaHash) throw new Error('credenciais');
        if (a.ativo === false) { erro.textContent = 'Seu acesso está pausado. Fale com a equipe do Espaço Saúde.'; erro.hidden = false; return; }
        salvarSessao({ tipo: 'aluno', id: a.id, nome: a.nome, usuario: a.usuario });
        DB.set(C.alunos, a.id, { ultimoAcesso: Date.now() }, true).catch(function () {});
        await abrirAluno();
      } else {
        var equipe = await usuariosEquipe();
        var u = equipe.find(function (x) { return normUsuario(x.usuario) === usuario && String(x.senha).trim() === senha; });
        if (!u) throw new Error('credenciais');
        if (!u.ativo) { erro.textContent = 'Usuário inativo.'; erro.hidden = false; return; }
        salvarSessao({ tipo: 'prof', id: u.id, nome: u.nome, usuario: u.usuario, roles: u.roles });
        await abrirProf();
      }
      $('#login-senha').value = '';
    } catch (e) {
      if (e && e.message === 'credenciais') erro.textContent = 'Usuário ou senha incorretos.';
      else { console.error(e); erro.textContent = 'Não foi possível entrar agora. Confira a internet e tente de novo.'; }
      erro.hidden = false;
    } finally { loading(false); }
  });

  $$('[data-sair]').forEach(function (b) {
    b.addEventListener('click', function () {
      try { localStorage.removeItem(SESSAO); } catch (e) {}
      var eraProf = S.sessao && S.sessao.tipo === 'prof';
      S.sessao = null; S.aluno = null; S.atual = null; S.registro = null; S.planoSujo = false;
      $('[data-login-tab="' + (eraProf ? 'prof' : 'aluno') + '"]').click();
      $('#login-usuario').value = '';
      mostrar('view-login');
    });
  });

  /* ═════════════════════════ VISÃO DO ALUNO ═════════════════════════ */
  async function abrirAluno() {
    var a = await DB.get(C.alunos, S.sessao.id);
    if (!a || a.ativo === false) { try { localStorage.removeItem(SESSAO); } catch (e) {} mostrar('view-login'); return; }
    S.aluno = a;
    var resultado = await Promise.all([
      DB.get(C.planos, a.id),
      DB.list(C.dicas).catch(function () { return []; })
    ]);
    S.plano = resultado[0] || { dias: {} };
    S.dicas = resultado[1].filter(function (d) { return d.ativo !== false; });
    if (!S.dicas.length) S.dicas = DICAS_INICIAIS.map(function (d, i) { return Object.assign({ id: 'padrao' + i }, d); });
    S.diaSel = DIAS[new Date().getDay()].id;
    $('#al-nome').textContent = primeiroNome(a.nome);
    $('#al-data').textContent = dataLonga(new Date());
    mostrar('view-aluno');
    alTab('hoje');
    await renderGuia();
    renderAvaliacaoAluno();
    atualizarBadgeAluno();
  }

  function alTab(tab) {
    $$('[data-al-tab]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-al-tab') === tab); });
    $$('[data-al-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-al-panel') !== tab; });
    if (tab === 'mensagens') renderChatAluno();
  }
  $$('[data-al-tab]').forEach(function (b) { b.addEventListener('click', function () { alTab(b.getAttribute('data-al-tab')); }); });

  function diaDoPlano(plano, diaId) { return (plano && plano.dias && plano.dias[diaId]) || {}; }
  function blocosDoDia(dia) {
    return BLOCOS.filter(function (b) {
      if (b.id === 'treino') return b.partes.some(function (p) { return (dia[p.id] || []).length; });
      if (b.id === 'caminhada') return dia.caminhada && dia.caminhada.ativa;
      return (dia[b.id] || []).length;
    });
  }

  function registroId() { return S.aluno.id + '_' + hojeISO(); }
  async function carregarRegistro() {
    S.registro = (await DB.get(C.registros, registroId()).catch(function () { return null; })) || { feitos: {}, agua: 0 };
    S.registro.feitos = S.registro.feitos || {};
  }
  async function salvarRegistro() {
    try {
      await DB.set(C.registros, registroId(), { alunoId: S.aluno.id, data: hojeISO(), feitos: S.registro.feitos, agua: S.registro.agua || 0, atualizadoEm: Date.now() }, true);
    } catch (e) { falhaBanco(e); }
  }

  function exercicioHtml(ex) {
    return '<article class="ex"><div><h4>' + esc(ex.nome) + '</h4>' +
      (ex.orientacao ? '<p>' + esc(ex.orientacao) + '</p>' : '') + '</div>' +
      (videoHtml(ex.video, ex.nome) || '') + '</article>';
  }

  async function renderGuia() {
    var hoje = DIAS[new Date().getDay()].id;
    if (!S.registro) await carregarRegistro();
    $('#al-dias').innerHTML = ORDEM_DIAS.map(function (id) {
      var d = DIAS.find(function (x) { return x.id === id; });
      var vazio = !blocosDoDia(diaDoPlano(S.plano, id)).length;
      return '<button type="button" role="tab" class="days__btn' + (id === S.diaSel ? ' is-on' : '') + (id === hoje ? ' is-hoje' : '') + (vazio ? ' is-vazio' : '') +
        '" data-dia="' + id + '" aria-selected="' + (id === S.diaSel) + '">' + d.curto + '<small>' + (id === hoje ? 'hoje' : '&nbsp;') + '</small></button>';
    }).join('');
    $$('#al-dias [data-dia]').forEach(function (b) { b.addEventListener('click', function () { S.diaSel = b.getAttribute('data-dia'); renderGuia(); }); });

    var dia = diaDoPlano(S.plano, S.diaSel);
    var blocos = blocosDoDia(dia);
    var ehHoje = S.diaSel === hoje;
    var nomeDia = DIAS.find(function (x) { return x.id === S.diaSel; }).nome;
    var feitos = ehHoje ? blocos.filter(function (b) { return S.registro.feitos[b.id]; }).length : 0;
    var pct = blocos.length ? Math.round(feitos / blocos.length * 100) : 0;

    $('#al-progresso').innerHTML = ehHoje
      ? '<div class="ring" style="--p:' + pct + '"><span>' + feitos + '/' + blocos.length + '</span></div><div><h2>' +
        (blocos.length ? (feitos === blocos.length ? 'Tudo feito hoje. Parabéns!' : 'Seu guia de hoje') : 'Hoje é dia de descanso') + '</h2><p>' +
        (blocos.length ? 'Marque cada parte quando terminar.' : 'Aproveite para se hidratar e descansar bem.') + '</p></div>'
      : '<div class="ring" style="--p:0"><span>' + blocos.length + '</span></div><div><h2>' + esc(nomeDia) + '</h2><p>Você está vendo o guia de ' + esc(nomeDia.toLowerCase()) + '. Para marcar como feito, volte para hoje.</p></div>';

    var html = '';
    if (dia.observacao) html += '<div class="obs"><b>Recado do seu professor:</b> ' + esc(dia.observacao) + '</div>';
    if (!blocos.length) {
      html += '<div class="empty">' + (S.plano && S.plano.dias && Object.keys(S.plano.dias).length
        ? 'Não há atividades para este dia. Descanse, beba água e, se quiser, faça a respiração e o relaxamento de outro dia.'
        : 'O seu professor ainda está montando o seu programa. Assim que ficar pronto, ele aparece aqui.') + '</div>';
    }
    blocos.forEach(function (b) {
      var feito = ehHoje && S.registro.feitos[b.id];
      var corpo = '';
      if (b.id === 'treino') {
        b.partes.forEach(function (p) {
          var itens = dia[p.id] || [];
          if (!itens.length) return;
          corpo += '<p class="parte">' + esc(p.titulo) + '</p>' + itens.map(exercicioHtml).join('');
        });
      } else if (b.id === 'caminhada') {
        var c = dia.caminhada || {};
        corpo += exercicioHtml({ nome: 'Caminhada' + (c.minutos ? ' de ' + c.minutos + ' minutos' : ''), orientacao: c.orientacao || 'Caminhe em ritmo confortável, em que você consiga conversar sem ficar sem fôlego.', video: c.video });
        (dia.caminhadaItens || []).forEach(function (ex) { corpo += exercicioHtml(ex); });
      } else {
        corpo = (dia[b.id] || []).map(exercicioHtml).join('');
      }
      html += '<section class="bloco' + (feito ? ' is-feito' : '') + '" style="--c:' + b.cor + '">' +
        '<div class="bloco__head"><div class="bloco__icon" aria-hidden="true">' + b.icone + '</div><div><h3>' + esc(b.titulo) + '</h3><p>' + esc(b.sub) + '</p></div>' +
        (ehHoje ? '<button type="button" class="bloco__check" data-feito="' + b.id + '" aria-pressed="' + !!feito + '">' + (feito ? '✓ Feito' : 'Marcar como feito') + '</button>' : '') +
        '</div><div class="bloco__body">' + corpo + '</div></section>';
    });
    $('#al-guia').innerHTML = html;
    $$('#al-guia [data-feito]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-feito');
        S.registro.feitos[id] = !S.registro.feitos[id];
        await renderGuia();
        salvarRegistro();
      });
    });
    renderAgua();
    renderDica();
  }

  function renderAgua() {
    var meta = Number((S.plano && S.plano.aguaMeta) || 8);
    var n = Math.min(Number(S.registro.agua || 0), meta);
    var copos = '';
    for (var i = 0; i < meta; i++)
      copos += '<button type="button" class="copo' + (i < n ? ' is-cheio' : '') + '" data-copo="' + (i + 1) + '" aria-label="' + (i + 1) + ' ' + (i ? 'copos' : 'copo') + '"></button>';
    $('#al-agua').innerHTML = '<h2 class="card__title">💧 Água de hoje</h2><p class="muted">Toque em um copo cada vez que beber um copo de água (cerca de 200 ml).</p>' +
      '<div class="agua__copos">' + copos + '</div><p class="agua__info">' + n + ' de ' + meta + ' copos' + (n >= meta ? ' · meta do dia cumprida!' : '') + '</p>' +
      (S.plano && S.plano.aguaObs ? '<p class="muted" style="margin-top:6px">' + esc(S.plano.aguaObs) + '</p>' : '');
    $$('#al-agua [data-copo]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = Number(b.getAttribute('data-copo'));
        S.registro.agua = S.registro.agua === v ? v - 1 : v;
        renderAgua();
        salvarRegistro();
      });
    });
  }

  function renderDica() {
    if (!S.dicas.length) { $('#al-dica').hidden = true; return; }
    var dia = Math.floor(Date.now() / 86400000);
    var d = S.dicas.slice().sort(function (a, b) { return String(a.id).localeCompare(String(b.id)); })[dia % S.dicas.length];
    $('#al-dica').hidden = false;
    $('#al-dica').innerHTML = '<span class="dica__tipo">Dica de ' + esc((TIPOS_DICA[d.tipo] || 'bem-estar').toLowerCase()) + '</span><h3>' + esc(d.titulo) + '</h3><p>' + esc(d.texto) + '</p>';
  }

  /* Avaliação puxada do Programa Longev. */
  function avaliacaoHtml(av, paraAluno) {
    if (!av) return '';
    var linhas = function (rows) {
      return '<div class="av-rows">' + rows.map(function (r) {
        return '<div class="av-row"><b>' + esc(r.title) + '</b><span>' + esc(r.big ? r.big + (r.value && r.value !== '—' ? ' · ' + r.value : '') : r.value) +
          (r.result ? '<em>' + esc(r.result) + '</em>' : '') + '</span></div>';
      }).join('') + '</div>';
    };
    var h = '<div class="av-head"><h2>' + esc(av.tipoLabel || 'Avaliação') + '</h2><span class="av-meta">' + esc(av.data || '') +
      (av.avaliador ? ' · Avaliador: ' + esc(av.avaliador) : '') + '</span></div>';
    if (av.resumo) h += '<div class="av-sec"><h3>Resumo</h3><p class="av-text">' + esc(av.resumo) + '</p>' + (av.nota ? '<p class="av-text"><b>Nota geral:</b> ' + esc(av.nota) + '/10</p>' : '') + '</div>';
    if (av.medidas && av.medidas.length) h += '<div class="av-sec"><h3>Medidas corporais</h3>' + linhas(av.medidas) + '</div>';
    if (av.testes && av.testes.length) h += '<div class="av-sec"><h3>Testes físicos' + (av.sexo ? ' (' + esc(av.sexo) + ')' : '') + '</h3>' + linhas(av.testes) + '</div>';
    if (av.avaliacaoFinal) h += '<div class="av-sec"><h3>Avaliação final</h3><p class="av-text">' + esc(av.avaliacaoFinal) + '</p></div>';
    if (av.pontosAtencao && av.pontosAtencao.length)
      h += '<div class="av-sec"><h3>Pontos de atenção</h3><ul class="av-list">' + av.pontosAtencao.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>';
    if (paraAluno) h += '<p class="muted" style="margin-top:16px">Ficou com alguma dúvida sobre a sua avaliação? Pergunte em “Fale com a gente”.</p>';
    return h;
  }
  function renderAvaliacaoAluno() {
    var av = S.aluno.avaliacao;
    $('#al-avaliacao').innerHTML = av
      ? '<section class="card">' + avaliacaoHtml(av, true) + '</section>'
      : '<div class="empty">A sua avaliação ainda não foi colocada aqui. Quando o seu professor puxar a avaliação do Programa Longev, ela aparece nesta tela.</div>';
  }

  /* Mensagens do aluno. */
  function msgsDoAluno(lista, alunoId) {
    return lista.filter(function (m) { return m.alunoId === alunoId; }).sort(function (a, b) { return (a.criadoEm || 0) - (b.criadoEm || 0); });
  }
  function chatHtml(lista, euSou) {
    if (!lista.length) return '<p class="muted">Nenhuma mensagem ainda.</p>';
    return lista.map(function (m) {
      var meu = m.de === euSou;
      return '<div class="msg ' + (meu ? 'msg--eu' : 'msg--outro') + '">' + esc(m.texto) + '<small>' + esc(m.de === 'equipe' ? (m.autor || 'Equipe Espaço Saúde') : primeiroNome(m.alunoNome) || 'Aluno') + ' · ' + quando(m.criadoEm) + '</small></div>';
    }).join('');
  }
  async function renderChatAluno() {
    try {
      var lista = msgsDoAluno(await DB.list(C.mensagens, 'alunoId', S.aluno.id), S.aluno.id);
      var box = $('#al-chat');
      box.innerHTML = chatHtml(lista, 'aluno');
      box.scrollTop = box.scrollHeight;
      var naoLidas = lista.filter(function (m) { return m.de === 'equipe' && !m.lidaAluno; });
      naoLidas.forEach(function (m) { DB.set(C.mensagens, m.id, { lidaAluno: true }, true).catch(function () {}); });
      $('#al-badge').hidden = true;
    } catch (e) { falhaBanco(e); }
  }
  async function atualizarBadgeAluno() {
    try {
      var n = (await DB.list(C.mensagens, 'alunoId', S.aluno.id)).filter(function (m) { return m.de === 'equipe' && !m.lidaAluno; }).length;
      $('#al-badge').textContent = n; $('#al-badge').hidden = !n;
    } catch (e) {}
  }
  $('#al-chat-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var txt = $('#al-chat-texto').value.trim();
    if (!txt) return;
    var id = uid('m');
    try {
      await DB.set(C.mensagens, id, { alunoId: S.aluno.id, alunoNome: S.aluno.nome, profissionalId: S.aluno.profissionalId || '', de: 'aluno', autor: S.aluno.nome, texto: txt.slice(0, 1500), criadoEm: Date.now(), lidaEquipe: false, lidaAluno: true });
      $('#al-chat-texto').value = '';
      toast('Mensagem enviada. A equipe vai responder por aqui.');
      renderChatAluno();
    } catch (e) { falhaBanco(e); }
  });

  $('#al-senha-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var erro = $('#al-senha-erro'), ok = $('#al-senha-ok'); erro.hidden = true; ok.hidden = true;
    var atual = $('#al-senha-atual').value.trim(), nova = $('#al-senha-nova').value.trim();
    if (nova.length < 4) { erro.textContent = 'A nova senha precisa ter pelo menos 4 caracteres.'; erro.hidden = false; return; }
    var a = await DB.get(C.alunos, S.aluno.id);
    if ((await hashSenha(atual, a.sal || '')) !== a.senhaHash) { erro.textContent = 'A senha atual não confere.'; erro.hidden = false; return; }
    var sal = uid('s');
    try {
      await DB.set(C.alunos, a.id, { sal: sal, senhaHash: await hashSenha(nova, sal), atualizadoEm: Date.now() }, true);
      $('#al-senha-atual').value = ''; $('#al-senha-nova').value = '';
      ok.hidden = false;
    } catch (e) { falhaBanco(e); }
  });

  /* ═════════════════════════ PAINEL DA EQUIPE ═════════════════════════ */
  async function abrirProf() {
    $('#pf-nome').textContent = S.sessao.nome || 'Equipe';
    $('#pf-perfil').textContent = isAdm() ? 'Administrador' : 'Profissional';
    $('#pf-filtro').value = isAdm() ? 'todos' : 'meus';
    mostrar('view-prof');
    pfTab('alunos');
    await carregarEquipe();
  }
  async function carregarEquipe() {
    loading(true);
    try {
      var r = await Promise.all([DB.list(C.alunos), DB.list(C.exercicios), DB.list(C.mensagens), DB.list(C.dicas)]);
      S.alunos = r[0]; S.exercicios = r[1]; S.mensagens = r[2]; S.dicasEquipe = r[3];
    } catch (e) { falhaBanco(e); S.alunos = S.alunos || []; S.exercicios = S.exercicios || []; S.mensagens = S.mensagens || []; S.dicasEquipe = S.dicasEquipe || []; }
    finally { loading(false); }
    renderAlunos(); renderInbox(); renderBiblioteca(); renderDicas(); badgeEquipe();
  }
  function pfTab(tab) {
    $$('[data-pf-tab]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-pf-tab') === tab || (tab === 'aluno' && b.getAttribute('data-pf-tab') === 'alunos')); });
    $$('[data-pf-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-pf-panel') !== tab; });
  }
  $$('[data-pf-tab]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!confirmarSaida()) return;
      pfTab(b.getAttribute('data-pf-tab'));
      if (b.getAttribute('data-pf-tab') === 'mensagens') renderInbox();
    });
  });
  function confirmarSaida() {
    if (!S.planoSujo) return true;
    if (confirm('O plano tem alterações que ainda não foram salvas. Sair mesmo assim?')) { S.planoSujo = false; return true; }
    return false;
  }
  window.addEventListener('beforeunload', function (ev) { if (S.planoSujo) { ev.preventDefault(); ev.returnValue = ''; } });

  function naoLidasDe(alunoId) { return S.mensagens.filter(function (m) { return m.alunoId === alunoId && m.de === 'aluno' && !m.lidaEquipe; }).length; }
  function badgeEquipe() {
    var n = S.mensagens.filter(function (m) { return m.de === 'aluno' && !m.lidaEquipe; }).length;
    $('#pf-badge').textContent = n; $('#pf-badge').hidden = !n;
  }

  /* Lista de alunos */
  function renderAlunos() {
    var q = norm($('#pf-busca').value);
    var meus = $('#pf-filtro').value === 'meus';
    var lista = S.alunos.filter(function (a) {
      return (!meus || a.profissionalId === S.sessao.id) && (!q || norm(a.nome).indexOf(q) >= 0);
    }).sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
    if (!lista.length) {
      $('#pf-alunos').innerHTML = '<div class="empty">' + (S.alunos.length ? 'Nenhum aluno encontrado com esse filtro.' : 'Nenhum aluno cadastrado ainda. Clique em “+ Novo aluno” para criar o primeiro acesso.') + '</div>';
      return;
    }
    $('#pf-alunos').innerHTML = lista.map(function (a) {
      var n = naoLidasDe(a.id);
      return '<button type="button" class="row-card" data-abrir-aluno="' + esc(a.id) + '"><span class="avatar">' + esc(iniciais(a.nome)) + '</span><span class="row-card__main"><b>' + esc(a.nome) +
        (a.ativo === false ? '<span class="tag tag--off">pausado</span>' : '') + (n ? '<span class="tag tag--warn">' + n + ' mensagem' + (n > 1 ? 's' : '') + '</span>' : '') +
        '</b><span>Usuário: ' + esc(a.usuario) + ' · Professor: ' + esc(a.profissionalNome || '—') + (a.avaliacao ? ' · avaliação ' + esc(a.avaliacao.data || '') : ' · sem avaliação') +
        (a.ultimoAcesso ? ' · último acesso ' + esc(quando(a.ultimoAcesso)) : '') + '</span></span><span aria-hidden="true">›</span></button>';
    }).join('');
    $$('#pf-alunos [data-abrir-aluno]').forEach(function (b) { b.addEventListener('click', function () { abrirAlunoPainel(b.getAttribute('data-abrir-aluno')); }); });
  }
  $('#pf-busca').addEventListener('input', renderAlunos);
  $('#pf-filtro').addEventListener('change', renderAlunos);

  /* Janela */
  function abrirModal(titulo, corpo, aoAbrir) {
    $('#modal-titulo').textContent = titulo;
    $('#modal-corpo').innerHTML = corpo;
    $('#modal').hidden = false;
    if (aoAbrir) aoAbrir($('#modal-corpo'));
    var f = $('#modal-corpo input, #modal-corpo select, #modal-corpo textarea');
    if (f) setTimeout(function () { f.focus(); }, 30);
  }
  function fecharModal() { $('#modal').hidden = true; $('#modal-corpo').innerHTML = ''; }
  $('#modal').addEventListener('click', function (ev) { if (ev.target.id === 'modal' || ev.target.closest('[data-fechar]')) fecharModal(); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !$('#modal').hidden) fecharModal(); });

  /* Novo aluno */
  function sugerirUsuario(nome) {
    var p = norm(nome).replace(/[^a-z ]/g, '').split(/\s+/).filter(Boolean);
    if (!p.length) return '';
    return p[0] + (p.length > 1 ? '.' + p[p.length - 1] : '');
  }
  function formAlunoHtml(a) {
    a = a || {};
    return '<form id="f-aluno" novalidate>' +
      '<label for="fa-nome">Nome completo</label><input class="field" id="fa-nome" value="' + esc(a.nome) + '" required maxlength="120"/>' +
      '<div class="grid2"><div><label for="fa-whats">WhatsApp</label><input class="field" id="fa-whats" inputmode="tel" value="' + esc(a.whatsapp) + '" placeholder="(14) 99999-9999"/></div>' +
      '<div><label for="fa-nasc">Data de nascimento</label><input class="field" id="fa-nasc" type="date" value="' + esc(a.nascimento) + '"/></div></div>' +
      '<label for="fa-obs">Observações para a equipe (não aparece para o aluno)</label><textarea class="field" id="fa-obs" rows="3" maxlength="1500">' + esc(a.observacoes) + '</textarea>' +
      (a.id ? '' : '<div class="grid2"><div><label for="fa-usuario">Usuário de acesso</label><input class="field" id="fa-usuario" autocapitalize="none" spellcheck="false" required maxlength="40"/></div>' +
        '<div><label for="fa-senha">Senha inicial</label><input class="field" id="fa-senha" required maxlength="40"/></div></div>' +
        '<p class="muted">Entregue o usuário e a senha ao aluno. Ele pode trocar a senha depois em “Minha conta”.</p>') +
      '<p class="erro" id="fa-erro" hidden></p><div class="modal__acts"><button type="button" class="btn btn--ghost" data-fechar>Cancelar</button><button class="btn btn--primary" type="submit">' + (a.id ? 'Salvar dados' : 'Criar acesso') + '</button></div></form>';
  }
  $('#pf-novo-aluno').addEventListener('click', function () {
    abrirModal('Novo aluno', formAlunoHtml(), function (root) {
      var nome = $('#fa-nome', root), usuario = $('#fa-usuario', root), senha = $('#fa-senha', root), tocouUsuario = false;
      usuario.addEventListener('input', function () { tocouUsuario = true; });
      nome.addEventListener('input', function () { if (!tocouUsuario) usuario.value = sugerirUsuario(nome.value); });
      senha.value = String(Math.floor(1000 + Math.random() * 9000));
      $('#f-aluno', root).addEventListener('submit', async function (ev) {
        ev.preventDefault();
        var erro = $('#fa-erro', root); erro.hidden = true;
        var u = normUsuario(usuario.value).replace(/[^a-z0-9._-]/g, '');
        if (nome.value.trim().length < 3) { erro.textContent = 'Informe o nome do aluno.'; erro.hidden = false; return; }
        if (u.length < 3) { erro.textContent = 'O usuário precisa ter pelo menos 3 letras ou números.'; erro.hidden = false; return; }
        if (senha.value.trim().length < 4) { erro.textContent = 'A senha precisa ter pelo menos 4 caracteres.'; erro.hidden = false; return; }
        loading(true);
        try {
          var existe = await DB.list(C.alunos, 'usuario', u);
          if (existe.length) { erro.textContent = 'Já existe um aluno com esse usuário. Escolha outro.'; erro.hidden = false; return; }
          var id = uid('al'), sal = uid('s');
          var aluno = {
            nome: nome.value.trim(), usuario: u, sal: sal, senhaHash: await hashSenha(senha.value.trim(), sal),
            whatsapp: $('#fa-whats', root).value.trim(), nascimento: $('#fa-nasc', root).value, observacoes: $('#fa-obs', root).value.trim(),
            profissionalId: S.sessao.id, profissionalNome: S.sessao.nome, ativo: true, criadoEm: Date.now(), atualizadoEm: Date.now()
          };
          await DB.set(C.alunos, id, aluno);
          S.alunos.push(Object.assign({ id: id }, aluno));
          var credenciais = { usuario: u, senha: senha.value.trim(), nome: aluno.nome, whatsapp: aluno.whatsapp };
          fecharModal();
          renderAlunos();
          mostrarCredenciais(credenciais);
        } catch (e) { falhaBanco(e); } finally { loading(false); }
      });
    });
  });
  function mostrarCredenciais(c) {
    var link = location.origin + '/programa-treino-longev/';
    var texto = 'Olá, ' + primeiroNome(c.nome) + '! Seu acesso ao Programa de Treino LONGEV 60+ está pronto.\n\nEntre em: ' + link + '\nUsuário: ' + c.usuario + '\nSenha: ' + c.senha + '\n\nQualquer dúvida, fale com a gente.';
    var whats = String(c.whatsapp || '').replace(/\D/g, '');
    if (whats && whats.length <= 11) whats = '55' + whats;
    abrirModal('Acesso criado', '<p>Entregue estes dados ao aluno:</p><div class="obs" style="margin-top:12px">Endereço: ' + esc(link) + '\nUsuário: <b>' + esc(c.usuario) + '</b>\nSenha: <b>' + esc(c.senha) + '</b></div>' +
      '<p class="muted">Por segurança a senha não fica visível depois. Se o aluno esquecer, crie uma nova em “Dados e acesso”.</p>' +
      '<div class="modal__acts">' + (whats.length >= 12 ? '<a class="btn btn--ghost" target="_blank" rel="noopener" href="https://wa.me/' + whats + '?text=' + encodeURIComponent(texto) + '">Enviar pelo WhatsApp</a>' : '') +
      '<button type="button" class="btn btn--ghost" id="copiar-cred">Copiar mensagem</button><button type="button" class="btn btn--primary" data-fechar>Pronto</button></div>', function (root) {
      $('#copiar-cred', root).addEventListener('click', function () {
        (navigator.clipboard ? navigator.clipboard.writeText(texto) : Promise.reject()).then(function () { toast('Mensagem copiada.'); }, function () { toast('Não deu para copiar. Selecione o texto acima.'); });
      });
    });
  }

  /* Aluno aberto no painel */
  async function abrirAlunoPainel(id) {
    var a = S.alunos.find(function (x) { return x.id === id; });
    if (!a) return;
    S.atual = a;
    loading(true);
    try { S.planoEdit = (await DB.get(C.planos, id)) || { dias: {}, aguaMeta: 8 }; }
    catch (e) { falhaBanco(e); S.planoEdit = { dias: {}, aguaMeta: 8 }; }
    finally { loading(false); }
    S.planoEdit.dias = S.planoEdit.dias || {};
    S.planoSujo = false;
    S.diaEdit = DIAS[new Date().getDay()].id;
    $('#pf-aluno-head').innerHTML = '<span class="avatar">' + esc(iniciais(a.nome)) + '</span><div><h2>' + esc(a.nome) + '</h2><p class="muted">Usuário: ' + esc(a.usuario) + ' · Professor: ' + esc(a.profissionalNome || '—') + '</p></div>';
    pfTab('aluno');
    paTab('plano');
    renderPlano(); renderAvaliacaoPainel(); renderChatPainel(); renderAcesso();
  }
  $('#pf-voltar').addEventListener('click', function () { if (!confirmarSaida()) return; S.atual = null; pfTab('alunos'); renderAlunos(); });
  function paTab(tab) {
    $$('[data-pa-tab]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-pa-tab') === tab); });
    $$('[data-pa-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-pa-panel') !== tab; });
    if (tab === 'mensagens') renderChatPainel(true);
  }
  $$('[data-pa-tab]').forEach(function (b) { b.addEventListener('click', function () { paTab(b.getAttribute('data-pa-tab')); }); });

  /* ── Editor do plano semanal ── */
  function diaEdit() { return (S.planoEdit.dias[S.diaEdit] = S.planoEdit.dias[S.diaEdit] || {}); }
  function sujar() { S.planoSujo = true; var st = $('#ed-status'); if (st) { st.textContent = 'Alterações não salvas'; st.classList.add('is-dirty'); } }
  function contarDia(d) {
    d = d || {};
    return LISTAS.reduce(function (n, l) { return n + (l.id === 'caminhada' ? 0 : (d[l.id] || []).length); }, 0) + (d.caminhada && d.caminhada.ativa ? 1 : 0);
  }
  function renderPlano() {
    var dia = diaEdit();
    var html = '<div class="editor-days" role="tablist" aria-label="Dia da semana">' + ORDEM_DIAS.map(function (id) {
      var d = DIAS.find(function (x) { return x.id === id; });
      var n = contarDia(S.planoEdit.dias[id]);
      return '<button type="button" class="days__btn' + (id === S.diaEdit ? ' is-on' : '') + (n ? '' : ' is-vazio') + '" data-ed-dia="' + id + '">' + d.curto + '<small>' + (n ? n + ' item' + (n > 1 ? 's' : '') : 'vazio') + '</small></button>';
    }).join('') + '</div>';
    html += '<p class="muted">Monte o dia escolhendo os exercícios da biblioteca ou criando um novo. O plano se repete toda semana e o aluno vê o dia de hoje quando entra.</p>';

    var lista = function (l) {
      var itens = dia[l.id] || [];
      return '<div class="ed-bloco"><div class="ed-bloco__head"><h3>' + esc(l.titulo) + '</h3>' +
        '<button type="button" class="btn btn--ghost btn--small" data-add-bib="' + l.id + '">+ Da biblioteca</button>' +
        '<button type="button" class="btn btn--ghost btn--small" data-add-novo="' + l.id + '">+ Novo</button></div><div class="ed-items">' +
        (itens.length ? itens.map(function (ex, i) {
          return '<div class="ed-item"><div><b>' + esc(ex.nome) + (ex.video ? ' 🎬' : '') + '</b>' + (ex.orientacao ? '<span>' + esc(ex.orientacao) + '</span>' : '') + '</div><div class="ed-item__acts">' +
            '<button type="button" class="btn btn--ghost btn--small" data-ed-acao="subir" data-lista="' + l.id + '" data-i="' + i + '" aria-label="Subir">↑</button>' +
            '<button type="button" class="btn btn--ghost btn--small" data-ed-acao="descer" data-lista="' + l.id + '" data-i="' + i + '" aria-label="Descer">↓</button>' +
            '<button type="button" class="btn btn--ghost btn--small" data-ed-acao="editar" data-lista="' + l.id + '" data-i="' + i + '">Editar</button>' +
            '<button type="button" class="btn btn--danger btn--small" data-ed-acao="remover" data-lista="' + l.id + '" data-i="' + i + '">Remover</button></div></div>';
        }).join('') : '<p class="ed-empty">Nada neste dia.</p>') + '</div></div>';
    };
    LISTAS.forEach(function (l) {
      if (l.id === 'caminhada') {
        var c = dia.caminhada || {};
        html += '<div class="ed-bloco"><div class="ed-bloco__head"><h3>Caminhada leve</h3><label class="switch"><input type="checkbox" id="ed-cam-ativa"' + (c.ativa ? ' checked' : '') + '/> Tem caminhada neste dia</label></div>' +
          '<div class="ed-items"' + (c.ativa ? '' : ' hidden') + ' id="ed-cam-campos"><div class="grid2"><div><label for="ed-cam-min">Duração (minutos)</label><input class="field" id="ed-cam-min" type="number" min="5" max="120" value="' + esc(c.minutos || '') + '" placeholder="20"/></div>' +
          '<div><label for="ed-cam-video">Vídeo (opcional)</label><input class="field" id="ed-cam-video" value="' + esc(c.video || '') + '" placeholder="Link do YouTube ou Drive"/></div></div>' +
          '<label for="ed-cam-orient">Orientação</label><textarea class="field" id="ed-cam-orient" rows="2" placeholder="Ex.: caminhe em local plano, em ritmo que dê para conversar.">' + esc(c.orientacao || '') + '</textarea></div></div>';
      } else html += lista(l);
    });
    html += '<div class="ed-bloco"><div class="ed-bloco__head"><h3>Recado do dia para o aluno (opcional)</h3></div><div class="ed-items"><textarea class="field" id="ed-obs" rows="2" maxlength="600" placeholder="Ex.: hoje vá com calma, foque na respiração.">' + esc(dia.observacao || '') + '</textarea></div></div>';
    html += '<div class="ed-bloco"><div class="ed-bloco__head"><h3>Água (vale para todos os dias)</h3></div><div class="ed-items"><div class="grid2"><div><label for="ed-agua">Meta de copos por dia</label><input class="field" id="ed-agua" type="number" min="1" max="16" value="' + esc(S.planoEdit.aguaMeta || 8) + '"/></div>' +
      '<div><label for="ed-agua-obs">Orientação sobre a água (opcional)</label><input class="field" id="ed-agua-obs" maxlength="200" value="' + esc(S.planoEdit.aguaObs || '') + '" placeholder="Ex.: siga a quantidade indicada pelo seu médico."/></div></div></div></div>';
    html += '<div class="ed-bar"><span class="ed-bar__status' + (S.planoSujo ? ' is-dirty' : '') + '" id="ed-status">' + (S.planoSujo ? 'Alterações não salvas' : (S.planoEdit.atualizadoEm ? 'Salvo em ' + esc(quando(S.planoEdit.atualizadoEm)) + (S.planoEdit.atualizadoPor ? ' por ' + esc(S.planoEdit.atualizadoPor) : '') : 'Plano ainda não salvo')) + '</span>' +
      '<button type="button" class="btn btn--ghost" id="ed-copiar">Copiar este dia para…</button><button type="button" class="btn btn--ghost" id="ed-limpar">Limpar o dia</button><button type="button" class="btn btn--primary" id="ed-salvar">Salvar plano</button></div>';
    $('#pf-plano').innerHTML = html;
    bindPlano();
  }
  function bindPlano() {
    var root = $('#pf-plano');
    $$('[data-ed-dia]', root).forEach(function (b) { b.addEventListener('click', function () { S.diaEdit = b.getAttribute('data-ed-dia'); renderPlano(); }); });
    $$('[data-ed-acao]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var l = b.getAttribute('data-lista'), i = Number(b.getAttribute('data-i')), arr = diaEdit()[l] || [];
        var acao = b.getAttribute('data-ed-acao');
        if (acao === 'remover') { arr.splice(i, 1); sujar(); renderPlano(); }
        else if (acao === 'subir' && i > 0) { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); sujar(); renderPlano(); }
        else if (acao === 'descer' && i < arr.length - 1) { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); sujar(); renderPlano(); }
        else if (acao === 'editar') editarItem(l, i);
      });
    });
    $$('[data-add-bib]', root).forEach(function (b) { b.addEventListener('click', function () { escolherDaBiblioteca(b.getAttribute('data-add-bib')); }); });
    $$('[data-add-novo]', root).forEach(function (b) { b.addEventListener('click', function () { editarItem(b.getAttribute('data-add-novo'), -1); }); });
    var cam = $('#ed-cam-ativa', root);
    cam.addEventListener('change', function () {
      var c = diaEdit().caminhada = diaEdit().caminhada || {};
      c.ativa = cam.checked; $('#ed-cam-campos', root).hidden = !cam.checked; sujar();
    });
    [['#ed-cam-min', 'minutos'], ['#ed-cam-video', 'video'], ['#ed-cam-orient', 'orientacao']].forEach(function (p) {
      $(p[0], root).addEventListener('input', function (ev) { var c = diaEdit().caminhada = diaEdit().caminhada || {}; c[p[1]] = p[1] === 'minutos' ? Number(ev.target.value) || '' : ev.target.value.trim(); sujar(); });
    });
    $('#ed-obs', root).addEventListener('input', function (ev) { diaEdit().observacao = ev.target.value.trim(); sujar(); });
    $('#ed-agua', root).addEventListener('input', function (ev) { S.planoEdit.aguaMeta = Math.max(1, Math.min(16, Number(ev.target.value) || 8)); sujar(); });
    $('#ed-agua-obs', root).addEventListener('input', function (ev) { S.planoEdit.aguaObs = ev.target.value.trim(); sujar(); });
    $('#ed-salvar', root).addEventListener('click', salvarPlano);
    $('#ed-limpar', root).addEventListener('click', function () {
      if (!confirm('Tirar todos os exercícios de ' + DIAS.find(function (x) { return x.id === S.diaEdit; }).nome.toLowerCase() + '?')) return;
      S.planoEdit.dias[S.diaEdit] = {}; sujar(); renderPlano();
    });
    $('#ed-copiar', root).addEventListener('click', copiarDia);
  }
  async function salvarPlano() {
    var btn = $('#ed-salvar'); btn.disabled = true;
    try {
      var dados = { alunoId: S.atual.id, dias: S.planoEdit.dias, aguaMeta: S.planoEdit.aguaMeta || 8, aguaObs: S.planoEdit.aguaObs || '', atualizadoEm: Date.now(), atualizadoPor: S.sessao.nome || '' };
      await DB.set(C.planos, S.atual.id, dados);
      Object.assign(S.planoEdit, dados);
      S.planoSujo = false;
      toast('Plano salvo. O aluno já vê as mudanças.');
      renderPlano();
    } catch (e) { falhaBanco(e); } finally { btn.disabled = false; }
  }
  function copiarDia() {
    var origem = S.diaEdit;
    abrirModal('Copiar ' + DIAS.find(function (x) { return x.id === origem; }).nome.toLowerCase() + ' para…',
      '<p class="muted">Os dias marcados ficam iguais a este (o que já havia neles é substituído).</p><div class="check-list">' +
      ORDEM_DIAS.filter(function (d) { return d !== origem; }).map(function (d) { return '<label><input type="checkbox" value="' + d + '"/> ' + DIAS.find(function (x) { return x.id === d; }).nome + '</label>'; }).join('') +
      '</div><div class="modal__acts"><button type="button" class="btn btn--ghost" data-fechar>Cancelar</button><button type="button" class="btn btn--primary" id="copiar-ok">Copiar</button></div>', function (root) {
        $('#copiar-ok', root).addEventListener('click', function () {
          var alvo = $$('input:checked', root).map(function (i) { return i.value; });
          if (!alvo.length) { toast('Marque pelo menos um dia.'); return; }
          alvo.forEach(function (d) { S.planoEdit.dias[d] = deepCopy(S.planoEdit.dias[origem] || {}); });
          sujar(); fecharModal(); renderPlano(); toast('Copiado. Não esqueça de salvar o plano.');
        });
      });
  }
  function nomeLista(id) { var l = LISTAS.find(function (x) { return x.id === id; }); return l ? l.titulo : id; }
  function escolherDaBiblioteca(listaId) {
    var doBloco = S.exercicios.filter(function (e) { return e.bloco === listaId; });
    var outros = S.exercicios.filter(function (e) { return e.bloco !== listaId; });
    var item = function (e) { return '<button type="button" class="pick" data-pick="' + esc(e.id) + '"><span><b>' + esc(e.nome) + (e.video ? ' 🎬' : '') + '</b><span>' + esc(nomeLista(e.bloco)) + (e.orientacao ? ' · ' + esc(e.orientacao.slice(0, 90)) : '') + '</span></span><span aria-hidden="true">+</span></button>'; };
    abrirModal('Adicionar em “' + nomeLista(listaId) + '”',
      (S.exercicios.length ? '<input class="field" id="pick-busca" type="search" placeholder="Buscar exercício" aria-label="Buscar exercício"/><div class="pick-list" id="pick-lista">' +
        doBloco.map(item).join('') + (outros.length ? '<p class="muted" style="margin-top:8px">De outras partes do dia</p>' + outros.map(item).join('') : '') + '</div>'
        : '<div class="empty">A biblioteca ainda está vazia. Crie os exercícios na aba “Biblioteca de exercícios” ou use “+ Novo”.</div>') +
      '<div class="modal__acts"><button type="button" class="btn btn--ghost" data-fechar>Fechar</button></div>', function (root) {
        var busca = $('#pick-busca', root);
        if (busca) busca.addEventListener('input', function () {
          var q = norm(busca.value);
          $$('[data-pick]', root).forEach(function (b) { b.hidden = q && norm(b.textContent).indexOf(q) < 0; });
        });
        $$('[data-pick]', root).forEach(function (b) {
          b.addEventListener('click', function () {
            var e = S.exercicios.find(function (x) { return x.id === b.getAttribute('data-pick'); });
            var arr = diaEdit()[listaId] = diaEdit()[listaId] || [];
            arr.push({ exId: e.id, nome: e.nome, orientacao: e.orientacao || '', video: e.video || '' });
            sujar(); renderPlano(); toast('“' + e.nome + '” adicionado.');
          });
        });
      });
  }
  function editarItem(listaId, i) {
    var arr = diaEdit()[listaId] = diaEdit()[listaId] || [];
    var ex = i >= 0 ? arr[i] : { nome: '', orientacao: '', video: '' };
    abrirModal(i >= 0 ? 'Editar exercício do dia' : 'Novo exercício em “' + nomeLista(listaId) + '”',
      '<form id="f-item" novalidate><label for="fi-nome">Nome do exercício</label><input class="field" id="fi-nome" value="' + esc(ex.nome) + '" required maxlength="120"/>' +
      '<label for="fi-orient">Orientação (séries, tempo, cuidados)</label><textarea class="field" id="fi-orient" rows="4" maxlength="1200">' + esc(ex.orientacao) + '</textarea>' +
      '<label for="fi-video">Vídeo (link do YouTube ou Google Drive)</label><input class="field" id="fi-video" value="' + esc(ex.video) + '" placeholder="https://youtu.be/…"/>' +
      (i < 0 ? '<label class="switch" style="margin-top:14px"><input type="checkbox" id="fi-bib" checked/> Guardar também na biblioteca</label>' : '<p class="muted" style="margin-top:10px">A mudança vale só para este dia deste aluno.</p>') +
      '<p class="erro" id="fi-erro" hidden></p><div class="modal__acts"><button type="button" class="btn btn--ghost" data-fechar>Cancelar</button><button class="btn btn--primary" type="submit">' + (i >= 0 ? 'Atualizar' : 'Adicionar') + '</button></div></form>', function (root) {
        $('#f-item', root).addEventListener('submit', async function (ev) {
          ev.preventDefault();
          var nome = $('#fi-nome', root).value.trim(), video = $('#fi-video', root).value.trim();
          if (nome.length < 2) { $('#fi-erro', root).textContent = 'Informe o nome do exercício.'; $('#fi-erro', root).hidden = false; return; }
          if (video && !videoInfo(video)) { $('#fi-erro', root).textContent = 'O link do vídeo precisa começar com https://'; $('#fi-erro', root).hidden = false; return; }
          var novo = Object.assign({}, ex, { nome: nome, orientacao: $('#fi-orient', root).value.trim(), video: video });
          if (i >= 0) arr[i] = novo;
          else {
            if ($('#fi-bib', root).checked) {
              var id = uid('ex');
              var reg = { nome: nome, bloco: listaId, orientacao: novo.orientacao, video: video, criadoPor: S.sessao.nome || '', criadoEm: Date.now() };
              try { await DB.set(C.exercicios, id, reg); S.exercicios.push(Object.assign({ id: id }, reg)); novo.exId = id; renderBiblioteca(); } catch (e) { falhaBanco(e); }
            }
            arr.push(novo);
          }
          sujar(); fecharModal(); renderPlano();
        });
      });
  }

  /* ── Avaliação do Programa Longev ── */
  function renderAvaliacaoPainel() {
    var a = S.atual;
    $('#pf-avaliacao').innerHTML = '<section class="card">' +
      (a.avaliacao ? avaliacaoHtml(a.avaliacao) + '<p class="muted" style="margin-top:14px">Puxada do Programa Longev em ' + esc(quando(a.avaliacao.puxadaEm)) + (a.avaliacao.puxadaPor ? ' por ' + esc(a.avaliacao.puxadaPor) : '') + '. O aluno vê esta avaliação em “Minha avaliação”.</p>'
        : '<h2 class="card__title">Avaliação do aluno</h2><p class="muted">Puxe a avaliação que já está feita no Programa Longev para ela ficar disponível para o aluno.</p>') +
      '<div class="modal__acts" style="justify-content:flex-start"><button type="button" class="btn btn--primary" id="puxar-av">' + (a.avaliacao ? 'Puxar outra avaliação' : 'Puxar do Programa Longev') + '</button>' +
      (a.avaliacao ? '<button type="button" class="btn btn--danger" id="tirar-av">Tirar avaliação</button>' : '') + '</div></section>';
    $('#puxar-av').addEventListener('click', puxarAvaliacao);
    var tirar = $('#tirar-av');
    if (tirar) tirar.addEventListener('click', async function () {
      if (!confirm('Tirar a avaliação da ficha deste aluno? Ela continua guardada no Programa Longev.')) return;
      try {
        await DB.set(C.alunos, a.id, { avaliacao: firebase.firestore && !TESTE ? firebase.firestore.FieldValue.delete() : null }, true);
        delete a.avaliacao; renderAvaliacaoPainel(); renderAlunos();
      } catch (e) { falhaBanco(e); }
    });
  }
  var credLongev = null; // fica só na memória desta aba
  async function chamarLongev(caminho, corpo) {
    var r = await fetch(LONGEV_API + '/' + caminho, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    var j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(j.error || 'O Programa Longev não respondeu. Tente de novo em instantes.');
    return j;
  }
  function puxarAvaliacao() {
    var a = S.atual;
    var passo1 = function () {
      abrirModal('Puxar avaliação do Programa Longev',
        '<form id="f-longev" novalidate><p class="muted">Confirme com o seu usuário e senha <b>do Programa Longev</b>. Você vê só as avaliações do Espaço Saúde que já pode ver lá.</p>' +
        '<label for="fl-usuario">Usuário do Programa Longev</label><input class="field" id="fl-usuario" autocomplete="username" autocapitalize="none" value="' + esc((credLongev && credLongev.usuario) || S.sessao.usuario || '') + '" required/>' +
        '<label for="fl-senha">Senha do Programa Longev</label><input class="field" id="fl-senha" type="password" autocomplete="current-password" required/>' +
        '<p class="erro" id="fl-erro" hidden></p><div class="modal__acts"><button type="button" class="btn btn--ghost" data-fechar>Cancelar</button><button class="btn btn--primary" type="submit">Ver avaliações</button></div></form>', function (root) {
          $('#f-longev', root).addEventListener('submit', async function (ev) {
            ev.preventDefault();
            var erro = $('#fl-erro', root); erro.hidden = true;
            var cred = { usuario: $('#fl-usuario', root).value.trim(), senha: $('#fl-senha', root).value };
            if (!cred.usuario || !cred.senha) { erro.textContent = 'Informe usuário e senha.'; erro.hidden = false; return; }
            loading(true);
            try { var j = await chamarLongev('avaliacoes', cred); credLongev = cred; passo2(j.avaliacoes || []); }
            catch (e) { erro.textContent = e.message; erro.hidden = false; }
            finally { loading(false); }
          });
        });
    };
    var passo2 = function (lista) {
      var alvo = norm(a.nome);
      var pontos = function (x) { var n = norm(x.aluno); return n === alvo ? 3 : (n.indexOf(alvo.split(' ')[0]) === 0 ? 1 : 0); };
      lista.sort(function (x, y) { return pontos(y) - pontos(x) || String(y.data).localeCompare(String(x.data)); });
      var fmt = function (iso) { return iso ? iso.split('-').reverse().join('/') : ''; };
      abrirModal('Escolha a avaliação de ' + primeiroNome(a.nome),
        (lista.length ? '<input class="field" id="av-busca" type="search" placeholder="Buscar pelo nome" aria-label="Buscar avaliação"/><div class="pick-list">' + lista.map(function (x) {
          return '<button type="button" class="pick" data-av="' + esc(x.id) + '"><span><b>' + esc(x.aluno) + (pontos(x) === 3 ? ' <span class="tag">mesmo nome</span>' : '') + '</b><span>' + esc(x.tipo) + ' · ' + esc(fmt(x.data)) + (x.avaliador ? ' · ' + esc(x.avaliador) : '') + '</span></span><span aria-hidden="true">›</span></button>';
        }).join('') + '</div>' : '<div class="empty">Nenhuma avaliação do Espaço Saúde disponível para este usuário no Programa Longev.</div>') +
        '<p class="erro" id="av-erro" hidden></p><div class="modal__acts"><button type="button" class="btn btn--ghost" data-fechar>Fechar</button></div>', function (root) {
          var busca = $('#av-busca', root);
          if (busca) {
            busca.value = a.nome;
            var filtrar = function () { var q = norm(busca.value); $$('[data-av]', root).forEach(function (b) { b.hidden = q && norm(b.textContent).indexOf(q) < 0; }); };
            busca.addEventListener('input', filtrar);
            if (lista.some(function (x) { return pontos(x) === 3; })) filtrar(); else busca.value = '';
          }
          $$('[data-av]', root).forEach(function (b) {
            b.addEventListener('click', async function () {
              loading(true);
              try {
                var j = await chamarLongev('avaliacao', Object.assign({ id: Number(b.getAttribute('data-av')) }, credLongev));
                var av = Object.assign({}, j.avaliacao, { puxadaEm: Date.now(), puxadaPor: S.sessao.nome || '' });
                await DB.set(C.alunos, a.id, { avaliacao: av, atualizadoEm: Date.now() }, true);
                a.avaliacao = av;
                fecharModal(); renderAvaliacaoPainel(); renderAlunos();
                toast('Avaliação puxada. O aluno já pode ver em “Minha avaliação”.');
              } catch (e) { var er = $('#av-erro', root); if (er) { er.textContent = e.message || 'Não foi possível puxar.'; er.hidden = false; } else falhaBanco(e); }
              finally { loading(false); }
            });
          });
        });
    };
    passo1();
  }

  /* ── Mensagens ── */
  async function renderChatPainel(marcarLidas) {
    var a = S.atual; if (!a) return;
    var lista = msgsDoAluno(S.mensagens, a.id);
    var box = $('#pf-chat');
    box.innerHTML = chatHtml(lista, 'equipe');
    box.scrollTop = box.scrollHeight;
    if (marcarLidas) {
      lista.filter(function (m) { return m.de === 'aluno' && !m.lidaEquipe; }).forEach(function (m) {
        m.lidaEquipe = true; DB.set(C.mensagens, m.id, { lidaEquipe: true }, true).catch(function () {});
      });
      badgeEquipe(); renderAlunos(); renderInbox();
    }
  }
  $('#pf-chat-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var txt = $('#pf-chat-texto').value.trim(); if (!txt || !S.atual) return;
    var id = uid('m'), m = { alunoId: S.atual.id, alunoNome: S.atual.nome, de: 'equipe', autor: S.sessao.nome || 'Equipe Espaço Saúde', autorId: S.sessao.id, texto: txt.slice(0, 1500), criadoEm: Date.now(), lidaEquipe: true, lidaAluno: false };
    try { await DB.set(C.mensagens, id, m); S.mensagens.push(Object.assign({ id: id }, m)); $('#pf-chat-texto').value = ''; renderChatPainel(true); toast('Resposta enviada.'); }
    catch (e) { falhaBanco(e); }
  });
  function renderInbox() {
    var porAluno = {};
    S.mensagens.forEach(function (m) { (porAluno[m.alunoId] = porAluno[m.alunoId] || []).push(m); });
    var ids = Object.keys(porAluno).sort(function (x, y) {
      var ux = Math.max.apply(null, porAluno[x].map(function (m) { return m.criadoEm || 0; }));
      var uy = Math.max.apply(null, porAluno[y].map(function (m) { return m.criadoEm || 0; }));
      return (naoLidasDe(y) ? 1 : 0) - (naoLidasDe(x) ? 1 : 0) || uy - ux;
    });
    if (!ids.length) { $('#pf-inbox').innerHTML = '<div class="empty">Nenhuma mensagem dos alunos ainda.</div>'; return; }
    $('#pf-inbox').innerHTML = ids.map(function (id) {
      var ms = porAluno[id].slice().sort(function (a, b) { return (b.criadoEm || 0) - (a.criadoEm || 0); });
      var a = S.alunos.find(function (x) { return x.id === id; }) || { nome: ms[0].alunoNome };
      var n = naoLidasDe(id);
      return '<button type="button" class="row-card" data-inbox="' + esc(id) + '"><span class="avatar">' + esc(iniciais(a.nome)) + '</span><span class="row-card__main"><b>' + esc(a.nome) +
        (n ? '<span class="tag tag--warn">' + n + ' nova' + (n > 1 ? 's' : '') + '</span>' : '') + '</b><span>' + esc(ms[0].de === 'equipe' ? 'Você: ' : '') + esc(ms[0].texto) + ' · ' + esc(quando(ms[0].criadoEm)) + '</span></span><span aria-hidden="true">›</span></button>';
    }).join('');
    $$('#pf-inbox [data-inbox]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var id = b.getAttribute('data-inbox');
        if (!S.alunos.some(function (x) { return x.id === id; })) { toast('Este aluno não está mais cadastrado.'); return; }
        await abrirAlunoPainel(id); paTab('mensagens');
      });
    });
  }

  /* ── Dados e acesso do aluno ── */
  function renderAcesso() {
    var a = S.atual;
    $('#pf-acesso').innerHTML = '<section class="card"><h2 class="card__title">Dados do aluno</h2><div id="acesso-form"></div></section>' +
      '<section class="card" style="margin-top:14px"><h2 class="card__title">Acesso</h2><p class="muted">Usuário: <b>' + esc(a.usuario) + '</b>' + (a.ultimoAcesso ? ' · último acesso ' + esc(quando(a.ultimoAcesso)) : ' · ainda não entrou') + '</p>' +
      '<div class="modal__acts" style="justify-content:flex-start"><button type="button" class="btn btn--ghost" id="nova-senha">Criar nova senha</button>' +
      '<button type="button" class="btn btn--ghost" id="pausar">' + (a.ativo === false ? 'Reativar acesso' : 'Pausar acesso') + '</button>' +
      (isAdm() || a.profissionalId === S.sessao.id ? '<button type="button" class="btn btn--danger" id="excluir-aluno">Excluir aluno</button>' : '') + '</div>' +
      (isAdm() ? '<label for="trocar-prof">Professor responsável</label><select class="field field--auto" id="trocar-prof"><option value="">Carregando…</option></select>' : '') + '</section>';
    $('#acesso-form').innerHTML = formAlunoHtml(a).replace('<button type="button" class="btn btn--ghost" data-fechar>Cancelar</button>', '');
    $('#f-aluno').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var dados = { nome: $('#fa-nome').value.trim(), whatsapp: $('#fa-whats').value.trim(), nascimento: $('#fa-nasc').value, observacoes: $('#fa-obs').value.trim(), atualizadoEm: Date.now() };
      if (dados.nome.length < 3) { $('#fa-erro').textContent = 'Informe o nome do aluno.'; $('#fa-erro').hidden = false; return; }
      try { await DB.set(C.alunos, a.id, dados, true); Object.assign(a, dados); toast('Dados salvos.'); abrirAlunoPainelCabecalho(); renderAlunos(); } catch (e) { falhaBanco(e); }
    });
    $('#nova-senha').addEventListener('click', async function () {
      var senha = prompt('Nova senha para ' + primeiroNome(a.nome) + ' (pelo menos 4 caracteres):', String(Math.floor(1000 + Math.random() * 9000)));
      if (senha == null) return;
      senha = senha.trim();
      if (senha.length < 4) { toast('A senha precisa ter pelo menos 4 caracteres.'); return; }
      var sal = uid('s');
      try { await DB.set(C.alunos, a.id, { sal: sal, senhaHash: await hashSenha(senha, sal), atualizadoEm: Date.now() }, true); mostrarCredenciais({ usuario: a.usuario, senha: senha, nome: a.nome, whatsapp: a.whatsapp }); }
      catch (e) { falhaBanco(e); }
    });
    $('#pausar').addEventListener('click', async function () {
      var ativo = a.ativo === false;
      try { await DB.set(C.alunos, a.id, { ativo: ativo, atualizadoEm: Date.now() }, true); a.ativo = ativo; renderAcesso(); renderAlunos(); toast(ativo ? 'Acesso reativado.' : 'Acesso pausado. O aluno não consegue entrar até reativar.'); }
      catch (e) { falhaBanco(e); }
    });
    var del = $('#excluir-aluno');
    if (del) del.addEventListener('click', async function () {
      if (!confirm('Excluir ' + a.nome + '? O plano, os registros e as mensagens deste aluno também serão apagados. Isso não pode ser desfeito.')) return;
      loading(true);
      try {
        await DB.del(C.planos, a.id).catch(function () {});
        var ms = S.mensagens.filter(function (m) { return m.alunoId === a.id; });
        await Promise.all(ms.map(function (m) { return DB.del(C.mensagens, m.id).catch(function () {}); }));
        var regs = await DB.list(C.registros, 'alunoId', a.id).catch(function () { return []; });
        await Promise.all(regs.map(function (r) { return DB.del(C.registros, r.id).catch(function () {}); }));
        await DB.del(C.alunos, a.id);
        S.alunos = S.alunos.filter(function (x) { return x.id !== a.id; });
        S.mensagens = S.mensagens.filter(function (m) { return m.alunoId !== a.id; });
        S.planoSujo = false; S.atual = null;
        pfTab('alunos'); renderAlunos(); renderInbox(); badgeEquipe(); toast('Aluno excluído.');
      } catch (e) { falhaBanco(e); } finally { loading(false); }
    });
    var sel = $('#trocar-prof');
    if (sel) usuariosEquipe().then(function (eq) {
      sel.innerHTML = eq.filter(function (u) { return u.ativo; }).sort(function (x, y) { return String(x.nome).localeCompare(String(y.nome), 'pt-BR'); })
        .map(function (u) { return '<option value="' + esc(u.id) + '"' + (u.id === a.profissionalId ? ' selected' : '') + '>' + esc(u.nome) + '</option>'; }).join('');
      sel.addEventListener('change', async function () {
        var u = eq.find(function (x) { return x.id === sel.value; });
        try { await DB.set(C.alunos, a.id, { profissionalId: u.id, profissionalNome: u.nome }, true); a.profissionalId = u.id; a.profissionalNome = u.nome; abrirAlunoPainelCabecalho(); renderAlunos(); toast('Professor responsável: ' + u.nome + '.'); }
        catch (e) { falhaBanco(e); }
      });
    }).catch(function () { sel.innerHTML = '<option>Não foi possível carregar a equipe</option>'; });
  }
  function abrirAlunoPainelCabecalho() {
    var a = S.atual;
    $('#pf-aluno-head').innerHTML = '<span class="avatar">' + esc(iniciais(a.nome)) + '</span><div><h2>' + esc(a.nome) + '</h2><p class="muted">Usuário: ' + esc(a.usuario) + ' · Professor: ' + esc(a.profissionalNome || '—') + '</p></div>';
  }

  /* ── Biblioteca de exercícios ── */
  $('#bib-filtro').innerHTML = '<option value="">Todas as partes do dia</option>' + LISTAS.map(function (l) { return '<option value="' + l.id + '">' + esc(l.titulo) + '</option>'; }).join('');
  $('#bib-filtro').addEventListener('change', renderBiblioteca);
  function renderBiblioteca() {
    var f = $('#bib-filtro').value;
    $('#bib-seed').hidden = S.exercicios.length > 0;
    var lista = S.exercicios.filter(function (e) { return !f || e.bloco === f; });
    var grupos = LISTAS.filter(function (l) { return !f || l.id === f; }).map(function (l) {
      var itens = lista.filter(function (e) { return e.bloco === l.id; }).sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
      if (!itens.length) return '';
      return '<h3 style="margin-top:14px">' + esc(l.titulo) + '</h3>' + itens.map(function (e) {
        return '<div class="ed-item"><div><b>' + esc(e.nome) + (e.video ? ' 🎬' : ' <span class="tag tag--warn">sem vídeo</span>') + '</b>' + (e.orientacao ? '<span>' + esc(e.orientacao) + '</span>' : '') + '</div><div class="ed-item__acts">' +
          '<button type="button" class="btn btn--ghost btn--small" data-bib-edit="' + esc(e.id) + '">Editar</button><button type="button" class="btn btn--danger btn--small" data-bib-del="' + esc(e.id) + '">Excluir</button></div></div>';
      }).join('');
    }).join('');
    $('#bib-lista').innerHTML = grupos || '<div class="empty">Nenhum exercício ' + (f ? 'nesta parte do dia' : 'na biblioteca') + ' ainda.</div>';
    $$('[data-bib-edit]').forEach(function (b) { b.addEventListener('click', function () { formExercicio(S.exercicios.find(function (x) { return x.id === b.getAttribute('data-bib-edit'); })); }); });
    $$('[data-bib-del]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var e = S.exercicios.find(function (x) { return x.id === b.getAttribute('data-bib-del'); });
        if (!confirm('Excluir “' + e.nome + '” da biblioteca? Os planos que já têm este exercício continuam com ele.')) return;
        try { await DB.del(C.exercicios, e.id); S.exercicios = S.exercicios.filter(function (x) { return x.id !== e.id; }); renderBiblioteca(); } catch (er) { falhaBanco(er); }
      });
    });
  }
  function formExercicio(e) {
    e = e || { nome: '', bloco: $('#bib-filtro').value || 'principal', orientacao: '', video: '' };
    abrirModal(e.id ? 'Editar exercício' : 'Novo exercício',
      '<form id="f-ex" novalidate><label for="fe-nome">Nome do exercício</label><input class="field" id="fe-nome" value="' + esc(e.nome) + '" required maxlength="120"/>' +
      '<label for="fe-bloco">Parte do dia</label><select class="field" id="fe-bloco">' + LISTAS.map(function (l) { return '<option value="' + l.id + '"' + (l.id === e.bloco ? ' selected' : '') + '>' + esc(l.titulo) + '</option>'; }).join('') + '</select>' +
      '<label for="fe-orient">Orientação (como fazer, séries, tempo, cuidados)</label><textarea class="field" id="fe-orient" rows="5" maxlength="1200">' + esc(e.orientacao) + '</textarea>' +
      '<label for="fe-video">Vídeo (link do YouTube ou Google Drive)</label><input class="field" id="fe-video" value="' + esc(e.video) + '" placeholder="https://youtu.be/…"/>' +
      (e.id ? '<label class="switch" style="margin-top:14px"><input type="checkbox" id="fe-planos"/> Atualizar também nos planos dos alunos que já têm este exercício</label>' : '') +
      '<p class="erro" id="fe-erro" hidden></p><div class="modal__acts"><button type="button" class="btn btn--ghost" data-fechar>Cancelar</button><button class="btn btn--primary" type="submit">Salvar</button></div></form>', function (root) {
        $('#f-ex', root).addEventListener('submit', async function (ev) {
          ev.preventDefault();
          var erro = $('#fe-erro', root); erro.hidden = true;
          var reg = { nome: $('#fe-nome', root).value.trim(), bloco: $('#fe-bloco', root).value, orientacao: $('#fe-orient', root).value.trim(), video: $('#fe-video', root).value.trim(), atualizadoEm: Date.now() };
          if (reg.nome.length < 2) { erro.textContent = 'Informe o nome do exercício.'; erro.hidden = false; return; }
          if (reg.video && !videoInfo(reg.video)) { erro.textContent = 'O link do vídeo precisa começar com https://'; erro.hidden = false; return; }
          loading(true);
          try {
            var id = e.id || uid('ex');
            if (!e.id) { reg.criadoPor = S.sessao.nome || ''; reg.criadoEm = Date.now(); }
            await DB.set(C.exercicios, id, reg, !!e.id);
            if (e.id) Object.assign(e, reg); else S.exercicios.push(Object.assign({ id: id }, reg));
            var atualizarPlanos = $('#fe-planos', root) && $('#fe-planos', root).checked;
            if (atualizarPlanos) {
              var planos = await DB.list(C.planos);
              var n = 0;
              await Promise.all(planos.map(function (p) {
                var mudou = false;
                Object.keys(p.dias || {}).forEach(function (d) {
                  LISTAS.forEach(function (l) {
                    (p.dias[d][l.id] || []).forEach(function (it) { if (it.exId === id) { it.nome = reg.nome; it.orientacao = reg.orientacao; it.video = reg.video; mudou = true; } });
                  });
                });
                if (!mudou) return null;
                n++;
                return DB.set(C.planos, p.id, { dias: p.dias, atualizadoEm: Date.now(), atualizadoPor: S.sessao.nome || '' }, true);
              }));
              toast('Exercício salvo e atualizado em ' + n + ' plano' + (n === 1 ? '' : 's') + '.');
            } else toast('Exercício salvo.');
            fecharModal(); renderBiblioteca();
          } catch (er) { falhaBanco(er); } finally { loading(false); }
        });
      });
  }
  $('#bib-novo').addEventListener('click', function () { formExercicio(); });
  $('#bib-seed').addEventListener('click', async function () {
    if (!confirm('Criar ' + EXERCICIOS_INICIAIS.length + ' exercícios de partida (só com o texto da orientação)? Depois vocês colocam os vídeos e ajustam como quiserem.')) return;
    loading(true);
    try {
      for (var i = 0; i < EXERCICIOS_INICIAIS.length; i++) {
        var id = 'ex_ini_' + String(i + 1).padStart(2, '0');
        var reg = Object.assign({ video: '', criadoPor: S.sessao.nome || '', criadoEm: Date.now() }, EXERCICIOS_INICIAIS[i]);
        await DB.set(C.exercicios, id, reg);
        S.exercicios.push(Object.assign({ id: id }, reg));
      }
      renderBiblioteca(); toast('Biblioteca inicial criada.');
    } catch (e) { falhaBanco(e); } finally { loading(false); }
  });

  /* ── Dicas ── */
  function renderDicas() {
    var lista = (S.dicasEquipe || []).slice().sort(function (a, b) { return String(a.tipo).localeCompare(String(b.tipo)) || String(a.titulo).localeCompare(String(b.titulo), 'pt-BR'); });
    $('#dica-seed').hidden = lista.length > 0;
    $('#dica-lista').innerHTML = lista.length ? lista.map(function (d) {
      return '<div class="ed-item"><div><b>' + esc(d.titulo) + ' <span class="tag">' + esc(TIPOS_DICA[d.tipo] || d.tipo) + '</span>' + (d.ativo === false ? '<span class="tag tag--off">oculta</span>' : '') + '</b><span>' + esc(d.texto) + '</span></div><div class="ed-item__acts">' +
        '<button type="button" class="btn btn--ghost btn--small" data-dica-edit="' + esc(d.id) + '">Editar</button><button type="button" class="btn btn--danger btn--small" data-dica-del="' + esc(d.id) + '">Excluir</button></div></div>';
    }).join('') : '<div class="empty">Ainda não há dicas cadastradas. Enquanto isso, os alunos veem as dicas padrão de água, saúde e bem-estar. Use “Criar as dicas iniciais” para editá-las.</div>';
    $$('[data-dica-edit]').forEach(function (b) { b.addEventListener('click', function () { formDica(S.dicasEquipe.find(function (x) { return x.id === b.getAttribute('data-dica-edit'); })); }); });
    $$('[data-dica-del]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var d = S.dicasEquipe.find(function (x) { return x.id === b.getAttribute('data-dica-del'); });
        if (!confirm('Excluir a dica “' + d.titulo + '”?')) return;
        try { await DB.del(C.dicas, d.id); S.dicasEquipe = S.dicasEquipe.filter(function (x) { return x.id !== d.id; }); renderDicas(); } catch (e) { falhaBanco(e); }
      });
    });
  }
  function formDica(d) {
    d = d || { tipo: 'agua', titulo: '', texto: '', ativo: true };
    abrirModal(d.id ? 'Editar dica' : 'Nova dica',
      '<form id="f-dica" novalidate><label for="fd-tipo">Tipo</label><select class="field" id="fd-tipo">' + Object.keys(TIPOS_DICA).map(function (k) { return '<option value="' + k + '"' + (k === d.tipo ? ' selected' : '') + '>' + TIPOS_DICA[k] + '</option>'; }).join('') + '</select>' +
      '<label for="fd-titulo">Título</label><input class="field" id="fd-titulo" value="' + esc(d.titulo) + '" maxlength="90" required/>' +
      '<label for="fd-texto">Texto</label><textarea class="field" id="fd-texto" rows="4" maxlength="600" required>' + esc(d.texto) + '</textarea>' +
      '<label class="switch" style="margin-top:14px"><input type="checkbox" id="fd-ativo"' + (d.ativo !== false ? ' checked' : '') + '/> Mostrar para os alunos</label>' +
      '<p class="erro" id="fd-erro" hidden></p><div class="modal__acts"><button type="button" class="btn btn--ghost" data-fechar>Cancelar</button><button class="btn btn--primary" type="submit">Salvar</button></div></form>', function (root) {
        $('#f-dica', root).addEventListener('submit', async function (ev) {
          ev.preventDefault();
          var reg = { tipo: $('#fd-tipo', root).value, titulo: $('#fd-titulo', root).value.trim(), texto: $('#fd-texto', root).value.trim(), ativo: $('#fd-ativo', root).checked, atualizadoEm: Date.now() };
          if (!reg.titulo || !reg.texto) { $('#fd-erro', root).textContent = 'Preencha o título e o texto.'; $('#fd-erro', root).hidden = false; return; }
          try {
            var id = d.id || uid('dica');
            await DB.set(C.dicas, id, reg, !!d.id);
            if (d.id) Object.assign(d, reg); else S.dicasEquipe.push(Object.assign({ id: id }, reg));
            fecharModal(); renderDicas();
          } catch (e) { falhaBanco(e); }
        });
      });
  }
  $('#dica-nova').addEventListener('click', function () { formDica(); });
  $('#dica-seed').addEventListener('click', async function () {
    loading(true);
    try {
      for (var i = 0; i < DICAS_INICIAIS.length; i++) {
        var id = 'dica_ini_' + String(i + 1).padStart(2, '0');
        var reg = Object.assign({ ativo: true, atualizadoEm: Date.now() }, DICAS_INICIAIS[i]);
        await DB.set(C.dicas, id, reg);
        S.dicasEquipe.push(Object.assign({ id: id }, reg));
      }
      renderDicas(); toast('Dicas criadas. Edite como quiser.');
    } catch (e) { falhaBanco(e); } finally { loading(false); }
  });

  /* ───────────────────────── Conteúdo de partida ───────────────────────── */
  var DICAS_INICIAIS = [
    { tipo: 'agua', titulo: 'Comece o dia com um copo de água', texto: 'Deixe um copo ou uma garrafa ao lado da cama e beba ao acordar, antes do café.' },
    { tipo: 'agua', titulo: 'Não espere sentir sede', texto: 'Com o passar dos anos a sensação de sede diminui. Beba aos poucos ao longo do dia, mesmo sem vontade.' },
    { tipo: 'agua', titulo: 'Garrafa à vista', texto: 'Uma garrafa sempre por perto, na mesa ou na bolsa, lembra você de beber água. Marque aqui cada copo do dia.' },
    { tipo: 'agua', titulo: 'Água também está no prato', texto: 'Frutas, legumes, sopas e chás sem açúcar ajudam na hidratação. Se o seu médico orientou limitar líquidos, siga a orientação dele.' },
    { tipo: 'saude', titulo: 'Levante com calma', texto: 'Ao acordar, sente na beira da cama, respire algumas vezes e só depois fique em pé. Isso evita tontura e quedas.' },
    { tipo: 'saude', titulo: 'Casa segura', texto: 'Mantenha o caminho até o banheiro iluminado à noite e sem tapetes soltos. Pequenos ajustes previnem quedas.' },
    { tipo: 'saude', titulo: 'Sapato firme', texto: 'Para caminhar e treinar, prefira calçado fechado, leve e com sola antiderrapante.' },
    { tipo: 'saude', titulo: 'Conte para a equipe', texto: 'Mudou algum remédio, sentiu dor diferente ou passou mal? Avise a gente em “Fale com a gente” antes do próximo treino.' },
    { tipo: 'bemestar', titulo: 'Uma pausa para respirar', texto: 'Três vezes ao dia, pare um minuto: inspire pelo nariz contando até 4 e solte pela boca contando até 6.' },
    { tipo: 'bemestar', titulo: 'Sol da manhã', texto: 'Uns minutos de sol pela manhã, com proteção, ajudam o humor e o sono. Aproveite para uma caminhada leve.' },
    { tipo: 'bemestar', titulo: 'Rotina para dormir', texto: 'Tente deitar e levantar sempre no mesmo horário. Diminua as telas uma hora antes de dormir e faça o relaxamento da noite.' },
    { tipo: 'bemestar', titulo: 'Movimento é companhia', texto: 'Chame alguém da família ou um amigo para a caminhada. Conversar enquanto se move faz bem para o corpo e para a cabeça.' }
  ];
  var EXERCICIOS_INICIAIS = [
    { bloco: 'coluna', nome: 'Abraço dos joelhos', orientacao: 'Deitado de barriga para cima, traga um joelho de cada vez em direção ao peito e abrace. Segure 15 segundos respirando devagar.\n3 vezes de cada lado.' },
    { bloco: 'coluna', nome: 'Balanço dos joelhos', orientacao: 'Deitado, joelhos dobrados e pés apoiados na cama. Leve os dois joelhos devagar para um lado e depois para o outro, sem forçar.\n10 vezes.' },
    { bloco: 'coluna', nome: 'Espreguiçar', orientacao: 'Ainda deitado, estique os braços acima da cabeça e as pernas, como quem se espreguiça. Segure 5 segundos e solte.\n5 vezes.' },
    { bloco: 'coluna', nome: 'Pés e mãos acordando', orientacao: 'Gire os tornozelos e os punhos para os dois lados e abra e feche as mãos.\n10 vezes cada.' },
    { bloco: 'respiracao', nome: 'Respiração da barriga', orientacao: 'Sentado ou deitado, uma mão na barriga. Puxe o ar pelo nariz enchendo a barriga e solte devagar pela boca.\n10 respirações.' },
    { bloco: 'respiracao', nome: 'Respiração 4 e 6', orientacao: 'Inspire pelo nariz contando até 4 e solte pela boca, como quem apaga uma vela devagar, contando até 6.\n2 minutos.' },
    { bloco: 'respiracao', nome: 'Braços com a respiração', orientacao: 'Sentado, suba os braços pela lateral enquanto puxa o ar e desça soltando o ar.\n8 vezes.' },
    { bloco: 'aquecimento', nome: 'Marcha no lugar', orientacao: 'Em pé, com apoio de uma cadeira se precisar, marche no lugar levantando os joelhos e balançando os braços.\n1 a 2 minutos.' },
    { bloco: 'aquecimento', nome: 'Círculos de ombros', orientacao: 'Gire os ombros para trás em círculos grandes e lentos, depois para a frente.\n10 vezes para cada lado.' },
    { bloco: 'aquecimento', nome: 'Toque lateral', orientacao: 'Em pé, dê um passo para o lado e volte, alternando os lados, no ritmo de uma música tranquila.\n1 minuto.' },
    { bloco: 'principal', nome: 'Sentar e levantar da cadeira', orientacao: 'Sente na ponta de uma cadeira firme, pés afastados. Levante sem usar as mãos (se precisar, use) e sente devagar.\n2 a 3 séries de 8 a 10 vezes.' },
    { bloco: 'principal', nome: 'Ponta dos pés com apoio', orientacao: 'Segurando no encosto de uma cadeira, suba na ponta dos pés e desça devagar.\n2 séries de 10 vezes.' },
    { bloco: 'principal', nome: 'Flexão na parede', orientacao: 'De frente para a parede, mãos apoiadas na altura dos ombros. Dobre os cotovelos aproximando o peito da parede e volte.\n2 séries de 8 a 10 vezes.' },
    { bloco: 'principal', nome: 'Equilíbrio com apoio', orientacao: 'Segurando na cadeira, fique em um pé só por até 10 segundos e troque. Se estiver fácil, solte uma das mãos.\n3 vezes de cada lado.' },
    { bloco: 'principal', nome: 'Caminhar em linha', orientacao: 'Perto de uma parede ou bancada, caminhe colocando um pé na frente do outro, como numa linha.\n2 idas e voltas.' },
    { bloco: 'relaxamento', nome: 'Alongamento da panturrilha', orientacao: 'Mãos na parede, uma perna atrás esticada e o calcanhar no chão. Segure 20 segundos e troque.\n2 vezes de cada lado.' },
    { bloco: 'relaxamento', nome: 'Alongamento lateral sentado', orientacao: 'Sentado, levante um braço e incline o tronco devagar para o lado oposto. Segure 15 segundos e troque.\n2 vezes de cada lado.' },
    { bloco: 'caminhada', nome: 'Caminhada leve', orientacao: 'Caminhe em local plano e seguro, em ritmo que dê para conversar. Comece com 10 a 15 minutos e aumente aos poucos, conforme a orientação do seu professor.' },
    { bloco: 'noite', nome: 'Relaxamento do corpo', orientacao: 'Deitado, feche os olhos e vá soltando o corpo dos pés à cabeça: contraia cada parte por 3 segundos e relaxe.\n5 minutos.' },
    { bloco: 'noite', nome: 'Respiração para dormir', orientacao: 'Já na cama, respire devagar pelo nariz, soltando o ar mais longo do que puxou. Pense em algo bom do seu dia.\n3 a 5 minutos.' }
  ];

  /* ───────────────────────── Início ───────────────────────── */
  async function iniciar() {
    var s = lerSessao();
    // Profissional que já entrou na Área do Profissional entra direto.
    if (!s) {
      try {
        var e = JSON.parse(localStorage.getItem(SESSAO_ESPACO) || 'null');
        if (e && e.id && e.usuario && e.senha) {
          var eq = await usuariosEquipe();
          var u = eq.find(function (x) { return x.id === e.id && String(x.senha).trim() === String(e.senha).trim() && x.ativo; });
          if (u) s = { tipo: 'prof', id: u.id, nome: u.nome, usuario: u.usuario, roles: u.roles };
        }
      } catch (er) {}
    }
    if (!s) { mostrar('view-login'); return; }
    S.sessao = s;
    loading(true);
    try { if (s.tipo === 'aluno') await abrirAluno(); else await abrirProf(); }
    catch (er) { console.error(er); mostrar('view-login'); }
    finally { loading(false); }
  }
  if (TESTE) document.title = '[TESTE] ' + document.title;
  iniciar();
})();
