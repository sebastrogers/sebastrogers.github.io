/* Página de links: lê links.json e monta lista com busca e filtros. */
(function () {
  var raiz = document.getElementById("links-app");
  if (!raiz) return;

  var EN = (document.documentElement.lang || "").toLowerCase().indexOf("en") === 0;
  var ROOT = EN ? "../" : "";
  function T(pt, en) { return EN ? en : pt; }
  function cf(o, k) { return EN && o[k + "_en"] ? o[k + "_en"] : o[k]; }
  var TIPOS = EN ? {
    artigo: "Article",
    video: "Video",
    repositorio: "Repository",
    curso: "Course",
    documentacao: "Docs",
    ferramenta: "Tool"
  } : {
    artigo: "Artigo",
    video: "Vídeo",
    repositorio: "Repositório",
    curso: "Curso",
    documentacao: "Documentação",
    ferramenta: "Ferramenta"
  };

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function semAcento(s) {
    return (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  function dominio(u) {
    try { return new URL(u, location.href).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
  }
  function youtubeId(u) {
    var m = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(u || "");
    return m ? m[1] : null;
  }
  function dataBR(iso) {
    var p = (iso || "").split("-");
    if (p.length !== 3) return "";
    var meses = EN ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] : ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    return EN ? meses[Number(p[1]) - 1] + " " + Number(p[2]) + ", " + p[0] : Number(p[2]) + " " + meses[Number(p[1]) - 1] + " " + p[0];
  }

  fetch(ROOT + "links.json", { cache: "no-cache" })
    .then(function (r) { return r.json(); })
    .then(montar)
    .catch(function () {
      raiz.appendChild(el("p", "links-vazio", T("Não foi possível carregar a lista de links.", "Could not load the list of links.")));
    });

  function montar(itens) {
    itens.sort(function (a, b) { return (b.adicionado || "").localeCompare(a.adicionado || ""); });

    var barra = el("div", "links-toolbar");
    var campo = el("input", "pub-search");
    campo.type = "search";
    campo.placeholder = T("Buscar por título, tema ou anotação…", "Search by title, topic or note…");
    campo.setAttribute("aria-label", T("Buscar links", "Search links"));
    var chipsTipo = el("div", "filter-bar");
    chipsTipo.setAttribute("role", "group");
    chipsTipo.setAttribute("aria-label", T("Tipo", "Type"));
    var chipsTema = el("div", "filter-bar filter-bar--temas");
    chipsTema.setAttribute("role", "group");
    chipsTema.setAttribute("aria-label", T("Tema", "Topic"));
    var contador = el("p", "pub-counter");
    barra.appendChild(campo);
    barra.appendChild(chipsTipo);
    barra.appendChild(chipsTema);
    barra.appendChild(contador);

    var lista = el("ul", "link-list");
    raiz.appendChild(barra);
    raiz.appendChild(lista);

    var filtroTipo = "todos";
    var filtroTema = null;

    function chip(container, rotulo, n, ativo, onClick) {
      var b = el("button", "chip" + (ativo ? " is-active" : ""));
      b.type = "button";
      b.setAttribute("aria-pressed", String(ativo));
      b.appendChild(document.createTextNode(rotulo + " "));
      if (n != null) b.appendChild(el("span", "chip-count", String(n)));
      b.addEventListener("click", function () { onClick(b); });
      container.appendChild(b);
      return b;
    }
    function marcar(container, b) {
      container.querySelectorAll(".chip").forEach(function (x) {
        var on = x === b && !(x.classList.contains("is-active") && container === chipsTema);
        x.classList.toggle("is-active", on);
        x.setAttribute("aria-pressed", String(on));
      });
    }

    chip(chipsTipo, T("Todos", "All"), itens.length, true, function (b) { filtroTipo = "todos"; marcar(chipsTipo, b); aplicar(); });
    Object.keys(TIPOS).forEach(function (t) {
      var n = itens.filter(function (i) { return i.tipo === t; }).length;
      if (!n) return;
      chip(chipsTipo, TIPOS[t], n, false, function (b) { filtroTipo = t; marcar(chipsTipo, b); aplicar(); });
    });

    var temas = {};
    itens.forEach(function (i) { (i.temas || []).forEach(function (t) { temas[t] = (temas[t] || 0) + 1; }); });
    Object.keys(temas).sort(function (a, b) { return temas[b] - temas[a] || a.localeCompare(b); }).forEach(function (t) {
      chip(chipsTema, "#" + t, null, false, function (b) {
        filtroTema = filtroTema === t ? null : t;
        marcar(chipsTema, b);
        aplicar();
      });
    });

    var linhas = itens.map(function (i) {
      var li = el("li", "link-row");
      var yt = youtubeId(i.url);
      var ehVideoArquivo = i.tipo === "video" && /\.(mp4|webm)$/i.test(i.url);

      if (yt) {
        var t = el("button", "link-thumb");
        t.type = "button";
        t.setAttribute("aria-label", T("Assistir ", "Watch ") + cf(i, "titulo"));
        var img = el("img");
        img.src = "https://i.ytimg.com/vi/" + yt + "/hqdefault.jpg";
        img.alt = "";
        img.loading = "lazy";
        t.appendChild(img);
        t.appendChild(el("span", "link-play", "▶"));
        t.addEventListener("click", function () {
          var f = el("iframe", "link-player");
          f.src = "https://www.youtube-nocookie.com/embed/" + yt + "?autoplay=1";
          f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
          f.title = i.titulo;
          li.classList.add("is-playing");
          t.replaceWith(f);
        });
        li.appendChild(t);
      } else if (ehVideoArquivo) {
        var v = el("video", "link-player");
        v.src = i.url;
        v.controls = true;
        v.preload = "metadata";
        li.classList.add("is-playing");
        li.appendChild(v);
      }

      var corpo = el("div", "link-body");
      var meta = el("div", "link-meta");
      meta.appendChild(el("span", "work-kind", TIPOS[i.tipo] || i.tipo));
      meta.appendChild(el("span", "link-domain", dominio(i.url)));
      if (i.adicionado) meta.appendChild(el("span", "link-date", dataBR(i.adicionado)));
      corpo.appendChild(meta);

      var a = el("a", "link-title", cf(i, "titulo"));
      a.href = i.url;
      if (/^https?:/.test(i.url)) { a.target = "_blank"; a.rel = "noreferrer"; }
      corpo.appendChild(a);
      if (i.nota) corpo.appendChild(el("p", "link-note", cf(i, "nota")));
      if (i.temas && i.temas.length) {
        var tg = el("div", "tags");
        i.temas.forEach(function (t) { tg.appendChild(el("span", null, t)); });
        corpo.appendChild(tg);
      }
      li.appendChild(corpo);
      lista.appendChild(li);
      return { li: li, item: i, busca: semAcento([i.titulo, i.nota, (i.temas || []).join(" "), dominio(i.url)].join(" ")) };
    });

    function aplicar() {
      var termos = semAcento(campo.value).trim().split(/\s+/).filter(Boolean);
      var n = 0;
      linhas.forEach(function (l) {
        var ok = (filtroTipo === "todos" || l.item.tipo === filtroTipo) &&
          (!filtroTema || (l.item.temas || []).indexOf(filtroTema) !== -1) &&
          termos.every(function (t) { return l.busca.indexOf(t) !== -1; });
        l.li.hidden = !ok;
        if (ok) n++;
      });
      contador.textContent = n === linhas.length ? linhas.length + " links" : n + T(" de ", " of ") + linhas.length + " links";
    }
    campo.addEventListener("input", aplicar);
    aplicar();
  }
})();
