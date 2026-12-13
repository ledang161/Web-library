const { test } = require("node:test");
const assert = require("node:assert/strict");
test("Library policy exists and implements every approved reader/category limit", () => {
  const {
    policy,
    checkQuota,
    addDays,
    renewalDue,
  } = require("../lib/library-policy");
  for (const [group, kind, max, days, renewals] of [
    ["student", "textbook", 10, 150, 0],
    ["student", "specialist", 5, 90, 2],
    ["student", "general", 3, 15, 0],
    ["faculty", "textbook", 10, 150, 0],
    ["faculty", "specialist", 5, 90, 2],
    ["faculty", "general", 5, 15, 2],
    ["researcher", "textbook", 5, 150, 0],
    ["researcher", "specialist", 10, 30, 2],
    ["researcher", "general", 10, 15, 0],
    ["other", "textbook", 3, 15, 0],
    ["other", "specialist", 3, 15, 0],
    ["other", "general", 3, 15, 0],
  ]) {
    assert.deepEqual(policy(group, kind, false), { max, days, renewals });
    assert.throws(() => checkQuota(group, { [kind]: max + 1 }));
  }
  for (const counts of [
    { textbook: 10 },
    { textbook: 5, specialist: 5 },
    { textbook: 7, general: 3 },
  ])
    checkQuota("student", counts);
  for (const counts of [
    { specialist: 6 },
    { general: 4 },
    { textbook: 10, general: 1 },
    { specialist: 3, general: 3 },
  ])
    assert.throws(() => checkQuota("student", counts));
  assert.throws(() => checkQuota("other", { textbook: 2, general: 2 }));
  for (const group of ["student", "faculty", "researcher", "other"])
    assert.throws(() => policy(group, "reference_only"));
  assert.equal(policy("faculty", "textbook", true).days, null);
  assert.equal(policy("faculty", "specialist", true).days, null);
  assert.equal(addDays("2028-02-28", 3), "2028-03-02");
  const loan = { due_date: "2026-12-15", renewal_count: 0, max_renewals: 2 };
  assert.equal(renewalDue(loan, "2026-12-14", 1, false), "2026-12-18");
  assert.throws(() => renewalDue(loan, "2026-12-16", 1, false));
  assert.throws(() => renewalDue(loan, "2026-12-14", 0, false));
  assert.throws(() => renewalDue(loan, "2026-12-14", 1, true));
  assert.throws(() =>
    renewalDue({ ...loan, renewal_count: 2 }, "2026-12-14", 1, false),
  );
  assert.throws(() =>
    renewalDue({ ...loan, due_date: null }, "2026-12-14", 1, false),
  );
});
