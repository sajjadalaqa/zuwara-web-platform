import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/api/zuwara/home.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

function homeApi(discovery, consultantCategories) {
  const result = {};
  const modules = {
    "server-only": {},
    "./v2": { ZuwaraV2Error: class extends Error {} },
    "./discovery": { discovery, consultantCategories, doctorView: row => ({ id: row.id }) },
  };
  new Function("require", "exports", outputText)(name => modules[name], result);
  return result;
}

test("homepage carousel requests only the featured consultants", async () => {
  const calls = [];
  const api = homeApi(async path => {
    calls.push(path);
    return { data: [{ id: 1 }] };
  }, async () => calls.push("categories"));
  assert.deepEqual(await api.getFeaturedDoctors(), [{ id: 1 }]);
  assert.deepEqual(calls, ["/consultants?per_page=6"]);
});

test("healthcare directory keeps categories when featured consultants are unavailable", async () => {
  const api = homeApi(async () => { throw new TypeError("offline"); }, async () => [{ id: 3 }]);
  assert.equal(await api.getFeaturedDoctors(), null);
  assert.deepEqual(await api.getZuwaraHomeData(), {
    categories: [{ id: 3 }], doctors: [], available: false,
  });
});

test("healthcare directory keeps doctors if categories fail", async () => {
  const api = homeApi(async () => ({ data: [{ id: 2 }] }), async () => { throw new TypeError("offline"); });
  assert.deepEqual(await api.getZuwaraHomeData(), {
    categories: [], doctors: [{ id: 2 }], available: true,
  });
});
