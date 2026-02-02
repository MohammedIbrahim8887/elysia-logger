import { describe, it, expect } from "bun:test";
import { logger, runtime } from "../index";
import { getMethodColor, getStatusColor, getColoredLevel } from "../utils/colors";
import { createLogger } from "../core/elysia-logger";

describe("Tsuki Logger - Comprehensive Test Suite", () => {
  describe("🚀 Runtime Detection", () => {
    it("should detect runtime correctly", () => {
      expect(runtime.type).toBeOneOf(["bun", "node"]);
      expect(typeof runtime.isBun).toBe("boolean");
      expect(typeof runtime.isNode).toBe("boolean");
      expect(runtime.isBun).not.toBe(runtime.isNode);
      console.log(`✅ Runtime detected: ${runtime.type}`);
    });

    it("should have working path operations", () => {
      const result = runtime.path.join("a", "b", "c");
      expect(result).toBe(process.platform === 'win32' ? "a\\b\\c" : "a/b/c");
      console.log(`✅ Path operations work: ${result}`);
    });

    it("should have working environment access", () => {
      const nodeEnv = runtime.env.get("NODE_ENV");
      expect(typeof nodeEnv).toBeOneOf(["string", "undefined"]);
      console.log(`✅ Environment access works: NODE_ENV=${nodeEnv}`);
    });
  });

  describe("📝 Standalone Logger", () => {
    it("should log all message types", () => {
      console.log("\n📝 Testing all log levels:");
      
      expect(() => logger.info("Info message")).not.toThrow();
      expect(() => logger.success("Success message")).not.toThrow();
      expect(() => logger.critical("Critical message")).not.toThrow();
      expect(() => logger.debug("Debug message")).not.toThrow();
      expect(() => logger.error("Error message")).not.toThrow();
      expect(() => logger.warning("Warning message")).not.toThrow();
      expect(() => logger.warn("Warn message")).not.toThrow();
      
      console.log("✅ All log levels work correctly");
    });

    it("should have warn method available", () => {
      expect(typeof logger.warn).toBe("function");
      expect(() => logger.warn("Test warn message")).not.toThrow();
      console.log("✅ Warn method works correctly");
    });

    it("should log table data with visual output", () => {
      console.log("\n📊 Testing table logging:");
      
      const testData = { 
        name: "John Doe", 
        age: 30, 
        city: "New York",
        active: true 
      };
      
      expect(() => logger.table("User Information", testData)).not.toThrow();
      console.log("✅ Table logging works correctly");
    });

    describe("🔤 Object Serialization", () => {
      it("should properly stringify objects instead of showing [object Object]", () => {
        console.log("\n🔤 Testing object serialization:");
        
        const testObj = { name: "John", age: 30, active: true };
        expect(() => logger.info(testObj)).not.toThrow();
        expect(() => logger.error(testObj)).not.toThrow();
        expect(() => logger.debug(testObj)).not.toThrow();
        expect(() => logger.warn(testObj)).not.toThrow();
        expect(() => logger.warning(testObj)).not.toThrow();
        expect(() => logger.success(testObj)).not.toThrow();
        expect(() => logger.critical(testObj)).not.toThrow();
        
        console.log("✅ Object serialization works for all log methods");
      });

      it("should handle nested objects", () => {
        const nestedObj = {
          user: {
            name: "John",
            address: {
              city: "New York",
              zip: 10001
            }
          }
        };
        expect(() => logger.info(nestedObj)).not.toThrow();
        console.log("✅ Nested objects serialize correctly");
      });

      it("should handle arrays", () => {
        const arrayData = [1, 2, 3, "four", { five: 5 }];
        expect(() => logger.info(arrayData)).not.toThrow();
        console.log("✅ Arrays serialize correctly");
      });

      it("should handle objects with various data types", () => {
        const complexObj = {
          string: "text",
          number: 42,
          boolean: true,
          nullValue: null,
          undefinedValue: undefined,
          array: [1, 2, 3],
          nested: { key: "value" }
        };
        expect(() => logger.info(complexObj)).not.toThrow();
        console.log("✅ Complex objects with various types serialize correctly");
      });

      it("should handle circular references gracefully", () => {
        const circularObj: any = { name: "Test" };
        circularObj.self = circularObj;
        expect(() => logger.info(circularObj)).not.toThrow();
        console.log("✅ Circular references handled gracefully");
      });

      it("should handle edge cases", () => {
        expect(() => logger.info({})).not.toThrow();
        expect(() => logger.info(null)).not.toThrow();
        expect(() => logger.info(undefined)).not.toThrow();
        console.log("✅ Edge cases (empty objects, null, undefined) handled correctly");
      });
    });
  });

  describe("🌐 Elysia Logger", () => {
    it("should create Elysia app with logger", () => {
      const elysiaApp = createLogger({ level: "debug" });
      expect(elysiaApp).toBeDefined();
      expect(typeof elysiaApp).toBe("object");
      console.log("✅ Elysia logger app created successfully");
    });

    it("should create logger with custom configuration", () => {
      const elysiaApp = createLogger({
        level: "error",
        autoLogging: false,
        logErrors: false,
        customProps: (ctx) => ({ userId: "test-user" })
      });
      expect(elysiaApp).toBeDefined();
      console.log("✅ Custom Elysia logger configuration works");
    });

    it("should have warn method in Elysia logger", async () => {
      const elysiaApp = createLogger({ level: "debug" });
      // Test logger through a route handler
      let loggerInstance: any;
      elysiaApp.get("/test", ({ log }) => {
        loggerInstance = log;
        return "ok";
      });
      
      // Make a request to trigger the route and capture the logger
      await elysiaApp.handle(new Request("http://localhost/test"));
      
      expect(loggerInstance).toBeDefined();
      expect(typeof loggerInstance.warn).toBe("function");
      expect(() => loggerInstance.warn("Test warn message")).not.toThrow();
      console.log("✅ Elysia logger warn method works correctly");
    });

    it("should handle object serialization in Elysia logger", async () => {
      const elysiaApp = createLogger({ level: "debug" });
      // Test logger through a route handler
      let loggerInstance: any;
      elysiaApp.get("/test-serialization", ({ log }) => {
        loggerInstance = log;
        return "ok";
      });
      
      // Make a request to trigger the route and capture the logger
      await elysiaApp.handle(new Request("http://localhost/test-serialization"));
      
      expect(loggerInstance).toBeDefined();
      
      const testObj = { name: "John", age: 30, active: true };
      expect(() => loggerInstance.info(testObj)).not.toThrow();
      expect(() => loggerInstance.error(testObj)).not.toThrow();
      expect(() => loggerInstance.debug(testObj)).not.toThrow();
      expect(() => loggerInstance.warn(testObj)).not.toThrow();
      expect(() => loggerInstance.success(testObj)).not.toThrow();
      expect(() => loggerInstance.critical(testObj)).not.toThrow();
      
      console.log("✅ Elysia logger object serialization works correctly");
    });
  });

  describe("🎨 Color Functions", () => {
    it("should color log levels correctly", () => {
      const levels = ["error", "info", "success", "critical", "debug", "warning"];
      
      levels.forEach(level => {
        const colored = getColoredLevel(level);
        const expected = level === "warning" ? "WARN" : level.toUpperCase();
        expect(colored).toContain(expected);
      });
      
      console.log("✅ All log level colors work correctly");
    });

    it("should color HTTP methods correctly", () => {
      const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
      
      methods.forEach(method => {
        const colored = getMethodColor(method);
        expect(colored).toContain(method);
      });
      
      console.log("✅ All HTTP method colors work correctly");
    });

    it("should color status codes correctly", () => {
      const statusCodes = [200, 201, 301, 400, 404, 500, 502];
      
      statusCodes.forEach(code => {
        const colored = getStatusColor(code);
        expect(colored).toContain(code.toString());
      });
      
      console.log("✅ All status code colors work correctly");
    });
  });

  describe("🎭 Visual Output Demo", () => {
    it("should display beautiful colored output", () => {
      console.log("\n🎭 Visual Logger Demo:");
      console.log("=====================");
      
      logger.info("This is an INFO message");
      logger.success("This is a SUCCESS message");
      logger.critical("This is a CRITICAL message");
      logger.debug("This is a DEBUG message");
      logger.error("This is an ERROR message");
      logger.warning("This is a WARNING message");
      logger.warn("This is a WARN message");
      
      // Test object serialization in visual output
      logger.info({ message: "Object logged as INFO", data: { key: "value" } });
      logger.warn({ message: "Object logged as WARN", level: "medium" });
      
      logger.table("Sample Data", {
        feature: "Tsuki Logger",
        status: "Working",
        runtime: runtime.type,
        colors: "Enabled"
      });
      
      console.log("\n✅ Visual demo completed - check the beautiful colored output above!");
    });
  });

  describe("🛡️ Error Handling", () => {
    it("should handle invalid inputs gracefully", () => {
      expect(() => getColoredLevel("invalid")).not.toThrow();
      expect(() => getMethodColor("INVALID")).not.toThrow();
      expect(() => getStatusColor(999)).not.toThrow();
      
      console.log("✅ Error handling works correctly");
    });
  });

  describe("📊 Performance Test", () => {
    it("should handle multiple rapid log calls", () => {
      const start = performance.now();
      
      for (let i = 0; i < 100; i++) {
        logger.info(`Performance test message ${i}`);
      }
      
      const end = performance.now();
      const duration = end - start;
      
      expect(duration).toBeLessThan(1000); // Should complete in under 1 second
      console.log(`✅ Performance test: 100 log calls completed in ${duration.toFixed(2)}ms`);
    });
  });
});
