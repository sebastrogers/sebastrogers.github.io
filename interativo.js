/*
 * Camada interativa do site.
 * - Busca global (Ctrl/Cmd+K ou "/") em páginas, posts, materiais e publicações
 * - Animação de entrada ao rolar e brilho que segue o mouse nos cards
 * - Demo de busca semântica na página inicial (#demo-semantica)
 * - Filtros da trajetória (sobre.html) e das publicações (publicacoes.html)
 * Tudo funciona sem dependências e respeita prefers-reduced-motion.
 */
(function () {
  "use strict";

  var script = document.currentScript;
  var BASE = script ? script.src.replace(/interativo\.js.*$/, "") : "./";
  var reduzMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function semAcento(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  }

  /* ------------------------------------------------------------------ */
  /* Busca global                                                        */
  /* ------------------------------------------------------------------ */

  var PAGINAS = [
    { tipo: "Página", titulo: "Início", url: "index.html", texto: "inicio home portfolio" },
    { tipo: "Página", titulo: "Sobre", url: "sobre.html", texto: "trajetoria formacao premios curriculo fcx labs senac dotlab" },
    { tipo: "Página", titulo: "Materiais didáticos", url: "materiais.html", texto: "aulas roteiros coding cloud requisitos senac ensino" },
    { tipo: "Página", titulo: "Blog", url: "blog.html", texto: "textos posts busca semantica embeddings educacao" },
    { tipo: "Página", titulo: "Publicações", url: "publicacoes.html", texto: "artigos producao academica scholar orcid lattes" },
    { tipo: "Página", titulo: "Contato", url: "contato.html", texto: "email linkedin github contato" },
    { tipo: "Código", titulo: "semantic-search-pt (GitHub)", url: "https://github.com/sebastrogers/semantic-search-pt", texto: "codigo busca semantica bertimbau bm25 embeddings repositorio" }
  ];

  var indice = null;
  var carregando = null;

  function carregarIndice() {
    if (indice) return Promise.resolve(indice);
    if (carregando) return carregando;

    var itens = PAGINAS.slice();
    var parser = new DOMParser();

    function html(url) {
      return fetch(BASE + url).then(function (r) {
        if (!r.ok) throw new Error(url);
        return r.text();
      }).then(function (t) {
        return parser.parseFromString(t, "text/html");
      });
    }

    var posts = html("blog.html").then(function (doc) {
      doc.querySelectorAll("h2 a[href^='posts/']").forEach(function (a) {
        var bloco = a.closest("article") || a.parentElement.parentElement;
        itens.push({
          tipo: "Post",
          titulo: a.textContent.trim(),
          url: a.getAttribute("href"),
          texto: bloco ? bloco.textContent : ""
        });
      });
    });

    var pubs = html("publicacoes.html").then(function (doc) {
      doc.querySelectorAll("article.pub").forEach(function (art) {
        var a = art.querySelector("h3 a");
        if (!a) return;
        var venue = art.querySelector(".pub-venue");
        itens.push({
          tipo: "Publicação",
          titulo: a.textContent.trim(),
          url: a.getAttribute("href"),
          detalhe: venue ? venue.textContent.split(". DOI")[0].trim() : "",
          texto: art.textContent
        });
      });
    });

    var materiais = fetch(BASE + "materiais.json").then(function (r) {
      return r.json();
    }).then(function (dados) {
      (dados.disciplinas || []).forEach(function (d) {
        (d.materiais || []).forEach(function (m) {
          itens.push({
            tipo: "Material",
            titulo: m.titulo,
            url: m.arquivo,
            detalhe: d.nome,
            texto: [m.descricao, m.tipo, m.tags, d.nome].join(" ")
          });
        });
      });
    });

    carregando = Promise.all([posts, pubs, materiais].map(function (p) {
      return p.catch(function () {});
    })).then(function () {
      itens.forEach(function (it) {
        it.chave = semAcento(it.titulo + " " + (it.detalhe || "") + " " + (it.texto || ""));
        it.chaveTitulo = semAcento(it.titulo);
      });
      indice = itens;
      return itens;
    });
    return carregando;
  }

  function pontuar(item, termos) {
    var total = 0;
    for (var i = 0; i < termos.length; i++) {
      var t = termos[i];
      if (item.chaveTitulo.indexOf(t) !== -1) total += 3;
      else if (item.chave.indexOf(t) !== -1) total += 1;
      else return 0;
    }
    if (item.tipo === "Página") total += 0.5;
    return total;
  }

  function resolverUrl(url) {
    if (/^https?:\/\//i.test(url)) return url;
    return BASE + url;
  }

  function montarBusca() {
    var overlay = el("div", "cmdk");
    overlay.hidden = true;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Buscar no site");

    var caixa = el("div", "cmdk-box");
    var campo = el("input", "cmdk-input");
    campo.type = "search";
    campo.placeholder = "Buscar posts, aulas, publicações…";
    campo.setAttribute("aria-label", "Buscar no site");
    campo.autocomplete = "off";
    var lista = el("ul", "cmdk-list");
    lista.setAttribute("role", "listbox");
    var rodape = el("p", "cmdk-hint", "↑ ↓ para navegar · Enter para abrir · Esc para fechar");

    caixa.appendChild(campo);
    caixa.appendChild(lista);
    caixa.appendChild(rodape);
    overlay.appendChild(caixa);
    document.body.appendChild(overlay);

    var resultados = [];
    var ativo = 0;

    function renderizar() {
      lista.innerHTML = "";
      var q = semAcento(campo.value).trim();
      if (!indice) {
        lista.appendChild(el("li", "cmdk-empty", "Carregando índice…"));
        return;
      }
      if (!q) {
        resultados = indice.filter(function (it) { return it.tipo === "Página" || it.tipo === "Post"; });
      } else {
        var termos = q.split(/\s+/);
        resultados = indice
          .map(function (it) { return { it: it, s: pontuar(it, termos) }; })
          .filter(function (r) { return r.s > 0; })
          .sort(function (a, b) { return b.s - a.s; })
          .slice(0, 12)
          .map(function (r) { return r.it; });
      }
      if (!resultados.length) {
        lista.appendChild(el("li", "cmdk-empty", "Nada encontrado para “" + campo.value + "”."));
        return;
      }
      ativo = Math.min(ativo, resultados.length - 1);
      resultados.forEach(function (it, i) {
        var li = el("li", "cmdk-item" + (i === ativo ? " is-active" : ""));
        li.setAttribute("role", "option");
        li.setAttribute("aria-selected", String(i === ativo));
        li.appendChild(el("span", "cmdk-type cmdk-type--" + semAcento(it.tipo), it.tipo));
        var corpo = el("span", "cmdk-body");
        corpo.appendChild(el("span", "cmdk-title", it.titulo));
        if (it.detalhe) corpo.appendChild(el("span", "cmdk-detail", it.detalhe));
        li.appendChild(corpo);
        li.addEventListener("mousemove", function () {
          if (ativo !== i) { ativo = i; marcar(); }
        });
        li.addEventListener("click", function () { abrirItem(it); });
        lista.appendChild(li);
      });
    }

    function marcar() {
      Array.prototype.forEach.call(lista.children, function (li, i) {
        li.classList.toggle("is-active", i === ativo);
        li.setAttribute("aria-selected", String(i === ativo));
      });
      var atual = lista.children[ativo];
      if (atual && atual.scrollIntoView) atual.scrollIntoView({ block: "nearest" });
    }

    function abrirItem(it) {
      var url = resolverUrl(it.url);
      if (/^https?:\/\//i.test(it.url) || /\.pdf$/i.test(it.url)) window.open(url, "_blank", "noopener");
      else window.location.href = url;
      fechar();
    }

    function abrir() {
      overlay.hidden = false;
      document.body.classList.add("cmdk-open");
      campo.value = "";
      ativo = 0;
      renderizar();
      campo.focus();
      carregarIndice().then(renderizar);
    }

    function fechar() {
      overlay.hidden = true;
      document.body.classList.remove("cmdk-open");
    }

    campo.addEventListener("input", function () { ativo = 0; renderizar(); });
    campo.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); ativo = Math.min(ativo + 1, resultados.length - 1); marcar(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); ativo = Math.max(ativo - 1, 0); marcar(); }
      else if (e.key === "Enter" && resultados[ativo]) { e.preventDefault(); abrirItem(resultados[ativo]); }
    });
    overlay.addEventListener("click", function (e) { if (e.target === overlay) fechar(); });

    document.addEventListener("keydown", function (e) {
      var digitando = /input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); overlay.hidden ? abrir() : fechar(); }
      else if (e.key === "/" && !digitando && overlay.hidden) { e.preventDefault(); abrir(); }
      else if (e.key === "Escape" && !overlay.hidden) fechar();
    });

    // botão na barra de navegação
    var ferramentas = document.querySelector(".nav-tools");
    if (ferramentas) {
      var botao = el("button", "search-trigger");
      botao.type = "button";
      botao.setAttribute("aria-label", "Buscar no site (Ctrl+K)");
      var mac = /Mac|iPhone|iPad/.test(navigator.platform);
      botao.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
        '<span class="search-trigger-label">Buscar</span><kbd>' + (mac ? "⌘K" : "Ctrl K") + "</kbd>";
      botao.addEventListener("click", abrir);
      ferramentas.insertBefore(botao, ferramentas.firstChild);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Entrada ao rolar e brilho nos cards                                 */
  /* ------------------------------------------------------------------ */

  function montarAnimacoes() {
    var alvos = document.querySelectorAll(
      ".section-heading, .blog-card, .cv-item, .pub, .pub-group-head, .about-title, .demo-sem, .discipline, .contact-list, .profile-panel"
    );
    if (!reduzMovimento && "IntersectionObserver" in window) {
      var obs = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("is-visible");
            obs.unobserve(en.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
      alvos.forEach(function (a) {
        a.classList.add("reveal");
        obs.observe(a);
      });
    }

    document.addEventListener("pointermove", function (e) {
      var card = e.target.closest && e.target.closest(".blog-card, .pub, .cv-what, .profile-panel");
      if (!card) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", (e.clientX - r.left) + "px");
      card.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
  }

  /* ------------------------------------------------------------------ */
  /* Demo de busca semântica (index.html)                                */
  /* ------------------------------------------------------------------ */

  function montarDemo() {
    var raiz = document.getElementById("demo-semantica");
    if (!raiz) return;

    // Vetores feitos à mão, como no post 1: [arbovirose, respiratório, cardiovascular]
    var DOCS = [
      { t: "Dengue: febre alta, dor retro-orbitária e exantema", v: [0.9, 0.1, 0.0] },
      { t: "Chikungunya: febre e artralgia intensa nas mãos e pés", v: [0.85, 0.05, 0.1] },
      { t: "Zika: exantema pruriginoso e hiperemia conjuntival", v: [0.7, 0.2, 0.1] },
      { t: "Síndrome gripal: febre, tosse e coriza", v: [0.1, 0.9, 0.0] },
      { t: "Asma: sibilância e dispneia noturna", v: [0.0, 0.85, 0.15] },
      { t: "Hipertensão arterial na atenção primária", v: [0.0, 0.0, 0.95] },
      { t: "Infarto: dor torácica irradiando para o braço esquerdo", v: [0.05, 0.15, 0.85] },
      { t: "Crise hipertensiva com cefaleia e alteração visual", v: [0.05, 0.05, 0.9] }
    ];
    var QUERIES = [
      { t: "dor atrás dos olhos e manchas vermelhas no corpo", v: [0.85, 0.15, 0.0] },
      { t: "as juntas das mãos estão inchadas desde a febre", v: [0.85, 0.05, 0.1] },
      { t: "nariz escorrendo, garganta arranhando e tosse", v: [0.15, 0.85, 0.0] },
      { t: "aperto no peito que vai para o braço", v: [0.05, 0.15, 0.85] },
      { t: "a pressão deu 15 por 10 e a vista embaçou", v: [0.0, 0.03, 0.97] }
    ];
    var STOP = "a o e de do da dos das no na nos nas em para por com que um uma os as".split(" ");

    function cos(a, b) {
      var d = 0, na = 0, nb = 0;
      for (var i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
      return na && nb ? d / Math.sqrt(na * nb) : 0;
    }
    function palavras(s) {
      return semAcento(s).match(/[a-z]+/g).filter(function (w) { return w.length > 2 && STOP.indexOf(w) === -1; });
    }
    function emComum(q, d) {
      var pd = palavras(d);
      return palavras(q).filter(function (w) {
        return pd.some(function (x) { return x === w || (w.length > 4 && x.slice(0, 5) === w.slice(0, 5)); });
      });
    }

    var chips = raiz.querySelector(".demo-chips");
    var svg = raiz.querySelector(".demo-map");
    var lista = raiz.querySelector(".demo-results");
    var modoBtns = raiz.querySelectorAll("[data-modo]");
    var modo = "semantica";
    var atual = 0;
    var NS = "http://www.w3.org/2000/svg";

    // Projeção do "triângulo" de 3 dimensões para 2D (coordenadas baricêntricas)
    var VERT = [[60, 250], [240, 40], [420, 250]];
    // a raiz quadrada só afasta os pontos dos cantos no desenho; o cosseno usa os vetores originais
    function proj(v0) {
      var v = v0.map(Math.sqrt);
      var s = v[0] + v[1] + v[2] || 1;
      return [
        (v[0] * VERT[0][0] + v[1] * VERT[1][0] + v[2] * VERT[2][0]) / s,
        (v[0] * VERT[0][1] + v[1] * VERT[1][1] + v[2] * VERT[2][1]) / s
      ];
    }
    function sv(tag, attrs, pai) {
      var e = document.createElementNS(NS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      (pai || svg).appendChild(e);
      return e;
    }

    sv("polygon", { points: VERT.map(function (p) { return p.join(","); }).join(" "), class: "demo-tri" });
    [["arbovirose", VERT[0], "start", 0, 24], ["respiratório", VERT[1], "middle", 0, -14], ["cardiovascular", VERT[2], "end", 0, 24]].forEach(function (a) {
      var t = sv("text", { x: a[1][0] + a[3], y: a[1][1] + a[4], "text-anchor": a[2], class: "demo-axis" });
      t.textContent = a[0];
    });
    var linhas = sv("g", {});
    var pontos = DOCS.map(function (d) {
      var p = proj(d.v);
      var c = sv("circle", { cx: p[0], cy: p[1], r: 7, class: "demo-doc" });
      var tt = sv("title", {}, c);
      tt.textContent = d.t;
      return c;
    });
    var qp = sv("circle", { r: 10, class: "demo-query" });
    var halo = sv("circle", { r: 26, class: "demo-halo" });

    QUERIES.forEach(function (q, i) {
      var b = el("button", "chip demo-chip", "“" + q.t + "”");
      b.type = "button";
      b.addEventListener("click", function () { atual = i; atualizar(); });
      chips.appendChild(b);
    });
    modoBtns.forEach(function (b) {
      b.addEventListener("click", function () { modo = b.dataset.modo; atualizar(); });
    });

    function atualizar() {
      var q = QUERIES[atual];
      Array.prototype.forEach.call(chips.children, function (b, i) {
        b.classList.toggle("is-active", i === atual);
        b.setAttribute("aria-pressed", String(i === atual));
      });
      modoBtns.forEach(function (b) {
        b.classList.toggle("is-active", b.dataset.modo === modo);
        b.setAttribute("aria-pressed", String(b.dataset.modo === modo));
      });

      var ranking = DOCS.map(function (d, i) {
        var comum = emComum(q.t, d.t);
        return { i: i, d: d, cos: cos(q.v, d.v), comum: comum, score: modo === "semantica" ? cos(q.v, d.v) : comum.length };
      }).sort(function (a, b) {
        // empate na busca por palavras fica na ordem original, sem ajuda da semântica
        return b.score - a.score || (modo === "semantica" ? 0 : a.i - b.i);
      });

      var p = proj(q.v);
      qp.setAttribute("cx", p[0]); qp.setAttribute("cy", p[1]);
      halo.setAttribute("cx", p[0]); halo.setAttribute("cy", p[1]);

      linhas.innerHTML = "";
      pontos.forEach(function (c) { c.classList.remove("is-top"); });
      ranking.slice(0, 3).forEach(function (r) {
        if (modo === "palavras" && r.score === 0) return;
        var pd = proj(r.d.v);
        sv("line", { x1: p[0], y1: p[1], x2: pd[0], y2: pd[1], class: "demo-link" }, linhas);
        pontos[r.i].classList.add("is-top");
      });

      lista.innerHTML = "";
      var max = modo === "semantica" ? 1 : Math.max(1, ranking[0].score);
      ranking.slice(0, 4).forEach(function (r, pos) {
        var li = el("li", "demo-row");
        var topo = el("div", "demo-row-top");
        topo.appendChild(el("span", "demo-pos", String(pos + 1)));
        topo.appendChild(el("span", "demo-doc-title", r.d.t));
        var valor = modo === "semantica"
          ? r.cos.toFixed(2)
          : r.score + (r.score === 1 ? " palavra" : " palavras");
        topo.appendChild(el("span", "demo-score", valor));
        li.appendChild(topo);
        var barra = el("div", "demo-bar");
        var fill = el("span");
        barra.appendChild(fill);
        li.appendChild(barra);
        if (modo === "palavras" && r.comum.length) li.appendChild(el("p", "demo-common", "em comum: " + r.comum.join(", ")));
        lista.appendChild(li);
        requestAnimationFrame(function () {
          fill.style.width = Math.max(2, (r.score / max) * 100) + "%";
        });
      });
    }

    atualizar();
  }

  /* ------------------------------------------------------------------ */
  /* Filtros da trajetória (sobre.html)                                  */
  /* ------------------------------------------------------------------ */

  function montarFiltroTrajetoria() {
    var linha = document.querySelector(".cv-timeline");
    if (!linha) return;
    var itens = linha.querySelectorAll(".cv-item[data-area]");
    if (!itens.length) return;
    var AREAS = [["todas", "Tudo"], ["industria", "Indústria"], ["ensino", "Ensino"], ["pesquisa", "Pesquisa"]];
    var barra = el("div", "filter-bar");
    barra.setAttribute("role", "group");
    barra.setAttribute("aria-label", "Filtrar trajetória");
    AREAS.forEach(function (a, i) {
      var b = el("button", "chip" + (i === 0 ? " is-active" : ""), a[1]);
      b.type = "button";
      b.setAttribute("aria-pressed", String(i === 0));
      b.addEventListener("click", function () {
        barra.querySelectorAll(".chip").forEach(function (x) {
          x.classList.toggle("is-active", x === b);
          x.setAttribute("aria-pressed", String(x === b));
        });
        itens.forEach(function (it) {
          var ok = a[0] === "todas" || it.dataset.area.split(" ").indexOf(a[0]) !== -1;
          it.classList.toggle("is-dimmed", !ok);
        });
      });
      barra.appendChild(b);
    });
    linha.parentNode.insertBefore(barra, linha);
  }

  /* ------------------------------------------------------------------ */
  /* Busca e filtros das publicações (publicacoes.html)                  */
  /* ------------------------------------------------------------------ */

  function montarFiltroPublicacoes() {
    var lista = document.querySelector(".publication-list");
    if (!lista) return;
    var pubs = Array.prototype.slice.call(lista.querySelectorAll("article.pub"));

    function tipoDe(art) {
      var v = semAcento((art.querySelector(".pub-venue") || {}).textContent || "");
      if (/dissertacao|tese de doutorado|trabalho de conclusao/.test(v)) return "academico";
      if (/preprint/.test(v)) return "preprint";
      if (/conjunto de dados|mendeley data|dataset/.test(v)) return "dados";
      if (/simposio|symposium|conference|congresso|conferencia|proceedings|workshop|encontro|seminario|anais|hicss|sbsi|sbbd|sbcas|semana|jornada|forum/.test(v)) return "evento";
      if (/livro|capitulo|book|chapter/.test(v)) return "livro";
      return "periodico";
    }
    pubs.forEach(function (p) {
      p.dataset.tipo = tipoDe(p);
      p.dataset.busca = semAcento(p.textContent);
    });

    var TIPOS = [["todos", "Todos"], ["periodico", "Periódicos"], ["evento", "Eventos"], ["dados", "Conjuntos de dados"], ["preprint", "Preprints"], ["academico", "Dissertação e TCC"], ["livro", "Livros e capítulos"]];
    var barra = el("div", "pub-toolbar section");
    var campo = el("input", "pub-search");
    campo.type = "search";
    campo.placeholder = "Filtrar por título, autor, revista ou tema…";
    campo.setAttribute("aria-label", "Filtrar publicações");
    var chips = el("div", "filter-bar");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", "Tipo de publicação");
    var contador = el("p", "pub-counter");
    var tipo = "todos";

    TIPOS.forEach(function (t) {
      var n = t[0] === "todos" ? pubs.length : pubs.filter(function (p) { return p.dataset.tipo === t[0]; }).length;
      if (!n) return;
      var b = el("button", "chip" + (t[0] === "todos" ? " is-active" : ""));
      b.type = "button";
      b.setAttribute("aria-pressed", String(t[0] === "todos"));
      b.appendChild(document.createTextNode(t[1] + " "));
      b.appendChild(el("span", "chip-count", String(n)));
      b.addEventListener("click", function () {
        tipo = t[0];
        chips.querySelectorAll(".chip").forEach(function (x) {
          x.classList.toggle("is-active", x === b);
          x.setAttribute("aria-pressed", String(x === b));
        });
        aplicar();
      });
      chips.appendChild(b);
    });

    function aplicar() {
      var termos = semAcento(campo.value).trim().split(/\s+/).filter(Boolean);
      var visiveis = 0;
      pubs.forEach(function (p) {
        var ok = (tipo === "todos" || p.dataset.tipo === tipo) &&
          termos.every(function (t) { return p.dataset.busca.indexOf(t) !== -1; });
        p.hidden = !ok;
        if (ok) visiveis++;
      });
      lista.querySelectorAll(".pub-group").forEach(function (g) {
        g.hidden = !g.querySelector("article.pub:not([hidden])");
      });
      contador.textContent = visiveis === pubs.length
        ? pubs.length + " publicações"
        : visiveis + " de " + pubs.length + " publicações";
    }

    campo.addEventListener("input", aplicar);
    barra.appendChild(campo);
    barra.appendChild(chips);
    barra.appendChild(contador);
    var banda = lista.closest(".content-band") || lista;
    banda.parentNode.insertBefore(barra, banda);
    aplicar();
  }

  function iniciar() {
    montarBusca();
    montarDemo();
    montarFiltroTrajetoria();
    montarFiltroPublicacoes();
    montarAnimacoes();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
