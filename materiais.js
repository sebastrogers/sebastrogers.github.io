/* Materiais didáticos.
   Toda a lista vem de materiais.json. Para publicar um material novo,
   basta acrescentar um item lá e subir o arquivo. Este arquivo não precisa mudar.
   O preview-materiais.html pode trazer os dados em window.__MATERIAIS__. */
(function () {
  "use strict";

  var TIPOS = ["Todos", "Cronograma", "Aula", "Roteiro", "Projeto", "Jogo", "Apoio"];
  var DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  var MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

  var elLista = document.getElementById("listaMateriais");
  var elAbas = document.getElementById("abasDisciplinas");
  var elVazio = document.getElementById("semResultado");
  var elErro = document.getElementById("erroCarga");
  var elAtualizado = document.getElementById("ultimaAtualizacao");
  if (!elLista) return;

  var dados = null;
  var estado = { disciplina: null, tipo: "Todos", busca: "" };

  function texto(v) { return (v === null || v === undefined) ? "" : String(v); }
  function semAcento(s) { return texto(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function criar(tag, classe, conteudo) {
    var el = document.createElement(tag);
    if (classe) el.className = classe;
    if (conteudo !== undefined) el.textContent = conteudo;
    return el;
  }
  function classeTag(tipo) {
    var t = semAcento(tipo);
    if (t.indexOf("aula") === 0) return "tag tag-aula";
    if (t.indexOf("roteiro") === 0) return "tag tag-roteiro";
    if (t.indexOf("cronograma") === 0) return "tag tag-cronograma";
    if (t.indexOf("projeto") === 0) return "tag tag-projeto";
    if (t.indexOf("jogo") === 0) return "tag tag-jogo";
    return "tag tag-apoio";
  }
  function parseData(d) {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(texto(d));
    return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
  }
  function chaveData(dt) { return dt ? dt.toISOString().slice(0, 10) : "sem-data"; }
  function formato(arquivo) {
    if (/^https?:\/\//i.test(arquivo)) return "link";
    var ext = (arquivo.split(".").pop() || "").toLowerCase();
    return ext === "html" ? "interativo" : ext;
  }
  function linkArquivo(material, classe) {
    var arquivo = texto(material.arquivo);
    var a = criar("a", classe, texto(material.titulo));
    a.href = arquivo;
    var f = formato(arquivo);
    if (f !== "pdf" && f !== "interativo" && f !== "link") a.setAttribute("download", "");
    else { a.target = "_blank"; a.rel = "noreferrer"; }
    return a;
  }

  /* ---------- abas ---------- */
  function montarAbas() {
    if (!elAbas) return;
    elAbas.innerHTML = "";
    dados.disciplinas.forEach(function (d) {
      var b = criar("button", "mat-tab");
      b.type = "button";
      b.setAttribute("role", "tab");
      b.dataset.id = d.id;
      b.appendChild(criar("span", "mat-tab-name", texto(d.nome)));
      b.appendChild(criar("span", "mat-tab-meta", [d.periodo, d.dia, (d.materiais || []).length + " materiais"].filter(Boolean).join(" · ")));
      b.addEventListener("click", function () { selecionar(d.id, true); });
      elAbas.appendChild(b);
    });
  }

  function selecionar(id, atualizarHash) {
    var d = dados.disciplinas.filter(function (x) { return x.id === id; })[0] || dados.disciplinas[0];
    estado.disciplina = d;
    estado.tipo = "Todos";
    estado.busca = "";
    if (elAbas) elAbas.querySelectorAll(".mat-tab").forEach(function (b) {
      b.setAttribute("aria-selected", String(b.dataset.id === d.id));
    });
    if (atualizarHash && history.replaceState) history.replaceState(null, "", "#" + d.id);
    renderizarDisciplina();
  }

  /* ---------- disciplina ---------- */
  function renderizarDisciplina() {
    var d = estado.disciplina;
    var mats = (d.materiais || []).slice();
    elLista.innerHTML = "";

    var bloco = criar("section", "discipline");
    bloco.id = "disciplina-" + d.id;
    bloco.setAttribute("role", "tabpanel");

    var head = criar("div", "mat-head");
    var info = criar("div");
    info.appendChild(criar("p", "now-org", texto(d.instituicao)));
    info.appendChild(criar("h2", null, texto(d.nome)));
    if (d.resumo) info.appendChild(criar("p", null, texto(d.resumo)));
    var fatos = criar("div", "mat-facts");
    [["Semestre", d.periodo], ["Encontros", d.dia], ["Materiais", String(mats.length)]].forEach(function (f) {
      if (!f[1]) return;
      var s = criar("span");
      s.appendChild(criar("strong", null, f[0] + ": "));
      s.appendChild(document.createTextNode(f[1]));
      fatos.appendChild(s);
    });
    info.appendChild(fatos);
    head.appendChild(info);
    bloco.appendChild(head);

    /* comece por aqui: cronograma, projeto e jogos de disciplina inteira */
    var destaques = mats.filter(function (m) { return /^(cronograma|projeto)$/i.test(texto(m.tipo)); });
    if (destaques.length) {
      var start = criar("div", "mat-start");
      destaques.slice(0, 4).forEach(function (m) {
        var a = linkArquivo(m, "");
        a.textContent = "";
        a.appendChild(criar("span", classeTag(m.tipo), texto(m.tipo)));
        a.appendChild(criar("span", "mat-start-title", texto(m.titulo)));
        if (m.descricao) a.appendChild(criar("span", "mat-start-desc", texto(m.descricao)));
        start.appendChild(a);
      });
      bloco.appendChild(start);
    }

    /* barra de busca e filtros */
    var barra = criar("div", "mat-toolbar");
    var chips = criar("div", "filter-bar");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", "Tipo de material");
    TIPOS.forEach(function (t) {
      var n = t === "Todos" ? mats.length : mats.filter(function (m) { return semAcento(m.tipo) === semAcento(t); }).length;
      if (!n) return;
      var b = criar("button", "chip" + (t === estado.tipo ? " is-active" : ""));
      b.type = "button";
      b.setAttribute("aria-pressed", String(t === estado.tipo));
      b.appendChild(document.createTextNode(t + " "));
      b.appendChild(criar("span", "chip-count", String(n)));
      b.addEventListener("click", function () {
        estado.tipo = t;
        chips.querySelectorAll(".chip").forEach(function (x) {
          x.classList.toggle("is-active", x === b);
          x.setAttribute("aria-pressed", String(x === b));
        });
        aplicarFiltros();
      });
      chips.appendChild(b);
    });
    var busca = criar("input", "pub-search");
    busca.type = "search";
    busca.placeholder = "Buscar nesta disciplina…";
    busca.setAttribute("aria-label", "Buscar materiais");
    busca.addEventListener("input", function () { estado.busca = busca.value; aplicarFiltros(); });
    barra.appendChild(chips);
    barra.appendChild(busca);
    bloco.appendChild(barra);

    /* agrupado por encontro (data) */
    var grupos = {};
    var ordem = [];
    mats.forEach(function (m, i) {
      var dt = parseData(m.data);
      var k = chaveData(dt);
      if (!grupos[k]) { grupos[k] = { dt: dt, itens: [] }; ordem.push(k); }
      grupos[k].itens.push({ m: m, i: i });
    });
    ordem.sort();
    ordem.forEach(function (k) {
      var g = grupos[k];
      var sem = criar("div", "mat-week");
      var quando = criar("div", "mat-week-date");
      if (g.dt) {
        quando.appendChild(criar("strong", null, g.dt.getDate() + " " + MESES[g.dt.getMonth()]));
        quando.appendChild(document.createTextNode(DIAS[g.dt.getDay()]));
      } else {
        quando.appendChild(criar("strong", null, "Sem data"));
      }
      sem.appendChild(quando);
      var ul = criar("ul", "mat-items");
      g.itens.forEach(function (it) {
        var m = it.m;
        var li = criar("li", "mat-item material-card");
        li.dataset.tipo = texto(m.tipo);
        li.dataset.busca = semAcento([m.titulo, m.descricao, m.tipo, m.tags].join(" "));
        var linha = criar("div", "mat-line");
        linha.appendChild(criar("span", classeTag(m.tipo), texto(m.tipo)));
        linha.appendChild(linkArquivo(m, "mat-title"));
        linha.appendChild(criar("span", "mat-fmt", formato(texto(m.arquivo))));
        if (m.extra && m.extra.url) {
          var ex = criar("a", "mat-extra", texto(m.extra.rotulo || "Ver mais"));
          ex.href = m.extra.url;
          ex.target = "_blank";
          ex.rel = "noreferrer";
          linha.appendChild(ex);
        }
        li.appendChild(linha);
        if (m.descricao) li.appendChild(criar("p", "mat-desc", texto(m.descricao)));
        ul.appendChild(li);
      });
      sem.appendChild(ul);
      bloco.appendChild(sem);
    });

    elLista.appendChild(bloco);
    aplicarFiltros();
  }

  function aplicarFiltros() {
    var termos = semAcento(estado.busca).trim().split(/\s+/).filter(Boolean);
    var tipoAlvo = semAcento(estado.tipo);
    var total = 0;
    elLista.querySelectorAll(".mat-week").forEach(function (sem) {
      var vis = 0;
      sem.querySelectorAll(".mat-item").forEach(function (li) {
        var ok = (tipoAlvo === "todos" || semAcento(li.dataset.tipo) === tipoAlvo) &&
          termos.every(function (t) { return li.dataset.busca.indexOf(t) !== -1; });
        li.hidden = !ok;
        if (ok) vis++;
      });
      sem.hidden = vis === 0;
      total += vis;
    });
    if (elVazio) elVazio.hidden = total > 0;
  }

  function renderizar() {
    if (elAtualizado && dados.atualizado) elAtualizado.textContent = "Atualizado em " + dados.atualizado;
    montarAbas();
    var alvo = (location.hash || "").replace("#", "");
    selecionar(alvo, false);
  }

  window.addEventListener("hashchange", function () {
    if (dados) selecionar(location.hash.replace("#", ""), false);
  });

  if (window.__MATERIAIS__) {
    dados = window.__MATERIAIS__;
    renderizar();
    return;
  }

  fetch("materiais.json", { cache: "no-cache" })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (json) { dados = json; renderizar(); })
    .catch(function (erro) {
      if (elErro) elErro.hidden = false;
      if (elVazio) elVazio.hidden = true;
      console.error("Falha ao carregar materiais.json:", erro);
    });
})();
