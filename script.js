const DIGITS = "0123456789";
const ALL_CODES = buildAllCodes();

const state = {
  secret: "",
  history: [],
  gameOver: false,
};

const guessForm = document.querySelector("#guessForm");
const guessInput = document.querySelector("#guessInput");
const errorText = document.querySelector("#errorText");
const historyList = document.querySelector("#historyList");
const candidateCount = document.querySelector("#candidateCount");
const candidateSummary = document.querySelector("#candidateSummary");
const summaryMode = document.querySelector("#summaryMode");
const roundPill = document.querySelector("#roundPill");
const statusBox = document.querySelector("#statusBox");
const adviceText = document.querySelector("#adviceText");
const reasonText = document.querySelector("#reasonText");
const strategyTag = document.querySelector("#strategyTag");
const useSuggestionButton = document.querySelector("#useSuggestionButton");
const newGameButton = document.querySelector("#newGameButton");
const helpButton = document.querySelector("#helpButton");
const modalBackdrop = document.querySelector("#modalBackdrop");
const closeModalButton = document.querySelector("#closeModalButton");

function buildAllCodes() {
  const codes = [];
  for (const a of DIGITS) {
    for (const b of DIGITS) {
      for (const c of DIGITS) {
        for (const d of DIGITS) {
          const code = `${a}${b}${c}${d}`;
          if (new Set(code).size === 4) codes.push(code);
        }
      }
    }
  }
  return codes;
}

function createSecret() {
  const pool = DIGITS.split("");
  let secret = "";
  for (let i = 0; i < 4; i += 1) {
    const index = Math.floor(Math.random() * pool.length);
    secret += pool.splice(index, 1)[0];
  }
  return secret;
}

function scoreGuess(guess, target) {
  let bulls = 0;
  let cows = 0;

  for (let i = 0; i < guess.length; i += 1) {
    if (guess[i] === target[i]) {
      bulls += 1;
    } else if (target.includes(guess[i])) {
      cows += 1;
    }
  }

  return { bulls, cows };
}

function sameScore(left, right) {
  return left.bulls === right.bulls && left.cows === right.cows;
}

function getCandidates() {
  return ALL_CODES.filter((code) =>
    state.history.every((item) => sameScore(scoreGuess(item.guess, code), item.result)),
  );
}

function validateGuess(value) {
  if (!/^\d+$/.test(value)) return "只能输入数字。";
  if (value.length !== 4) return "必须刚好输入 4 位数字。";
  if (new Set(value).size !== 4) return "4 个数字不能重复。";
  return "";
}

function submitGuess(event) {
  event.preventDefault();
  if (state.gameOver) return;

  const guess = guessInput.value.trim();
  const error = validateGuess(guess);
  if (error) {
    errorText.textContent = error;
    return;
  }

  errorText.textContent = "";
  const result = scoreGuess(guess, state.secret);
  state.history.push({ guess, result });

  if (result.bulls === 4) {
    state.gameOver = true;
    guessInput.disabled = true;
    statusBox.classList.add("success");
    statusBox.innerHTML = `
      <span class="status-label">通关</span>
      <strong>恭喜，用 ${state.history.length} 次猜出 ${state.secret}</strong>
      <p>复盘历史记录，看看哪一步成功缩小了候选范围。</p>
    `;
  }

  guessInput.value = "";
  render();
}

function render() {
  const candidates = getCandidates();
  renderHistory();
  renderCandidateSummary(candidates);
  const coach = buildCoach(candidates);

  roundPill.textContent = state.gameOver ? "已完成" : `第 ${state.history.length + 1} 步`;
  candidateCount.textContent = `候选 ${candidates.length} 个`;
  strategyTag.textContent = coach.tag;
  adviceText.textContent = coach.advice;
  reasonText.textContent = coach.reason;
  useSuggestionButton.textContent = coach.nextGuess;
  useSuggestionButton.disabled = state.gameOver;
}

