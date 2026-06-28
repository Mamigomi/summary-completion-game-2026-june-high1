const DATA_URL = "summary_questions.json";
const EXPECTED_IDS = [
  "18",
  "19",
  "20",
  "21",
  "22",
  "23",
  "24",
  "26",
  "29",
  "30",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
  "39",
  "41-42",
  "43-45"
];
const EXCLUDED_IDS = new Set(["25", "27", "28", "40"]);

const state = {
  questions: [],
  currentIndex: 0,
  selectedNumber: "",
  checked: false,
  correct: 0,
  wrong: 0,
  score: 0
};

const els = {
  loadingPanel: document.getElementById("loadingPanel"),
  gamePanel: document.getElementById("gamePanel"),
  resultPanel: document.getElementById("resultPanel"),
  errorPanel: document.getElementById("errorPanel"),
  errorText: document.getElementById("errorText"),
  progressText: document.getElementById("progressText"),
  scoreText: document.getElementById("scoreText"),
  countText: document.getElementById("countText"),
  accuracyText: document.getElementById("accuracyText"),
  selectedText: document.getElementById("selectedText"),
  resultStatus: document.getElementById("resultStatus"),
  sourceNumber: document.getElementById("sourceNumber"),
  questionTitle: document.getElementById("questionTitle"),
  questionStem: document.getElementById("questionStem"),
  passageText: document.getElementById("passageText"),
  summaryText: document.getElementById("summaryText"),
  choicesList: document.getElementById("choicesList"),
  checkButton: document.getElementById("checkButton"),
  nextButton: document.getElementById("nextButton"),
  restartButton: document.getElementById("restartButton"),
  feedbackPanel: document.getElementById("feedbackPanel"),
  feedbackTitle: document.getElementById("feedbackTitle"),
  answerReveal: document.getElementById("answerReveal"),
  reasonText: document.getElementById("reasonText"),
  explanationText: document.getElementById("explanationText"),
  wrongExplanations: document.getElementById("wrongExplanations"),
  rankText: document.getElementById("rankText"),
  finalTotal: document.getElementById("finalTotal"),
  finalCorrect: document.getElementById("finalCorrect"),
  finalWrong: document.getElementById("finalWrong"),
  finalAccuracy: document.getElementById("finalAccuracy"),
  finalScore: document.getElementById("finalScore"),
  resultRestartButton: document.getElementById("resultRestartButton")
};

document.addEventListener("DOMContentLoaded", init);
els.checkButton.addEventListener("click", checkAnswer);
els.nextButton.addEventListener("click", goNext);
els.restartButton.addEventListener("click", restartGame);
els.resultRestartButton.addEventListener("click", restartGame);

async function init() {
  try {
    const response = await fetch("summary_questions.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`문항 데이터를 불러오지 못했습니다. 상태 코드: ${response.status}`);
    }

    const questions = await response.json();
    validateQuestions(questions);
    state.questions = questions;
    restartGame();
  } catch (error) {
    showError(error.message);
  }
}

