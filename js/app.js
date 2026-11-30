// ===== Pagina principală: catalog, împrumuturi, favorite =====

const VIEWS = {
  catalog:     { title: "Descoperă cărți", sub: "Caută în catalog, împrumută pe 14 zile și păstrează-ți lista de favorite.",
                 empty: "Nicio carte găsită. Încearcă alt cuvânt sau alt gen." },
  imprumuturi: { title: "Cărțile mele",    sub: "Cărțile împrumutate și termenul de returnare.",
                 empty: "Nu ai împrumutat nicio carte. Alege una din Catalog." },
  favorite:    { title: "Cărți favorite",  sub: "Cărțile pe care le-ai marcat cu inimă.",
                 empty: "Nu ai cărți favorite încă. Apasă ♡ pe o carte ca s-o adaugi aici." }
};
let state = loadState();
let view = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : "catalog";
let genre = "Toate";
let query = "";
let sort = "title";

// Funcțiile de comparare pentru fiecare opțiune din lista „Sortează”
const SORTS = {
  title:  (a, b) => a.title.localeCompare(b.title, "ro"),
  author: (a, b) => a.author.localeCompare(b.author, "ro"),
  new:    (a, b) => b.year - a.year,
  old:    (a, b) => a.year - b.year
};

function dueDate(id) {
  return new Date(state.loans[id]).toLocaleDateString("ro-RO");
}

// Câte zile mai sunt până la termen (negativ = termenul a trecut)
function daysLeft(id) {
  return Math.ceil((state.loans[id] - Date.now()) / 864e5);
}

function dueText(id) {
  const d = daysLeft(id);
  if (d < 0) return `<span class="due late">Termen depășit cu ${-d} ${d === -1 ? "zi" : "zile"}!</span>`;
  if (d === 0) return `<span class="due late">Returnează astăzi!</span>`;
  return `<span class="due">Returnează până la ${dueDate(id)} (mai ai ${d} ${d === 1 ? "zi" : "zile"})</span>`;
}

// Câte exemplare mai sunt (scade cu 1 dacă utilizatorul a împrumutat cartea)
function available(book) {
  return book.copies - (state.loans[book.id] ? 1 : 0);
}

function renderChips() {
  const genres = ["Toate", ...new Set(BOOKS.map(b => b.genre))];
  const box = document.getElementById("chips");
  box.innerHTML = genres
    .map(g => `<button class="${g === genre ? "on" : ""}" data-g="${g}">${g}</button>`)
    .join("");
  box.querySelectorAll("button").forEach(btn => {
    btn.onclick = () => { genre = btn.dataset.g; render(); };
  });
}

function filteredBooks() {
  if (view === "imprumuturi") return BOOKS.filter(b => state.loans[b.id]);
  if (view === "favorite") return BOOKS.filter(b => state.favs.includes(b.id));
  return BOOKS
    .filter(b =>
      (genre === "Toate" || b.genre === genre) &&
      (b.title + " " + b.author).toLowerCase().includes(query)
    )
    .sort(SORTS[sort]);
}

function bookCard(b) {
  const loaned = !!state.loans[b.id];
  const fav = state.favs.includes(b.id);
  return `
    <article class="bk${loaned && daysLeft(b.id) <= 0 ? " late" : ""}">
      <div class="cv img" style="background:${GENRE_COLORS[b.genre] || "#666"} url(${b.cover}) center / cover">
        <span>${b.genre} · ${b.year}</span>
        <b><a href="carte.html?id=${b.id}">${esc(b.title)}</a></b>
        <button class="fv" data-fav="${b.id}" title="Favorite" aria-label="Favorite">${fav ? "♥" : "♡"}</button>
      </div>
      <div class="bd">
        <small>${esc(b.author)}</small>
        <p>${esc(b.desc)}</p>
        ${loaned
          ? dueText(b.id)
          : `<span class="st">${available(b)} exemplare disponibile</span>`}
        <div class="row">
          ${loaned
            ? `<button class="bt g" data-return="${b.id}">Returnează</button>`
            : `<button class="bt" data-borrow="${b.id}">Împrumută</button>`}
        </div>
      </div>
    </article>`;
}

function render() {
  document.getElementById("sort").addEventListener("change", e => {
  sort = e.target.value;
  render();
});
  document.getElementById("cnt").textContent = Object.keys(state.loans).length;
  document.querySelectorAll("nav [data-view]").forEach(btn => {
    btn.className = btn.dataset.view === view ? "on" : "";
  });
  document.getElementById("tools").style.display = view === "catalog" ? "block" : "none";
  document.getElementById("ttl").textContent = VIEWS[view].title;
  document.getElementById("sub").textContent = VIEWS[view].sub;
  renderChips();

  const grid = document.getElementById("g");
  const list = filteredBooks();
  grid.innerHTML = list.length
    ? list.map(bookCard).join("")
    : '<div class="emp">Nicio carte găsită.</div>';
}

// Un singur ascultător pentru toate butoanele din grilă
document.getElementById("g").addEventListener("click", e => {
  const btn = e.target.closest("button");
  if (!btn) return;

  if (btn.dataset.borrow) {
    if (Object.keys(state.loans).length >= MAX_LOANS) {
      toast(`Poți împrumuta maximum ${MAX_LOANS} cărți`);
      return;
    }
    state.loans[btn.dataset.borrow] = Date.now() + LOAN_DAYS * 864e5;
    toast(`Carte împrumutată pe ${LOAN_DAYS} zile`);
  } else if (btn.dataset.return) {
    delete state.loans[btn.dataset.return];
    toast("Carte returnată");
  } else if (btn.dataset.fav) {
    const id = +btn.dataset.fav;
    const i = state.favs.indexOf(id);
    i < 0 ? state.favs.push(id) : state.favs.splice(i, 1);
  } else {
    return;
  }
  saveState(state);
  render();
});

document.getElementById("q").addEventListener("input", e => {
  query = e.target.value.toLowerCase();
  render();
});

document.querySelectorAll("nav [data-view]").forEach(btn => {
  btn.addEventListener("click", () => {
    view = btn.dataset.view;
    // pushState (nu replaceState) – fiecare secțiune devine un pas în istoricul browserului
    history.pushState(null, "", view === "catalog" ? location.pathname : "#" + view);
    render();
  });
});

// Butonul Înapoi / Înainte al browserului (și adresa schimbată manual)
window.addEventListener("popstate", () => {
  const h = location.hash.slice(1);
  view = VIEWS[h] ? h : "catalog";
  render();
});

render();
