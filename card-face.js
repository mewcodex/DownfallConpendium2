const gameCardFace = (() => {
  const neutralCostIcon = "assets/card-ui/energy-colorless-gen2.png";
  const rarities = {
    BASIC: "common", COMMON: "common", TOKEN: "common", UNCOMMON: "uncommon", RARE: "rare",
    CURSE: "curse", STATUS: "status", QUEST: "quest", EVENT: "event", ANCIENT: "ancient",
  };
  const colors = {
    AUTOMATON: "automaton", AWAKENED: "awakened", CHAMP: "champ", COLLECTOR: "collector",
    GREMLIN: "gremlin", GUARDIAN: "guardian", HERMIT: "hermit", HEXAGHOST: "hexaghost",
    SLIMEBOUND: "slimebound", SNECKO: "snecko",
  };
  const costOutlines = {
    automaton: "#5a4411", awakened: "#275175", champ: "#852616", collector: "#315958",
    curse: "#4c2760", gremlin: "#883323", guardian: "#245969", hermit: "#704316",
    hexaghost: "#64336d", slimebound: "#295521", snecko: "#62521d",
  };
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);

  function isUnplayable(card) {
    return (card?.attachedTips || []).some((tip) => tip?.id === "Unplayable");
  }

  function formatCost(cost, card) {
    if (cost === -2 || isUnplayable(card)) return "-";
    if (cost === -1) return "X";
    return String(cost ?? "?");
  }

  function renderSts2ConditionalBlocks(text, marker, selectTrue, highlight = false) {
    const lowerText = text.toLowerCase();
    const lowerMarker = marker.toLowerCase();
    let rendered = "";
    let cursor = 0;

    while (cursor < text.length) {
      const start = lowerText.indexOf(lowerMarker, cursor);
      if (start < 0) {
        rendered += text.slice(cursor);
        break;
      }

      rendered += text.slice(cursor, start);
      let depth = 1;
      let separator = -1;
      let end = start + marker.length;
      for (; end < text.length; end += 1) {
        const char = text[end];
        if (char === "{") depth += 1;
        if (char === "}") {
          depth -= 1;
          if (depth === 0) break;
        }
        if (char === "|" && depth === 1 && separator < 0) separator = end;
      }

      if (depth !== 0) {
        rendered += text.slice(start);
        break;
      }

      const whenTrue = text.slice(start + marker.length, separator < 0 ? end : separator).replace(/^cond:/i, "");
      const whenFalse = separator < 0 ? "" : text.slice(separator + 1, end);
      const selected = selectTrue ? whenTrue : whenFalse;
      rendered += highlight && selected ? `__UPGRADE_START__${selected}__UPGRADE_END__` : selected;
      cursor = end + 1;
    }

    return rendered;
  }

  function typeLabel(card, label, lang) {
    if (card.isGem) return `${label} | ${lang === "zh" ? "宝石" : "Gem"}`;
    if (card.isSpell) return `${label} | ${lang === "zh" ? "法术" : "Spell"}`;
    return label;
  }

  function composeDescription(card, description, lang, upgraded) {
    const label = (entries) => (entries || [])
      .filter((entry) => entry && (entry.mode === "always" || entry.mode === (upgraded ? "add" : "remove")))
      .map((entry) => {
        const style = entry.style === "afterlife" ? "afterlife" : "gold";
        return `[${style}]${entry.label?.[lang] || ""}[/${style}]`;
      })
      .join(lang === "zh" ? "" : " ");
    const hits = (upgraded ? card.upgradeDynamicValues?.HitCount : null) ?? card.dynamicValues?.HitCount;
    if (Number.isFinite(hits)) {
      description = renderSts2ConditionalBlocks(description || "", "{HitCount:choose(2):", hits === 2);
    }
    const intro = upgraded && card.upgradeDescriptionIntro?.[lang];
    const gems = (upgraded ? card.upgradeDynamicValues : card.dynamicValues)?.GemSlots;
    const sockets = typeof gems === "number" && gems > 0
      ? Array.from({length: gems}, () => `[gold]<${lang === "zh" ? "槽位" : "Socket"}>[/gold]`)
      : [];
    const finisher = card.isFinisher && card.finisherLabel?.[lang];
    return [
      intro && `[purple]${intro}[/purple]`,
      label(card.descriptionKeywordPrefix),
      ...(card.dynamicDescriptionLines || []).map((line) => line?.[lang]),
      description,
      ...sockets,
      label(card.descriptionKeywordSuffix),
      finisher && `[gold]${finisher}[/gold]`,
    ].filter(Boolean).join("\n");
  }

  function create(card, view) {
    const {lang, preview, suppressAnimation, upgraded, cost, costChanged, costLabel, costIcons,
      type, descriptionHtml, badge} = view;
    const element = document.createElement("article");
    const ancient = card.rarity === "ANCIENT";
    const shape = card.type === "ATTACK" ? "attack" : card.type === "POWER" ? "power" : "skill";
    const frame = card.type === "CURSE" ? "curse"
      : ["COLORLESS", "DOWNFALL"].includes(card.color) ? "colorless" : colors[card.visualColor || card.color];
    const rarity = rarities[card.rarity] || "common";
    const name = (card.name?.[lang] || card.id) + (upgraded ? "+" : "");
    const portrait = card.img || "assets/card-ui/todo.png";
    const costIcon = card.type === "CURSE" || ["DOWNFALL", "COLORLESS"].includes(card.color)
      ? neutralCostIcon
      : costIcons?.[card.visualColor] || costIcons?.[card.color] || card.energyIcon || neutralCostIcon;
    element.className = [
      "card", suppressAnimation && "no-enter", preview && "mini-cloned-card",
      card.deprecated && "card-deprecated", ancient && "card-ancient",
      card.color && `card-color-${card.color.toLowerCase()}`,
      card.rarity && `card-rarity-${card.rarity.toLowerCase()}`,
    ].filter(Boolean).join(" ");
    element.dataset.cardId = card.id;
    element.dataset.renderLang = lang;
    element.lang = lang === "zh" ? "zh-CN" : "en";
    const asset = (key, path) => element.style.setProperty(key, `url("assets/card-ui/${path}")`);
    asset("--frame-image", frame ? `rarity/${frame}-frame-${shape}.png` : `frame-${shape}.png`);
    asset("--rarity-banner-image", `rarity/${rarity}-banner.png`);
    asset("--rarity-plaque-image", `rarity/${rarity}-type-plaque.png`);
    asset("--rarity-portrait-border-image", `rarity/${rarity}-portrait-border-${shape}.png`);
    element.style.setProperty("--cost-outline", costOutlines[frame] || "#5c5440");
    element.innerHTML = `
      <div class="card-visual card-visual-${shape}${ancient ? " card-visual-ancient" : ""}">
        <img class="card-portrait" src="${escape(portrait)}" alt="" loading="lazy">
        ${card.monsterOverlay ? `<img class="monster-overlay" src="${escape(card.monsterOverlay)}" alt="" loading="lazy">` : ""}
        <span class="card-frame" aria-hidden="true"></span>
        <span class="card-portrait-border" aria-hidden="true"></span>
        ${ancient ? `<span class="card-ancient-text-bg" aria-hidden="true"></span>
          <span class="card-ancient-border-glass" aria-hidden="true"></span>
          <span class="card-ancient-border" aria-hidden="true"></span>` : ""}
        <span class="card-banner" aria-hidden="true"></span>
        ${ancient ? '<span class="card-ancient-flame" aria-hidden="true"></span>' : ""}
        <div class="card-face-title"><h3${upgraded ? ' class="upgraded"' : ""}>${escape(name)}</h3></div>
        ${cost === "-" ? "" : `<div class="card-face-cost" title="${escape(costLabel)}">
          <img class="card-cost-icon" src="${escape(costIcon)}" alt="" loading="lazy">
          <span class="card-cost-value${costChanged ? " upgraded" : ""}">${escape(cost)}</span>
        </div>`}
        <span class="card-face-type">${escape(type)}</span>
      </div>
      <div class="card-body">
        <div class="card-desc"><div class="card-desc-content">${descriptionHtml}</div></div>
        ${badge ? `<span class="card-flag-not-in-pool">${escape(badge)}</span>` : ""}
      </div>`;
    return element;
  }

  function fitToSpace(node, minimum, maximum, fits) {
    let low = minimum;
    let high = maximum;
    while (low < high) {
      const size = Math.ceil((low + high) / 2);
      node.style.fontSize = `${size / 3}cqw`;
      if (fits()) low = size;
      else high = size - 1;
    }
    node.style.fontSize = `${low / 3}cqw`;
  }

  function fit(card) {
    const measure = () => {
      if (!card.isConnected || !card.offsetWidth) return;
      const title = card.querySelector(".card-face-title h3");
      title.style.transform = "";
      const textRange = document.createRange();
      textRange.selectNodeContents(title);
      const previewScale = title.getBoundingClientRect().width / title.clientWidth || 1;
      const titleWidth = () => textRange.getBoundingClientRect().width / previewScale;
      fitToSpace(title, 15, 26, () => titleWidth() <= title.clientWidth + 1);
      const width = titleWidth();
      if (width > title.clientWidth + 1) title.style.transform = `scaleX(${title.clientWidth / width})`;
      const cost = card.querySelector(".card-cost-value");
      if (cost) fitToSpace(cost, 17, 32, () => cost.scrollWidth <= cost.clientWidth + 1);
      const description = card.querySelector(".card-desc");
      const content = card.querySelector(".card-desc-content");
      description.classList.remove("card-desc-overflow");
      fitToSpace(description, 12, 21, () => content.offsetHeight <= description.clientHeight + 1);
      const overflow = content.offsetHeight > description.clientHeight + 1;
      description.classList.toggle("card-desc-overflow", overflow);
      if (overflow && !card.classList.contains("mini-cloned-card")) description.tabIndex = 0;
      else description.removeAttribute("tabindex");
    };
    requestAnimationFrame(measure);
    document.fonts?.ready.then(measure);
  }

  return {typeLabel, composeDescription, create, fit, formatCost, isUnplayable, renderSts2ConditionalBlocks};
})();