function renderCandidateSummary(candidates) {
  const summary = buildCandidateSummary(candidates);
  summaryMode.textContent = summary.mode;
  candidateSummary.innerHTML = summary.html;
}

function renderHistory() {
  if (state.history.length === 0) {
    historyList.innerHTML = `
      <div class="empty-state">
        <strong>建议先猜 1234</strong>
        <span>用一组连续数字收集第一批信息。</span>
      </div>
    `;
    return;
  }

  historyList.innerHTML = state.history
    .map((item, index) => {
      const { bulls, cows } = item.result;
      return `
        <div class="history-item">
          <span class="turn">#${index + 1}</span>
          <span class="guess-code">${item.guess}</span>
          <span class="result-code">
            <span class="bull">${bulls}A</span><span class="cow">${cows}B</span>
          </span>
        </div>
      `;
    })
    .join("");
  historyList.scrollTop = historyList.scrollHeight;
}

function buildCandidateSummary(candidates) {
  if (state.history.length === 0) {
    return {
      mode: "等待首猜",
      html: `
        <p class="summary-empty">提交第一步后，这里会把候选密码压缩成位置频率、数字组合和代表候选。</p>
      `,
    };
  }

  if (candidates.length === 0) {
    return {
      mode: "需复查",
      html: `
        <p class="summary-empty danger">没有候选能同时满足历史反馈，请检查是否有一次反馈或输入不符合规则。</p>
      `,
    };
  }

  const positionRows = buildPositionRows(candidates);
  const groupRows = buildDigitGroupRows(candidates);
  const representativeCodes =
    candidates.length <= 18 ? candidates : chooseRepresentativeCandidates(candidates, groupRows, 8);
  const representativeTitle = candidates.length <= 18 ? "全部候选" : "代表候选";

  return {
    mode: candidates.length <= 18 ? "已收敛" : "压缩显示",
    html: `
      <div class="summary-block">
        <h4>位置可能性</h4>
        ${positionRows
          .map(
            (row) => `
              <div class="position-row">
                <span>第 ${row.position} 位</span>
                <div>${row.tokens}</div>
              </div>
            `,
          )
          .join("")}
      </div>
      <div class="summary-block">
        <h4>数字组合族群</h4>
        ${groupRows
          .slice(0, 4)
          .map(
            (group) => `
              <div class="group-row">
                <strong>${formatDigitSet(group.key)}</strong>
                <span>${group.count} 个排列，例 ${group.examples.join(" / ")}</span>
              </div>
            `,
          )
          .join("")}
      </div>
      <div class="summary-block">
        <h4>${representativeTitle}</h4>
        <div class="candidate-chips">
          ${representativeCodes.map((code) => `<span>${code}</span>`).join("")}
        </div>
        ${
          candidates.length > representativeCodes.length
            ? `<p class="summary-note">已从 ${candidates.length} 个候选中按数字族群和位置频率抽样，避免逐条遍历。</p>`
            : ""
        }
      </div>
    `,
  };
}

function buildPositionRows(candidates) {
  const positionCounts = Array.from({ length: 4 }, () => new Map());
  for (const code of candidates) {
    code.split("").forEach((digit, index) => {
      positionCounts[index].set(digit, (positionCounts[index].get(digit) || 0) + 1);
    });
  }

  return positionCounts.map((counts, index) => {
    const entries = [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]));
    const visible = entries.slice(0, 5);
    const hiddenCount = entries.length - visible.length;
    return {
      position: index + 1,
      tokens: `
        ${visible.map(([digit, count]) => `<span class="freq-chip">${digit}<small>${count}</small></span>`).join("")}
        ${hiddenCount > 0 ? `<span class="more-chip">+${hiddenCount}</span>` : ""}
      `,
    };
  });
}

function buildDigitGroupRows(candidates) {
  const groups = new Map();
  for (const code of candidates) {
    const key = [...code].sort().join("");
    if (!groups.has(key)) {
      groups.set(key, { key, count: 0, examples: [] });
    }
    const group = groups.get(key);
    group.count += 1;
    if (group.examples.length < 3) group.examples.push(code);
  }

  return [...groups.values()].sort(
    (left, right) => right.count - left.count || left.key.localeCompare(right.key),
  );
}

