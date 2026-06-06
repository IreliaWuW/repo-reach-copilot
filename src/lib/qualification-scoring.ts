type ProjectMetadata = {
  name: string;
  owner: string;
  description: string | null;
  stars: number;
  forks: number;
  language: string | null;
  lastPushedAt: string | Date | null;
  openIssues: number;
  homepageUrl: string | null;
  repoUrl: string;
};

type ExtractedSignal = string | { label?: string; type?: string; text?: string; value?: string };

type QualificationScoringInput = {
  project: ProjectMetadata;
  readmeText: string | null;
  signals: ExtractedSignal[];
};

type ScoreReasoning = {
  fitScore: string;
  momentumScore: string;
  painScore: string;
  contactabilityScore: string;
  respectRiskScore: string;
};

type QualificationScores = {
  fitScore: number;
  momentumScore: number;
  painScore: number;
  contactabilityScore: number;
  respectRiskScore: number;
  reasoning: ScoreReasoning;
};

const PRODUCT_FIT_WORDS = [
  "business",
  "crm",
  "customer",
  "email",
  "growth",
  "lead",
  "marketing",
  "outreach",
  "sales",
  "saas",
  "startup",
];

const COMMERCIAL_WORDS = [
  "api",
  "business",
  "cloud",
  "company",
  "customer",
  "enterprise",
  "paid",
  "pricing",
  "saas",
  "team",
];

const ARCHIVED_WORDS = ["archived", "deprecated", "inactive", "maintenance mode", "unmaintained"];

function clampScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}

function normalizeText(value: string | null | undefined): string {
  return value?.toLowerCase() ?? "";
}

function signalToText(signal: ExtractedSignal): string {
  if (typeof signal === "string") {
    return signal;
  }

  return [signal.label, signal.type, signal.text, signal.value].filter(Boolean).join(" ");
}

function countKeywordMatches(text: string, keywords: string[]): number {
  return keywords.filter((keyword) => text.includes(keyword)).length;
}

function hasAnyKeyword(text: string, keywords: string[]): boolean {
  return countKeywordMatches(text, keywords) > 0;
}

