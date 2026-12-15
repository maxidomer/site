/**
 * Telegram project manager for maxidomer/site.
 * Deploy as a Cloudflare Worker and configure secrets/variables from BOT_SETUP.md.
 */
const API = "https://api.github.com";
const TG = "https://api.telegram.org";

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

function slugify(value) {
  return String(value).toLowerCase()
    .replace(/[а-яё]/g, c => ({
      а:"a", б:"b", в:"v", г:"g", д:"d", е:"e", ё:"e", ж:"zh", з:"z",
      и:"i", й:"i", к:"k", л:"l", м:"m", н:"n", о:"o", п:"p", р:"r",
      с:"s", т:"t", у:"u", ф:"f", х:"h", ц:"ts", ч:"ch", ш:"sh",
      щ:"shch", ъ:"", ы:"y", ь:"", э:"e", ю:"yu", я:"ya"
    })[c] || c)
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "project";
}

function validProject(p) {
  return p && typeof p.id === "string" && typeof p.title === "string" &&
    typeof p.category === "string" && typeof p.desc === "string" &&
    typeof p.tag === "string" && p.title.length <= 100 &&
    p.category.length <= 60 && p.desc.length <= 600 &&
    p.tag.length <= 60 && (!p.url || /^https:\/\//i.test(p.url)) &&
    (!p.icon || /^[a-z0-9_]{1,40}$/i.test(p.icon));
}

async function telegram(env, method, body) {
  const response = await fetch(`${TG}/bot${env.TG_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error(`Telegram API: ${response.status}`);
  return response.json();
}

async function reply(env, chatId, text) {
  return telegram(env, "sendMessage", {
    chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true
  });
}

async function getProjects(env) {
  const path = "projects.json";
  const response = await fetch(`${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`, {
    headers: {
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "Malahitt-Telegram-Site-Bot"
    }
  });
  if (!response.ok) throw new Error(`GitHub read failed: ${response.status}`);
  const file = await response.json();
  const decoded = atob(file.content.replace(/\n/g, ""));
  const bytes = Uint8Array.from(decoded, c => c.charCodeAt(0));
  return { projects: JSON.parse(new TextDecoder().decode(bytes)), sha: file.sha };
}

async function saveProjects(env, projects, sha, message) {
  const content = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(projects, null, 2) + "\n")));
  const response = await fetch(`${API}/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/projects.json`, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "Malahitt-Telegram-Site-Bot",
      "content-type": "application/json"
    },
    body: JSON.stringify({
      message, content, sha, branch: env.GITHUB_BRANCH || "main"
    })
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`GitHub write failed: ${response.status} ${details.slice(0, 250)}`);
  }
  return response.json();
}

function parseFields(value, count) {
  const fields = value.split("|").map(x => x.trim());
  if (fields.length !== count || fields.some((x, i) => i < count - 1 && !x)) return null;
  return fields;
}

async function handleMessage(env, message) {
  const chatId = String(message.chat?.id ?? "");
  if (!chatId || chatId !== String(env.TG_ADMIN_CHAT_ID)) return;
  const raw = String(message.text || "").trim();
  if (!raw.startsWith("/")) return;
  const [commandRaw, ...rest] = raw.split(/\s+/);
  const command = commandRaw.split("@")[0].toLowerCase();
  const args = rest.join(" ").trim();

  if (command === "/start" || command === "/help") {
    return reply(env, chatId,
      "<b>Управление портфолио</b>\n\n" +
      "<code>/list</code> — список проектов\n" +
      "<code>/add Название | Категория | Описание | Тег | URL | Иконка</code>\n" +
      "<code>/edit id | Название | Категория | Описание | Тег | URL | Иконка</code>\n" +
      "<code>/delete id</code> — удалить проект\n" +
      "<code>/move id | номер</code> — изменить позицию\n" +
      "<code>/site</code> — адрес сайта\n\n" +
      "В /edit поле <code>-</code> оставляет значение без изменений; для удаления ссылки укажи <code>none</code>. " +
      "Для проекта без ссылки в /add укажи <code>none</code> в поле URL. Иконка — имя Material Symbols, например <code>code</code>."
    );
  }

  if (command === "/site") {
    return reply(env, chatId, "Сайт: https://maxidomer.github.io/site/");
  }

  try {
    const { projects, sha } = await getProjects(env);
    if (!Array.isArray(projects)) throw new Error("projects.json должен содержать массив.");

    if (command === "/list") {
      if (!projects.length) return reply(env, chatId, "Список проектов пуст.");
      const lines = projects.map((p, i) =>
        `${i + 1}. <b>${escapeHtml(p.title)}</b> — <code>${escapeHtml(p.id)}</code>`
      );
      return reply(env, chatId, lines.join("\n"));
    }

    if (command === "/add") {
      const f = parseFields(args, 6);
      if (!f) return reply(env, chatId, "Формат:\n<code>/add Название | Категория | Описание | Тег | URL или none | Иконка</code>");
      const [title, category, desc, tag, urlRaw, icon] = f;
      const idBase = slugify(title);
      let id = idBase, suffix = 2;
      while (projects.some(p => p.id === id)) id = `${idBase}-${suffix++}`;
      const project = { id, title, category, icon: icon || "code", desc, tag };
      if (urlRaw.toLowerCase() !== "none") project.url = urlRaw;
      if (!validProject(project)) return reply(env, chatId, "Проверь поля: URL должен начинаться с https://, а иконка содержать только латинские буквы, цифры и _. ");
      projects.push(project);
      await saveProjects(env, projects, sha, `Add portfolio project: ${title}`);
      return reply(env, chatId, `Добавлен проект <b>${escapeHtml(title)}</b> (id: <code>${escapeHtml(id)}</code>).\nGitHub Pages обновит сайт после сборки.`);
    }

    if (command === "/edit") {
      const f = args.split("|").map(x => x.trim());
      if (f.length !== 7 || !f[0]) return reply(env, chatId, "Формат:\n<code>/edit id | Название | Категория | Описание | Тег | URL | Иконка</code>");
      const p = projects.find(x => x.id === f[0]);
      if (!p) return reply(env, chatId, "Проект с таким id не найден. Используй /list.");
      const keys = ["title", "category", "desc", "tag", "url", "icon"];
      for (let i = 0; i < keys.length; i++) {
        if (f[i + 1] === "-") continue;
        if (keys[i] === "url" && f[i + 1].toLowerCase() === "none") delete p.url;
        else p[keys[i]] = f[i + 1];
      }
      if (!validProject(p)) return reply(env, chatId, "Некорректные данные. URL должен быть https://, иконка — латинские буквы, цифры и _.");
      await saveProjects(env, projects, sha, `Edit portfolio project: ${p.title}`);
      return reply(env, chatId, `Проект <b>${escapeHtml(p.title)}</b> обновлён.`);
    }

    if (command === "/delete") {
      const id = args.split(/\s+/)[0];
      const index = projects.findIndex(p => p.id === id);
      if (index < 0) return reply(env, chatId, "Проект не найден. Используй /list.");
      const [removed] = projects.splice(index, 1);
      await saveProjects(env, projects, sha, `Delete portfolio project: ${removed.title}`);
      return reply(env, chatId, `Удалён проект <b>${escapeHtml(removed.title)}</b>.`);
    }

    if (command === "/move") {
      const f = parseFields(args, 2);
      const position = f ? Number(f[1]) : NaN;
      const index = f ? projects.findIndex(p => p.id === f[0]) : -1;
      if (index < 0 || !Number.isInteger(position) || position < 1 || position > projects.length)
        return reply(env, chatId, "Формат: <code>/move id | номер</code>. Номер — от 1 до количества проектов.");
      const [item] = projects.splice(index, 1);
      projects.splice(position - 1, 0, item);
      await saveProjects(env, projects, sha, `Move portfolio project: ${item.title}`);
      return reply(env, chatId, `Порядок обновлён: <b>${escapeHtml(item.title)}</b> — позиция ${position}.`);
    }

    return reply(env, chatId, "Неизвестная команда. Напиши /help.");
  } catch (error) {
    return reply(env, chatId, `Не удалось выполнить команду: <code>${escapeHtml(error.message)}</code>`);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "GET") {
      return new Response("Malahitt Telegram site bot is running.", { status: 200 });
    }
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    const supplied = request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "";
    if (!env.WEBHOOK_SECRET || supplied !== env.WEBHOOK_SECRET) {
      return new Response("Forbidden", { status: 403 });
    }
    let update;
    try { update = await request.json(); }
    catch { return new Response("Bad request", { status: 400 }); }
    if (update.message) await handleMessage(env, update.message);
    return new Response("OK");
  }
};