function chooseRepresentativeCandidates(candidates, groups, limit) {
  const seen = new Set();
  const picks = [];
  const add = (code) => {
    if (code && !seen.has(code) && candidates.includes(code) && picks.length < limit) {
      seen.add(code);
      picks.push(code);
    }
  };

  add(pickConsensusGuess(candidates));
  add(pickMinimaxGuess(candidates));
  for (const group of groups.slice(0, limit)) {
    add(group.examples[0]);
  }
  for (const code of candidates) {
    add(code);
  }

  return picks;
}

function formatDigitSet(key) {
  return `{${key.split("").join(" ")}}`;
}

function buildCoach(candidates) {
  if (state.history.length === 0) {
    return {
      tag: "黄金开局",
      advice: "先猜 1234，快速覆盖 4 个数字。",
      reason: "开局阶段最重要的是收集信息，不要急着排列。1234 能一次测试四个数字是否存在。",
      nextGuess: "1234",
    };
  }

  const last = state.history[state.history.length - 1];
  const totalHits = last.result.bulls + last.result.cows;

  if (state.gameOver) {
    return {
      tag: "胜利复盘",
      advice: `答案是 ${state.secret}，本局用了 ${state.history.length} 步。`,
      reason: "你已经完成本局。可以观察候选数量是在哪一步明显下降的，把那种猜法迁移到下一局。",
      nextGuess: state.secret,
    };
  }

  if (last.result.bulls === 0 && last.result.cows === 0) {
    return {
      tag: "绝对排除",
      advice: `${last.guess} 这 4 个数字都不在答案里，下一步换一组未测试数字。`,
      reason: `0A0B 是最强排除信息。当前候选已缩小到 ${candidates.length} 个，后续不要把这些数字当作答案数字使用。`,
      nextGuess: pickCoverageGuess(candidates),
    };
  }

  if (last.result.bulls >= 2) {
    return {
      tag: "控制变量",
      advice: "A 值已经偏高，优先固定可能正确的位置，只替换少量不确定数字。",
      reason: `这次有 ${last.result.bulls} 个位置正确。大幅打乱会浪费信息，使用候选集中最稳的下一猜可以验证位置假设。`,
      nextGuess: pickConsensusGuess(candidates),
    };
  }

  if (last.result.cows >= 3) {
    return {
      tag: "位置调换",
      advice: "B 值很高，说明数字大多对了，重点尝试重新排列位置。",
      reason: `${last.guess} 至少有 ${last.result.cows} 个数字存在但位置不对。下一猜应尽量沿用这些数字并换位，而不是马上换新数字。`,
      nextGuess: pickPermutationGuess(last.guess, candidates),
    };
  }

  if (state.history.length === 1) {
    return {
      tag: "扩大覆盖",
      advice: "第二步用 5678 测试另一组数字，先把 0-8 的存在性摸清。",
      reason: `第一步已有 ${totalHits} 个命中。继续覆盖新数字，比马上排列更能减少不确定性。`,
      nextGuess: chooseIfValid("5678", candidates) || pickCoverageGuess(candidates),
    };
  }

  if (candidates.length <= 12) {
    return {
      tag: "假设反证",
      advice: `候选只剩 ${candidates.length} 个，可以逐个假设并对照历史反馈。`,
      reason: "候选很少时，最有效的方法是挑一个候选提交。若反馈矛盾，剩余候选会继续快速收敛。",
      nextGuess: candidates[0] || pickCoverageGuess(candidates),
    };
  }

  return {
    tag: "稳步收敛",
    advice: "继续选择能最大程度区分候选的猜法。",
    reason: `当前还有 ${candidates.length} 个候选。推荐下一猜来自候选集合，能保持和历史反馈一致，同时继续验证数字与位置。`,
    nextGuess: pickMinimaxGuess(candidates),
  };
}

