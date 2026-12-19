/*
 * Camada interativa do site.
 * - Busca global (Ctrl/Cmd+K ou "/") em páginas, posts, materiais e publicações
 * - Animação de entrada ao rolar
 * - Filtro da página de projetos
 * - Filtros da trajetória (sobre.html) e das publicações (publicacoes.html)
 * Tudo funciona sem dependências e respeita prefers-reduced-motion.
 */
(function () {
  "use strict";

  var script = document.currentScript;
  var BASE = script ? script.src.replace(/interativo\.js.*$/, "") : "./";
  var EN = (document.documentElement.lang || "").toLowerCase().indexOf("en") === 0;
  var LP = EN ? "en/" : "";
  function T(pt, en) { return EN ? en : pt; }
  var ROTULO_EN = { "Página": "Page", "Post": "Post", "Publicação": "Paper", "Material": "Material", "Código": "Code" };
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
    { tipo: "Página", titulo: "Projetos", url: "projetos.html", texto: "portfolio sistemas sites pesquisa dados abertos esteadeb sgme degrau zero revestidos conferencia missionaria livraria valeria iara mendeley datasets" },
    { tipo: "Página", titulo: "Jogos educativos", url: "jogos.html", texto: "jogos educativos fazenda paradigmas nexo software xaxado reboot ti painel aws petvida lumen varejo trilha juizes encantados" },
    { tipo: "Página", titulo: "Links e referências", url: "links.html", texto: "links artigos videos cursos repositorios referencias mongodb claude academy rattle" },
    { tipo: "Página", titulo: "Materiais didáticos", url: "materiais.html", texto: "aulas roteiros coding cloud requisitos senac ensino" },
    { tipo: "Página", titulo: "Blog", url: "blog.html", texto: "textos posts busca semantica embeddings educacao" },
    { tipo: "Página", titulo: "Publicações", url: "publicacoes.html", texto: "artigos producao academica scholar orcid lattes" },
    { tipo: "Página", titulo: "Contato", url: "contato.html", texto: "email linkedin github contato" },
    { tipo: "Código", titulo: "semantic-search-pt (GitHub)", url: "https://github.com/sebastrogers/semantic-search-pt", texto: "codigo busca semantica bertimbau bm25 embeddings repositorio" }
  ];

  if (EN) PAGINAS = [
    { tipo: "Página", titulo: "Home", url: "en/index.html", texto: "home portfolio" },
    { tipo: "Página", titulo: "About", url: "en/about.html", texto: "about experience education awards cv fcx labs senac dotlab" },
    { tipo: "Página", titulo: "Projects", url: "en/projects.html", texto: "portfolio systems websites research open data datasets esteadeb sgme degrau zero revestidos valeria iara mendeley" },
    { tipo: "Página", titulo: "Educational games", url: "en/games.html", texto: "games educational teaching fazenda nexo xaxado reboot aws petvida lumen juizes encantados" },
    { tipo: "Página", titulo: "Links and resources", url: "en/links.html", texto: "links articles videos courses repositories resources mongodb claude academy rattle" },
    { tipo: "Página", titulo: "Teaching materials", url: "en/materials.html", texto: "lectures labs coding cloud requirements senac teaching" },
    { tipo: "Página", titulo: "Blog", url: "en/blog.html", texto: "posts semantic search embeddings education" },
    { tipo: "Página", titulo: "Publications", url: "en/publications.html", texto: "papers research scholar orcid lattes" },
    { tipo: "Página", titulo: "Contact", url: "en/contact.html", texto: "email linkedin github contact" },
    { tipo: "Código", titulo: "semantic-search-pt (GitHub)", url: "https://github.com/sebastrogers/semantic-search-pt", texto: "code semantic search bertimbau bm25 embeddings repository" }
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

    var posts = html(LP + "blog.html").then(function (doc) {
      doc.querySelectorAll("h2 a[href^='posts/']").forEach(function (a) {
        var bloco = a.closest("article") || a.parentElement.parentElement;
        itens.push({
          tipo: "Post",
          titulo: a.textContent.trim(),
          url: LP + a.getAttribute("href"),
          texto: bloco ? bloco.textContent : ""
        });
      });
    });

    var pubs = html(EN ? "en/publications.html" : "publicacoes.html").then(function (doc) {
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
    overlay.setAttribute("aria-label", T("Buscar no site", "Search the site"));

    var caixa = el("div", "cmdk-box");
    var campo = el("input", "cmdk-input");
    campo.type = "search";
    campo.placeholder = T("Buscar posts, aulas, publicações…", "Search posts, lectures, papers…");
    campo.setAttribute("aria-label", T("Buscar no site", "Search the site"));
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
        lista.appendChild(el("li", "cmdk-empty", T("Carregando índice…", "Loading index…")));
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
        lista.appendChild(el("li", "cmdk-empty", T("Nada encontrado para “", "No results for “") + campo.value + "”."));
        return;
      }
      ativo = Math.min(ativo, resultados.length - 1);
      resultados.forEach(function (it, i) {
        var li = el("li", "cmdk-item" + (i === ativo ? " is-active" : ""));
        li.setAttribute("role", "option");
        li.setAttribute("aria-selected", String(i === ativo));
        li.appendChild(el("span", "cmdk-type cmdk-type--" + semAcento(it.tipo), EN ? (ROTULO_EN[it.tipo] || it.tipo) : it.tipo));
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
      botao.setAttribute("aria-label", T("Buscar no site (Ctrl+K)", "Search the site (Ctrl+K)"));
      var mac = /Mac|iPhone|iPad/.test(navigator.platform);
      botao.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
        '<span class="search-trigger-label">' + T("Buscar", "Search") + '</span><kbd>' + (mac ? "⌘K" : "Ctrl K") + "</kbd>";
      botao.addEventListener("click", abrir);
      ferramentas.insertBefore(botao, ferramentas.firstChild);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Entrada ao rolar e brilho nos cards                                 */
  /* ------------------------------------------------------------------ */

  function montarAnimacoes() {
    var alvos = document.querySelectorAll(
      ".section-heading, .row-heading, .blog-card, .work-card, .now-grid, .post-list, .data-list, .cv-item, .pub-group-head, .about-title, .discipline, .contact-list"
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

  }

  /* ------------------------------------------------------------------ */
  /* Blog: filtro do índice e recursos de leitura nos posts              */
  /* ------------------------------------------------------------------ */

  function montarFiltroBlog() {
    var barra = document.getElementById("filtro-blog");
    if (!barra) return;
    var linhas = document.querySelectorAll(".post-row[data-cat]");
    barra.querySelectorAll("[data-cat]").forEach(function (b) {
      b.addEventListener("click", function () {
        barra.querySelectorAll("[data-cat]").forEach(function (x) {
          x.classList.toggle("is-active", x === b);
          x.setAttribute("aria-pressed", String(x === b));
        });
        linhas.forEach(function (l) {
          l.hidden = b.dataset.cat !== "todos" && l.dataset.cat !== b.dataset.cat;
        });
      });
    });
  }

  function slug(t) {
    return semAcento(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  }

  function montarPost() {
    var shell = document.querySelector(".post-shell");
    if (!shell) return;
    var conteudo = shell.querySelector(".post-content");
    var header = shell.querySelector(".post-header");

    /* barra de progresso */
    var barra = el("div", "read-progress");
    document.body.appendChild(barra);
    function progresso() {
      var r = shell.getBoundingClientRect();
      var total = r.height - window.innerHeight;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      barra.style.transform = "scaleX(" + p + ")";
    }
    window.addEventListener("scroll", progresso, { passive: true });
    progresso();

    /* remove o "Voltar ao blog" antigo do fim do post */
    shell.querySelectorAll("a.section-link[href$='blog.html']").forEach(function (x) { x.remove(); });

    /* voltar ao blog */
    if (header) {
      var voltar = el("a", "post-back", "← Blog");
      voltar.href = BASE + LP + "blog.html";
      header.insertBefore(voltar, header.firstChild);
    }

    /* sumário */
    var titulos = conteudo ? conteudo.querySelectorAll("h2") : [];
    if (titulos.length >= 3) {
      var toc = el("nav", "post-toc");
      toc.setAttribute("aria-label", T("Neste post", "In this post"));
      toc.appendChild(el("p", "post-toc-title", T("Neste post", "In this post")));
      var ol = el("ol");
      var links = [];
      titulos.forEach(function (h) {
        if (!h.id) h.id = slug(h.textContent);
        var li = el("li");
        var a = el("a", null, h.textContent);
        a.href = "#" + h.id;
        li.appendChild(a);
        ol.appendChild(li);
        links.push(a);
      });
      toc.appendChild(ol);
      document.body.appendChild(toc);
      if ("IntersectionObserver" in window) {
        var obs = new IntersectionObserver(function (entradas) {
          entradas.forEach(function (e) {
            if (!e.isIntersecting) return;
            links.forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + e.target.id); });
          });
        }, { rootMargin: "0px 0px -70% 0px" });
        titulos.forEach(function (h) { obs.observe(h); });
      }
      window.addEventListener("scroll", function () {
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
          links.forEach(function (x, j) { x.classList.toggle("is-active", j === links.length - 1); });
        }
      }, { passive: true });
    }

    /* rodapé do post: copiar link e anterior/próximo */
    var rodape = el("div", "post-footer");
    var copiar = el("button", "button secondary", T("Copiar link do post", "Copy link"));
    copiar.type = "button";
    copiar.addEventListener("click", function () {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(location.href.split("#")[0]).then(function () {
        copiar.textContent = T("Link copiado", "Link copied");
        setTimeout(function () { copiar.textContent = T("Copiar link do post", "Copy link"); }, 1600);
      });
    });
    rodape.appendChild(copiar);
    var nav = el("nav", "post-pager");
    nav.setAttribute("aria-label", T("Outros posts", "More posts"));
    rodape.appendChild(nav);
    shell.appendChild(rodape);

    var atual = location.pathname.split("/").pop();
    fetch(BASE + LP + "blog.html").then(function (r) { return r.text(); }).then(function (t) {
      var doc = new DOMParser().parseFromString(t, "text/html");
      var lista = Array.prototype.map.call(doc.querySelectorAll(".post-row h2 a"), function (a) {
        return { titulo: a.textContent.trim(), url: a.getAttribute("href") };
      });
      var i = lista.map(function (x) { return x.url.split("/").pop(); }).indexOf(atual);
      if (i === -1) return;
      [[lista[i + 1], T("← Anterior", "← Previous")], [lista[i - 1], T("Próximo →", "Next →")]].forEach(function (par) {
        if (!par[0]) { nav.appendChild(el("span")); return; }
        var a = el("a", "post-pager-link");
        a.href = BASE + LP + par[0].url;
        a.appendChild(el("span", "now-org", par[1]));
        a.appendChild(el("span", "post-pager-title", par[0].titulo));
        nav.appendChild(a);
      });
    }).catch(function () {});
  }

  /* ------------------------------------------------------------------ */
  /* Filtro de projetos (projetos.html)                                  */
  /* ------------------------------------------------------------------ */

  function montarFiltroProjetos() {
    var barra = document.getElementById("filtro-projetos");
    if (!barra) return;
    var cards = document.querySelectorAll(".work-card[data-cat]");
    barra.querySelectorAll("[data-filtro]").forEach(function (b) {
      b.addEventListener("click", function () {
        var f = b.dataset.filtro;
        barra.querySelectorAll("[data-filtro]").forEach(function (x) {
          x.classList.toggle("is-active", x === b);
          x.setAttribute("aria-pressed", String(x === b));
        });
        cards.forEach(function (c) {
          c.hidden = f !== "todos" && c.dataset.cat.split(" ").indexOf(f) === -1;
        });
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Filtros da trajetória (sobre.html)                                  */
  /* ------------------------------------------------------------------ */

  function montarFiltroTrajetoria() {
    var linha = document.querySelector(".cv-timeline");
    if (!linha) return;
    var itens = linha.querySelectorAll(".cv-item[data-area]");
    if (!itens.length) return;
    var AREAS = EN ? [["todas", "All"], ["industria", "Industry"], ["ensino", "Teaching"], ["pesquisa", "Research"]] : [["todas", "Tudo"], ["industria", "Indústria"], ["ensino", "Ensino"], ["pesquisa", "Pesquisa"]];
    var barra = el("div", "filter-bar");
    barra.setAttribute("role", "group");
    barra.setAttribute("aria-label", T("Filtrar trajetória", "Filter experience"));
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
      if (/dissertacao|tese de doutorado|trabalho de conclusao|thesis|dissertation/.test(v)) return "academico";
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

    var TIPOS = EN ? [["todos", "All"], ["periodico", "Journals"], ["evento", "Conferences"], ["dados", "Datasets"], ["preprint", "Preprints"], ["academico", "Theses"], ["livro", "Books and chapters"]] : [["todos", "Todos"], ["periodico", "Periódicos"], ["evento", "Eventos"], ["dados", "Conjuntos de dados"], ["preprint", "Preprints"], ["academico", "Dissertação e TCC"], ["livro", "Livros e capítulos"]];
    var barra = el("div", "pub-toolbar section");
    var campo = el("input", "pub-search");
    campo.type = "search";
    campo.placeholder = T("Filtrar por título, autor, revista ou tema…", "Filter by title, author, venue or topic…");
    campo.setAttribute("aria-label", T("Filtrar publicações", "Filter publications"));
    var chips = el("div", "filter-bar");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", T("Tipo de publicação", "Publication type"));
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
        ? pubs.length + T(" publicações", " publications")
        : visiveis + T(" de ", " of ") + pubs.length + T(" publicações", " publications");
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
    montarFiltroProjetos();
    montarFiltroBlog();
    montarPost();
    document.querySelectorAll("[data-copiar]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(b.dataset.copiar).then(function () {
          var orig = b.textContent;
          b.textContent = "Copiado";
          setTimeout(function () { b.textContent = orig; }, 1600);
        });
      });
    });
    montarFiltroTrajetoria();
    montarFiltroPublicacoes();
    montarAnimacoes();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
