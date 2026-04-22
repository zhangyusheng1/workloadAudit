import {
  buildAttributionRequest,
  clearPhoneCache,
  getAttributionConfig,
  queryProvinceByPhone,
  resolveCenterByPhone
} from "./attribution.js";

describe("attribution", () => {
  afterEach(() => {
    clearPhoneCache();
  });

  it("returns fallback center when no phone number is available", async () => {
    await expect(resolveCenterByPhone("")).resolves.toBe("分中心");
  });

  it("returns fallback center and does not query remotely by default", async () => {
    const fetchMock = vi.fn();

    await expect(queryProvinceByPhone("13800138000", fetchMock, {})).resolves.toBeNull();
    await expect(resolveCenterByPhone("13800138000", fetchMock, {})).resolves.toBe(
      "分中心"
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("supports remote lookup only when explicitly enabled", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { province: "湖北省" } })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { province: "广东省" } })
      });

    const env = {
      MOBILE_ATTRIBUTION_ENABLED: "true",
      MOBILE_ATTRIBUTION_API_URL: "https://example.com/mobile?phone={phone}",
      MOBILE_ATTRIBUTION_API_KEY: "demo-token"
    };

    await expect(queryProvinceByPhone("13800138000", fetchMock, env)).resolves.toBe(
      "湖北"
    );
    await expect(resolveCenterByPhone("13800138000", fetchMock, env)).resolves.toBe(
      "湖北分中心"
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.com/mobile?phone=13800138000",
      expect.objectContaining({
        method: "GET",
        headers: {
          Authorization: "Bearer demo-token"
        }
      })
    );
  });

  it("supports query parameter mode and custom province path when enabled", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        response: {
          area: {
            provinceName: "江苏省"
          }
        }
      })
    });

    const env = {
      MOBILE_ATTRIBUTION_ENABLED: "true",
      MOBILE_ATTRIBUTION_API_URL: "https://example.com/mobile",
      MOBILE_ATTRIBUTION_PHONE_QUERY_KEY: "mobile",
      MOBILE_ATTRIBUTION_PROVINCE_PATH: "response.area.provinceName",
      MOBILE_ATTRIBUTION_API_KEY: "plain-token",
      MOBILE_ATTRIBUTION_API_KEY_HEADER: "X-API-Key",
      MOBILE_ATTRIBUTION_API_KEY_PREFIX: ""
    };

    await expect(queryProvinceByPhone("13900139000", fetchMock, env)).resolves.toBe(
      "江苏"
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.com/mobile?mobile=13900139000",
      expect.objectContaining({
        headers: {
          "X-API-Key": "plain-token"
        }
      })
    );
  });

  it("builds config with disabled lookup by default", () => {
    const config = getAttributionConfig({
      MOBILE_ATTRIBUTION_API_URL: "https://example.com/query",
      MOBILE_ATTRIBUTION_TIMEOUT_MS: "5000",
      MOBILE_ATTRIBUTION_PHONE_QUERY_KEY: "mobile"
    });

    expect(config.enabled).toBe(false);
    expect(config.timeoutMs).toBe(5000);
    expect(config.phoneQueryKey).toBe("mobile");
    expect(buildAttributionRequest("13700137000", config)).toEqual({
      url: "https://example.com/query?mobile=13700137000"
    });
  });
});
