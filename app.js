const CATEGORY_COUNT = 5;
const PROMPTS_PER_CATEGORY = 5;

const setupScreen = document.querySelector("#setup-screen");
const gameScreen = document.querySelector("#game-screen");
const categoryEditor = document.querySelector("#category-editor");
const puzzleForm = document.querySelector("#puzzle-form");
const formError = document.querySelector("#form-error");
const tileGrid = document.querySelector("#tile-grid");
const solvedGroups = document.querySelector("#solved-groups");
const feedback = document.querySelector("#feedback");
const selectionCount = document.querySelector("#selection-count");
const submitButton = document.querySelector("#submit-button");
const editButton = document.querySelector("#edit-button");
const playAgainButton = document.querySelector("#play-again-button");

let categories = [];
let prompts = [];
let selectedPromptIds = new Set();
let solvedCategoryIds = new Set();

function renderCategoryEditor() {
  categoryEditor.innerHTML = Array.from({ length: CATEGORY_COUNT }, (_, index) => `
    <section class="category-card" aria-labelledby="category-heading-${index}">
      <div class="category-card-header">
        <span class="category-number" aria-hidden="true">${index + 1}</span>
        <h2 id="category-heading-${index}">Category ${index + 1}</h2>
      </div>
      <label class="field-label" for="category-title-${index}">Category name</label>
      <input class="category-title" id="category-title-${index}" maxlength="50" placeholder="e.g. Things that are cold" required>
      <label class="field-label" for="category-prompts-${index}">Five prompts</label>
      <textarea class="category-prompts" id="category-prompts-${index}" maxlength="500" placeholder="One prompt per line" required></textarea>
    </section>
  `).join("");
}

function readCategories() {
  return Array.from({ length: CATEGORY_COUNT }, (_, index) => {
    const title = document.querySelector(`#category-title-${index}`).value.trim();
    const entries = document.querySelector(`#category-prompts-${index}`).value
      .split("\n")
      .map((prompt) => prompt.trim())
      .filter(Boolean);

    return { id: index, title, prompts: entries };
  });
}

function validateCategories(nextCategories) {
  const missingCategory = nextCategories.findIndex((category) => !category.title);
  if (missingCategory !== -1) {
    return `Add a name for Category ${missingCategory + 1}.`;
  }

  const invalidPromptCategory = nextCategories.findIndex(
    (category) => category.prompts.length !== PROMPTS_PER_CATEGORY,
  );
  if (invalidPromptCategory !== -1) {
    return `Category ${invalidPromptCategory + 1} needs exactly five prompts.`;
  }

  const promptValues = nextCategories.flatMap((category) => category.prompts)
    .map((prompt) => prompt.toLocaleLowerCase());
  if (new Set(promptValues).size !== promptValues.length) {
    return "Each prompt must be unique so every group has one clear answer.";
  }

  return "";
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function startGame(nextCategories) {
  categories = nextCategories;
  prompts = shuffle(categories.flatMap((category) => category.prompts.map((text) => ({
    id: `${category.id}-${text}`,
    categoryId: category.id,
    text,
  }))));
  selectedPromptIds = new Set();
  solvedCategoryIds = new Set();
  setupScreen.hidden = true;
  gameScreen.hidden = false;
  playAgainButton.hidden = true;
  renderGame();
}

function renderGame() {
  tileGrid.innerHTML = "";
  solvedGroups.innerHTML = "";

  categories.forEach((category, index) => {
    if (!solvedCategoryIds.has(category.id)) return;
    const group = document.createElement("div");
    group.className = "solved-group";
    group.innerHTML = `<strong>${escapeHtml(category.title)}</strong><span>${category.prompts.map(escapeHtml).join(" · ")}</span>`;
    solvedGroups.append(group);
  });

  prompts
    .filter((prompt) => !solvedCategoryIds.has(prompt.categoryId))
    .forEach((prompt) => {
      const tile = document.createElement("button");
      tile.className = "tile";
      tile.type = "button";
      tile.textContent = prompt.text;
      tile.setAttribute("aria-pressed", String(selectedPromptIds.has(prompt.id)));
      tile.addEventListener("click", () => togglePrompt(prompt.id));
      tileGrid.append(tile);
    });

  const selectedCount = selectedPromptIds.size;
  selectionCount.textContent = `${selectedCount} / ${PROMPTS_PER_CATEGORY} selected`;
  submitButton.disabled = selectedCount !== PROMPTS_PER_CATEGORY;

  if (solvedCategoryIds.size === CATEGORY_COUNT) {
    feedback.textContent = "Beautifully connected — you cleared every category!";
    feedback.className = "feedback feedback-success";
    playAgainButton.hidden = false;
  }
}

function togglePrompt(promptId) {
  if (selectedPromptIds.has(promptId)) {
    selectedPromptIds.delete(promptId);
  } else if (selectedPromptIds.size < PROMPTS_PER_CATEGORY) {
    selectedPromptIds.add(promptId);
  }

  feedback.textContent = selectedPromptIds.size === PROMPTS_PER_CATEGORY
    ? "Ready? Submit your group."
    : "Select five prompts that belong together.";
  feedback.className = "feedback";
  renderGame();
}

function submitGuess() {
  if (selectedPromptIds.size !== PROMPTS_PER_CATEGORY) return;

  const selected = prompts.filter((prompt) => selectedPromptIds.has(prompt.id));
  const matchedCategory = categories.find((category) =>
    !solvedCategoryIds.has(category.id)
    && selected.every((prompt) => prompt.categoryId === category.id),
  );

  if (matchedCategory) {
    solvedCategoryIds.add(matchedCategory.id);
    selectedPromptIds.clear();
    feedback.textContent = `That's a match! "${matchedCategory.title}" cleared.`;
    feedback.className = "feedback feedback-success";
  } else {
    const hasFourFromCategory = categories.some((category) =>
      !solvedCategoryIds.has(category.id)
      && selected.filter((prompt) => prompt.categoryId === category.id).length === 4,
    );
    feedback.textContent = hasFourFromCategory
      ? "One Away."
      : "Not quite — adjust your prompts and try again.";
    feedback.className = hasFourFromCategory ? "feedback feedback-away" : "feedback";
  }

  renderGame();
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

puzzleForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const nextCategories = readCategories();
  const error = validateCategories(nextCategories);

  if (error) {
    formError.textContent = error;
    formError.hidden = false;
    return;
  }

  formError.hidden = true;
  startGame(nextCategories);
});

submitButton.addEventListener("click", submitGuess);

editButton.addEventListener("click", () => {
  gameScreen.hidden = true;
  setupScreen.hidden = false;
});

playAgainButton.addEventListener("click", () => startGame(categories));

renderCategoryEditor();
