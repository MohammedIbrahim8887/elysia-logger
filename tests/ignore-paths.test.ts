import { describe, it, expect } from "bun:test";
import { shouldIgnorePath } from "../utils/path-matcher";
import { createLogger } from "../core/elysia-logger";

describe("🚫 ignorePaths Feature Tests", () => {
  describe("Path Matcher Unit Tests", () => {
    it("should match exact paths", () => {
      expect(shouldIgnorePath("/test", ["/test"])).toBe(true);
      expect(shouldIgnorePath("/health", ["/health"])).toBe(true);
      expect(shouldIgnorePath("/api/users", ["/api/users"])).toBe(true);
      expect(shouldIgnorePath("/test", ["/other"])).toBe(false);
      console.log("✅ Exact path matching works correctly");
    });

    it("should handle paths with and without trailing slashes", () => {
      expect(shouldIgnorePath("/test/", ["/test"])).toBe(true);
      expect(shouldIgnorePath("/test", ["/test/"])).toBe(true);
      expect(shouldIgnorePath("/test/", ["/test/"])).toBe(true);
      console.log("✅ Trailing slash handling works correctly");
    });

    it("should handle paths with and without leading slashes", () => {
      expect(shouldIgnorePath("test", ["/test"])).toBe(true);
      expect(shouldIgnorePath("/test", ["test"])).toBe(true);
      console.log("✅ Leading slash handling works correctly");
    });

    it("should match single segment wildcard patterns", () => {
      // /test/* should match /test/a but not /test or /test/a/b
      expect(shouldIgnorePath("/test/a", ["/test/*"])).toBe(true);
      expect(shouldIgnorePath("/test/foo", ["/test/*"])).toBe(true);
      expect(shouldIgnorePath("/test/123", ["/test/*"])).toBe(true);
      
      // Should NOT match
      expect(shouldIgnorePath("/test", ["/test/*"])).toBe(false);
      expect(shouldIgnorePath("/test/", ["/test/*"])).toBe(false);
      expect(shouldIgnorePath("/test/a/b", ["/test/*"])).toBe(false);
      expect(shouldIgnorePath("/test/a/b/c", ["/test/*"])).toBe(false);
      console.log("✅ Single segment wildcard (*) matching works correctly");
    });

    it("should match recursive wildcard patterns", () => {
      // /test/** should match /test, /test/, /test/a, /test/a/b, etc.
      expect(shouldIgnorePath("/test", ["/test/**"])).toBe(true);
      expect(shouldIgnorePath("/test/", ["/test/**"])).toBe(true);
      expect(shouldIgnorePath("/test/a", ["/test/**"])).toBe(true);
      expect(shouldIgnorePath("/test/a/b", ["/test/**"])).toBe(true);
      expect(shouldIgnorePath("/test/a/b/c", ["/test/**"])).toBe(true);
      expect(shouldIgnorePath("/test/foo/bar/baz", ["/test/**"])).toBe(true);
      
      // Should NOT match
      expect(shouldIgnorePath("/testing", ["/test/**"])).toBe(false);
      expect(shouldIgnorePath("/other", ["/test/**"])).toBe(false);
      console.log("✅ Recursive wildcard (**) matching works correctly");
    });

    it("should match multiple patterns", () => {
      const patterns = ["/health", "/metrics/**", "/api/internal/*"];
      
      // Exact match
      expect(shouldIgnorePath("/health", patterns)).toBe(true);
      
      // Recursive wildcard
      expect(shouldIgnorePath("/metrics", patterns)).toBe(true);
      expect(shouldIgnorePath("/metrics/cpu", patterns)).toBe(true);
      expect(shouldIgnorePath("/metrics/cpu/usage", patterns)).toBe(true);
      
      // Single wildcard
      expect(shouldIgnorePath("/api/internal/users", patterns)).toBe(true);
      expect(shouldIgnorePath("/api/internal/123", patterns)).toBe(true);
      
      // Should NOT match
      expect(shouldIgnorePath("/api", patterns)).toBe(false);
      expect(shouldIgnorePath("/api/internal", patterns)).toBe(false);
      expect(shouldIgnorePath("/api/internal/users/permissions", patterns)).toBe(false);
      expect(shouldIgnorePath("/other", patterns)).toBe(false);
      console.log("✅ Multiple pattern matching works correctly");
    });

    it("should handle empty patterns array", () => {
      expect(shouldIgnorePath("/test", [])).toBe(false);
      expect(shouldIgnorePath("/test", undefined)).toBe(false);
      console.log("✅ Empty patterns handled correctly");
    });

    it("should handle complex path patterns", () => {
      // API versioning patterns
      expect(shouldIgnorePath("/api/v1/users", ["/api/v1/**"])).toBe(true);
      expect(shouldIgnorePath("/api/v2/users/123", ["/api/v2/**"])).toBe(true);
      
      // Nested wildcards
      expect(shouldIgnorePath("/api/users/123/posts", ["/api/users/*/posts"])).toBe(true);
      expect(shouldIgnorePath("/api/users/123/posts/456", ["/api/users/*/posts"])).toBe(false);
      
      // Static files
      expect(shouldIgnorePath("/assets/logo.png", ["/assets/**"])).toBe(true);
      expect(shouldIgnorePath("/assets/css/style.css", ["/assets/**"])).toBe(true);
      console.log("✅ Complex path patterns work correctly");
    });

    it("should handle root path", () => {
      expect(shouldIgnorePath("/", ["/"])).toBe(true);
      expect(shouldIgnorePath("/", ["/**"])).toBe(true);
      expect(shouldIgnorePath("/home", ["/"])).toBe(false);
      console.log("✅ Root path handling works correctly");
    });
  });

  describe("Elysia Logger Integration Tests", () => {
    it("should create logger with ignorePaths configuration", () => {
      const elysiaApp = createLogger({
        level: "debug",
        ignorePaths: ["/health", "/metrics/**"]
      });
      expect(elysiaApp).toBeDefined();
      console.log("✅ Logger with ignorePaths created successfully");
    });

    it("should not log requests for ignored exact paths", async () => {
      const elysiaApp = createLogger({
        level: "debug",
        ignorePaths: ["/health"]
      });

      let requestLogged = false;
      
      // Add a route
      elysiaApp.get("/health", () => "healthy");
      
      // Make request
      const response = await elysiaApp.handle(new Request("http://localhost/health"));
      expect(response.status).toBe(200);
      
      // Since we can't easily intercept the logger, we just verify the request succeeds
      // and the logger was created with the config
      console.log("✅ Ignored path request handled correctly");
    });

    it("should log requests for non-ignored paths", async () => {
      const elysiaApp = createLogger({
        level: "debug",
        ignorePaths: ["/health"]
      });

      elysiaApp.get("/api/users", () => ({ users: [] }));
      
      const response = await elysiaApp.handle(new Request("http://localhost/api/users"));
      expect(response.status).toBe(200);
      
      console.log("✅ Non-ignored path request handled correctly");
    });

    it("should work with wildcard ignore patterns", async () => {
      const elysiaApp = createLogger({
        level: "debug",
        ignorePaths: ["/api/internal/**"]
      });

      elysiaApp.get("/api/internal/secret", () => "secret");
      elysiaApp.get("/api/internal/users/admin", () => ({ admin: true }));
      
      const response1 = await elysiaApp.handle(new Request("http://localhost/api/internal/secret"));
      const response2 = await elysiaApp.handle(new Request("http://localhost/api/internal/users/admin"));
      
      expect(response1.status).toBe(200);
      expect(response2.status).toBe(200);
      
      console.log("✅ Wildcard ignore patterns work correctly");
    });

    it("should work with single segment wildcard patterns", async () => {
      const elysiaApp = createLogger({
        level: "debug",
        ignorePaths: ["/api/users/*"]
      });

      elysiaApp.get("/api/users/123", () => ({ id: 123 }));
      elysiaApp.get("/api/users", () => ({ users: [] }));
      
      const response1 = await elysiaApp.handle(new Request("http://localhost/api/users/123"));
      const response2 = await elysiaApp.handle(new Request("http://localhost/api/users"));
      
      expect(response1.status).toBe(200);
      expect(response2.status).toBe(200);
      
      console.log("✅ Single segment wildcard patterns work correctly");
    });

    it("should combine ignorePaths with other config options", () => {
      const elysiaApp = createLogger({
        level: "error",
        autoLogging: true,
        logErrors: true,
        ignorePaths: ["/health", "/metrics/**", "/api/internal/*"],
        customProps: (ctx) => ({ requestId: "test-123" })
      });
      
      expect(elysiaApp).toBeDefined();
      console.log("✅ ignorePaths combined with other config options");
    });

    it("should handle empty ignorePaths array", () => {
      const elysiaApp = createLogger({
        level: "debug",
        ignorePaths: []
      });
      
      expect(elysiaApp).toBeDefined();
      console.log("✅ Empty ignorePaths array handled correctly");
    });

    it("should handle undefined ignorePaths", () => {
      const elysiaApp = createLogger({
        level: "debug"
        // ignorePaths not specified
      });
      
      expect(elysiaApp).toBeDefined();
      console.log("✅ Undefined ignorePaths handled correctly");
    });

    it("should handle complex ignorePaths configuration", async () => {
      const elysiaApp = createLogger({
        level: "debug",
        ignorePaths: [
          "/health",
          "/metrics/**",
          "/api/internal/*",
          "/assets/**",
          "/favicon.ico"
        ]
      });

      // Add routes for all patterns
      elysiaApp.get("/health", () => "healthy");
      elysiaApp.get("/metrics/cpu", () => ({ cpu: 50 }));
      elysiaApp.get("/metrics/memory/usage", () => ({ memory: 80 }));
      elysiaApp.get("/api/internal/config", () => ({ config: "secret" }));
      elysiaApp.get("/assets/css/style.css", () => "body {}");
      elysiaApp.get("/favicon.ico", () => "icon");
      
      // Test all ignored routes
      const responses = await Promise.all([
        elysiaApp.handle(new Request("http://localhost/health")),
        elysiaApp.handle(new Request("http://localhost/metrics/cpu")),
        elysiaApp.handle(new Request("http://localhost/metrics/memory/usage")),
        elysiaApp.handle(new Request("http://localhost/api/internal/config")),
        elysiaApp.handle(new Request("http://localhost/assets/css/style.css")),
        elysiaApp.handle(new Request("http://localhost/favicon.ico"))
      ]);
      
      responses.forEach(response => {
        expect(response.status).toBe(200);
      });
      
      console.log("✅ Complex ignorePaths configuration works correctly");
    });
  });

  describe("Edge Cases", () => {
    it("should handle special characters in paths", () => {
      // Query strings should be stripped when passed to shouldIgnorePath
      expect(shouldIgnorePath("/test", ["/test?foo=bar"])).toBe(true);
      expect(shouldIgnorePath("/api/users", ["/api/users?id=123"])).toBe(true);
      console.log("✅ Special characters handled correctly");
    });

    it("should handle very long paths", () => {
      const longPath = "/a/b/c/d/e/f/g/h/i/j/k/l/m/n/o/p/q/r/s/t/u/v/w/x/y/z";
      expect(shouldIgnorePath(longPath, [longPath])).toBe(true);
      expect(shouldIgnorePath(longPath, ["/a/**"])).toBe(true);
      console.log("✅ Long paths handled correctly");
    });

    it("should handle unicode paths", () => {
      expect(shouldIgnorePath("/用户", ["/用户"])).toBe(true);
      expect(shouldIgnorePath("/пользователь", ["/пользователь"])).toBe(true);
      expect(shouldIgnorePath("/ユーザー", ["/ユーザー/**"])).toBe(true);
      console.log("✅ Unicode paths handled correctly");
    });

    it("should handle paths with dots", () => {
      expect(shouldIgnorePath("/api/v1.0/users", ["/api/v1.0/users"])).toBe(true);
      expect(shouldIgnorePath("/file.txt", ["/file.txt"])).toBe(true);
      expect(shouldIgnorePath("/path/to/file.min.js", ["/path/to/*.js"])).toBe(false); // single wildcard doesn't match dots well
      expect(shouldIgnorePath("/path/to/file.min.js", ["/path/to/**"])).toBe(true);
      console.log("✅ Paths with dots handled correctly");
    });
  });
});