function daysSince(dateValue: string | Date | null): number | null {
  if (!dateValue) {
    return null;
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const millisecondsPerDay = 1000 * 60 * 60 * 24;
  return (Date.now() - date.getTime()) / millisecondsPerDay;
}

function hasPublicLink(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

function calculateFitScore(searchText: string, signalsText: string, project: ProjectMetadata): number {
  let score = 20;

  score += Math.min(countKeywordMatches(searchText, PRODUCT_FIT_WORDS) * 8, 32);
  score += Math.min(countKeywordMatches(signalsText, PRODUCT_FIT_WORDS) * 10, 25);

  if (project.name.trim().length > 0) {
    score += 5;
  }

  if (project.description?.trim()) {
    score += 10;
  }

  if (project.language?.trim()) {
    score += 8;
  }

  if (searchText.length > 500) {
    score += 10;
  }

  return clampScore(score);
}

function explainFitScore(score: number, project: ProjectMetadata, signalsText: string): string {
  const details: string[] = [];

  if (project.description?.trim()) {
    details.push("the project has a usable description");
  }

  if (project.language?.trim()) {
    details.push(`it identifies ${project.language} as the main language`);
  }

  if (signalsText.trim()) {
    details.push("existing signals add more context");
  }

  if (details.length === 0) {
    return `Fit is ${score} because there is limited descriptive context to judge relevance.`;
  }

  return `Fit is ${score} because ${details.join(", ")}.`;
}

function calculateMomentumScore(project: ProjectMetadata): number {
  const pushedDaysAgo = daysSince(project.lastPushedAt);
  let score = 0;

  if (project.stars >= 1000) {
    score += 30;
  } else if (project.stars >= 100) {
    score += 22;
  } else if (project.stars >= 10) {
    score += 14;
  } else if (project.stars > 0) {
    score += 6;
  }

  if (project.forks >= 100) {
    score += 20;
  } else if (project.forks >= 20) {
    score += 14;
  } else if (project.forks > 0) {
    score += 8;
  }

  if (pushedDaysAgo !== null && pushedDaysAgo <= 30) {
    score += 30;
  } else if (pushedDaysAgo !== null && pushedDaysAgo <= 180) {
    score += 20;
  } else if (pushedDaysAgo !== null && pushedDaysAgo <= 365) {
    score += 10;
  }

  if (project.openIssues >= 5 && project.openIssues <= 200) {
    score += 15;
  } else if (project.openIssues > 0) {
    score += 8;
  }

  return clampScore(score);
}

function explainMomentumScore(score: number, project: ProjectMetadata): string {
  const pushedDaysAgo = daysSince(project.lastPushedAt);
  const activityText =
    pushedDaysAgo === null ? "recent activity is unknown" : `it was pushed about ${Math.round(pushedDaysAgo)} days ago`;

  return `Momentum is ${score} based on ${project.stars} stars, ${project.forks} forks, ${project.openIssues} open issues, and ${activityText}.`;
}

function calculatePainScore(searchText: string, project: ProjectMetadata): number {
  let score = 20;

  if (!project.homepageUrl?.trim()) {
    score += 20;
  }

  if (!hasPublicLink(searchText, [/docs?\./, /\/docs?\b/, /documentation/])) {
    score += 15;
  }

  if (!hasPublicLink(searchText, [/example/, /demo/, /sample/])) {
    score += 15;
  }

  if (!hasPublicLink(searchText, [/discord/, /slack/, /community/, /forum/])) {
    score += 15;
  }

  if (project.openIssues > 50) {
    score += 15;
  }

  return clampScore(score);
}

function explainPainScore(score: number, searchText: string, project: ProjectMetadata): string {
  const missing: string[] = [];

  if (!project.homepageUrl?.trim()) {
    missing.push("homepage");
  }

  if (!hasPublicLink(searchText, [/docs?\./, /\/docs?\b/, /documentation/])) {
    missing.push("docs");
  }

  if (!hasPublicLink(searchText, [/example/, /demo/, /sample/])) {
    missing.push("examples");
  }

  if (!hasPublicLink(searchText, [/discord/, /slack/, /community/, /forum/])) {
    missing.push("community links");
  }

  if (missing.length === 0) {
    return `Pain is ${score} because the public project materials appear fairly complete.`;
  }

  return `Pain is ${score} because the project appears to be missing ${missing.join(", ")}.`;
}

function calculateContactabilityScore(searchText: string, project: ProjectMetadata): number {
  let score = 10;

  if (project.repoUrl.trim()) {
    score += 20;
  }

  if (project.homepageUrl?.trim()) {
    score += 25;
  }

  if (hasPublicLink(searchText, [/mailto:/, /[^\s@]+@[^\s@]+\.[^\s@]+/])) {
    score += 25;
  }

  if (hasPublicLink(searchText, [/twitter\.com|x\.com|linkedin\.com|discord|slack|matrix\.to/])) {
    score += 15;
  }

  if (hasPublicLink(searchText, [/contact/, /support/, /sponsor/])) {
    score += 10;
  }

  return clampScore(score);
}

function explainContactabilityScore(score: number, searchText: string, project: ProjectMetadata): string {
  const details: string[] = [];

  if (project.homepageUrl?.trim()) {
    details.push("a homepage is available");
  }

  if (hasPublicLink(searchText, [/mailto:/, /[^\s@]+@[^\s@]+\.[^\s@]+/])) {
    details.push("the README includes an email link");
  }

  if (hasPublicLink(searchText, [/twitter\.com|x\.com|linkedin\.com|discord|slack|matrix\.to/])) {
    details.push("the README includes a public social or community link");
  }

  if (details.length === 0) {
    return `Contactability is ${score} because only the repository URL is clearly available.`;
  }

  return `Contactability is ${score} because ${details.join(", ")}.`;
}

function calculateRespectRiskScore(searchText: string, project: ProjectMetadata): number {
  const pushedDaysAgo = daysSince(project.lastPushedAt);
  let score = 10;

  if (pushedDaysAgo === null || pushedDaysAgo > 365) {
    score += 30;
  } else if (pushedDaysAgo > 180) {
    score += 18;
  }

  if (project.stars < 10 && project.forks < 3) {
    score += 25;
  } else if (project.stars < 50) {
    score += 12;
  }

  if (hasAnyKeyword(searchText, ARCHIVED_WORDS)) {
    score += 25;
  }

  if (!hasAnyKeyword(searchText, COMMERCIAL_WORDS)) {
    score += 20;
  }

  if (!project.description?.trim()) {
    score += 8;
  }

  return clampScore(score);
}

function explainRespectRiskScore(score: number, searchText: string, project: ProjectMetadata): string {
  const risks: string[] = [];
  const pushedDaysAgo = daysSince(project.lastPushedAt);

  if (pushedDaysAgo === null || pushedDaysAgo > 365) {
    risks.push("activity looks stale or unknown");
  }

  if (project.stars < 10 && project.forks < 3) {
    risks.push("the project may be very small or experimental");
  }

  if (hasAnyKeyword(searchText, ARCHIVED_WORDS)) {
    risks.push("the project text includes archived-looking language");
  }

  if (!hasAnyKeyword(searchText, COMMERCIAL_WORDS)) {
    risks.push("there is no clear commercial or growth signal");
  }

  if (risks.length === 0) {
    return `Respect risk is ${score} because the project looks active enough and has useful public context.`;
  }

  return `Respect risk is ${score} because ${risks.join(", ")}.`;
}

export function calculateQualificationScores(input: QualificationScoringInput): QualificationScores {
  const readmeText = normalizeText(input.readmeText);
  const description = normalizeText(input.project.description);
  const language = normalizeText(input.project.language);
  const signalsText = normalizeText(input.signals.map(signalToText).join(" "));
  const searchText = [input.project.name, input.project.owner, description, language, readmeText, signalsText].join(" ");

  const fitScore = calculateFitScore(searchText, signalsText, input.project);
  const momentumScore = calculateMomentumScore(input.project);
  const painScore = calculatePainScore(searchText, input.project);
  const contactabilityScore = calculateContactabilityScore(searchText, input.project);
  const respectRiskScore = calculateRespectRiskScore(searchText, input.project);

  return {
    fitScore,
    momentumScore,
    painScore,
    contactabilityScore,
    respectRiskScore,
    reasoning: {
      fitScore: explainFitScore(fitScore, input.project, signalsText),
      momentumScore: explainMomentumScore(momentumScore, input.project),
      painScore: explainPainScore(painScore, searchText, input.project),
      contactabilityScore: explainContactabilityScore(contactabilityScore, searchText, input.project),
      respectRiskScore: explainRespectRiskScore(respectRiskScore, searchText, input.project),
    },
  };
}
