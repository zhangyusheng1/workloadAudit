import { resolveCenterByPhone } from "./attribution.js";

const bannedWords = [
  "反馈",
  "问题",
  "优化",
  "学习",
  "梳理",
  "熟悉",
  "了解",
  "故障",
  "提取数据",
  "缺陷",
  "整理",
  "输出材料",
  "修复",
  "跟进",
  "交流",
  "沟通",
  "目前",
  "请本部协助",
  "异常"
];

const datePatterns = [
  /\b20\d{2}[-/.年]\d{1,2}[-/.月]\d{1,2}(?:日)?\b/g,
  /\b\d{1,2}[-/.]\d{1,2}\b/g
];

const workIdPattern = /\b(?:工号[:：]?\s*)?[A-Za-z]?\d{5,12}\b/g;
const phonePattern = /1[3-9]\d{9}/g;
const clauseSplitPattern = /[，。；]/;

const summaryFallbacks = [
  "业务受理内容呈现与执行运行",
  "业务受理页面展示与链路执行",
  "业务受理内容加载与展示运行"
];

const sceneFallbacks = [
  "业务受理内容呈现场景",
  "业务受理页面渲染场景",
  "业务受理链路执行场景"
];

const checkFallbacks = [
  "业务链路状态、资源加载顺序与执行逻辑",
  "页面数据获取链路状态、资源调度顺序与渲染逻辑",
  "受理流程链路状态、资源加载策略与前端执行逻辑"
];

const reasonFallbacks = [
  "相关内容呈现影响业务办理",
  "页面内容展示影响业务办理",
  "业务受理内容呈现影响办理过程"
];

function chunkItems(items, batchSize) {
  const chunks = [];
  for (let index = 0; index < items.length; index += batchSize) {
    chunks.push(items.slice(index, index + batchSize));
  }
  return chunks;
}

function paginateItems(items, page = 1, pageSize = 10) {
  const safePageSize = Math.max(1, Number(pageSize) || 10);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIndex = (currentPage - 1) * safePageSize;

  return {
    items: items.slice(startIndex, startIndex + safePageSize),
    pagination: {
      page: currentPage,
      pageSize: safePageSize,
      totalItems,
      totalPages,
      hasPrevious: currentPage > 1,
      hasNext: currentPage < totalPages
    }
  };
}

export function parseDocumentText(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^\d+[.)、]\s*/, ""))
    .filter(Boolean);
}

export function collectSensitiveHits(text) {
  const hits = [];

  for (const pattern of datePatterns) {
    const matches = text.match(pattern) ?? [];
    for (const match of matches) {
      hits.push({ type: "date", value: match });
    }
  }

  const workIdMatches = text.match(workIdPattern) ?? [];
  for (const match of workIdMatches) {
    hits.push({ type: "workId", value: match });
  }

  for (const word of bannedWords) {
    if (text.includes(word)) {
      hits.push({ type: "keyword", value: word });
    }
  }

  return hits;
}

export function sanitizeText(text) {
  let cleaned = text;

  for (const pattern of datePatterns) {
    cleaned = cleaned.replace(pattern, "");
  }

  cleaned = cleaned.replace(workIdPattern, "");

  for (const word of bannedWords) {
    cleaned = cleaned.replaceAll(word, "");
  }

  return cleaned
    .replace(/工号[:：]?/g, "")
    .replace(/\s+/g, " ")
    .replace(/[，；]+/g, "，")
    .replace(/[。]+/g, "，")
    .trim()
    .replace(/^[，]+|[，]+$/g, "");
}

export function extractPhoneNumber(text) {
  const match = text.match(phonePattern);
  return match ? match[0] : null;
}

function pickFallback(values, index) {
  return values[index % values.length];
}

function buildFragments(cleanedText, index) {
  const segments = cleanedText
    .split(clauseSplitPattern)
    .map((item) => item.trim())
    .filter(Boolean);

  return {
    summary: segments[0] || pickFallback(summaryFallbacks, index),
    scene: segments[1] || pickFallback(sceneFallbacks, index),
    check: segments[2] || pickFallback(checkFallbacks, index),
    reason: segments[3] || pickFallback(reasonFallbacks, index)
  };
}

function normalizeForSimilarity(text) {
  return sanitizeText(text).replace(/[，。；\s]/g, "");
}

function buildCharBigrams(text) {
  if (text.length < 2) {
    return new Set([text]);
  }

  const grams = new Set();
  for (let index = 0; index < text.length - 1; index += 1) {
    grams.add(text.slice(index, index + 2));
  }
  return grams;
}

