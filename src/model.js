export class SchemaBoundaryError extends Error {
  constructor(message) {
    super(message);
    this.name = "SchemaBoundaryError";
  }
}

export const FIELD_TYPES = Object.freeze({
  CHECKBOX: "checkbox",
  DATE: "date",
  DATETIME: "datetime",
  LINK: "link",
  LINK_LIST: "linkList",
  NUMBER: "number",
  TEXT: "text",
  TEXT_LIST: "textList",
});

const field = (key, options) => Object.freeze({ id: `field-${key}`, key, ...options });

export const permitTemplate = Object.freeze({
  id: "tpl-temporary-trip-permit",
  name: "Temporary Trip Permit Template",
  version: 1,
  parent: "Freight Document Template",
  element: "Document",
  definition: "Represents a Freight Document issued by a transportation authority to temporarily identify or credential specified Equipment for a defined jurisdictional trip, route, weight, or validity period.",
  fields: Object.freeze([
    field("template", { name: "Template", type: FIELD_TYPES.LINK, role: "System Field", origin: "Base Template", readOnly: true, group: "System", definition: "Records the exact Template associated with the Note. In a Template, this identifies the Template itself. In an Instance, this identifies the Template from which the Instance was created." }),
    field("templateVersion", { name: "Template Version", type: FIELD_TYPES.NUMBER, role: "System Field", origin: "Base Template", readOnly: true, group: "System", definition: "Records the version number of the Template structure associated with the Note. This is used to track structural changes over time." }),
    field("parentTemplate", { name: "Parent Template", type: FIELD_TYPES.LINK, role: "System Field", origin: "Base Template", readOnly: true, group: "System", definition: "Records the direct parent Template from which a Template inherits." }),
    field("element", { name: "Element", type: FIELD_TYPES.LINK, role: "System Field", origin: "Base Template", readOnly: true, group: "System", definition: "Records the Prime Type of the Note. This Field determines the top-level classification branch of the Note." }),
    field("createdBy", { name: "Created By", type: FIELD_TYPES.LINK, role: "System Field", origin: "Base Template", readOnly: true, group: "System", definition: "Records who created the Note." }),
    field("completedNote", { name: "Completed Note", type: FIELD_TYPES.CHECKBOX, role: "System Field", origin: "Base Template", readOnly: true, group: "System", definition: "Indicates whether the Note has been completed according to its intended structure." }),
    field("documentDate", { name: "Document Date", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Document Template", required: true, group: "Provenance", definition: "Links the date associated with a Document." }),
    field("documentIssuer", { name: "Document Issuer", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Document Template", required: true, group: "Provenance", definition: "Identifies the Entity that formally produced or released a Document as an authoritative record, communication, or instruction." }),
    field("acquisitionMethod", { name: "Acquisition Method", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Document Template", group: "Provenance", definition: "A field that explicitly connects to instances of the Acquisition Method Controlled Term." }),
    field("documentType", { name: "Document Type", type: FIELD_TYPES.LINK, role: "Subtype Generating Field", origin: "Document Template", readOnly: true, group: "Classification", definition: "Defines the type of document." }),
    field("project", { name: "Project", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Hypothetical Load Template", required: true, group: "Relationships", definition: "Identifies the Project to which a record pertains." }),
    field("freightDocumentType", { name: "Freight Document Type", type: FIELD_TYPES.LINK, role: "Subtype Generating Field", origin: "Freight Document Template", readOnly: true, group: "Classification", definition: "Classifies a Freight Document according to the operational or commercial function it performs in the transportation of freight." }),
    field("permitNumber", { name: "Permit Number", type: FIELD_TYPES.TEXT, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit", definition: "Records the identifier assigned by an issuing authority to a permit." }),
    field("effectiveDate", { name: "Effective Date", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit", definition: "Links the Date on which a time-bounded status, credential, agreement, or other matter becomes effective." }),
    field("expirationDate", { name: "Expiration Date", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit", definition: "Links the Date after which a time-bounded status, credential, agreement, or other matter ceases to be valid." }),
    field("carrier", { name: "Carrier", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Carrier Confirmation Template", required: true, group: "Permit", definition: "Identifies the Entity acting as the carrier in relation to a record." }),
    field("permittedEquipment", { name: "Permitted Equipment", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit", definition: "Identifies the Equipment to which a permit applies." }),
    field("permittedRoute", { name: "Permitted Route", type: FIELD_TYPES.LINK_LIST, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit", definition: "Links the ordered Locations defining the route or jurisdictional segment covered by a permit." }),
    field("declaredWeightPounds", { name: "Declared Weight Pounds", type: FIELD_TYPES.NUMBER, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit", definition: "Records the declared operating weight, measured in pounds, for the Equipment or configuration to which a record pertains." }),
    field("taxableMiles", { name: "Taxable Miles", type: FIELD_TYPES.NUMBER, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Permit", definition: "Records the mileage on which a tax, fee, or jurisdictional charge is calculated." }),
    field("transactions", { name: "Transactions", type: FIELD_TYPES.LINK_LIST, role: "Ordinary Field", origin: "Temporary Trip Permit Template", required: true, group: "Relationships", definition: "Links the Transactions evidenced, authorised, requested, or otherwise documented by a record." }),
    field("temporaryTripPermitType", { name: "Temporary Trip Permit Type", type: FIELD_TYPES.LINK, role: "Subtype Generating Field", origin: "Temporary Trip Permit Template", readOnly: true, group: "Classification", definition: "Classifies a Temporary Trip Permit according to a more specific credentialing function or operating condition." }),
  ]),
});

export const permitInstance = Object.freeze({
  id: "ins-demo-permit-tp10482",
  name: "Northland Temporary Trip Permit TP 10482",
  templateId: permitTemplate.id,
  notes: "Fictional demonstration credential used to exercise governed Fields, source evidence, and completion checks.",
  source: Object.freeze({
    name: "Northland Temporary Trip Permit TP 10482.pdf",
    kind: "PDF document",
    size: "186 KB",
  }),
  values: Object.freeze({
    template: "Temporary Trip Permit Template",
    templateVersion: 1,
    parentTemplate: "Freight Document Template",
    element: "Document",
    createdBy: "Demonstration User",
    completedNote: false,
    documentDate: "03-14-2026",
    documentIssuer: "Northland Transport Authority",
    acquisitionMethod: "Website Download",
    documentType: "Freight Document",
    project: "",
    freightDocumentType: "Temporary Trip Permit",
    permitNumber: "TP 10482",
    effectiveDate: "03-14-2026",
    expirationDate: "03-21-2026",
    carrier: "Aster Freight Demonstration",
    permittedEquipment: "Tractor 12 4581",
    permittedRoute: Object.freeze(["East Border at Route 18", "North Border at Route 7"]),
    declaredWeightPounds: 76000,
    taxableMiles: 184,
    transactions: Object.freeze([]),
    temporaryTripPermitType: "",
  }),
});

export const workspaceSummary = Object.freeze({
  name: "Metadata Knowledge System",
  generatedAt: "January 15, 2026 at 10:30 AM",
  templates: 47,
  instances: 11,
  fields: 22,
  primeTypes: 11,
});

export const recentRecords = Object.freeze([
  { id: permitInstance.id, name: permitInstance.name, type: "Temporary Trip Permit", element: "Document", status: "Incomplete", modified: "Just now" },
  { id: "ins-demo-tractor-12", name: "Tractor 12 4581", type: "Tractor", element: "Equipment", status: "Complete", modified: "18 min ago" },
  { id: "ins-demo-authority", name: "Northland Transport Authority", type: "Government Agency", element: "Entity", status: "Complete", modified: "24 min ago" },
  { id: "ins-demo-loadboard", name: "Example Loadboard", type: "Loadboard Vendor", element: "Entity", status: "Complete", modified: "Yesterday" },
  { id: "ins-demo-carrier", name: "Aster Freight Demonstration", type: "Business Entity", element: "Entity", status: "Complete", modified: "Yesterday" },
  { id: "ins-demo-user", name: "Demonstration User", type: "Administrator", element: "Person", status: "Complete", modified: "Fixture" },
  { id: "ins-demo-date-2026-03-14", name: "03-14-2026", type: "Date", element: "Date", status: "Complete", modified: "Fixture" },
  { id: "ins-demo-date-2026-03-21", name: "03-21-2026", type: "Date", element: "Date", status: "Complete", modified: "Fixture" },
  { id: "ins-demo-website-download", name: "Website Download", type: "Acquisition Channel", element: "Controlled Term", status: "Complete", modified: "Fixture" },
  { id: "ins-demo-east-border-route-18", name: "East Border at Route 18", type: "Border Crossing", element: "Location", status: "Complete", modified: "Fixture" },
  { id: "ins-demo-north-border-route-7", name: "North Border at Route 7", type: "Border Crossing", element: "Location", status: "Complete", modified: "Fixture" },
]);

const clone = (value) => structuredClone(value);

export function createRecordStore(template = permitTemplate, instance = permitInstance) {
  const definitions = new Map(template.fields.map((entry) => [entry.key, entry]));
  const state = {
    name: instance.name,
    notes: instance.notes,
    values: clone(instance.values),
  };

  const requireField = (key) => {
    const definition = definitions.get(key);
    if (!definition) throw new SchemaBoundaryError(`Unknown Field: ${key}`);
    return definition;
  };

  return {
    template,
    instance,
    read() {
      return clone(state);
    },
    updateValue(key, value) {
      const definition = requireField(key);
      if (
        definition.readOnly ||
        definition.role === "System Field" ||
        definition.role === "Subtype Generating Field"
      ) {
        throw new SchemaBoundaryError(`${definition.name} is governed by the Template and cannot be edited from an Instance.`);
      }
      const nextValue = [FIELD_TYPES.LINK_LIST, FIELD_TYPES.TEXT_LIST].includes(definition.type) && Array.isArray(value)
        ? [...new Set(value)]
        : value;
      state.values[key] = clone(nextValue);
      return clone(state.values[key]);
    },
    updateNotes(value) {
      state.notes = String(value ?? "");
      return state.notes;
    },
    setCompletion(completed) {
      const next = Boolean(completed);
      const validation = this.validate();
      if (next && !validation.valid) {
        throw new SchemaBoundaryError(`Completion is blocked by required Fields: ${validation.missing.map((item) => item.name).join(", ")}.`);
      }
      state.values.completedNote = next;
      return next;
    },
    renameField() {
      throw new SchemaBoundaryError("Field identity can only be changed through a planned Template migration.");
    },
    removeField() {
      throw new SchemaBoundaryError("Fields can only be removed through a planned Template operation.");
    },
    reorderFields() {
      throw new SchemaBoundaryError("Field order is inherited from the Template and cannot be changed from an Instance.");
    },
    validate() {
      const requiredFields = template.fields.filter((definition) => definition.required);
      const missing = requiredFields.filter((definition) => {
        const value = state.values[definition.key];
        return value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
      });
      return {
        valid: missing.length === 0,
        required: requiredFields.length,
        populated: requiredFields.length - missing.length,
        missing: missing.map((definition) => ({ key: definition.key, name: definition.name })),
      };
    },
    planFieldAddition(input) {
      const name = String(input?.name ?? "").trim();
      const type = String(input?.type ?? "").trim();
      const description = String(input?.description ?? "").trim();
      if (!name || !type || !description) throw new SchemaBoundaryError("A Field plan requires a name, type, and definition.");
      if (template.fields.some((definition) => definition.name.toLowerCase() === name.toLowerCase())) {
        throw new SchemaBoundaryError(`Field already exists: ${name}`);
      }
      return Object.freeze({
        operation: "Add Field",
        template: template.name,
        field: Object.freeze({ name, type, description }),
        impact: Object.freeze({ templates: 1, instances: 1, bases: 1, completionResets: 1 }),
        authorised: false,
      });
    },
  };
}