function validateQuestions(questions) {
  if (!Array.isArray(questions)) {
    throw new Error("summary_questions.json은 배열이어야 합니다.");
  }

  if (questions.length !== EXPECTED_IDS.length) {
    throw new Error(`문항 수가 ${EXPECTED_IDS.length}개여야 합니다. 현재: ${questions.length}개`);
  }

  const ids = questions.map((question) => String(question.id));
  if (ids.join(",") !== EXPECTED_IDS.join(",")) {
    throw new Error(`id 목록이 올바르지 않습니다. 현재: ${ids.join(", ")}`);
  }

  questions.forEach((question) => {
    const id = String(question.id);
    if (EXCLUDED_IDS.has(id) || EXCLUDED_IDS.has(String(question.sourceNumber))) {
      throw new Error(`제외 번호가 포함되어 있습니다: ${id}`);
    }

    if (!question.questionStem || !question.passage) {
      throw new Error(`${id}번 문항의 지시문 또는 원문이 비어 있습니다.`);
    }

    if (!question.summaryText || !question.summaryText.includes("___(A)___") || !question.summaryText.includes("___(B)___")) {
      throw new Error(`${id}번 summaryText에는 ___(A)___, ___(B)___가 모두 필요합니다.`);
    }

    if (question.summaryText.includes("***(A)***") || question.summaryText.includes("***(B)***")) {
      throw new Error(`${id}번 summaryText에 별표형 빈칸이 남아 있습니다.`);
    }

    if (question.summaryText.includes("{{blank1}}") || question.summaryText.includes("{{blank2}}")) {
      throw new Error(`${id}번 summaryText에 입력형 빈칸 표기가 남아 있습니다.`);
    }

    if (!Array.isArray(question.choices) || question.choices.length !== 5) {
      throw new Error(`${id}번 choices는 정확히 5개여야 합니다.`);
    }

    question.choices.forEach((choice, index) => {
      if (!choice.number || !choice.a || !choice.b) {
        throw new Error(`${id}번 ${index + 1}번째 선택지에 number, a, b가 모두 필요합니다.`);
      }

      if (!isSingleWord(choice.a) || !isSingleWord(choice.b)) {
        throw new Error(`${id}번 ${choice.number} 선택지의 a와 b는 각각 한 단어여야 합니다.`);
      }
    });

    const answerChoice = question.choices.find((choice) => choice.number === question.answer);
    if (!answerChoice) {
      throw new Error(`${id}번 answer가 choices 중 하나와 일치하지 않습니다.`);
    }

    if (answerChoice.a !== question.answerA || answerChoice.b !== question.answerB) {
      throw new Error(`${id}번 answerA 또는 answerB가 정답 선택지와 일치하지 않습니다.`);
    }

    if (!isSingleWord(question.answerA) || !isSingleWord(question.answerB)) {
      throw new Error(`${id}번 answerA와 answerB는 각각 한 단어여야 합니다.`);
    }

    if (!question.reason || !question.explanation || !question.wrongChoiceExplanations) {
      throw new Error(`${id}번 reason, explanation, wrongChoiceExplanations가 모두 필요합니다.`);
    }
  });
}

function restartGame() {
  state.currentIndex = 0;
  state.selectedNumber = "";
  state.checked = false;
  state.correct = 0;
  state.wrong = 0;
  state.score = 0;

  els.loadingPanel.classList.add("hidden");
  els.errorPanel.classList.add("hidden");
  els.resultPanel.classList.add("hidden");
  els.gamePanel.classList.remove("hidden");
  renderQuestion();
}

function renderQuestion() {
  const question = getCurrentQuestion();
  state.selectedNumber = "";
  state.checked = false;

  els.feedbackPanel.classList.add("hidden");
  els.selectedText.textContent = "-";
  els.resultStatus.textContent = "대기";
  els.sourceNumber.textContent = question.sourceNumber;
  els.questionTitle.textContent = question.title;
  els.questionStem.textContent = question.questionStem;
  els.passageText.textContent = question.passage;
  els.summaryText.innerHTML = renderSummary(question.summaryText);
  els.checkButton.disabled = true;
  els.nextButton.disabled = true;
  els.nextButton.textContent = state.currentIndex === state.questions.length - 1 ? "결과 보기" : "다음 문제";
  els.choicesList.innerHTML = "";

  question.choices.forEach((choice) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-button";
    button.dataset.number = choice.number;
    button.innerHTML = `
      <span class="choice-number">${escapeHtml(choice.number)}</span>
      <span class="choice-a">${escapeHtml(choice.a)}</span>
      <span class="choice-b">${escapeHtml(choice.b)}</span>
    `;
    button.addEventListener("click", () => selectChoice(choice.number));
    els.choicesList.appendChild(button);
  });

  updateHud();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderSummary(summaryText) {
  return escapeHtml(summaryText)
    .replace(/___\(A\)___/g, "<span class=\"blank-token\">(A)</span>")
    .replace(/___\(B\)___/g, "<span class=\"blank-token\">(B)</span>");
}

function isSingleWord(value) {
  return /^[A-Za-z]+$/.test(String(value).trim());
}

function selectChoice(number) {
  if (state.checked) {
    return;
  }

  state.selectedNumber = number;
  els.selectedText.textContent = number;
  els.checkButton.disabled = false;

  getChoiceButtons().forEach((button) => {
    button.classList.toggle("selected", button.dataset.number === number);
  });
}

