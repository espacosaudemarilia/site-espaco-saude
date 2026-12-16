/* =====================================================================
   RELATÓRIO PADRÃO ESPAÇO SAÚDE — módulo único
   ---------------------------------------------------------------------
   Este arquivo é a ÚNICA fonte de verdade do relatório de avaliação.
   É usado por:
     • /avaliacao-longev/            (ao salvar, ao ver e ao baixar o PDF)
     • /avaliacao-multifuncional/    (ao salvar, ao ver e ao baixar o PDF)
     • /area-profissional/           (ao ver o relatório e ao reprocessar)

   Como o relatório é sempre remontado a partir dos DADOS BRUTOS salvos,
   o documento fica idêntico nos três lugares — não existe HTML "congelado"
   que possa divergir com o tempo.

   Estrutura do documento (igual para todos os tipos de avaliação):
     Capa      → nome da pessoa, tipo, data e avaliador
     Parte 1   → Análise: Resumo, Resumo dos Testes, Avaliação Final,
                 Pontos de Atenção
     Parte 2   → Ficha da avaliação preenchida (todos os campos)
   ===================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------
     1. ESTILO
     Um único CSS para tela, impressão e PDF. Se o relatório mudar de
     aparência, muda aqui e muda em todos os lugares ao mesmo tempo.
     ------------------------------------------------------------------ */
  var CSS = [
    '.es-rel{font-family:Helvetica,Arial,sans-serif;color:#23303d;font-size:13px;line-height:1.5;background:#fff;}',
    '.es-rel *{box-sizing:border-box;}',
    '.es-rel .es-doc-title{font-size:20px;color:#9aa7b4;font-weight:700;margin:0 0 10px;}',
    '.es-rel .es-nome{text-align:center;font-size:30px;font-weight:800;color:#10243b;margin:0 0 4px;letter-spacing:-.5px;line-height:1.15;}',
    '.es-rel .es-sub{text-align:center;font-size:12px;color:#6b7b8c;margin:0 0 18px;}',
    '.es-rel h2{font-size:17px;color:#14395c;font-weight:700;margin:22px 0 8px;padding-bottom:6px;border-bottom:2px solid #cfe0ee;}',
    '.es-rel h3{font-size:14px;color:#14395c;font-weight:700;margin:16px 0 7px;padding-bottom:4px;border-bottom:1px solid #dce8f2;page-break-after:avoid;break-after:avoid;}',
    '.es-rel p{margin:0 0 8px;}',
    '.es-rel .es-intro{color:#47586a;margin:0 0 10px;}',
    '.es-rel table{width:100%;border-collapse:collapse;border:1px solid #dce8f2;margin:0 0 6px;page-break-inside:avoid;break-inside:avoid;}',
    '.es-rel table tr{page-break-inside:avoid;break-inside:avoid;}',
    '.es-rel table th,.es-rel table td{padding:7px 11px;border-bottom:1px solid #eaf1f7;vertical-align:top;text-align:left;}',
    '.es-rel table tr:last-child th,.es-rel table tr:last-child td{border-bottom:none;}',
    '.es-rel table th{width:46%;font-size:11px;font-weight:700;color:#14395c;text-transform:uppercase;letter-spacing:.3px;background:#fbfdff;}',
    '.es-rel table td{color:#2b3947;}',
    '.es-rel .es-destaque{color:#8a6d13;font-weight:700;font-size:11px;text-transform:uppercase;}',
    '.es-rel .es-total{font-weight:800;font-size:17px;color:#10243b;}',
    '.es-rel ul{margin:0 0 8px;padding-left:20px;}',
    '.es-rel li{margin-bottom:5px;}',
    '.es-rel .es-vazio{color:#7a8896;font-style:italic;}',
    '.es-rel .es-quebra{page-break-before:always;break-before:page;}',
    '.es-rel .es-acoes{margin-top:22px;display:flex;gap:10px;flex-wrap:wrap;}',
    '.es-rel .es-acoes button{border:none;border-radius:8px;padding:11px 18px;font-size:13px;font-weight:700;cursor:pointer;background:#14395c;color:#fff;}',
    '.es-rel .es-acoes button.es-sec{background:#eaf1f7;color:#14395c;}',
    '@media print{.es-rel .es-acoes{display:none!important;}.es-rel{font-size:11px;}.es-rel .es-nome{font-size:25px;}}'
  ].join('\n');

  /* CSS extra aplicado só na janela de impressão / no PDF. */
  var CSS_PAGINA = [
    '@page{size:A4;margin:16mm 14mm;}',
    'html,body{margin:0;padding:0;background:#fff;}',
    'body{padding:0;}'
  ].join('\n');

  /* ------------------------------------------------------------------
     2. UTILITÁRIOS
     ------------------------------------------------------------------ */
  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
  }

  var VAZIOS = ['', '-', '—', '/10', 'kg', 'kg —', 'on', 'undefined', 'null', 'nenhuma opção selecionada'];

  function vazio(v) {
    if (v === null || v === undefined) return true;
    if (Array.isArray(v)) return v.length === 0;
    return VAZIOS.indexOf(String(v).trim().toLowerCase()) !== -1;
  }

  function texto(v) {
    if (v === null || v === undefined) return '';
    if (Array.isArray(v)) return v.filter(function (x) { return !vazio(x); }).join(', ');
    if (v && typeof v.toDate === 'function') return v.toDate().toLocaleDateString('pt-BR');
    if (typeof v === 'object') {
      return Object.keys(v).map(function (k) { return k + ': ' + texto(v[k]); }).join(' | ');
    }
    return String(v).trim();
  }

  function dataBR(v) {
    if (!v) return '';
    if (v && typeof v.toDate === 'function') return v.toDate().toLocaleDateString('pt-BR');
    var s = String(v).trim();
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return m[3] + '/' + m[2] + '/' + m[1];
    return s;
  }

  function juntar() {
    return Array.prototype.slice.call(arguments)
      .filter(function (x) { return x; }).join(' · ');
  }

  /* Junta os valores de direito e esquerdo já rotulados. */
  function ladoDE(d, e) {
    return juntar(d && 'D: ' + d, e && 'E: ' + e);
  }

  /* Transforma um id/nome de campo em rótulo legível, quando não há
     rótulo cadastrado (usado principalmente na Avaliação Física). */
  var ROTULOS = {
    nome: 'Nome completo', aluno: 'Aluno', alunoNome: 'Aluno', nomeAluno: 'Aluno',
    idade: 'Idade', nascimento: 'Data de nascimento', sexo: 'Sexo', profissao: 'Profissão',
    comquem: 'Com quem mora', telEmergencia: 'Telefone de emergência', telefone: 'Telefone',
    data: 'Data da avaliação', dataAvaliacao: 'Data da avaliação', avaliador: 'Avaliador',
    profissionalNome: 'Profissional', tipo: 'Tipo de avaliação', status: 'Status',
    peso: 'Peso', altura: 'Altura', imc: 'IMC', objetivo: 'Objetivo', objetivos: 'Objetivos',
    cirurgia: 'Cirurgias', cirurgias: 'Cirurgias', alergia: 'Alergias', alergias: 'Alergias',
    medicacao: 'Medicações', medicacoes: 'Medicações', exames: 'Exames recentes',
    cardio: 'Histórico cardiovascular', respiratorio: 'Histórico respiratório',
    ativfis: 'Atividade física', alimentacao: 'Alimentação', alcool: 'Etilismo',
    fumo: 'Tabagismo', tabagismo: 'Tabagismo', sono: 'Sono', estresse: 'Estresse',
    hidratacao: 'Hidratação', agachar: 'Agachar', dores: 'Dores', dor: 'Dor',
    comentarios: 'Comentários finais', observacoes: 'Observações', obs: 'Observações'
  };

  function rotulo(chave) {
    if (ROTULOS[chave]) return ROTULOS[chave];
    var t = String(chave)
      .replace(/[_-]+/g, ' ')
      .replace(/([a-zà-ú])([A-ZÀ-Ú])/g, '$1 $2')
      .trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  /* ------------------------------------------------------------------
     3. ANÁLISE
     Regras de leitura clínica dos dados. Ficam aqui para que o painel e
     o formulário cheguem sempre à mesma conclusão.
     ------------------------------------------------------------------ */
  function contemTexto(dados, palavras) {
    var base;
    try { base = JSON.stringify(dados || {}).toLowerCase(); } catch (e) { base = ''; }
    return palavras.some(function (p) { return base.indexOf(String(p).toLowerCase()) !== -1; });
  }

  var RUINS = ['muito fraco', 'fraco', 'baixo', 'indicativo de sarcopenia', 'risco', 'regular'];

  function classificacaoRuim(v) {
    var s = String(v || '').toLowerCase();
    if (!s) return false;
    return RUINS.some(function (f) { return s.indexOf(f) !== -1; });
  }

  /* Pontos de atenção gerais, válidos para qualquer tipo de avaliação —
     dependem só do texto preenchido na anamnese. */
  function atencoesGerais(dados) {
    var out = [];
    if (contemTexto(dados, ['dor', 'dores', 'lesão', 'lesao', 'desconforto'])) {
      out.push('Há queixas de dor, lesão ou desconforto que devem ser consideradas na prescrição.');
    }
    if (contemTexto(dados, ['falta de ar', 'tontura', 'desmaio', 'dor no peito', 'palpita', 'cardio'])) {
      out.push('Existem sinais ou histórico cardiovascular/respiratório que exigem controle de intensidade e acompanhamento.');
    }
    if (contemTexto(dados, ['menos de 6 horas', 'estresse', 'inadequada', 'menos de 1 litro', 'inativo', 'sedentar'])) {
      out.push('Há fatores de estilo de vida que podem interferir na recuperação, adesão e evolução.');
    }
    return out;
  }

  function recomendacoesPorAtencao(atencoes) {
    var r = [];
    var tem = function (txt) {
      return atencoes.some(function (a) { return a.toLowerCase().indexOf(txt) !== -1; });
    };
    if (tem('inferiores')) r.push('Priorizar força de membros inferiores: sentar e levantar, agachamentos assistidos, leg press e exercícios funcionais progressivos.');
    if (tem('superiores') || tem('preensão')) r.push('Inserir exercícios para membros superiores e pegada, com controle bilateral para reduzir assimetrias.');
    if (tem('flexibilidade') || tem('ombros') || tem('mobilidade')) r.push('Trabalhar mobilidade de quadril, cadeia posterior, coluna torácica e ombros de forma progressiva.');
    if (tem('equilíbrio') || tem('quedas') || tem('agilidade') || tem('assimetria')) r.push('Incluir treino de equilíbrio estático/dinâmico, marcha, mudanças de direção e estabilidade.');
    if (tem('cardiorrespiratória') || tem('cardiovascular')) r.push('Evoluir o condicionamento aeróbico gradualmente, monitorando percepção de esforço, frequência cardíaca e sintomas.');
    if (tem('core')) r.push('Progredir o trabalho de core e controle motor antes de aumentar volume ou carga.');
    r.push('Reavaliar periodicamente para comparar evolução dos testes e ajustar o plano de treinamento.');
    return r;
  }

  function montarAnalise(atencoes, dados) {
    var unicas = atencoes.filter(function (a, i) { return a && atencoes.indexOf(a) === i; });
    var recomendacoes = recomendacoesPorAtencao(unicas);
    var resumo = unicas.length
      ? 'A avaliação indica autonomia funcional a ser preservada, porém com pontos específicos que merecem atenção no planejamento do treinamento. Os resultados devem ser usados para individualizar cargas, amplitudes, progressões e estratégias de segurança.'
      : 'A avaliação não apontou déficits importantes nos campos preenchidos. Recomenda-se manter rotina de força, mobilidade, equilíbrio e condicionamento para preservar autonomia e prevenir perdas funcionais.';
    var final = 'Recomenda-se um programa de treinamento multifuncional individualizado, com progressão segura e acompanhamento profissional, priorizando os pontos de atenção identificados nesta avaliação. '
      + recomendacoes.join(' ');
    return { resumo: resumo, atencoes: unicas, recomendacoes: recomendacoes, avaliacaoFinalTexto: final };
  }

  /* ------------------------------------------------------------------
     4. NORMALIZAÇÃO — LONGEV
     ------------------------------------------------------------------ */
  function normalizarLongev(a) {
    var atencoes = [];
    if (classificacaoRuim(a.sft1)) atencoes.push('Força de membros inferiores abaixo do ideal.');
    if (classificacaoRuim(a.sft2_cl_dir) || classificacaoRuim(a.sft2_cl_esq)) atencoes.push('Força de membros superiores com necessidade de atenção, especialmente se houver diferença entre os lados.');
    if (classificacaoRuim(a.sft3_cl_dir) || classificacaoRuim(a.sft3_cl_esq)) atencoes.push('Flexibilidade de membros inferiores/cadeia posterior reduzida.');
    if (classificacaoRuim(a.sft4)) atencoes.push('Agilidade e equilíbrio dinâmico com necessidade de trabalho específico.');
    if (classificacaoRuim(a.sft5_cl_dir) || classificacaoRuim(a.sft5_cl_esq)) atencoes.push('Mobilidade/flexibilidade de ombros reduzida.');
    if (classificacaoRuim(a.sft6)) atencoes.push('Resistência cardiorrespiratória abaixo do esperado.');
    if (classificacaoRuim(a.sft7_cl_dir) || classificacaoRuim(a.sft7_cl_esq)) atencoes.push('Equilíbrio estático unipodal com atenção para risco de instabilidade/quedas.');
    if (classificacaoRuim(a.preen_cl_dir) || classificacaoRuim(a.preen_cl_esq)) atencoes.push('Força de preensão manual com sinal de atenção para força global e possível risco funcional.');
    atencoes = atencoes.concat(atencoesGerais(a));

    var testes = [
      ['SPPB 1 — Equilíbrio', a.sppb1, ''],
      ['SPPB 2 — Caminhada 4 m', a.sppb2_t ? a.sppb2_t + 's' : '', a.sppb2],
      ['SPPB 3 — Sentar e levantar 5x', a.sppb3_t ? a.sppb3_t + 's' : '', a.sppb3],
      ['SPPB — Pontuação total', a.sppb_total, a.sppb_interp],
      ['SFT 1 — Sentar e levantar', a.sft1_reps ? a.sft1_reps + ' rep.' : '', a.sft1],
      ['SFT 2 — Flexão de braço', juntar(a.sft2_dir && 'D: ' + a.sft2_dir + ' rep.', a.sft2_esq && 'E: ' + a.sft2_esq + ' rep.'), ladoDE(a.sft2_cl_dir, a.sft2_cl_esq)],
      ['SFT 3 — Sentar e alcançar', juntar(a.sft3_dir && 'D: ' + a.sft3_dir + 'cm', a.sft3_esq && 'E: ' + a.sft3_esq + 'cm'), ladoDE(a.sft3_cl_dir, a.sft3_cl_esq)],
      ['SFT 4 — Agilidade / equilíbrio dinâmico', a.sft4_t ? a.sft4_t + 's' : '', a.sft4],
      ['SFT 5 — Alcançar atrás das costas', juntar(a.sft5_dir && 'D: ' + a.sft5_dir + 'cm', a.sft5_esq && 'E: ' + a.sft5_esq + 'cm'), ladoDE(a.sft5_cl_dir, a.sft5_cl_esq)],
      ['SFT 6 — Caminhada 6 minutos', a.sft6_m ? a.sft6_m + 'm' : '', a.sft6],
      ['SFT 7 — Equilíbrio unipodal', juntar(a.sft7_dir && 'D: ' + a.sft7_dir, a.sft7_esq && 'E: ' + a.sft7_esq), ladoDE(a.sft7_cl_dir, a.sft7_cl_esq)],
      ['Preensão manual', juntar(a.preen_dir && 'D: ' + a.preen_dir + 'kg', a.preen_esq && 'E: ' + a.preen_esq + 'kg'), ladoDE(a.preen_cl_dir, a.preen_cl_esq)]
    ];

    var ficha = [];
    ficha.push({
      titulo: 'Identificação',
      linhas: [
        ['Nome completo', a.nome], ['Idade', a.idade], ['Sexo', a.sexo],
        ['Profissão', a.profissao], ['Com quem mora', a.comquem],
        ['Telefone de emergência', a.telEmergencia],
        ['Data da avaliação', dataBR(a.data || a.dataAvaliacao)], ['Avaliador', a.avaliador]
      ]
    });
    (Array.isArray(a.formularioCompleto) ? a.formularioCompleto : []).forEach(function (secao) {
      if (!secao || secao.titulo === 'Identificação') return;
      ficha.push({
        titulo: secao.titulo,
        linhas: (secao.itens || []).map(function (i) { return [i.label, i.valor]; })
      });
    });
    ficha.push({
      titulo: 'Observações dos Testes',
      linhas: [
        ['SPPB — Observações', a.sppb_obs],
        ['SFT 7 — Observações', a.sft7_obs],
        ['Preensão — Observações', a.preen_obs]
      ]
    });
    ficha.push({ titulo: 'Observação do Profissional', linhas: [['Comentários finais', a.comentarios]] });

    return {
      tipo: 'Longev',
      nome: a.nome || a.aluno || a.alunoNome || '',
      data: dataBR(a.data || a.dataAvaliacao),
      avaliador: a.avaliador || a.profissionalNome || '',
      tituloTestes: 'Resumo dos Testes Físicos' + (a.sftGender ? ' (' + a.sftGender + ')' : ''),
      testes: testes,
      ficha: ficha,
      analise: montarAnalise(atencoes, a)
    };
  }

  /* ------------------------------------------------------------------
     5. NORMALIZAÇÃO — MULTIFUNCIONAL
     Usa o catálogo de campos (relatorio-campos-multifuncional.js) para
     remontar a ficha a partir de respostas.inputs / radios / checkboxes.
     ------------------------------------------------------------------ */
  function respostasMulti(a) {
    return a.respostas || a.dados || (a.inputs ? a : {}) || {};
  }

  function analisarMultifuncional(dados) {
    var checkboxes = dados.checkboxes || {};
    var inputs = dados.inputs || {};
    var marcados = Object.keys(checkboxes).filter(function (k) {
      return (checkboxes[k] || []).indexOf('sim') !== -1;
    });
    var lados = {};
    marcados.forEach(function (k) {
      if (/-d$/.test(k)) { var b = k.slice(0, -2); (lados[b] = lados[b] || {}).d = true; }
      else if (/-e$/.test(k)) { var c = k.slice(0, -2); (lados[c] = lados[c] || {}).e = true; }
    });
    var assimetrias = Object.keys(lados).filter(function (b) {
      return !(lados[b].d && lados[b].e);
    });
    var atencoes = [];
    if (marcados.length) atencoes.push('Foram identificados ' + marcados.length + ' marcadores de movimento que merecem atenção na prescrição.');
    if (assimetrias.length) atencoes.push('Há ' + assimetrias.length + ' diferença(s) entre lado direito e esquerdo; priorizar controle, simetria e progressão individualizada.');
    var kd = parseFloat(inputs['kendall-d']), ke = parseFloat(inputs['kendall-e']);
    if ((!isNaN(kd) && kd >= 45) || (!isNaN(ke) && ke >= 45)) atencoes.push('O teste de Kendall sugere necessidade de trabalho específico de controle do core e mobilidade do quadril.');
    var prancha = parseFloat(inputs['prancha-seg']);
    if (!isNaN(prancha) && prancha <= 40) atencoes.push('A resistência do core na prancha ventral está em faixa fraca/regular e deve evoluir gradualmente.');
    return { marcadores: marcados.length, assimetrias: assimetrias.length, atencoes: atencoes };
  }

  /* Classificações automáticas — mesmas regras do formulário. */
  function classKendall(v) {
    var a = parseFloat(v);
    if (v === '' || v === undefined || isNaN(a)) return '';
    if (a < 0 || a > 90) return 'Ângulo inválido';
    if (a < 15) return 'NORMAL';
    if (a < 30) return 'BOM +';
    if (a < 45) return 'BOM';
    if (a < 60) return 'BOM −';
    if (a < 75) return 'REGULAR +';
    return 'REGULAR −';
  }
  function classPrancha(v) {
    var s = parseFloat(v);
    if (v === '' || v === undefined || isNaN(s)) return '';
    if (s <= 20) return 'FRACO';
    if (s <= 40) return 'REGULAR';
    if (s <= 60) return 'BOM';
    if (s <= 80) return 'MUITO BOM';
    return 'EXCELENTE';
  }
  function classFlexQ(v) {
    var a = parseFloat(v);
    if (v === '' || v === undefined || isNaN(a)) return '';
    if (a < 40) return 'Fraco – 1';
    if (a < 60) return 'Regular – 2';
    if (a < 80) return 'Bom – 3';
    if (a <= 110) return 'Muito Bom – 4';
    return 'Excelente – 5';
  }

  function normalizarMultifuncional(a) {
    var dados = respostasMulti(a);
    var inputs = dados.inputs || {};
    var radios = dados.radios || {};
    var checks = dados.checkboxes || {};
    var an = analisarMultifuncional(dados);
    var v = function (id) { return inputs[id] === undefined || inputs[id] === null ? '' : String(inputs[id]).trim(); };

    var testes = [
      ['Marcadores de movimento observados', an.marcadores ? String(an.marcadores) : 'Nenhum', ''],
      ['Assimetrias entre lados (D/E)', an.assimetrias ? String(an.assimetrias) : 'Nenhuma', ''],
      ['CORE — Kendall (extensão do quadril)', juntar(v('kendall-d') && 'D: ' + v('kendall-d') + '°', v('kendall-e') && 'E: ' + v('kendall-e') + '°'), ladoDE(classKendall(v('kendall-d')), classKendall(v('kendall-e')))],
      ['CORE — Prancha ventral', v('prancha-seg') && v('prancha-seg') + 's', classPrancha(v('prancha-seg'))],
      ['ADM — Flexão do quadril', juntar(v('flexq-d') && 'D: ' + v('flexq-d') + '°', v('flexq-e') && 'E: ' + v('flexq-e') + '°'), ladoDE(classFlexQ(v('flexq-d')), classFlexQ(v('flexq-e')))],
      ['ADM — Rotação dos ombros', juntar(v('ombro-d-cm') && 'D: ' + v('ombro-d-cm') + 'cm', v('ombro-e-cm') && 'E: ' + v('ombro-e-cm') + 'cm'), ladoDE(v('ombro-d-class'), v('ombro-e-class'))],
      ['Estabilidade unipodal', juntar(v('unipodal-tempo-d') && 'D: ' + v('unipodal-tempo-d') + 's', v('unipodal-tempo-e') && 'E: ' + v('unipodal-tempo-e') + 's'), ''],
      ['Força de preensão manual', juntar(v('preensao-d') && 'D: ' + v('preensao-d') + 'kg', v('preensao-e') && 'E: ' + v('preensao-e') + 'kg'), ''],
      ['Dorsiflexão do tornozelo (média)', juntar(v('dorsi-media-d') && 'D: ' + v('dorsi-media-d'), v('dorsi-media-e') && 'E: ' + v('dorsi-media-e')), '']
    ];

    /* Ficha remontada a partir do catálogo de campos. */
    var catalogo = global.ES_CAMPOS_MULTIFUNCIONAL || [];
    var planos = global.ES_PLANOS_MULTIFUNCIONAL || [['frontal', 'Frontal'], ['sagital', 'Sagital'], ['transverso', 'Transverso']];
    var ficha = [{
      titulo: 'Identificação',
      linhas: [
        ['Nome completo', a.nome || a.aluno || inputs['aluno-nome']],
        ['Data da avaliação', dataBR(a.dataAvaliacao || inputs['aluno-data'])],
        ['Avaliador', a.avaliador || a.profissionalNome]
      ]
    }];

    catalogo.forEach(function (secao) {
      var linhas = [];
      (secao.campos || []).forEach(function (campo) {
        if (campo.tipo === 'campo') {
          linhas.push([campo.label, inputs[campo.id]]);
        } else if (campo.tipo === 'radio') {
          var escolhido = radios[campo.nome];
          linhas.push([campo.label, escolhido ? (campo.opcoes[escolhido] || escolhido) : '']);
        } else if (campo.tipo === 'check') {
          var marcados = (checks[campo.nome] || []).map(function (val) {
            return campo.opcoes[val] || val;
          });
          linhas.push([campo.label, marcados]);
        } else if (campo.tipo === 'tabela') {
          (campo.linhas || []).forEach(function (l) {
            if (campo.modo === 'sim') {
              if ((checks[l.id] || []).indexOf('sim') !== -1) linhas.push([l.label, 'Observado']);
            } else if (campo.modo === 'lados') {
              var d = (checks[l.id + '-d'] || []).indexOf('sim') !== -1;
              var e = (checks[l.id + '-e'] || []).indexOf('sim') !== -1;
              if (d || e) linhas.push([l.label, juntar(d && 'Direito', e && 'Esquerdo')]);
            } else if (campo.modo === 'planos') {
              var obs = [];
              planos.forEach(function (p) {
                var pd = (checks[l.id + '-' + p[0] + '-d'] || []).indexOf('sim') !== -1;
                var pe = (checks[l.id + '-' + p[0] + '-e'] || []).indexOf('sim') !== -1;
                if (pd || pe) obs.push(p[1] + ': ' + juntar(pd && 'D', pe && 'E'));
              });
              if (obs.length) linhas.push([l.label, obs.join(' · ')]);
            }
          });
        }
      });
      if (linhas.length) {
        ficha.push({
          titulo: secao.rotulo || secao.titulo,
          linhas: linhas
        });
      }
    });

    var atencoes = an.atencoes.concat(atencoesGerais(dados));
    return {
      tipo: 'Multifuncional',
      nome: a.nome || a.aluno || inputs['aluno-nome'] || '',
      data: dataBR(a.dataAvaliacao || inputs['aluno-data']),
      avaliador: a.avaliador || a.profissionalNome || '',
      tituloTestes: 'Resumo dos Testes Físicos',
      testes: testes,
      ficha: ficha,
      analise: montarAnalise(atencoes, dados)
    };
  }

  /* ------------------------------------------------------------------
     6. NORMALIZAÇÃO — FÍSICA (e qualquer avaliação genérica)
     A Avaliação Física é preenchida em outro sistema, então aqui a ficha
     é montada a partir de todos os campos salvos no documento.
     ------------------------------------------------------------------ */
  var CAMPOS_INTERNOS = [
    'id', '_colecao', '_tipoOrigem', 'userAgent', 'pagina', 'criadoEm', 'atualizadoEm',
    'salvoEm', 'backupEm', 'updatedAt', 'origem', 'relatorioHTML', 'relatorioHtml',
    'relatorioHTMLImpressao', 'relatorioResumo', 'relatorioPontosAtencao',
    'relatorioRecomendacoes', 'relatorioParecer', 'relatorioVersao', 'relatorioUrl',
    'relatorioReprocessadoEm', 'relatorioGeradoEm', 'formularioCompleto', 'respostas',
    'dados', 'inputs', 'radios', 'checkboxes', 'avaliadorId', 'profissionalId',
    'profissionalUsuario', 'avaliadorUsuario', 'usuarioLogadoId', 'usuarioLogadoNome',
    'usuarioLogadoPerfil', 'salvoNoFirebase', 'titulo'
  ];

  var IDENTIFICACAO = ['nome', 'aluno', 'alunoNome', 'nomeAluno', 'idade', 'nascimento',
    'sexo', 'profissao', 'comquem', 'telEmergencia', 'telefone', 'data', 'dataAvaliacao',
    'dataTexto', 'avaliador', 'profissional', 'profissionalNome', 'status'];

  function normalizarGenerica(a, tipo) {
    var identificacao = [
      ['Nome completo', a.nome || a.aluno || a.alunoNome || a.nomeAluno],
      ['Idade', a.idade], ['Sexo', a.sexo], ['Profissão', a.profissao],
      ['Telefone de emergência', a.telEmergencia || a.telefone],
      ['Data da avaliação', dataBR(a.dataAvaliacao || a.data || a.dataTexto)],
      ['Avaliador', a.avaliador || a.profissionalNome || a.profissional]
    ];

    var demais = [];
    Object.keys(a).forEach(function (k) {
      if (CAMPOS_INTERNOS.indexOf(k) !== -1) return;
      if (IDENTIFICACAO.indexOf(k) !== -1) return;
      if (vazio(a[k])) return;
      demais.push([rotulo(k), a[k]]);
    });
    demais.sort(function (x, y) { return String(x[0]).localeCompare(String(y[0]), 'pt-BR'); });

    var ficha = [{ titulo: 'Identificação', linhas: identificacao }];
    if (demais.length) ficha.push({ titulo: 'Respostas e Resultados Registrados', linhas: demais });

    return {
      tipo: tipo || 'Avaliação',
      nome: a.nome || a.aluno || a.alunoNome || a.nomeAluno || '',
      data: dataBR(a.dataAvaliacao || a.data || a.dataTexto),
      avaliador: a.avaliador || a.profissionalNome || a.profissional || '',
      tituloTestes: 'Resumo dos Testes Físicos',
      testes: [],
      ficha: ficha,
      analise: montarAnalise(atencoesGerais(a), a)
    };
  }

  /* ------------------------------------------------------------------
     7. IDENTIFICAÇÃO DO TIPO
     Mesma regra usada na listagem do painel.
     ------------------------------------------------------------------ */
  var CAMPOS_FISICA = ['agachar', 'alcool', 'alergia', 'alimentacao', 'ativfis', 'cardio', 'cirurgia'];

  function tipoDe(a) {
    if (!a) return 'Longev';
    if (a.sppb_total !== undefined || a.sft1 !== undefined || Array.isArray(a.formularioCompleto)) return 'Longev';
    if (a.respostas || a.dados || (a.inputs && a.checkboxes)) return 'Multifuncional';
    if (CAMPOS_FISICA.filter(function (c) { return a[c] !== undefined; }).length >= 2) return 'Física';
    if (a._tipoOrigem) return a._tipoOrigem;
    var t = String(a.tipo || a.titulo || a.origem || a._colecao || '').toLowerCase();
    if (t.indexOf('multifuncional') !== -1) return 'Multifuncional';
    if (t.indexOf('fisica') !== -1 || t.indexOf('física') !== -1) return 'Física';
    if (t.indexOf('longev') !== -1) return 'Longev';
    return a.tipo || 'Longev';
  }

  function normalizar(a, tipoForcado) {
    var tipo = tipoForcado || tipoDe(a);
    if (tipo === 'Longev') return normalizarLongev(a);
    if (tipo === 'Multifuncional') return normalizarMultifuncional(a);
    return normalizarGenerica(a, tipo);
  }

  /* ------------------------------------------------------------------
     8. RENDERIZAÇÃO
     ------------------------------------------------------------------ */
  function tabela(linhas) {
    var vistos = {};
    var validas = (linhas || []).filter(function (l) {
      if (!l || vazio(l[0]) || vazio(l[1])) return false;
      var chave = String(l[0]).toLowerCase();
      if (vistos[chave]) return false;
      vistos[chave] = true;
      return true;
    });
    if (!validas.length) return '';
    return '<table><tbody>' + validas.map(function (l) {
      return '<tr><th>' + esc(l[0]) + '</th><td>' + esc(texto(l[1])) + '</td></tr>';
    }).join('') + '</tbody></table>';
  }

  function tabelaTestes(testes) {
    var validas = (testes || []).filter(function (t) {
      return t && (!vazio(t[1]) || !vazio(t[2]));
    });
    if (!validas.length) return '';
    return '<table><tbody>' + validas.map(function (t) {
      var valor = vazio(t[1]) ? '—' : esc(texto(t[1]));
      var total = /Pontuação total/i.test(t[0]);
      if (total) valor = '<span class="es-total">' + valor + '</span>';
      var classif = vazio(t[2]) ? '' : '<br><span class="es-destaque">' + esc(texto(t[2])) + '</span>';
      if (total && classif) classif = ' &nbsp; <span class="es-destaque">' + esc(texto(t[2])) + '</span>';
      return '<tr><th>' + esc(t[0]) + '</th><td>' + valor + classif + '</td></tr>';
    }).join('') + '</tbody></table>';
  }

  function html(rel, opcoes) {
    opcoes = opcoes || {};
    var partes = [];
    partes.push('<div class="es-rel">');
    partes.push('<div class="es-doc-title">Relatório da Avaliação</div>');
    partes.push('<div class="es-nome">' + esc(rel.nome || 'Avaliação') + '</div>');
    partes.push('<div class="es-sub">' + esc(juntar(
      'Avaliação ' + rel.tipo,
      rel.data && rel.data,
      rel.avaliador && 'Avaliador: ' + rel.avaliador
    )) + '</div>');

    /* ---- Parte 1: análise ---- */
    partes.push('<h2>Parte 1 — Análise da Avaliação</h2>');
    partes.push('<p class="es-intro">Esta primeira parte interpreta os dados preenchidos e organiza os principais pontos de atenção para orientar a prescrição do treinamento.</p>');
    partes.push('<h3>Resumo</h3><p>' + esc(rel.analise.resumo) + '</p>');

    var tt = tabelaTestes(rel.testes);
    if (tt) partes.push('<h3>' + esc(rel.tituloTestes || 'Resumo dos Testes Físicos') + '</h3>' + tt);

    partes.push('<h3>Avaliação Final</h3><p>' + esc(rel.analise.avaliacaoFinalTexto) + '</p>');
    partes.push('<h3>Pontos de Atenção</h3>');
    partes.push(rel.analise.atencoes.length
      ? '<ul>' + rel.analise.atencoes.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>'
      : '<p class="es-vazio">Nenhum ponto crítico foi identificado com base nos campos preenchidos.</p>');

    /* ---- Parte 2: ficha ---- */
    var blocos = [];
    var n = 0;
    (rel.ficha || []).forEach(function (secao) {
      var t = tabela(secao.linhas);
      if (!t) return;
      n++;
      blocos.push('<h3>' + n + '. ' + esc(secao.titulo) + '</h3>' + t);
    });
    if (blocos.length) {
      partes.push('<div class="es-quebra"></div>');
      partes.push('<h2>Parte 2 — Ficha da Avaliação Preenchida</h2>');
      partes.push('<p class="es-intro">Esta segunda parte reproduz a avaliação preenchida em formato de ficha/planilha, com os campos e respostas registrados no formulário.</p>');
      partes.push(blocos.join(''));
    }

    if (opcoes.acoes) {
      partes.push('<div class="es-acoes">' + opcoes.acoes + '</div>');
    }
    partes.push('</div>');
    return partes.join('\n');
  }

  /* Monta o relatório direto do documento salvo. */
  function montar(a, opcoes) {
    return html(normalizar(a, opcoes && opcoes.tipo), opcoes);
  }

  /* Documento completo (usado na impressão e no PDF). */
  function documento(a, opcoes) {
    var corpo = montar(a, opcoes);
    return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'
      + '<title>Relatório da Avaliação — ' + esc(normalizar(a).nome || 'Espaço Saúde') + '</title>'
      + '<style>' + CSS_PAGINA + '\n' + CSS + '</style></head><body>' + corpo + '</body></html>';
  }

  function imprimir(a) {
    var janela = window.open('', '_blank', 'width=900,height=760');
    if (!janela) {
      alert('O navegador bloqueou a janela de impressão. Libere pop-ups para gerar o PDF.');
      return;
    }
    janela.document.write(documento(a));
    janela.document.close();
    janela.focus();
    setTimeout(function () { try { janela.print(); } catch (e) {} }, 350);
  }

  function nomeArquivo(a) {
    var rel = normalizar(a);
    var base = (rel.nome || 'avaliacao').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
    return 'relatorio-' + rel.tipo.toLowerCase() + '-' + (base || 'avaliacao')
      + '-' + new Date().toISOString().slice(0, 10) + '.pdf';
  }

  /* PDF: usa html2pdf quando disponível; se não, cai para a impressão,
     que produz o mesmo documento. */
  async function baixarPDF(a) {
    if (typeof html2pdf === 'undefined') { imprimir(a); return; }
    var wrap = document.createElement('div');
    wrap.style.position = 'fixed';
    wrap.style.left = '-10000px';
    wrap.style.top = '0';
    wrap.style.width = '794px';
    wrap.style.background = '#fff';
    wrap.innerHTML = '<style>' + CSS + '</style>' + montar(a);
    document.body.appendChild(wrap);
    await new Promise(function (r) { setTimeout(r, 300); });
    try {
      await html2pdf().set({
        margin: [12, 12, 12, 12],
        filename: nomeArquivo(a),
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 794 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['table', 'tr', 'h3'] }
      }).from(wrap).save();
    } finally {
      setTimeout(function () { wrap.remove(); }, 400);
    }
  }

  /* Injeta o CSS na página que estiver exibindo o relatório embutido. */
  function aplicarEstilo(doc) {
    doc = doc || document;
    if (doc.getElementById('es-relatorio-css')) return;
    var s = doc.createElement('style');
    s.id = 'es-relatorio-css';
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  global.ESRelatorio = {
    CSS: CSS,
    esc: esc,
    tipoDe: tipoDe,
    normalizar: normalizar,
    montar: montar,
    documento: documento,
    imprimir: imprimir,
    baixarPDF: baixarPDF,
    nomeArquivo: nomeArquivo,
    aplicarEstilo: aplicarEstilo,
    versao: 4
  };
})(window);