function chooseIfValid(guess, candidates) {
  if (state.history.some((item) => item.guess === guess)) return "";
  if (candidates.some((candidate) => candidate === guess)) return guess;
  return validateGuess(guess) ? "" : guess;
}

function pickCoverageGuess(candidates) {
  const guessedDigits = new Set(state.history.flatMap((item) => item.guess.split("")));
  const freshDigits = DIGITS.split("").filter((digit) => !guessedDigits.has(digit));
  if (freshDigits.length >= 4) return freshDigits.slice(0, 4).join("");
  return pickMinimaxGuess(candidates);
}

function pickConsensusGuess(candidates) {
  if (candidates.length === 0) return pickCoverageGuess(candidates);

  const positionCounts = Array.from({ length: 4 }, () => new Map());
  for (const code of candidates) {
    code.split("").forEach((digit, index) => {
      positionCounts[index].set(digit, (positionCounts[index].get(digit) || 0) + 1);
    });
  }

  let best = candidates[0];
  let bestScore = -1;
  for (const code of candidates) {
    const score = code
      .split("")
      .reduce((sum, digit, index) => sum + (positionCounts[index].get(digit) || 0), 0);
    if (score > bestScore) {
      best = code;
      bestScore = score;
    }
  }
  return best;
}

function pickPermutationGuess(previousGuess, candidates) {
  const previousDigits = [...previousGuess].sort().join("");
  const sameDigits = candidates.find((code) => [...code].sort().join("") === previousDigits);
  return sameDigits || pickMinimaxGuess(candidates);
}

function pickMinimaxGuess(candidates) {
  if (candidates.length === 0) return "0123";
  if (candidates.length === 1) return candidates[0];

  const pool = candidates.slice(0, 180);
  let bestGuess = candidates[0];
  let bestWorstBucket = Number.POSITIVE_INFINITY;
  let bestAverageBucket = Number.POSITIVE_INFINITY;

  for (const guess of pool) {
    const buckets = new Map();
    for (const target of candidates) {
      const result = scoreGuess(guess, target);
      const key = `${result.bulls}A${result.cows}B`;
      buckets.set(key, (buckets.get(key) || 0) + 1);
    }
    const sizes = [...buckets.values()];
    const worstBucket = Math.max(...sizes);
    const averageBucket = sizes.reduce((sum, size) => sum + size * size, 0) / candidates.length;

    if (
      worstBucket < bestWorstBucket ||
      (worstBucket === bestWorstBucket && averageBucket < bestAverageBucket)
    ) {
      bestGuess = guess;
      bestWorstBucket = worstBucket;
      bestAverageBucket = averageBucket;
    }
  }

  return bestGuess;
}

function resetGame() {
  state.secret = createSecret();
  state.history = [];
  state.gameOver = false;
  guessInput.disabled = false;
  guessInput.value = "";
  errorText.textContent = "";
  statusBox.classList.remove("success");
  statusBox.innerHTML = `
    <span class="status-label">目标</span>
    <strong>找出 4 位不重复密码</strong>
    <p>首位可以是 0。每次反馈会告诉你 A 和 B 的数量。</p>
  `;
  render();
  guessInput.focus();
}

function openModal() {
  modalBackdrop.hidden = false;
  closeModalButton.focus();
}

function closeModal() {
  modalBackdrop.hidden = true;
  helpButton.focus();
}

guessForm.addEventListener("submit", submitGuess);
newGameButton.addEventListener("click", resetGame);
helpButton.addEventListener("click", openModal);
closeModalButton.addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (event) => {
  if (event.target === modalBackdrop) closeModal();
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modalBackdrop.hidden) closeModal();
});
useSuggestionButton.addEventListener("click", () => {
  if (!state.gameOver) {
    guessInput.value = useSuggestionButton.textContent.trim();
    guessInput.focus();
  }
});

resetGame();