function buildReviewStatus(cleanedText, sensitiveHits) {
  if (sensitiveHits.length > 0) {
    return {
      reviewStatus: "requires_review",
      reviewReason: "命中敏感信息"
    };
  }

  if (!cleanedText) {
    return {
      reviewStatus: "requires_review",
      reviewReason: "清洗后缺少有效内容"
    };
  }

  return {
    reviewStatus: "passed",
    reviewReason: ""
  };
}

export function calculateSimilarity(leftText, rightText) {
  const left = buildCharBigrams(normalizeForSimilarity(leftText));
  const right = buildCharBigrams(normalizeForSimilarity(rightText));

  const union = new Set([...left, ...right]);
  let intersection = 0;

  for (const token of left) {
    if (right.has(token)) {
      intersection += 1;
    }
  }

  return union.size === 0 ? 0 : intersection / union.size;
}

export async function transformDocument(text, options = {}) {
  const page = Number(options.page ?? 1);
  const pageSize = Number(options.pageSize ?? 10);
  const items = parseDocumentText(text);
  const transformedItems = [];

  for (const [index, rawText] of items.entries()) {
    const sensitiveHits = collectSensitiveHits(rawText);
    const cleanedText = sanitizeText(rawText);
    const phoneNumber = extractPhoneNumber(rawText);
    const center = await resolveCenterByPhone(phoneNumber);
    const fragments = buildFragments(cleanedText, index);
    const review = buildReviewStatus(cleanedText, sensitiveHits);

    transformedItems.push({
      id: `item-${index + 1}`,
      rawText,
      transformedText: `核查业务受理${center}${fragments.summary}情况，涉及${fragments.scene}场景，排查${fragments.check}，确认${fragments.reason}的原因`,
      center,
      phoneNumber,
      sensitiveHits,
      ...review
    });
  }

  const duplicateWarnings = [];

  for (let leftIndex = 0; leftIndex < transformedItems.length; leftIndex += 1) {
    for (
      let rightIndex = leftIndex + 1;
      rightIndex < transformedItems.length;
      rightIndex += 1
    ) {
      const score = calculateSimilarity(
        transformedItems[leftIndex].transformedText,
        transformedItems[rightIndex].transformedText
      );

      if (score > 0.5) {
        duplicateWarnings.push({
          leftId: transformedItems[leftIndex].id,
          rightId: transformedItems[rightIndex].id,
          score: Number(score.toFixed(2))
        });
      }
    }
  }

  const paginated = paginateItems(transformedItems, page, pageSize);

  return {
    items: paginated.items,
    duplicateWarnings,
    pagination: paginated.pagination,
    summary: {
      total: transformedItems.length,
      sensitiveCount: transformedItems.filter((item) => item.sensitiveHits.length > 0)
        .length,
      duplicateCount: duplicateWarnings.length,
      reviewCount: transformedItems.filter((item) => item.reviewStatus !== "passed").length
    }
  };
}

export async function compareDocuments(currentText, historicalText, options = {}) {
  const page = Number(options.page ?? 1);
  const pageSize = Number(options.pageSize ?? 10);
  const batchSize = Math.max(1, Number(options.batchSize ?? 50));
  const currentItems = parseDocumentText(currentText);
  const historicalItems = parseDocumentText(historicalText);
  const comparisons = [];
  const batches = chunkItems(currentItems, batchSize);

  for (const [batchIndex, batchItems] of batches.entries()) {
    for (const [innerIndex, currentItem] of batchItems.entries()) {
      const absoluteIndex = batchIndex * batchSize + innerIndex;
      const matches = historicalItems
        .map((historicalItem, historicalIndex) => ({
          currentId: `current-${absoluteIndex + 1}`,
          historicalId: `historical-${historicalIndex + 1}`,
          historicalText: historicalItem,
          similarity: Number(
            calculateSimilarity(currentItem, historicalItem).toFixed(2)
          )
        }))
        .sort((left, right) => right.similarity - left.similarity)
        .slice(0, 3);

      comparisons.push({
        id: `current-${absoluteIndex + 1}`,
        rawText: currentItem,
        sensitiveHits: collectSensitiveHits(currentItem),
        highestSimilarity: matches[0]?.similarity ?? 0,
        riskLevel: (matches[0]?.similarity ?? 0) > 0.5 ? "high" : "normal",
        matches
      });
    }
  }

  const paginated = paginateItems(comparisons, page, pageSize);

  return {
    items: paginated.items,
    pagination: paginated.pagination,
    summary: {
      currentTotal: currentItems.length,
      historicalTotal: historicalItems.length,
      highRiskCount: comparisons.filter((item) => item.riskLevel === "high").length,
      batchCount: batches.length,
      batchSize
    }
  };
}
