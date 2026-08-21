import assert from "node:assert/strict";
import test from "node:test";
import {
  SchemaBoundaryError,
  createRecordStore,
  permitTemplate,
} from "../src/model.js";

test("an ordinary Instance value can be updated", () => {
  const store = createRecordStore();
  store.updateValue("permitNumber", "P 9000000");
  assert.equal(store.read().values.permitNumber, "P 9000000");
});

test("a System Field cannot be updated from an Instance", () => {
  const store = createRecordStore();
  assert.throws(
    () => store.updateValue("template", "Something Else Template"),
    SchemaBoundaryError,
  );
});

test("a governed subtype value cannot be updated from an Instance", () => {
  const store = createRecordStore();
  assert.throws(
    () => store.updateValue("freightDocumentType", "Carrier Confirmation"),
    SchemaBoundaryError,
  );
  assert.throws(
    () => store.updateValue("temporaryTripPermitType", "Some Future Subtype"),
    SchemaBoundaryError,
  );
});

test("Instance operations cannot rename, remove, or reorder Fields", () => {
  const store = createRecordStore();
  assert.throws(() => store.renameField("permitNumber", "Permit ID"), SchemaBoundaryError);
  assert.throws(() => store.removeField("permitNumber"), SchemaBoundaryError);
  assert.throws(() => store.reorderFields(["permitNumber"]), SchemaBoundaryError);
  assert.equal(store.template.fields, permitTemplate.fields);
});

test("completion validation reports unresolved required relationships", () => {
  const store = createRecordStore();
  const result = store.validate();
  assert.equal(result.valid, false);
  assert.deepEqual(result.missing.map((item) => item.name), ["Project", "Transactions"]);
  assert.equal(result.required, 12);
  assert.equal(result.populated, 10);
});

test("list values preserve order while removing exact duplicates", () => {
  const store = createRecordStore();
  store.updateValue("transactions", ["Expense A", "Expense A", "Expense B"]);
  assert.deepEqual(store.read().values.transactions, ["Expense A", "Expense B"]);
});

test("completion cannot bypass unresolved required Fields", () => {
  const store = createRecordStore();
  assert.throws(() => store.setCompletion(true), SchemaBoundaryError);
  assert.equal(store.read().values.completedNote, false);
});

test("schema additions produce an immutable impact plan", () => {
  const store = createRecordStore();
  const plan = store.planFieldAddition({
    name: "Issuing Office",
    type: "Link",
    description: "Identifies the office that issued a credential.",
  });
  assert.equal(plan.operation, "Add Field");
  assert.equal(plan.impact.instances, 1);
  assert.equal(plan.authorised, false);
  assert.equal(Object.isFrozen(plan), true);
});
