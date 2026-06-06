type QualityGateProject = {
  name: string;
  owner: string;
  repoName: string;
  description: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  primaryLanguage: string | null;
  githubUrl: string;
};

type QualityGateSignal = {
  evidence: string | null;
  score: number | null;
  summary: string;
};

type MessageQualityGateInput = {
  subject: string;
  body: string;
  project: QualityGateProject;
  signals: QualityGateSignal[];
  isFirstMessage?: boolean;
};

type MessageQualityGateResult = {
  qualityScore: number;
  passed: boolean;
  problems: string[];
  suggestedEdits: string[];
};

const genericClaims = [
  "a few opportunities",
  "boost awareness",
  "community exposure",
  "drive adoption",
  "grow your audience",
  "increase visibility",
  "improve engagement",
  "unlock growth",
];

const forcedCallPhrases = [
  "30 minute",
  "30-minute",
  "book a call",
  "calendar link",
  "grab time",
  "hop on a call",
  "jump on a call",
  "schedule a call",
  "set up a meeting",
];

const manipulativePhrases = [
  "amazing project",
  "big mistake",
  "game-changing",
  "huge fan",
  "i know you're busy",
  "i love what you're doing",
  "incredible work",
  "missing out",
  "revolutionary",
  "you probably don't have time",
  "you should",
];

const optOutPhrases = [
  "no thanks",
  "not interested",
  "not welcome",
  "will not follow up",
  "won't follow up",
  "opt out",
];

function normalizeText(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function includesAny(text: string, phrases: string[]) {
  return phrases.some((phrase) => text.includes(phrase));
}

function cleanEvidence(value: string | null) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function getUsefulEvidencePhrases(signals: QualityGateSignal[]) {
  return signals
    .map((signal) => cleanEvidence(signal.evidence || signal.summary))
    .filter((evidence) => evidence && !evidence.toLowerCase().startsWith("checked "))
    .map((evidence) => evidence.slice(0, 80));
}

function buildConcreteDetails(project: QualityGateProject, signals: QualityGateSignal[]) {
  const details = [
    project.name,
    project.repoName,
    project.githubUrl,
    project.primaryLanguage ?? "",
    `${project.stars} stars`,
    `${project.forks} forks`,
    `${project.openIssues} open issues`,
    project.description ?? "",
    ...getUsefulEvidencePhrases(signals),
  ];

  return details.map(normalizeText).filter((detail) => detail.length >= 3);
}

function hasConcreteProjectDetail(text: string, concreteDetails: string[]) {
  const normalizedText = normalizeText(text);
  const mentionsKnownDetail = concreteDetails.some((detail) =>
    normalizedText.includes(detail),
  );
  const mentionsRepoStats =
    /\b\d+\s+(stars?|forks?)\b/.test(normalizedText) ||
    /\b\d+\s+open issues?\b/.test(normalizedText);

  return mentionsKnownDetail || mentionsRepoStats;
}

function hasGenericClaimWithoutEvidence(text: string, concreteDetails: string[]) {
  const sentences = text.split(/[.!?]\s+/);

  return sentences.some((sentence) => {
    const normalizedSentence = normalizeText(sentence);
    return (
      includesAny(normalizedSentence, genericClaims) &&
      !hasConcreteProjectDetail(normalizedSentence, concreteDetails)
    );
  });
}

function getScoreDeduction(problems: string[]) {
  return problems.length * 15;
}

function clampScore(score: number) {
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function runMessageQualityGate(
  input: MessageQualityGateInput,
): MessageQualityGateResult {
  const text = `${input.subject}\n${input.body}`;
  const normalizedText = normalizeText(text);
  const concreteDetails = buildConcreteDetails(input.project, input.signals);
  const problems: string[] = [];
  const suggestedEdits: string[] = [];

  if (!hasConcreteProjectDetail(text, concreteDetails)) {
    problems.push("Evidence check failed: the draft does not mention a concrete project detail.");
    suggestedEdits.push(
      `Mention a specific detail such as ${input.project.repoName}, ${input.project.stars} stars, ${input.project.openIssues} open issues, or a saved signal evidence line.`,
    );
  }

  if (hasGenericClaimWithoutEvidence(text, concreteDetails)) {
    problems.push(
      "Specificity check failed: the draft uses a generic claim without nearby project evidence.",
    );
    suggestedEdits.push(
      "Pair any broad claim with a concrete repo detail, or remove the broad claim.",
    );
  }

  if (input.isFirstMessage !== false && includesAny(normalizedText, forcedCallPhrases)) {
    problems.push("CTA check failed: the first message asks for a call or meeting too directly.");
    suggestedEdits.push(
      "Replace the call request with a low-pressure written CTA, such as asking whether one concrete idea would be welcome.",
    );
  }

  if (includesAny(normalizedText, manipulativePhrases)) {
    problems.push(
      "Tone check failed: the draft includes exaggerated praise, fake familiarity, guilt, or pressure.",
    );
    suggestedEdits.push(
      "Use plain, specific language and remove praise or pressure that the maintainer did not invite.",
    );
  }

  if (!includesAny(normalizedText, optOutPhrases)) {
    problems.push("Respect check failed: the draft does not include a simple opt-out line.");
    suggestedEdits.push(
      'Add a line like: If this kind of outreach is not welcome, just reply "no thanks" and I will not follow up.',
    );
  }

  if (/\bgithub (issues?|discussions?)\b/.test(normalizedText)) {
    problems.push(
      "Channel check failed: the draft mentions GitHub issues or discussions as an outreach channel.",
    );
    suggestedEdits.push(
      "Do not use GitHub issues or discussions for promotional outreach; keep this as a manually reviewed email draft.",
    );
  } else {
    suggestedEdits.push(
      "Channel reminder: do not use GitHub issues or discussions for promotional outreach; keep this as a manually reviewed email draft.",
    );
  }

  const qualityScore = clampScore(100 - getScoreDeduction(problems));

  return {
    qualityScore,
    passed: qualityScore >= 75,
    problems,
    suggestedEdits,
  };
}
