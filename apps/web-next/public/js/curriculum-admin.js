import { api, esc, openCurriculumModal, showToast } from "./portal-common.js";

const field = (label, value, name, { type = "text", maxLength = 120, multiline = false, required = true } = {}) => `
  <label class="portal-field">
    <span>${esc(label)}</span>
    ${
      multiline
        ? `<textarea data-field="${name}" maxlength="${maxLength}" ${required ? "required" : ""}>${esc(value)}</textarea>`
        : `<input data-field="${name}" type="${type}" maxlength="${maxLength}" value="${esc(value)}" ${required ? "required" : ""} />`
    }
  </label>
`;

function moveItem(list, index, offset) {
  const nextIndex = index + offset;
  if (nextIndex < 0 || nextIndex >= list.length) return;
  [list[index], list[nextIndex]] = [list[nextIndex], list[index]];
}

export async function renderCurriculumAdmin(container) {
  container.innerHTML = '<div class="portal-card" role="status">Loading curriculum…</div>';
  let items;
  try {
    ({ items } = await api("/api/admin/curriculum"));
  } catch (error) {
    container.innerHTML = `<div class="portal-card"><p role="alert">${esc(error.message)}</p></div>`;
    return;
  }

  if (!items.length) {
    container.innerHTML = '<div class="portal-card"><p>No courses or internship tracks are available.</p></div>';
    return;
  }

  container.innerHTML = `
    <div class="stack-list">
      <div class="portal-card curriculum-admin-toolbar">
        <div>
          <h3>Course &amp; Internship Curriculum</h3>
          <p class="muted-note">Edit learner chapters and quizzes. Save a draft to keep it private, or publish to make it live.</p>
        </div>
        <label class="portal-field">
          <span>Course or internship track</span>
          <select id="curriculum-target" aria-label="Select course or internship track">
            <optgroup label="Internship tracks">
              ${items.filter(item => item.type === "INTERNSHIP").map(item => `
                <option value="${item.type}:${item.id}">${esc(item.title)} · ${esc(item.group)}</option>
              `).join("")}
            </optgroup>
            <optgroup label="Academy courses">
              ${items.filter(item => item.type === "COURSE").map(item => `
                <option value="${item.type}:${item.id}">${esc(item.title)} · ${esc(item.group)}</option>
              `).join("")}
            </optgroup>
          </select>
        </label>
      </div>
      <div id="curriculum-editor"></div>
    </div>
  `;

  const targetSelect = container.querySelector("#curriculum-target");
  const editor = container.querySelector("#curriculum-editor");
  const selectedItem = () => items.find(item => `${item.type}:${item.id}` === targetSelect.value);

  function renderEditor() {
    const item = selectedItem();
    if (!item) return;
    const statusText = item.status === "DRAFT"
      ? item.hasPublished
        ? "Draft saved. The previous published version remains live."
        : "Draft saved. Learners will see the built-in version until this draft is published."
      : item.status === "PUBLISHED"
        ? "Published. Learners see this version."
        : "Using built-in content. Save a draft or publish your edits to replace it.";

    editor.innerHTML = `
      <div class="portal-card">
        <div class="record-head curriculum-admin-heading">
          <div>
            <p class="eyebrow"><span>${esc(item.type)}</span> CURRICULUM EDITOR</p>
            <h3>${esc(item.title)}</h3>
            <p id="curriculum-status" class="muted-note" role="status">${esc(statusText)}</p>
          </div>
          <div class="inline-actions">
            <button type="button" class="btn-outline-dark" data-preview-curriculum>Preview learner view</button>
            <button type="button" class="btn-outline-dark" data-save-action="DRAFT">Save draft</button>
            <button type="button" class="btn-dark" data-save-action="PUBLISH">Publish</button>
          </div>
        </div>

        <section class="curriculum-admin-section" aria-labelledby="chapters-heading">
          <div class="record-head">
            <h4 id="chapters-heading">Chapters (${item.curriculum.chapters.length})</h4>
            <button type="button" class="btn-outline-dark" data-add-chapter ${item.curriculum.chapters.length >= 30 ? "disabled" : ""}>Add chapter</button>
          </div>
          <div class="stack-list">
            ${item.curriculum.chapters.map((chapter, index) => `
              <fieldset class="curriculum-editor-group">
                <legend>Chapter ${index + 1}</legend>
                <div class="curriculum-editor-actions">
                  <button type="button" class="btn-outline-dark" data-move-chapter="${index}:up" aria-label="Move chapter ${index + 1} up" ${index === 0 ? "disabled" : ""}>Move up</button>
                  <button type="button" class="btn-outline-dark" data-move-chapter="${index}:down" aria-label="Move chapter ${index + 1} down" ${index === item.curriculum.chapters.length - 1 ? "disabled" : ""}>Move down</button>
                  <button type="button" class="btn-outline-dark" data-remove-chapter="${index}" ${item.curriculum.chapters.length === 1 ? "disabled" : ""}>Remove chapter</button>
                </div>
                <div class="portal-form-row">
                  ${field("Title", chapter.title, `chapter:${index}:title`)}
                  ${field("Duration", chapter.duration, `chapter:${index}:duration`, { maxLength: 60 })}
                </div>
                ${field("Summary", chapter.summary, `chapter:${index}:summary`, { maxLength: 1200, multiline: true })}
                <div class="portal-form-row">
                  ${field("Direct MP4 video URL (Google media host or same-site path)", chapter.videoUrl, `chapter:${index}:videoUrl`, { maxLength: 2048 })}
                  ${field("Poster image URL (Unsplash or same-site path)", chapter.posterUrl, `chapter:${index}:posterUrl`, { maxLength: 2048, required: false })}
                </div>
                <div class="portal-form-row">
                  ${field("Reference image URL (Unsplash or same-site path)", chapter.referencePhotoUrl, `chapter:${index}:referencePhotoUrl`, { maxLength: 2048 })}
                  ${field("Reference image caption", chapter.photoCaption, `chapter:${index}:photoCaption`, { maxLength: 500 })}
                </div>
                ${field("Practical takeaway", chapter.takeaway, `chapter:${index}:takeaway`, { maxLength: 1200, multiline: true })}
              </fieldset>
            `).join("")}
          </div>
        </section>

        <section class="curriculum-admin-section" aria-labelledby="quiz-heading">
          <div class="record-head">
            <h4 id="quiz-heading">Quiz (${item.curriculum.quiz.length} questions)</h4>
            <button type="button" class="btn-outline-dark" data-add-question ${item.curriculum.quiz.length >= 30 ? "disabled" : ""}>Add question</button>
          </div>
          <div class="stack-list">
            ${item.curriculum.quiz.map((question, index) => `
              <fieldset class="curriculum-editor-group">
                <legend>Question ${index + 1}</legend>
                <div class="curriculum-editor-actions">
                  <button type="button" class="btn-outline-dark" data-move-question="${index}:up" aria-label="Move question ${index + 1} up" ${index === 0 ? "disabled" : ""}>Move up</button>
                  <button type="button" class="btn-outline-dark" data-move-question="${index}:down" aria-label="Move question ${index + 1} down" ${index === item.curriculum.quiz.length - 1 ? "disabled" : ""}>Move down</button>
                  <button type="button" class="btn-outline-dark" data-remove-question="${index}" ${item.curriculum.quiz.length === 1 ? "disabled" : ""}>Remove question</button>
                </div>
                ${field("Question", question.question, `quiz:${index}:question`, { maxLength: 600, multiline: true })}
                <div class="stack-list">
                  ${question.options.map((option, optionIndex) => `
                    <div class="curriculum-option-row">
                      <label class="curriculum-correct-answer">
                        <input type="radio" name="correct-answer-${index}" value="${optionIndex}" data-correct-question="${index}" ${question.correctIndex === optionIndex ? "checked" : ""} />
                        <span>Correct</span>
                      </label>
                      <label class="portal-field">
                        <span>Option ${optionIndex + 1}</span>
                        <input data-option-question="${index}" data-option-index="${optionIndex}" maxlength="300" value="${esc(option)}" required />
                      </label>
                      <button type="button" class="btn-outline-dark" data-remove-option="${index}:${optionIndex}" aria-label="Remove option ${optionIndex + 1} from question ${index + 1}" ${question.options.length <= 2 ? "disabled" : ""}>Remove</button>
                    </div>
                  `).join("")}
                </div>
                <button type="button" class="btn-outline-dark" data-add-option="${index}" ${question.options.length >= 6 ? "disabled" : ""}>Add option</button>
                ${field("Answer explanation", question.explanation, `quiz:${index}:explanation`, { maxLength: 1200, multiline: true })}
              </fieldset>
            `).join("")}
          </div>
        </section>
        <p class="muted-note">Media URLs are limited to HTTPS or same-site paths. Videos must be directly playable MP4 files; quiz answers are graded on the server and hidden from learners.</p>
      </div>
    `;
    editor.querySelector("[data-preview-curriculum]").addEventListener("click", () => {
      openCurriculumModal({
        type: item.type,
        item: {
          id: item.id,
          title: item.title,
          chapters: item.curriculum.chapters,
          quiz: item.curriculum.quiz
        },
        previewOnly: true
      });
    });
  }

  async function saveCurriculum(action, button) {
    const item = selectedItem();
    if (!item) return;
    if (action === "PUBLISH" && !window.confirm(`Publish "${item.title}" now? Learners will see these chapters and quiz immediately.`)) {
      return;
    }
    const invalidField = [...editor.querySelectorAll("[required]")].find(input => !input.checkValidity());
    if (invalidField) {
      invalidField.reportValidity();
      invalidField.focus();
      return;
    }
    const saveButtons = [...editor.querySelectorAll("[data-save-action]")];
    saveButtons.forEach(saveButton => { saveButton.disabled = true; });
    button.textContent = action === "PUBLISH" ? "Publishing…" : "Saving…";
    try {
      const result = await api(`/api/admin/curriculum/${item.type}/${item.id}`, {
        method: "PUT",
        body: JSON.stringify({ action, curriculum: item.curriculum })
      });
      item.curriculum = result.curriculum;
      item.status = result.status;
      item.hasPublished = result.hasPublished;
      item.updatedAt = result.updatedAt;
      renderEditor();
      showToast(result.status === "PUBLISHED" ? "Curriculum published." : "Draft saved.");
    } catch (error) {
      saveButtons.forEach(saveButton => { saveButton.disabled = false; });
      button.textContent = action === "PUBLISH" ? "Publish" : "Save draft";
      showToast(error.message, true);
    }
  }

  targetSelect.addEventListener("change", renderEditor);
  editor.addEventListener("input", (event) => {
    const item = selectedItem();
    const input = event.target;
    if (!item) return;
    if (input.dataset.field?.startsWith("chapter:")) {
      const [, index, key] = input.dataset.field.split(":");
      item.curriculum.chapters[Number(index)][key] = input.value;
    } else if (input.dataset.field?.startsWith("quiz:")) {
      const [, index, key] = input.dataset.field.split(":");
      item.curriculum.quiz[Number(index)][key] = input.value;
    } else if (input.dataset.optionQuestion) {
      item.curriculum.quiz[Number(input.dataset.optionQuestion)].options[Number(input.dataset.optionIndex)] = input.value;
    }
  });
  editor.addEventListener("change", (event) => {
    const input = event.target;
    if (input.matches("[data-correct-question]")) {
      const question = selectedItem()?.curriculum.quiz[Number(input.dataset.correctQuestion)];
      if (question) question.correctIndex = Number(input.value);
    }
  });
  editor.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    const item = selectedItem();
    if (!button || !item) return;
    if (button.dataset.saveAction) return saveCurriculum(button.dataset.saveAction, button);
    if (button.hasAttribute("data-preview-curriculum")) return;
    if (button.hasAttribute("data-add-chapter")) {
      if (item.curriculum.chapters.length >= 30) return;
      const base = item.curriculum.chapters[0];
      item.curriculum.chapters.push({
        index: item.curriculum.chapters.length,
        title: "",
        duration: "15 min",
        summary: "",
        videoUrl: base.videoUrl,
        posterUrl: base.posterUrl,
        referencePhotoUrl: base.referencePhotoUrl,
        photoCaption: "",
        takeaway: ""
      });
      return renderEditor();
    }
    if (button.hasAttribute("data-add-question")) {
      if (item.curriculum.quiz.length >= 30) return;
      item.curriculum.quiz.push({
        id: `q-${item.curriculum.quiz.length + 1}`,
        question: "",
        options: ["", ""],
        correctIndex: 0,
        explanation: ""
      });
      return renderEditor();
    }
    if (button.dataset.removeChapter !== undefined) {
      item.curriculum.chapters.splice(Number(button.dataset.removeChapter), 1);
      item.curriculum.chapters.forEach((chapter, index) => { chapter.index = index; });
      return renderEditor();
    }
    if (button.dataset.moveChapter) {
      const [index, direction] = button.dataset.moveChapter.split(":");
      moveItem(item.curriculum.chapters, Number(index), direction === "up" ? -1 : 1);
      item.curriculum.chapters.forEach((chapter, chapterIndex) => { chapter.index = chapterIndex; });
      return renderEditor();
    }
    if (button.dataset.removeQuestion !== undefined) {
      item.curriculum.quiz.splice(Number(button.dataset.removeQuestion), 1);
      return renderEditor();
    }
    if (button.dataset.moveQuestion) {
      const [index, direction] = button.dataset.moveQuestion.split(":");
      moveItem(item.curriculum.quiz, Number(index), direction === "up" ? -1 : 1);
      return renderEditor();
    }
    if (button.dataset.addOption !== undefined) {
      item.curriculum.quiz[Number(button.dataset.addOption)].options.push("");
      return renderEditor();
    }
    if (button.dataset.removeOption) {
      const [questionIndex, optionIndex] = button.dataset.removeOption.split(":").map(Number);
      const question = item.curriculum.quiz[questionIndex];
      question.options.splice(optionIndex, 1);
      if (question.correctIndex === optionIndex) question.correctIndex = 0;
      else if (question.correctIndex > optionIndex) question.correctIndex -= 1;
      return renderEditor();
    }
  });

  renderEditor();
}
