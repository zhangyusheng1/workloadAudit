const phoneCache = new Map();

const defaultCenter = "分中心";
const defaultTimeoutMs = 4000;

function getCacheKeys(phoneNumber) {
  const prefix = phoneNumber.slice(0, 7);
  return [phoneNumber, prefix];
}

function readCache(phoneNumber) {
  for (const key of getCacheKeys(phoneNumber)) {
    if (phoneCache.has(key)) {
      return phoneCache.get(key);
    }
  }
  return null;
}

function writeCache(phoneNumber, province) {
  for (const key of getCacheKeys(phoneNumber)) {
    phoneCache.set(key, province);
  }
}

function normalizeProvince(value) {
  if (!value || typeof value !== "string") {
    return null;
  }

  return value
    .replace(/省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区/g, "")
    .trim();
}

function readNestedValue(payload, path) {
  if (!payload || typeof payload !== "object" || !path) {
    return null;
  }

  return path
    .split(".")
    .reduce(
      (result, key) =>
        result && typeof result === "object" ? result[key] : undefined,
      payload
    );
}

export function getAttributionConfig(env = process.env) {
  const provider = env.MOBILE_ATTRIBUTION_PROVIDER?.trim() ?? "";
  const enabled = (env.MOBILE_ATTRIBUTION_ENABLED?.trim() ?? "false") === "true";
  const apiUrl =
    env.MOBILE_ATTRIBUTION_API_URL?.trim() ??
    (provider === "baidu-mobsec"
      ? "http://mobsec-dianhua.baidu.com/dianhua_api/open/location"
      : "");
  const timeoutMs = Number(env.MOBILE_ATTRIBUTION_TIMEOUT_MS ?? defaultTimeoutMs);

  return {
    enabled: enabled && Boolean(apiUrl),
    provider,
    apiUrl: apiUrl ?? "",
    apiMethod: (env.MOBILE_ATTRIBUTION_API_METHOD ?? "GET").toUpperCase(),
    apiKey: env.MOBILE_ATTRIBUTION_API_KEY?.trim() ?? "",
    apiKeyHeader: env.MOBILE_ATTRIBUTION_API_KEY_HEADER?.trim() ?? "Authorization",
    apiKeyPrefix: env.MOBILE_ATTRIBUTION_API_KEY_PREFIX?.trim() ?? "Bearer",
    phoneQueryKey:
      env.MOBILE_ATTRIBUTION_PHONE_QUERY_KEY?.trim() ??
      (provider === "baidu-mobsec" ? "tel" : "phone"),
    provincePath: env.MOBILE_ATTRIBUTION_PROVINCE_PATH?.trim() ?? "",
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : defaultTimeoutMs
  };
}

function pickProvinceFromBaiduPayload(payload) {
  const responsePayload = payload?.response;
  if (!responsePayload || typeof responsePayload !== "object") {
    return null;
  }

  const firstEntry = Object.values(responsePayload)[0];
  if (!firstEntry || typeof firstEntry !== "object") {
    return null;
  }

  return (
    normalizeProvince(firstEntry.detail?.province) ??
    normalizeProvince(firstEntry.province) ??
    null
  );
}

function pickProvinceFromPayload(payload, config) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const baiduProvince = pickProvinceFromBaiduPayload(payload);
  if (baiduProvince) {
    return baiduProvince;
  }

  const configuredValue = readNestedValue(payload, config.provincePath);
  const candidates = [
    configuredValue,
    payload.province,
    payload.porovince,
    payload.prov,
    payload.provinceName,
    payload.location,
    payload.data?.province,
    payload.data?.prov,
    payload.result?.province,
    payload.result?.porovince,
    payload.result?.prov
  ];

  for (const candidate of candidates) {
    const normalized = normalizeProvince(candidate);
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

export function buildAttributionRequest(phoneNumber, config = getAttributionConfig()) {
  const requestUrl = new URL(config.apiUrl);
  const phonePlaceholder = "{phone}";

  if (requestUrl.toString().includes(phonePlaceholder)) {
    return {
      url: requestUrl.toString().replace(phonePlaceholder, encodeURIComponent(phoneNumber))
    };
  }

  requestUrl.searchParams.set(config.phoneQueryKey, phoneNumber);
  return {
    url: requestUrl.toString()
  };
}

function buildRequestHeaders(config) {
  if (!config.apiKey) {
    return undefined;
  }

  const headerValue = config.apiKeyPrefix
    ? `${config.apiKeyPrefix} ${config.apiKey}`.trim()
    : config.apiKey;

  return {
    [config.apiKeyHeader]: headerValue
  };
}

async function fetchProvincePayload(phoneNumber, fetchImpl, config) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const request = buildAttributionRequest(phoneNumber, config);
    const response = await fetchImpl(request.url, {
      method: config.apiMethod,
      headers: buildRequestHeaders(config),
      signal: controller.signal
    });

    if (!response.ok) {
      return null;
    }

    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function clearPhoneCache() {
  phoneCache.clear();
}

export async function queryProvinceByPhone(
  phoneNumber,
  fetchImpl = fetch,
  env = process.env
) {
  if (!phoneNumber) {
    return null;
  }

  const config = getAttributionConfig(env);
  if (!config.enabled) {
    return null;
  }

  const cached = readCache(phoneNumber);
  if (cached) {
    return cached;
  }

  const payload = await fetchProvincePayload(phoneNumber, fetchImpl, config);
  const province = pickProvinceFromPayload(payload, config);

  if (province) {
    writeCache(phoneNumber, province);
  }

  return province;
}

export async function resolveCenterByPhone(
  phoneNumber,
  fetchImpl = fetch,
  env = process.env
) {
  if (!phoneNumber) {
    return defaultCenter;
  }

  const province = await queryProvinceByPhone(phoneNumber, fetchImpl, env);
  return province ? `${province}分中心` : defaultCenter;
}