function checkAnswer() {
  if (!state.selectedNumber || state.checked) {
    return;
  }

  state.checked = true;
  const question = getCurrentQuestion();
  const isCorrect = state.selectedNumber === question.answer;
  const answerChoice = question.choices.find((choice) => choice.number === question.answer);

  getChoiceButtons().forEach((button) => {
    button.disabled = true;
    if (button.dataset.number === question.answer) {
      button.classList.add("correct");
    } else if (button.dataset.number === state.selectedNumber) {
      button.classList.add("wrong");
    }
  });

  if (isCorrect) {
    state.correct += 1;
    state.score += 100;
  } else {
    state.wrong += 1;
  }

  els.resultStatus.textContent = isCorrect ? "CLEAR" : "오답";
  els.feedbackPanel.classList.remove("hidden");
  els.feedbackTitle.className = isCorrect ? "correct" : "wrong";
  els.feedbackTitle.textContent = isCorrect ? "CLEAR - 정답입니다" : "INCORRECT - 다시 확인하세요";
  els.answerReveal.textContent = `정답: ${question.answer} ${answerChoice.a} …… ${answerChoice.b}`;
  els.reasonText.textContent = question.reason;
  els.explanationText.textContent = question.explanation;
  renderWrongExplanations(question.wrongChoiceExplanations);
  els.checkButton.disabled = true;
  els.nextButton.disabled = false;

  updateHud();
  triggerEffect(isCorrect ? "screen-flash" : "screen-shake");
}

function renderWrongExplanations(explanations) {
  els.wrongExplanations.innerHTML = "";
  Object.entries(explanations).forEach(([number, text]) => {
    const li = document.createElement("li");
    li.textContent = `${number} ${text}`;
    els.wrongExplanations.appendChild(li);
  });
}

function goNext() {
  if (!state.checked) {
    return;
  }

  if (state.currentIndex >= state.questions.length - 1) {
    showResults();
    return;
  }

  state.currentIndex += 1;
  renderQuestion();
}

function showResults() {
  els.gamePanel.classList.add("hidden");
  els.resultPanel.classList.remove("hidden");

  const total = state.questions.length;
  const accuracy = total === 0 ? 0 : Math.round((state.correct / total) * 100);
  els.rankText.textContent = getRank(accuracy);
  els.finalTotal.textContent = String(total);
  els.finalCorrect.textContent = String(state.correct);
  els.finalWrong.textContent = String(state.wrong);
  els.finalAccuracy.textContent = `${accuracy}%`;
  els.finalScore.textContent = String(state.score);
  updateHud();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateHud() {
  const total = state.questions.length || EXPECTED_IDS.length;
  const attempted = state.correct + state.wrong;
  const accuracy = attempted === 0 ? 0 : Math.round((state.correct / attempted) * 100);
  els.progressText.textContent = `${Math.min(state.currentIndex + 1, total)} / ${total}`;
  els.scoreText.textContent = String(state.score);
  els.countText.textContent = `${state.correct} / ${state.wrong}`;
  els.accuracyText.textContent = `${accuracy}%`;
}

function getCurrentQuestion() {
  return state.questions[state.currentIndex];
}

function getChoiceButtons() {
  return Array.from(els.choicesList.querySelectorAll(".choice-button"));
}

function getRank(accuracy) {
  if (accuracy >= 90) {
    return "S Rank - Summary Master";
  }
  if (accuracy >= 80) {
    return "A Rank - Sharp Reader";
  }
  if (accuracy >= 70) {
    return "B Rank - Solid Solver";
  }
  if (accuracy >= 60) {
    return "C Rank - Keep Training";
  }
  return "D Rank - Try Again";
}

function triggerEffect(className) {
  document.body.classList.remove(className);
  window.requestAnimationFrame(() => {
    document.body.classList.add(className);
    window.setTimeout(() => document.body.classList.remove(className), 430);
  });
}

function showError(message) {
  els.loadingPanel.classList.add("hidden");
  els.gamePanel.classList.add("hidden");
  els.resultPanel.classList.add("hidden");
  els.errorPanel.classList.remove("hidden");
  els.errorText.textContent = message;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
