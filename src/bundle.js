/*
 * Generated browser bundle for the MKS desktop prototype.
 * Edit src/model.js, src/navigation.js, src/desktop.js, or src/app.js, then run npm run build:preview.
 */
class SchemaBoundaryError extends Error {
  constructor(message) {
    super(message);
    this.name = "SchemaBoundaryError";
  }
}

const FIELD_TYPES = Object.freeze({
  CHECKBOX: "checkbox",
  DATE: "date",
  DATETIME: "datetime",
  LINK: "link",
  LINK_LIST: "linkList",
  NUMBER: "number",
  TEXT: "text",
  TEXT_LIST: "textList",
});

const field = (key, options) => Object.freeze({ key, ...options });

const permitTemplate = Object.freeze({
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
    field("documentDate", { name: "Document Date", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Document Template", required: true, group: "Provenance", definition: "Links the Date associated with a Document." }),
    field("documentIssuer", { name: "Document Issuer", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Document Template", required: true, group: "Provenance", definition: "Identifies the Entity that formally produced or released a Document as an authoritative record, communication, or instruction." }),
    field("acquisitionMethod", { name: "Acquisition Method", type: FIELD_TYPES.LINK, role: "Ordinary Field", origin: "Document Template", group: "Provenance", definition: "Explicitly connects a Document to the Acquisition Channel Instance through which it entered the system." }),
    field("documentType", { name: "Document Type", type: FIELD_TYPES.LINK, role: "Subtype Generating Field", origin: "Document Template", readOnly: true, group: "Classification", definition: "Defines the type of Document and determines the applicable Document subtype." }),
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

const permitInstance = Object.freeze({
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

const workspaceSummary = Object.freeze({
  name: "Metadata Knowledge System",
  generatedAt: "January 15, 2026 at 10:30 AM",
  templates: 47,
  instances: 10,
  fields: 16,
  primeTypes: 11,
});

const recentRecords = Object.freeze([
  { id: permitInstance.id, name: permitInstance.name, type: "Temporary Trip Permit", element: "Document", status: "Incomplete", modified: "Just now" },
  { id: "ins-demo-tractor-12", name: "Tractor 12 4581", type: "Tractor", element: "Equipment", status: "Complete", modified: "18 min ago" },
  { id: "ins-demo-authority", name: "Northland Transport Authority", type: "Government Agency", element: "Entity", status: "Complete", modified: "24 min ago" },
  { id: "ins-demo-loadboard", name: "Example Loadboard", type: "Loadboard Vendor", element: "Entity", status: "Complete", modified: "Yesterday" },
  { id: "ins-demo-carrier", name: "Aster Freight Demonstration", type: "Business Entity", element: "Entity", status: "Complete", modified: "Yesterday" },
]);

const clone = (value) => structuredClone(value);

function createRecordStore(template = permitTemplate, instance = permitInstance) {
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
      state.values[key] = clone(value);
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
      const missing = template.fields.filter((definition) => {
        if (!definition.required) return false;
        const value = state.values[definition.key];
        return value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
      });
      return {
        valid: missing.length === 0,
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

const OBJECT_KINDS = Object.freeze({
  BASE: "base",
  CONCEPT: "concept",
  FIELD: "field",
  INSTANCE: "instance",
  SOURCE: "source",
  TEMPLATE: "template",
  WORKSPACE: "workspace",
});

const slug = (value) => String(value ?? "")
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

const templateSummary = (name, parent, definition) => Object.freeze({
  kind: OBJECT_KINDS.TEMPLATE,
  id: `tpl-${slug(name.replace(/ Template$/, ""))}`,
  name,
  parent,
  definition,
  status: "definition",
});

const templateCatalogSeed = Object.freeze([
  templateSummary(
    "Base Template",
    "",
    "Defines the universal application-managed identity, ancestry, classification, authorship, versioning, and completion state inherited by every Template and Instance.",
  ),
  templateSummary(
    "Acquisition Channel Template",
    "Controlled Term Template",
    "Represents a Controlled Term identifying the means through which a Document or other information entered the system.",
  ),
  templateSummary(
    "Address Template",
    "Location Template",
    "Represents a specific street or mailing Location situated within a City and State.",
  ),
  templateSummary(
    "Administrator Template",
    "Internal Person Template",
    "Represents an Internal Person whose role involves directing, coordinating, or administering the organization or its operations.",
  ),
  templateSummary(
    "Bill Of Lading Template",
    "Freight Document Template",
    "Represents a Freight Document issued for goods received for transportation, recording the shipment and the parties and terms governing its carriage.",
  ),
  templateSummary(
    "Border Crossing Template",
    "Location Template",
    "Represents a Location at which a route crosses a boundary between jurisdictions.",
  ),
  templateSummary(
    "Document Template",
    "Base Template",
    "Represents a documentary record preserved for reference or evidence, with its date, acquisition method, and documentary type recorded in metadata.",
  ),
  templateSummary(
    "Entity Template",
    "Base Template",
    "Represents an identifiable organization, institution, group, or other non-person actor that participates in relationships recorded by the system.",
  ),
  templateSummary(
    "Business Entity Template",
    "Entity Template",
    "Represents an Entity that participates in commerce or another business relationship and may be contacted through a designated Person.",
  ),
  templateSummary(
    "Carrier Confirmation Template",
    "Freight Document Template",
    "Represents a Freight Document through which a Carrier identifies itself and formally confirms its personnel and Equipment assignment for a Project.",
  ),
  templateSummary(
    "Checking Account Template",
    "Financial Account Template",
    "Represents a Financial Account designed for routine deposits, payments, withdrawals, and transfers using funds available on demand.",
  ),
  templateSummary(
    "City Template",
    "Location Template",
    "Represents a municipality or comparable populated place situated within a State.",
  ),
  templateSummary(
    "Client Template",
    "Business Entity Template",
    "Represents a Business Entity in its role as a purchaser, commissioner, or recipient of goods, services, or work.",
  ),
  templateSummary(
    "Controlled Term Template",
    "Base Template",
    "Represents an approved term whose explicit Definition governs its consistent meaning and use throughout the system.",
  ),
  templateSummary(
    "Date Template",
    "Base Template",
    "Represents a specific calendar date used as a reusable temporal reference.",
  ),
  templateSummary(
    "Driver Template",
    "Internal Person Template",
    "Represents an Internal Person whose role includes operating Vehicles for the organization.",
  ),
  templateSummary(
    "Government Agency Template",
    "Entity Template",
    "Represents an Entity established by a government to administer public responsibilities, regulations, or services within a defined jurisdiction.",
  ),
  templateSummary(
    "Vendor Template",
    "Business Entity Template",
    "Represents a Business Entity in its role as a provider of goods or services.",
  ),
  templateSummary(
    "Information Vendor Template",
    "Vendor Template",
    "Represents a Vendor that supplies access to information, data, software, or related information services.",
  ),
  templateSummary(
    "Loadboard Vendor Template",
    "Information Vendor Template",
    "Represents an Information Vendor that operates a marketplace through which transport opportunities are published, discovered, or arranged.",
  ),
  templateSummary(
    "Equipment Template",
    "Base Template",
    "Represents a tangible operational asset, machine, implement, or other item used to perform work.",
  ),
  templateSummary(
    "Vehicle Template",
    "Equipment Template",
    "Represents mobile Equipment designed for the movement of people, cargo, or other Equipment.",
  ),
  templateSummary(
    "Tractor Template",
    "Vehicle Template",
    "Represents a powered commercial Vehicle designed to pull trailers or serve as the driven unit of a transport operation.",
  ),
  templateSummary(
    "Hypothetical Template",
    "Base Template",
    "Represents a proposed, imagined, or prospective circumstance retained for planning or evaluation rather than as an accomplished fact.",
  ),
  templateSummary(
    "Freight Document Template",
    "Document Template",
    "Represents a Document created or retained to authorise, direct, record, evidence, or settle an operation involving the transportation of freight.",
  ),
  templateSummary(
    "Temporary Trip Permit Template",
    "Freight Document Template",
    "Represents a Freight Document issued by a transportation authority to temporarily identify or credential specified Equipment for a defined jurisdictional trip, route, weight, or validity period.",
  ),
  templateSummary(
    "Hypothetical Load Template",
    "Hypothetical Template",
    "Represents a prospective transport opportunity evaluated before acceptance through its source, route, schedule, compensation, duration, and related parties.",
  ),
  templateSummary(
    "Expense Template",
    "Transaction Template",
    "Represents a Transaction through which monetary value is paid or incurred as a cost.",
  ),
  templateSummary(
    "External Person Template",
    "Person Template",
    "Represents a Person whose recorded relationship to the organization exists outside its internal workforce or management structure.",
  ),
  templateSummary(
    "Factoring Invoice Form Template",
    "Invoice Form Template",
    "Represents an Invoice Form structured to produce receivable Invoices intended for assignment to a Factor for funding and collection.",
  ),
  templateSummary(
    "Factoring Vendor Template",
    "Financial Vendor Template",
    "Represents a Financial Vendor that provides funding or collection services by purchasing or taking assignment of receivables.",
  ),
  templateSummary(
    "Financial Account Template",
    "Base Template",
    "Represents an identifiable financial arrangement through which monetary value is held, received, transferred, disbursed, or borrowed.",
  ),
  templateSummary(
    "Financial Institution Template",
    "Financial Vendor Template",
    "Represents a Financial Vendor that provides or administers accounts and services through which monetary value is held, safeguarded, borrowed, or transferred.",
  ),
  templateSummary(
    "Financial Vendor Template",
    "Vendor Template",
    "Represents a Vendor that supplies banking, funding, payment, insurance, credit, or other financial services.",
  ),
  templateSummary(
    "Form Template",
    "Document Template",
    "Represents a reusable, uncompleted Document structure intended to receive variable information and produce a distinct completed Document.",
  ),
  templateSummary(
    "Freight Transport Project Template",
    "Project Template",
    "Represents a Project whose business operation consists of transporting freight through its ordered sequence of Locations.",
  ),
  templateSummary(
    "Internal Person Template",
    "Person Template",
    "Represents a Person whose relationship to the organization is or was an internal working role.",
  ),
  templateSummary(
    "Invoice Form Template",
    "Form Template",
    "Represents a reusable Form structured to produce distinct completed Invoices containing variable billing information.",
  ),
  templateSummary(
    "Location Template",
    "Base Template",
    "Represents a geographically identifiable place used as a reusable spatial reference.",
  ),
  templateSummary(
    "Payment Instruction Template",
    "Document Template",
    "Represents a Document that provides the information necessary to direct payment to a designated Financial Account.",
  ),
  templateSummary(
    "Payment QR Code Template",
    "Payment Instruction Template",
    "Represents a Payment Instruction that conveys payment details through a machine-readable QR code.",
  ),
  templateSummary(
    "Person Template",
    "Base Template",
    "Represents an individual human being recorded by the system, together with general contact information and classification.",
  ),
  templateSummary(
    "Photograph Template",
    "Document Template",
    "Represents a Document whose principal informational or evidentiary content is a still image captured by a camera.",
  ),
  templateSummary(
    "Project Template",
    "Base Template",
    "Represents a time-bounded business operation performed for one or more Clients across an ordered sequence of Locations, with its Drivers, Driven Tractor, and financial outcome recorded as a whole.",
  ),
  templateSummary(
    "State Template",
    "Location Template",
    "Represents a first-level political or administrative division used to situate Cities and Addresses.",
  ),
  templateSummary(
    "Transaction Template",
    "Base Template",
    "Represents a dated financial event through which a monetary amount is received, spent, transferred, or otherwise accounted for.",
  ),
  templateSummary(
    "Verification Photograph Template",
    "Photograph Template",
    "Represents a Photograph created or retained to demonstrate the identity, presence, possession, condition, or association of depicted People, Entities, or Equipment.",
  ),
]);

const concept = (id, name, category, definition) => Object.freeze({
  kind: OBJECT_KINDS.CONCEPT,
  id,
  name,
  category,
  definition,
});

const schemaConcepts = Object.freeze([
  concept("field-type-link", "Link", "Field Type", "A Field Type used when a Field stores a single internal link to another Instance."),
  concept("field-type-date", "Date", "Field Type", "A Field Type used when a Field stores a calendar date only."),
  concept("field-type-datetime", "Date & Time", "Field Type", "A Field Type used when a Field stores both a calendar date and a time."),
  concept("field-type-number", "Number", "Field Type", "A Field Type used when a Field stores a numeric value."),
  concept("field-type-text", "Text", "Field Type", "A Field Type used when a Field stores ordinary text."),
  concept("field-type-checkbox", "Checkbox", "Field Type", "A Field Type used when a Field stores a boolean value of true or false."),
  concept("field-type-text-list", "List of Text", "Field Type", "A Field Type used when a Field stores multiple text values."),
  concept("field-type-link-list", "List of Links", "Field Type", "A Field Type used when a Field stores multiple internal links to other Instances."),
  concept("field-role-system", "System Field", "Field Role", "A Field Role used for Fields that govern the structure and operation of the system itself."),
  concept("field-role-ordinary", "Ordinary Field", "Field Role", "A Field Role used for Fields that describe the content of an Instance without controlling Template branching."),
  concept("field-role-subtype", "Subtype Generating Field", "Field Role", "A Field Role used for the terminal Field on a Template. It defines future child Template branches and is the only Field Role that stores a Base reference."),
]);

const typeConceptIds = Object.freeze({
  checkbox: "field-type-checkbox",
  date: "field-type-date",
  datetime: "field-type-datetime",
  link: "field-type-link",
  linkList: "field-type-link-list",
  number: "field-type-number",
  text: "field-type-text",
  textList: "field-type-text-list",
});

const roleConceptIds = Object.freeze({
  "System Field": "field-role-system",
  "Ordinary Field": "field-role-ordinary",
  "Subtype Generating Field": "field-role-subtype",
});

const displayValue = (value) => {
  if (value && typeof value === "object" && !Array.isArray(value)) return String(value.name ?? "");
  return String(value ?? "");
};

const alphaReferenceTargets = Object.freeze({
  acquisitionMethod: { templateName: "Acquisition Channel Template", element: "Controlled Term" },
  documentDate: { templateName: "Date Template", element: "Date" },
  effectiveDate: { templateName: "Date Template", element: "Date" },
  expirationDate: { templateName: "Date Template", element: "Date" },
  permittedRoute: { templateName: "Border Crossing Template", element: "Location" },
  project: { templateName: "Project Template", element: "Project" },
  transactions: { templateName: "Transaction Template", element: "Transaction" },
});

function fieldTypeConceptId(fieldType) {
  return typeConceptIds[fieldType] ?? "";
}

function fieldRoleConceptId(fieldRole) {
  return roleConceptIds[fieldRole] ?? "";
}

function referenceKindForField(definition) {
  if (["template", "parentTemplate"].includes(definition.key)) return OBJECT_KINDS.TEMPLATE;
  if (definition.key === "element" || definition.role === "Subtype Generating Field") return OBJECT_KINDS.BASE;
  return OBJECT_KINDS.INSTANCE;
}

function isSystemField(definition) {
  return definition?.role === "System Field";
}

function templateLineage(catalog, templateIdentifier) {
  const start = findCatalogObject(catalog, OBJECT_KINDS.TEMPLATE, templateIdentifier);
  if (!start) return [];
  const lineage = [];
  const visited = new Set();
  let current = start;
  while (current && !visited.has(current.id)) {
    lineage.unshift(current);
    visited.add(current.id);
    current = current.parent
      ? findCatalogObject(catalog, OBJECT_KINDS.TEMPLATE, current.parent)
      : null;
  }
  return lineage;
}

function templatesInBranch(catalog, templateIdentifier) {
  const root = findCatalogObject(catalog, OBJECT_KINDS.TEMPLATE, templateIdentifier);
  if (!root) return [];
  return catalog.templates.filter((candidate) =>
    templateLineage(catalog, candidate.id).some((ancestor) => ancestor.id === root.id));
}

function primeBaseForTemplate(catalog, templateIdentifier) {
  const lineage = templateLineage(catalog, templateIdentifier);
  const primeTemplate = lineage.find((entry) => entry.parent === "Base Template");
  if (!primeTemplate) return null;
  return findCatalogObject(catalog, OBJECT_KINDS.BASE, primeTemplate.name.replace(/ Template$/, ""));
}

function baseScope(catalog, baseIdentifier) {
  const base = findCatalogObject(catalog, OBJECT_KINDS.BASE, baseIdentifier);
  if (!base) return null;
  const template = findCatalogObject(catalog, OBJECT_KINDS.TEMPLATE, base.templateName);
  const templates = template ? templatesInBranch(catalog, template.id) : [];
  const templateNames = new Set(templates.map((entry) => entry.name));
  const instances = catalog.instances.filter((entry) => templateNames.has(entry.templateName));
  const hasLoadedContract = instances.some((entry) => entry.status === "loaded");
  const fields = hasLoadedContract
    ? catalog.fields
    : catalog.fields.filter((entry) => templateNames.has(entry.origin));
  return { base, template, templates, instances, fields };
}

function createNavigationCatalog(template, instance, knownInstances = []) {
  const templates = new Map(templateCatalogSeed.map((entry) => [entry.name.toLowerCase(), { ...entry }]));
  templates.set(template.name.toLowerCase(), {
    ...templates.get(template.name.toLowerCase()),
    kind: OBJECT_KINDS.TEMPLATE,
    id: template.id,
    name: template.name,
    parent: template.parent,
    definition: template.definition,
    status: "loaded",
  });

  for (const definition of template.fields) {
    if (!templates.has(definition.origin.toLowerCase())) {
      templates.set(definition.origin.toLowerCase(), templateSummary(definition.origin, "", "Definition is not included in the Alpha catalog."));
    }
  }

  const internalFields = template.fields.filter(isSystemField).map((definition, position) => ({
    ...definition,
    kind: OBJECT_KINDS.FIELD,
    id: definition.key,
    position: position + 1,
    name: definition.name,
  }));
  const fields = template.fields.filter((definition) => !isSystemField(definition)).map((definition, position) => ({
    ...definition,
    kind: OBJECT_KINDS.FIELD,
    id: definition.key,
    position: position + 1,
    storagePosition: template.fields.indexOf(definition) + 1,
    name: definition.name,
  }));

  const instances = new Map();
  instances.set(instance.name.toLowerCase(), {
    kind: OBJECT_KINDS.INSTANCE,
    id: instance.id,
    name: instance.name,
    templateId: instance.templateId,
    templateName: template.name,
    element: instance.values.element ?? template.element ?? "",
    completion: instance.values.completedNote ? "Complete" : "Incomplete",
    status: "loaded",
    referencedBy: [],
  });

  for (const known of knownInstances) {
    if (!known?.name || known.id === instance.id || known.name.toLowerCase() === instance.name.toLowerCase()) continue;
    const templateName = known.templateName ?? `${known.type} Template`;
    if (templateName && !templates.has(templateName.toLowerCase())) {
      templates.set(templateName.toLowerCase(), templateSummary(templateName, "", "Definition is not included in the Alpha catalog."));
    }
    instances.set(known.name.toLowerCase(), {
      kind: OBJECT_KINDS.INSTANCE,
      id: known.id,
      name: known.name,
      templateId: templates.get(templateName.toLowerCase())?.id ?? "",
      templateName,
      element: known.element ?? "",
      completion: known.status ?? "Unknown",
      modified: known.modified ?? "",
      status: "summary",
      referencedBy: [],
    });
  }

  const bases = new Map();
  for (const entry of templates.values()) {
    if (entry.name === "Base Template") continue;
    const name = entry.name.replace(/ Template$/, "");
    bases.set(name.toLowerCase(), {
      kind: OBJECT_KINDS.BASE,
      id: `base-${slug(name)}`,
      name,
      templateName: entry.name,
      status: entry.status,
    });
  }

  for (const known of knownInstances) {
    if (!known?.element || bases.has(known.element.toLowerCase())) continue;
    bases.set(known.element.toLowerCase(), {
      kind: OBJECT_KINDS.BASE,
      id: `base-${slug(known.element)}`,
      name: known.element,
      templateName: `${known.element} Template`,
      status: "summary",
    });
  }

  const registerInstanceReference = (name, definition) => {
    if (!name) return;
    const key = name.toLowerCase();
    const existing = instances.get(key);
    if (existing) {
      if (!existing.referencedBy.some((item) => item.key === definition.key)) existing.referencedBy.push({ key: definition.key, name: definition.name });
      return;
    }
    const target = alphaReferenceTargets[definition.key];
    const targetTemplate = target ? templates.get(target.templateName.toLowerCase()) : null;
    instances.set(key, {
      kind: OBJECT_KINDS.INSTANCE,
      id: `referenced-${slug(name)}`,
      name,
      templateId: targetTemplate?.id ?? "",
      templateName: target?.templateName ?? "Referenced Instance",
      element: target?.element ?? "",
      status: "referenced",
      referencedBy: [{ key: definition.key, name: definition.name }],
    });
  };

  for (const definition of fields) {
    if (!["link", "linkList"].includes(definition.type)) continue;
    const values = Array.isArray(instance.values[definition.key]) ? instance.values[definition.key] : [instance.values[definition.key]];
    const kind = referenceKindForField(definition);
    for (const raw of values) {
      const name = displayValue(raw);
      if (!name) continue;
      if (kind === OBJECT_KINDS.INSTANCE) registerInstanceReference(name, definition);
      if (kind === OBJECT_KINDS.BASE && !bases.has(name.toLowerCase())) {
        bases.set(name.toLowerCase(), { kind, id: `base-${slug(name)}`, name, templateName: `${name} Template`, status: "referenced" });
      }
    }
  }

  const source = {
    kind: OBJECT_KINDS.SOURCE,
    id: `source-${instance.id}`,
    name: instance.source.name,
    ownerInstanceId: instance.id,
    ownerInstanceName: instance.name,
    sourceKind: instance.source.kind,
    size: instance.source.size,
  };

  return {
    templates: [...templates.values()],
    fields,
    internalFields,
    instances: [...instances.values()],
    bases: [...bases.values()],
    sources: [source],
    concepts: schemaConcepts.filter((entry) => entry.id !== "field-role-system"),
  };
}

function findCatalogObject(catalog, kind, identifier) {
  const collection = catalog[`${kind}s`] ?? [];
  const sought = decodeURIComponent(String(identifier ?? "")).toLowerCase();
  return collection.find((entry) => entry.id.toLowerCase() === sought || entry.name.toLowerCase() === sought) ?? null;
}

function resolveFieldValueReference(catalog, definition, value) {
  const name = displayValue(value);
  if (!name) return null;
  const kind = referenceKindForField(definition);
  const target = findCatalogObject(catalog, kind, name);
  return target ?? { kind, id: `${kind}-${slug(name)}`, name, status: "unresolved" };
}

function routeHash(kind, id) {
  if (kind === OBJECT_KINDS.WORKSPACE) return `#/${encodeURIComponent(id)}`;
  return `#/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`;
}

function parseRouteHash(hash) {
  const parts = String(hash ?? "").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length >= 2 && Object.values(OBJECT_KINDS).includes(parts[0])) return { kind: parts[0], id: parts.slice(1).join("/") };
  return { kind: OBJECT_KINDS.WORKSPACE, id: parts[0] || "instances" };
}

const tauriInvoke = () => window.__TAURI__?.core?.invoke;

function isDesktopRuntime() {
  return typeof tauriInvoke() === "function";
}

async function invoke(command, payload = {}) {
  const invokeCommand = tauriInvoke();
  if (!invokeCommand) return null;
  return invokeCommand(command, payload);
}

function loadDesktopWorkspace() {
  return invoke("bootstrap_workspace");
}

function persistInstanceValue(instanceId, fieldKey, value) {
  return invoke("update_instance_value", { instanceId, fieldKey, value });
}

function persistInstanceNotes(instanceId, notes) {
  return invoke("update_instance_notes", { instanceId, notes });
}

function persistCompletion(instanceId, completed) {
  return invoke("set_instance_completion", { instanceId, completed });
}

function requestIntegrityAudit() {
  return invoke("run_integrity_audit");
}

const iconPaths = {
  alert: '<path d="M16 3 2.8 26h26.4L16 3Z"/><path d="M16 11v7"/><path d="M16 22h.01"/>',
  arrowLeft: '<path d="m20 7-9 9 9 9"/>',
  arrowRight: '<path d="m12 7 9 9-9 9"/>',
  bell: '<path d="M18 25H6l2-3v-7a4 4 0 0 1 8 0v7l2 3Z" transform="translate(4 -2)"/><path d="M14 26a2 2 0 0 0 4 0"/>',
  check: '<path d="m6 16 6 6L26 8"/>',
  chevron: '<path d="m12 8 8 8-8 8"/>',
  database: '<ellipse cx="16" cy="7" rx="10" ry="4"/><path d="M6 7v9c0 2.2 4.5 4 10 4s10-1.8 10-4V7"/><path d="M6 16v9c0 2.2 4.5 4 10 4s10-1.8 10-4v-9"/>',
  edit: '<path d="m5 23-1 5 5-1L25 11l-4-4L5 23Z"/><path d="m18 10 4 4"/>',
  external: '<path d="M18 5h9v9"/><path d="m27 5-13 13"/><path d="M24 18v8H6V8h8"/>',
  fields: '<path d="M9 7h18M9 16h18M9 25h18"/><path d="M4.5 7h.01M4.5 16h.01M4.5 25h.01"/>',
  file: '<path d="M8 3h11l6 6v20H8V3Z"/><path d="M19 3v7h6"/><path d="M12 17h9M12 22h9"/>',
  filter: '<path d="M4 6h24L19 16v9l-6 3V16L4 6Z"/>',
  folder: '<path d="M3 8h10l3 3h13v15H3V8Z"/>',
  home: '<path d="m4 15 12-10 12 10"/><path d="M7 13v15h18V13M13 28v-9h6v9"/>',
  link: '<path d="M13 19 9 23a5 5 0 0 1-7-7l5-5a5 5 0 0 1 7 0" transform="translate(6 -1)"/><path d="m13 13 6 6"/><path d="m19 13 4-4a5 5 0 0 1 7 7l-5 5a5 5 0 0 1-7 0" transform="translate(-6 -1)"/>',
  lock: '<rect x="7" y="14" width="18" height="14" rx="3"/><path d="M11 14V9a5 5 0 0 1 10 0v5"/><path d="M16 20v3"/>',
  more: '<path d="M7 16h.01M16 16h.01M25 16h.01"/>',
  plus: '<path d="M16 6v20M6 16h20"/>',
  refresh: '<path d="M26 10V4l-3 3a12 12 0 1 0 3.7 12"/>',
  search: '<circle cx="14" cy="14" r="9"/><path d="m21 21 7 7"/>',
  shield: '<path d="M16 3 27 7v8c0 7-4.6 11.4-11 14-6.4-2.6-11-7-11-14V7l11-4Z"/><path d="m10 16 4 4 8-9"/>',
  sun: '<circle cx="16" cy="16" r="5"/><path d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M26 6l-3 3M9 23l-3 3"/>',
  template: '<rect x="4" y="5" width="10" height="10" rx="2"/><rect x="18" y="5" width="10" height="10" rx="2"/><rect x="4" y="19" width="10" height="10" rx="2"/><path d="M18 24h10M23 19v10"/>',
  timeline: '<path d="M8 4v24M8 9h11M8 22h15"/><circle cx="8" cy="9" r="2"/><circle cx="8" cy="22" r="2"/>',
  x: '<path d="m8 8 16 16M24 8 8 24"/>',
};

const icon = (name, label = "") => `<span class="icon"${label ? ` aria-label="${label}"` : ""}><svg viewBox="0 0 32 32" aria-hidden="true">${iconPaths[name] || iconPaths.more}</svg></span>`;
const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);

const contentPanel = document.querySelector("#content-panel");
const contextPanel = document.querySelector("#context-panel");
const modalLayer = document.querySelector("#modal-layer");
const toastStack = document.querySelector("#toast-stack");
let store = createRecordStore();
let activeTemplate = store.template;
let activeWorkspaceSummary = workspaceSummary;
let navigationCatalog = createNavigationCatalog(activeTemplate, store.instance, recentRecords);
let desktopSession = {
  active: false,
  databasePath: "",
  persistent: false,
};

let currentRoute = parseRouteHash(window.location.hash);
let currentView = currentRoute.kind === OBJECT_KINDS.WORKSPACE ? currentRoute.id : "instances";
let auditRunning = false;

function catalogStats() {
  return {
    bases: navigationCatalog.bases.length,
    fields: navigationCatalog.fields.length,
    instances: navigationCatalog.instances.length,
    internalProperties: navigationCatalog.internalFields.length,
    loadedInstances: navigationCatalog.instances.filter((entry) => entry.status === "loaded").length,
    loadedTemplates: navigationCatalog.templates.filter((entry) => entry.status === "loaded").length,
    primeTypes: navigationCatalog.templates.filter((entry) => entry.parent === "Base Template").length,
    templates: navigationCatalog.templates.length,
  };
}

function applyDesktopBootstrap(bootstrap) {
  if (!bootstrap) return;
  store = createRecordStore(bootstrap.template, bootstrap.instance);
  activeTemplate = bootstrap.template;
  activeWorkspaceSummary = bootstrap.summary;
  navigationCatalog = createNavigationCatalog(activeTemplate, store.instance, recentRecords);
  desktopSession = {
    active: true,
    databasePath: bootstrap.databasePath,
    persistent: bootstrap.persistent,
  };
}

function databaseFilename() {
  if (!desktopSession.databasePath) return "Browser demonstration state";
  return desktopSession.databasePath.split(/[\\/]/).pop();
}

function hydrateStaticIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((node) => {
    node.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${iconPaths[node.dataset.icon] || iconPaths.more}</svg>`;
  });
}

function updateNavigationSelection() {
  const owningWorkspace = {
    [OBJECT_KINDS.BASE]: "templates",
    [OBJECT_KINDS.CONCEPT]: "fields",
    [OBJECT_KINDS.FIELD]: "fields",
    [OBJECT_KINDS.INSTANCE]: "instances",
    [OBJECT_KINDS.SOURCE]: "sources",
    [OBJECT_KINDS.TEMPLATE]: "templates",
  }[currentRoute.kind] ?? currentView;
  document.querySelectorAll(".nav-item").forEach((button) => button.classList.toggle("active", button.dataset.view === owningWorkspace));
  document.querySelectorAll(".prime-item[data-object-id]").forEach((item) => {
    item.classList.toggle("active", currentRoute.kind === OBJECT_KINDS.BASE && item.dataset.objectId === currentRoute.id);
  });
  document.querySelector("#navigate-back")?.toggleAttribute("disabled", window.history.length <= 1);
}

function refreshNavigationCatalog() {
  const state = store.read();
  navigationCatalog = createNavigationCatalog(activeTemplate, {
    ...store.instance,
    notes: state.notes,
    values: state.values,
  }, recentRecords);
  updateRuntimeChrome();
}

function navigateTo(kind, id, { replace = false } = {}) {
  currentRoute = { kind, id };
  if (kind === OBJECT_KINDS.WORKSPACE) currentView = id;
  const nextHash = routeHash(kind, id);
  if (window.location.hash !== nextHash) {
    window.history[replace ? "replaceState" : "pushState"]({ kind, id }, "", nextHash);
  }
  updateNavigationSelection();
  render();
}

function setView(view) {
  navigateTo(OBJECT_KINDS.WORKSPACE, view);
}

function objectLink(target, label = target?.name, className = "object-link", iconName = "") {
  if (!target?.kind || !target?.id) return escapeHtml(label ?? "");
  return `<a class="${escapeHtml(className)}" href="${escapeHtml(routeHash(target.kind, target.id))}" data-object-kind="${escapeHtml(target.kind)}" data-object-id="${escapeHtml(target.id)}">${iconName ? icon(iconName) : ""}<span>${escapeHtml(label ?? target.name)}</span></a>`;
}

function pageHeader({ breadcrumb, title, badges = "", actions = "" }) {
  return `
    <div class="breadcrumb">${breadcrumb}</div>
    <div class="page-header">
      <div class="page-title-wrap">
        <h1>${escapeHtml(title)}</h1>
        ${badges ? `<div class="title-meta">${badges}</div>` : ""}
      </div>
      ${actions ? `<div class="header-actions">${actions}</div>` : ""}
    </div>`;
}

function valueIsBlank(value) {
  return value === "" || value === null || value === undefined || (Array.isArray(value) && value.length === 0);
}

function renderLink(value, definition) {
  const target = resolveFieldValueReference(navigationCatalog, definition, value);
  return objectLink(target, target?.name ?? value?.name ?? value, "link-chip", "link");
}

function renderFieldValue(definition, value) {
  if (valueIsBlank(value)) {
    return `<span class="add-value${definition.required ? " required" : ""}">${icon("plus")} ${definition.required ? "Required value missing" : "Add value"}</span>`;
  }
  if (definition.type === FIELD_TYPES.LINK) return renderLink(value, definition);
  if (definition.type === FIELD_TYPES.LINK_LIST) return `<span class="link-list">${value.map((entry) => renderLink(entry, definition)).join("")}</span>`;
  if (definition.type === FIELD_TYPES.CHECKBOX) return `<span class="badge ${value ? "success" : "incomplete"}">${icon(value ? "check" : "x")} ${value ? "Complete" : "Incomplete"}</span>`;
  if (definition.type === FIELD_TYPES.NUMBER) return `<span class="numeric">${Number(value).toLocaleString("en-US")}</span>`;
  return escapeHtml(value);
}

function renderFieldRow(definition, value) {
  const readonly =
    definition.readOnly ||
    definition.role === "System Field" ||
    definition.role === "Subtype Generating Field";
  const navigableValue = !valueIsBlank(value) && [FIELD_TYPES.LINK, FIELD_TYPES.LINK_LIST].includes(definition.type);
  return `
    <div class="field-row${readonly ? " readonly" : ""}" data-field-row="${escapeHtml(definition.key)}">
      <div class="field-label" title="Field identity is governed by ${escapeHtml(definition.origin)}">
        ${objectLink({ kind: OBJECT_KINDS.FIELD, id: definition.key, name: definition.name }, definition.name, "field-name-link")}
        ${definition.required ? '<span class="required-star" title="Required">●</span>' : ""}
        <span class="field-lock">${icon("lock", "Locked Field name")}</span>
      </div>
      <div class="field-value${valueIsBlank(value) ? " muted-value" : ""}">
        ${readonly || navigableValue
          ? renderFieldValue(definition, value)
          : `<button class="value-button" type="button" data-edit-field="${escapeHtml(definition.key)}">${renderFieldValue(definition, value)}</button>`}
      </div>
      ${readonly ? "" : `<button class="field-action" type="button" data-edit-field="${escapeHtml(definition.key)}" aria-label="Edit ${escapeHtml(definition.name)}">${icon("edit")}</button>`}
    </div>`;
}

function renderRecord() {
  const state = store.read();
  const validation = store.validate();
  const groupOrder = ["Provenance", "Classification", "Relationships", "Permit"];
  const groupDescriptions = {
    Provenance: "Source and origin",
    Classification: "Governed subtype",
    Relationships: "Linked records",
    Permit: "Credential-specific facts",
  };
  const groups = new Map(groupOrder.map((name) => [name, []]));
  navigationCatalog.fields.forEach((definition) => groups.get(definition.group)?.push(definition));

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="instances">Instances</button><span>/</span>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, "Document"), "Document", "breadcrumb-link")}<span>/</span>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, "Temporary Trip Permit"), "Temporary Trip Permit", "breadcrumb-link")}`,
      title: state.name,
      badges: `${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, "Temporary Trip Permit"), "Temporary Trip Permit", "badge accent object-badge")}<span class="badge ${state.values.completedNote ? "complete" : "incomplete"}">${state.values.completedNote ? "Complete" : "Incomplete"}</span>${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, `Template v${activeTemplate.version}`, "badge object-badge")}${desktopSession.persistent ? '<span class="badge success">Saved locally</span>' : '<span class="badge warning">Browser demonstration</span>'}`,
      actions: `<button class="button" id="open-source" type="button">${icon("file")} Open source</button><button class="button primary" id="complete-record" type="button">${icon(state.values.completedNote ? "refresh" : "check")} ${state.values.completedNote ? "Reopen record" : "Complete record"}</button><button class="button subtle" type="button" aria-label="More actions">${icon("more")}</button>`,
    })}
    <div class="governance-banner">
      <span class="icon-wrap">${icon("lock")}</span>
      <div><strong>Content governed by ${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "inline-object-link")}</strong><p>Field identity and order are locked. Application state is managed separately, leaving this page focused on the facts the Instance represents.</p></div>
      <button class="button" id="view-template" type="button">${icon("template")} View Template</button>
    </div>
    ${groupOrder.map((group) => `
      <section class="section-card">
        <div class="section-heading"><h2>${escapeHtml(group)}</h2><span class="section-hint">${escapeHtml(groupDescriptions[group])}</span></div>
        ${groups.get(group).map((definition) => renderFieldRow(definition, state.values[definition.key])).join("")}
      </section>`).join("")}
    <section class="section-card notes-card">
      <div class="section-heading"><h2>Notes</h2><span class="section-hint">Explanation and commentary</span></div>
      <textarea class="notes-editor" id="notes-editor" spellcheck="true" placeholder="Add interpretation or context that does not belong in a reusable Field.">${escapeHtml(state.notes)}</textarea>
    </section>`;

  contextPanel.innerHTML = renderRecordContext(validation);
  bindRecordEvents();
}

function renderRecordContext(validation) {
  return `
    <section class="context-block">
      <h3>${icon("shield")} Record integrity</h3>
      <div class="context-card">
        <div class="integrity-summary">
          <div class="integrity-score">
            <div class="score-ring"><span>82%</span></div>
            <div class="integrity-copy"><strong>${validation.missing.length} completion blockers</strong><span>The schema is valid. Required relationships remain unresolved.</span></div>
          </div>
          <ul class="issue-list">${validation.missing.map((item) => `<li><span class="issue-dot"></span><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: item.key, name: item.name }, item.name, "quiet-object-link")} requires a linked Instance.</span></li>`).join("")}</ul>
        </div>
        <div class="context-card-footer"><button class="button" id="review-blockers" type="button">Review completion blockers</button></div>
      </div>
    </section>
    <section class="context-block">
      <h3>${icon("database")} Workspace storage</h3>
      <div class="context-card integrity-summary">
        <div class="storage-status"><span class="health-pulse"></span><div><strong>${desktopSession.persistent ? "Persistent local database" : "Temporary browser session"}</strong><span>${escapeHtml(databaseFilename())}</span></div></div>
        <p class="storage-copy">${desktopSession.persistent ? "Content value edits, Notes, completion decisions, and audit entries survive application restarts." : "Install the Windows alpha to exercise governed persistence."}</p>
      </div>
    </section>
    <section class="context-block">
      <h3>${icon("file")} Source evidence</h3>
      <div class="context-card source-preview">
        <div class="source-icon">PDF</div>
        <div class="source-copy"><strong>${objectLink(navigationCatalog.sources[0], store.instance.source.name, "inline-object-link")}</strong><span>${escapeHtml(store.instance.source.kind)} · ${escapeHtml(store.instance.source.size)}</span></div>
        <button class="icon-button" id="source-external" type="button" aria-label="Open source">${icon("external")}</button>
      </div>
    </section>
    <section class="context-block">
      <h3>${icon("link")} Related records</h3>
      <div class="context-card"><ul class="relation-list">
        <li><span class="relation-avatar">NT</span><span class="relation-copy"><strong>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, "Northland Transport Authority"), "Northland Transport Authority", "inline-object-link")}</strong><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: "documentIssuer", name: "Document Issuer" }, "Document Issuer", "quiet-object-link")}</span></span></li>
        <li><span class="relation-avatar">12</span><span class="relation-copy"><strong>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, "Tractor 12 4581"), "Tractor 12 4581", "inline-object-link")}</strong><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: "permittedEquipment", name: "Permitted Equipment" }, "Permitted Equipment", "quiet-object-link")}</span></span></li>
        <li><span class="relation-avatar">AF</span><span class="relation-copy"><strong>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, "Aster Freight Demonstration"), "Aster Freight Demonstration", "inline-object-link")}</strong><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: "carrier", name: "Carrier" }, "Carrier", "quiet-object-link")}</span></span></li>
      </ul></div>
    </section>
    <section class="context-block">
      <h3>${icon("timeline")} Activity</h3>
      <ul class="activity-list">
        <li><span class="activity-mark"></span><span class="activity-copy"><strong>Prototype values prepared</strong><time>Just now</time></span></li>
        <li><span class="activity-mark"></span><span class="activity-copy">Instance created from ${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "inline-object-link")}<time>Today, 9:41 PM</time></span></li>
        <li><span class="activity-mark"></span><span class="activity-copy">Source PDF containerised<time>Today, 9:41 PM</time></span></li>
      </ul>
    </section>`;
}

function renderDetailRows(rows) {
  return `<dl class="detail-properties">${rows.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
}

function renderFieldContract(fields) {
  return `<table class="template-fields"><thead><tr><th>Position</th><th>Field</th><th>Type</th><th>Role</th><th>Introduced by</th></tr></thead><tbody>
    ${fields.map((definition, index) => {
      const fieldTarget = { kind: OBJECT_KINDS.FIELD, id: definition.key, name: definition.name };
      const typeTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldTypeConceptId(definition.type));
      const roleTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldRoleConceptId(definition.role));
      const originTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, definition.origin);
      return `<tr><td>${index + 1}</td><td class="record-name">${objectLink(fieldTarget, definition.name, "table-object-link", "fields")}</td><td>${objectLink(typeTarget, typeTarget?.name ?? definition.type, "table-object-link")}</td><td>${objectLink(roleTarget, definition.role, "role-pill object-role-link")}</td><td>${objectLink(originTarget, definition.origin, "table-object-link")}</td></tr>`;
    }).join("")}
  </tbody></table>`;
}

function renderFieldDetail(fieldKey) {
  const definition = findCatalogObject(navigationCatalog, OBJECT_KINDS.FIELD, fieldKey);
  if (!definition) return renderMissingObject("Field", fieldKey);
  const state = store.read();
  const value = state.values[definition.key];
  const populated = !valueIsBlank(value);
  const origin = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, definition.origin);
  const usedTemplate = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, activeTemplate.id);
  const fieldType = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldTypeConceptId(definition.type));
  const fieldRole = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldRoleConceptId(definition.role));

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="fields">Field Registry</button><span>/</span><span>${escapeHtml(definition.name)}</span>`,
      title: definition.name,
      badges: `${objectLink(fieldType, fieldType?.name, "badge object-badge")}${objectLink(fieldRole, fieldRole?.name, "badge accent object-badge")}<span class="badge">Position ${definition.position}</span>`,
      actions: `<button class="button" data-object-kind="${OBJECT_KINDS.TEMPLATE}" data-object-id="${escapeHtml(activeTemplate.id)}">${icon("template")} View Template usage</button>`,
    })}
    <section class="definition-hero">
      <span class="definition-icon">${icon("fields")}</span>
      <div><span class="eyebrow">Canonical Field definition</span><p>${escapeHtml(definition.definition || "No definition has been supplied.")}</p></div>
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>Registry properties</h2><span class="section-hint">Stable schema identity</span></div>
      ${renderDetailRows([
        ["Field Type", objectLink(fieldType, fieldType?.name ?? definition.type, "inline-object-link")],
        ["Field Role", objectLink(fieldRole, fieldRole?.name ?? definition.role, "inline-object-link")],
        ["Introduced By", objectLink(origin, definition.origin, "inline-object-link")],
        ["Required here", definition.required ? '<span class="badge warning">Required</span>' : '<span class="badge">Optional</span>'],
        ["Instance editing", definition.readOnly || definition.role !== "Ordinary Field" ? '<span class="badge incomplete">Governed</span>' : '<span class="badge success">Value editable</span>'],
      ])}
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>Template usage</h2><span class="section-hint">Templates currently loaded in this Alpha</span></div>
      <div class="usage-row"><div>${objectLink(usedTemplate, activeTemplate.name, "usage-object-link", "template")}<span>Content position ${definition.position} of ${navigationCatalog.fields.length}</span></div><span class="badge ${populated ? "success" : "warning"}">${populated ? "Populated" : "Blank"}</span></div>
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>Instance usage</h2><span class="section-hint">Current workspace</span></div>
      <div class="usage-row"><div>${objectLink({ kind: OBJECT_KINDS.INSTANCE, id: store.instance.id, name: store.instance.name }, store.instance.name, "usage-object-link", "database")}<span>${populated ? "Stores a value for this Field" : "Field is present but blank"}</span></div>${populated ? renderFieldValue(definition, value) : '<span class="add-value">Blank</span>'}</div>
    </section>`;

  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("shield")} Authority</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">The Field Registry governs this name, type, role, introducer, and definition. Instance pages may alter permitted values only.</p></div></section>
    <section class="context-block"><h3>${icon("link")} Navigate</h3><div class="context-card"><ul class="relation-list">
      <li><span class="relation-avatar">T</span><span class="relation-copy"><strong>${objectLink(origin, definition.origin, "inline-object-link")}</strong><span>Introducing Template</span></span></li>
      <li><span class="relation-avatar">U</span><span class="relation-copy"><strong>${objectLink(usedTemplate, activeTemplate.name, "inline-object-link")}</strong><span>Uses this Field</span></span></li>
    </ul></div></section>`;
  bindViewLinks();
}

function renderTemplateDetail(templateId) {
  const template = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, templateId);
  if (!template) return renderMissingObject("Template", templateId);
  const loaded = template.id === activeTemplate.id;
  const parent = template.parent ? findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, template.parent) : null;
  const baseName = template.name === "Base Template" ? "" : template.name.replace(/ Template$/, "");
  const associatedBase = baseName ? findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, baseName) : null;
  const children = navigationCatalog.templates.filter((candidate) => candidate.parent === template.name);
  const introducedFields = navigationCatalog.fields.filter((definition) => definition.origin === template.name);
  const contentFields = loaded ? navigationCatalog.fields : introducedFields;
  const directInstances = navigationCatalog.instances.filter((candidate) => candidate.templateName === template.name);
  const lineage = templateLineage(navigationCatalog, template.id);

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="templates">Templates</button><span>/</span><span>${escapeHtml(template.name)}</span>`,
      title: template.name,
      badges: `<span class="badge accent">Template</span><span class="badge ${loaded ? "success" : ""}">${loaded ? `Loaded contract · v${activeTemplate.version}` : "Definition catalog"}</span>`,
      actions: loaded ? `<button class="button" id="edit-definition" type="button">${icon("edit")} Edit definition</button><button class="button primary" id="plan-field" type="button">${icon("plus")} Plan Field addition</button>` : "",
    })}
    <section class="definition-hero">
      <span class="definition-icon">${icon("template")}</span>
      <div><span class="eyebrow">Template definition</span><p>${escapeHtml(template.definition)}</p></div>
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>Template relationships</h2><span class="section-hint">Classification structure</span></div>
      ${renderDetailRows([
        ["Parent Template", parent ? objectLink(parent, parent.name, "inline-object-link") : "None"],
        ["Associated Base", associatedBase ? objectLink(associatedBase, associatedBase.name, "inline-object-link") : "None"],
        ["Inheritance Path", lineage.map((entry) => objectLink(entry, entry.name, "inline-object-link")).join('<span class="path-separator">›</span>')],
        ["Child Templates", children.length ? children.map((child) => objectLink(child, child.name, "inline-object-link")).join('<span class="link-separator">, </span>') : "None loaded"],
        ["Direct Instances", directInstances.length ? directInstances.map((instance) => objectLink(instance, instance.name, "inline-object-link")).join('<span class="link-separator">, </span>') : "None catalogued"],
        ["Application state", loaded ? `Version ${activeTemplate.version} · stable internal identifier ${escapeHtml(activeTemplate.id)}` : "Definition catalogued; exact contract awaits import"],
      ])}
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>${loaded ? "Exact ordered content contract" : "Known content Fields introduced here"}</h2><span class="section-hint">${contentFields.length} Fields</span></div>
      ${contentFields.length ? renderFieldContract(contentFields) : '<div class="empty-detail">The definition is present. Its exact content Field contract will arrive through the schema importer.</div>'}
    </section>`;

  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("template")} Classification</h3><div class="context-card"><ul class="relation-list">
      ${parent ? `<li><span class="relation-avatar">P</span><span class="relation-copy"><strong>${objectLink(parent, parent.name, "inline-object-link")}</strong><span>Direct parent</span></span></li>` : ""}
      ${associatedBase ? `<li><span class="relation-avatar">B</span><span class="relation-copy"><strong>${objectLink(associatedBase, associatedBase.name, "inline-object-link")}</strong><span>Associated Base</span></span></li>` : ""}
      ${loaded ? `<li><span class="relation-avatar">1</span><span class="relation-copy"><strong>${objectLink({ kind: OBJECT_KINDS.INSTANCE, id: store.instance.id, name: store.instance.name }, store.instance.name, "inline-object-link")}</strong><span>Managed Instance</span></span></li>` : ""}
    </ul></div></section>
    <section class="context-block"><h3>${icon("shield")} Structural rule</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Content Fields retain stable identities and exact order. Structural changes begin here as reviewed migration plans.</p></div></section>
    <section class="context-block"><h3>${icon("database")} Application-managed state</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Template identity, version, parentage, Prime Type, authorship, and completion are governed by the application. They no longer appear as content Fields.</p></div></section>`;

  if (loaded) {
    contentPanel.querySelector("#plan-field")?.addEventListener("click", openFieldPlan);
    contentPanel.querySelector("#edit-definition")?.addEventListener("click", () => showToast("Definition editing will use the same plan and authorisation boundary."));
  }
  bindViewLinks();
}

function renderBaseDetail(baseId) {
  const scope = baseScope(navigationCatalog, baseId);
  if (!scope) return renderMissingObject("Base", baseId);
  const { base, template, templates, instances, fields } = scope;
  const parentTemplate = template?.parent && template.parent !== "Base Template"
    ? findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, template.parent)
    : null;
  const parentBase = parentTemplate
    ? findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, parentTemplate.name.replace(/ Template$/, ""))
    : null;
  const childTemplates = navigationCatalog.templates.filter((entry) => entry.parent === template?.name);
  const childBases = childTemplates
    .map((entry) => findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, entry.name.replace(/ Template$/, "")))
    .filter(Boolean);
  const directInstances = instances.filter((entry) => entry.templateName === template?.name);
  const descendantTemplates = templates.filter((entry) => entry.id !== template?.id);

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="templates">Bases</button><span>/</span><span>${escapeHtml(base.name)}</span>`,
      title: `${base.name} Base`,
      badges: `<span class="badge accent">Branch collection</span><span class="badge">${instances.length} matching ${instances.length === 1 ? "Instance" : "Instances"}</span>`,
      actions: template ? objectLink(template, "Open associated Template", "button", "template") : "",
    })}
    <section class="definition-hero"><span class="definition-icon">${icon("database")}</span><div><span class="eyebrow">Live branch collection</span><p>Collects Instances governed by ${escapeHtml(base.templateName)} and every descendant Template. Its hierarchy and visible columns are derived from the schema, so this view stays aligned as the branch evolves.</p></div></section>
    <div class="collection-metrics">
      <div><span>Direct Instances</span><strong>${directInstances.length}</strong></div>
      <div><span>Branch Instances</span><strong>${instances.length}</strong></div>
      <div><span>Descendant Templates</span><strong>${descendantTemplates.length}</strong></div>
      <div><span>Known content Fields</span><strong>${fields.length}</strong></div>
    </div>
    <section class="section-card"><div class="section-heading"><h2>Base relationships</h2><span class="section-hint">Derived from the Template hierarchy</span></div>${renderDetailRows([
      ["Associated Template", template ? objectLink(template, template.name, "inline-object-link") : escapeHtml(base.templateName)],
      ["Parent Base", parentBase ? objectLink(parentBase, `${parentBase.name} Base`, "inline-object-link") : "Prime branch"],
      ["Child Bases", childBases.length ? childBases.map((entry) => objectLink(entry, `${entry.name} Base`, "inline-object-link")).join('<span class="link-separator">, </span>') : "None"],
      ["Template scope", templates.map((entry) => objectLink(entry, entry.name, "inline-object-link")).join('<span class="link-separator">, </span>')],
    ])}</section>
    <section class="section-card">
      <div class="section-heading"><h2>Matching Instances</h2><span class="section-hint">Associated Template and all descendants</span></div>
      ${instances.length ? `<div class="table-scroll"><table class="record-table"><thead><tr><th>Instance</th><th>Template</th><th>Membership</th><th>Status</th></tr></thead><tbody>${instances.map((instance) => `<tr><td class="record-name">${objectLink(instance, instance.name, "table-object-link", "database")}</td><td>${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, instance.templateName), instance.templateName, "table-object-link")}</td><td>${instance.templateName === template?.name ? "Direct" : "Descendant"}</td><td><span class="badge ${instance.status === "loaded" ? "success" : ""}">${instance.status === "loaded" ? "Full record" : "Catalogue summary"}</span></td></tr>`).join("")}</tbody></table></div>` : '<div class="empty-detail">No catalogued Instance currently falls within this branch.</div>'}
    </section>
    <section class="section-card">
      <div class="section-heading"><h2>Known view columns</h2><span class="section-hint">Content Fields available to this collection</span></div>
      ${fields.length ? renderFieldContract(fields) : '<div class="empty-detail">The branch definition is present. Exact view columns will appear when one of its Template contracts is imported.</div>'}
    </section>`;
  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("database")} Collection behaviour</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">A Base is the working collection for a Template branch. It finds matching Instances, exposes their governed columns, and keeps parent and child scope visible.</p></div></section>
    <section class="context-block"><h3>${icon("template")} Branch shape</h3><div class="context-card"><ul class="relation-list">
      <li><span class="relation-avatar">T</span><span class="relation-copy"><strong>${template ? objectLink(template, template.name, "inline-object-link") : escapeHtml(base.templateName)}</strong><span>Associated Template</span></span></li>
      ${parentBase ? `<li><span class="relation-avatar">P</span><span class="relation-copy"><strong>${objectLink(parentBase, `${parentBase.name} Base`, "inline-object-link")}</strong><span>Parent collection</span></span></li>` : ""}
      ${childBases.slice(0, 5).map((entry) => `<li><span class="relation-avatar">C</span><span class="relation-copy"><strong>${objectLink(entry, `${entry.name} Base`, "inline-object-link")}</strong><span>Child collection</span></span></li>`).join("")}
    </ul></div></section>
    <section class="context-block"><h3>${icon("shield")} Link rule</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Ordinary Links target Instances. Subtype classification is application-managed and supplies branch membership without appearing as editable content.</p></div></section>`;
  bindViewLinks();
}

function renderInstanceDetail(instanceId) {
  const instance = findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, instanceId);
  if (!instance) return renderMissingObject("Instance", instanceId);
  if (instance.status === "loaded") {
    renderRecord();
    return;
  }
  const instanceTemplate = instance.templateName && instance.templateName !== "Referenced Instance"
    ? findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, instance.templateName)
    : null;
  const primeBase = instance.element
    ? findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, instance.element)
    : instanceTemplate ? primeBaseForTemplate(navigationCatalog, instanceTemplate.id) : null;
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: `<button data-view-link="instances">Instances</button><span>/</span><span>${escapeHtml(instance.name)}</span>`,
      title: instance.name,
      badges: `<span class="badge accent">${instance.status === "summary" ? "Catalogued" : "Referenced"} Instance</span><span class="badge warning">Summary only</span>`,
    })}
    <section class="definition-hero"><span class="definition-icon">${icon("database")}</span><div><span class="eyebrow">${instance.status === "summary" ? "Workspace catalogue entry" : "Relationship target"}</span><p>This Instance is known to the Alpha, but its complete Template contract and metadata have not yet been imported into the local workspace.</p></div></section>
    <section class="section-card"><div class="section-heading"><h2>Known classification</h2><span class="section-hint">Current Alpha catalogue</span></div>${renderDetailRows([
      ["Template", instanceTemplate ? objectLink(instanceTemplate, instanceTemplate.name, "inline-object-link") : "Not yet known"],
      ["Prime Type", primeBase ? objectLink(primeBase, `${primeBase.name} Base`, "inline-object-link") : "Not yet known"],
      ["Application state", instance.completion ? escapeHtml(instance.completion) : "Awaiting complete import"],
    ])}</section>
    <section class="section-card"><div class="section-heading"><h2>Known incoming relationships</h2><span class="section-hint">From the loaded Instance</span></div>
      ${instance.referencedBy.map((field) => `<div class="usage-row"><div>${objectLink({ kind: OBJECT_KINDS.FIELD, id: field.key, name: field.name }, field.name, "usage-object-link", "fields")}<span>Incoming relationship from the loaded Instance</span></div>${objectLink({ kind: OBJECT_KINDS.INSTANCE, id: store.instance.id, name: store.instance.name }, store.instance.name, "inline-object-link")}</div>`).join("") || '<div class="empty-detail">No incoming relationship is loaded in this Alpha slice.</div>'}
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("alert")} Alpha boundary</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Navigation remains honest about incomplete data. The future importer will replace this summary with the canonical Instance, preserving the same stable route.</p></div></section>`;
  bindViewLinks();
}

function renderSourceDetail(sourceId) {
  const source = findCatalogObject(navigationCatalog, OBJECT_KINDS.SOURCE, sourceId);
  if (!source) return renderMissingObject("Source", sourceId);
  contentPanel.innerHTML = `
    ${pageHeader({ breadcrumb: `<button data-view-link="sources">Sources</button><span>/</span><span>${escapeHtml(source.name)}</span>`, title: source.name, badges: '<span class="badge accent">Source evidence</span><span class="badge warning">Fictional fixture</span>' })}
    <section class="definition-hero"><span class="definition-icon">${icon("file")}</span><div><span class="eyebrow">Source File</span><p>This fictional source demonstrates the Container relationship between an ordinary File and its governed wrapper Instance.</p></div></section>
    <section class="section-card"><div class="section-heading"><h2>Source properties</h2><span class="section-hint">Evidence relationship</span></div>${renderDetailRows([
      ["Format", escapeHtml(source.sourceKind)],
      ["Size", escapeHtml(source.size)],
      ["Wrapper Instance", objectLink({ kind: OBJECT_KINDS.INSTANCE, id: source.ownerInstanceId, name: source.ownerInstanceName }, source.ownerInstanceName, "inline-object-link")],
      ["Stored File", '<span class="badge warning">Fixture is not included</span>'],
    ])}</section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("file")} Source policy</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">The File remains ordinary source material. Its wrapper Instance supplies identity, metadata, relationships, and Notes.</p></div></section>`;
  bindViewLinks();
}

function renderConceptDetail(conceptId) {
  const concept = findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, conceptId);
  if (!concept) return renderMissingObject("Schema concept", conceptId);
  const matchingFields = navigationCatalog.fields.filter((field) => concept.category === "Field Type" ? fieldTypeConceptId(field.type) === concept.id : fieldRoleConceptId(field.role) === concept.id);
  contentPanel.innerHTML = `
    ${pageHeader({ breadcrumb: `<button data-view-link="fields">Field Registry</button><span>/</span><span>${escapeHtml(concept.category)}</span><span>/</span><span>${escapeHtml(concept.name)}</span>`, title: concept.name, badges: `<span class="badge accent">${escapeHtml(concept.category)}</span>` })}
    <section class="definition-hero"><span class="definition-icon">${icon("fields")}</span><div><span class="eyebrow">${escapeHtml(concept.category)} definition</span><p>${escapeHtml(concept.definition)}</p></div></section>
    <section class="section-card"><div class="section-heading"><h2>Fields using this ${escapeHtml(concept.category)}</h2><span class="section-hint">Loaded contract</span></div>
      ${matchingFields.map((field) => `<div class="usage-row"><div>${objectLink({ kind: OBJECT_KINDS.FIELD, id: field.key, name: field.name }, field.name, "usage-object-link", "fields")}${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, field.origin), field.origin, "quiet-object-link usage-secondary-link")}</div>${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "inline-object-link")}</div>`).join("") || '<div class="empty-detail">No loaded Field uses this concept.</div>'}
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("shield")} Registry rule</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Field Types govern storage contracts. Field Roles govern structural behaviour.</p></div></section>`;
  bindViewLinks();
}

function renderMissingObject(kind, identifier) {
  contentPanel.innerHTML = `${pageHeader({ breadcrumb: '<button data-view-link="home">Workspace</button><span>/</span><span>Missing target</span>', title: `${kind} unavailable`, badges: '<span class="badge incomplete">Unresolved</span>' })}<section class="definition-hero"><span class="definition-icon">${icon("alert")}</span><div><span class="eyebrow">Navigation target</span><p>The target ${escapeHtml(identifier)} is not present in the current Alpha catalog.</p></div></section>`;
  contextPanel.innerHTML = "";
  bindViewLinks();
}

function bindRecordEvents() {
  contentPanel.querySelectorAll("[data-edit-field]").forEach((button) => button.addEventListener("click", () => openFieldEditor(button.dataset.editField)));
  contentPanel.querySelector("#view-template")?.addEventListener("click", () => navigateTo(OBJECT_KINDS.TEMPLATE, activeTemplate.id));
  contentPanel.querySelector("#open-source")?.addEventListener("click", () => navigateTo(OBJECT_KINDS.SOURCE, navigationCatalog.sources[0].id));
  contextPanel.querySelector("#source-external")?.addEventListener("click", () => navigateTo(OBJECT_KINDS.SOURCE, navigationCatalog.sources[0].id));
  contentPanel.querySelector("#complete-record")?.addEventListener("click", () => {
    if (store.read().values.completedNote) void commitCompletion(false);
    else openCompletionReview();
  });
  contextPanel.querySelector("#review-blockers")?.addEventListener("click", openCompletionReview);
  contentPanel.querySelector("#notes-editor")?.addEventListener("change", async (event) => {
    const notes = event.target.value;
    try {
      const bootstrap = await persistInstanceNotes(store.instance.id, notes);
      if (bootstrap) applyDesktopBootstrap(bootstrap);
      else {
        store.updateNotes(notes);
        refreshNavigationCatalog();
      }
      renderRecord();
      showToast(desktopSession.persistent ? "Notes committed to the local workspace." : "Notes saved to the demonstration record.");
    } catch (error) {
      showToast(`Notes were not saved: ${error?.message || String(error)}`);
    }
  });
  bindViewLinks();
}

function openFieldEditor(key) {
  const definition = activeTemplate.fields.find((entry) => entry.key === key);
  const state = store.read();
  if (!definition) return;
  if (
    definition.readOnly ||
    definition.role === "System Field" ||
    definition.role === "Subtype Generating Field"
  ) {
    showToast(`${definition.name} is governed by the Template.`);
    return;
  }
  const raw = state.values[key];
  const value = Array.isArray(raw) ? raw.join("\n") : raw ?? "";
  const inputType = definition.type === FIELD_TYPES.NUMBER ? "number" : "text";
  const editor = definition.type === FIELD_TYPES.LINK_LIST || definition.type === FIELD_TYPES.TEXT_LIST
    ? `<textarea class="form-control" id="field-value" rows="5">${escapeHtml(value)}</textarea><small class="input-hint">Enter one value per line. Relationship targets must resolve before completion.</small>`
    : `<input class="form-control" id="field-value" type="${inputType}" value="${escapeHtml(value)}" />`;

  showModal(`
    <div class="modal-header">
      <div class="modal-heading"><h2>Edit Field value</h2><p>Instance editing changes the value only. Field identity remains governed by the Template.</p></div>
      <button class="modal-close" type="button" data-close-modal>×</button>
    </div>
    <form id="field-editor-form">
      <div class="modal-body">
        <div class="field-identity-box"><span class="icon-wrap">${icon("lock")}</span><div><strong>${objectLink({ kind: OBJECT_KINDS.FIELD, id: definition.key, name: definition.name }, definition.name, "inline-object-link")}</strong><span>Locked Field name · ${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.CONCEPT, fieldRoleConceptId(definition.role)), definition.role, "quiet-object-link")} · Introduced by ${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, definition.origin), definition.origin, "quiet-object-link")}</span></div></div>
        <div class="form-group"><label for="field-value">${definition.type === FIELD_TYPES.LINK || definition.type === FIELD_TYPES.LINK_LIST ? "Linked record" : "Value"}</label>${editor}</div>
      </div>
      <div class="modal-footer"><button class="button" type="button" data-close-modal>Cancel</button><button class="button primary" type="submit">Save value</button></div>
    </form>`);

  modalLayer.querySelector("#field-editor-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const entered = modalLayer.querySelector("#field-value").value;
    let nextValue = entered.trim();
    if (definition.type === FIELD_TYPES.NUMBER) nextValue = nextValue === "" ? "" : Number(nextValue);
    if (definition.type === FIELD_TYPES.LINK_LIST || definition.type === FIELD_TYPES.TEXT_LIST) {
      nextValue = entered.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean);
    }
    try {
      const bootstrap = await persistInstanceValue(store.instance.id, key, nextValue);
      if (bootstrap) applyDesktopBootstrap(bootstrap);
      else {
        store.updateValue(key, nextValue);
        refreshNavigationCatalog();
      }
      closeModal();
      renderRecord();
      showToast(`${definition.name} committed. Schema unchanged.`);
    } catch (error) {
      showToast(error?.message || String(error));
    }
  });
}

function openCompletionReview() {
  const result = store.validate();
  if (result.valid) {
    showModal(`
      <div class="modal-header"><div class="modal-heading"><h2>Complete this record</h2><p>All required Fields and relationships resolve successfully.</p></div><button class="modal-close" data-close-modal>×</button></div>
      <div class="modal-body"><div class="warning-box">${icon("check")} Final completion would run the full record validator and write a governed completion event.</div></div>
      <div class="modal-footer"><button class="button" data-close-modal>Cancel</button><button class="button primary" id="confirm-completion">Complete record</button></div>`);
    modalLayer.querySelector("#confirm-completion")?.addEventListener("click", () => void commitCompletion(true));
    return;
  }
  showModal(`
    <div class="modal-header"><div class="modal-heading"><h2>Completion is blocked</h2><p>The record remains valid but cannot be marked complete until its required dependencies resolve.</p></div><button class="modal-close" data-close-modal>×</button></div>
    <div class="modal-body">
      <div class="warning-box">${icon("alert")} Completion is governed. The application will not permit an invalid completion state.</div>
      <ul class="issue-list">${result.missing.map((item) => `<li><span class="issue-dot"></span><span>${objectLink({ kind: OBJECT_KINDS.FIELD, id: item.key, name: item.name }, item.name, "inline-object-link")} requires a value.</span></li>`).join("")}</ul>
    </div>
    <div class="modal-footer"><button class="button primary" data-close-modal>Return to record</button></div>`);
}

async function commitCompletion(completed) {
  try {
    const bootstrap = await persistCompletion(store.instance.id, completed);
    if (bootstrap) applyDesktopBootstrap(bootstrap);
    else {
      store.setCompletion(completed);
      refreshNavigationCatalog();
    }
    closeModal();
    renderRecord();
    showToast(completed ? "Record completion committed." : "Record reopened for review.");
  } catch (error) {
    showToast(error?.message || String(error));
  }
}

function renderHome() {
  const stats = catalogStats();
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Overview</span>",
      title: "Good evening, Administrator",
      badges: '<span class="badge success">System healthy</span><span class="badge">Local workspace</span>',
      actions: `<button class="button primary" data-view-link="instances">${icon("database")} Browse Instances</button>`,
    })}
    <div class="metric-grid">
      <button class="metric-card metric-link" type="button" data-view-link="templates"><span>Templates</span><strong>${stats.templates}</strong><small>${stats.primeTypes} Prime branches</small></button>
      <button class="metric-card metric-link" type="button" data-view-link="instances"><span>Instances</span><strong>${stats.instances}</strong><small>${stats.loadedInstances} complete local record</small></button>
      <button class="metric-card metric-link" type="button" data-view-link="fields"><span>Content Fields</span><strong>${stats.fields}</strong><small>System state kept separate</small></button>
      <button class="metric-card metric-link" type="button" data-object-kind="${OBJECT_KINDS.BASE}" data-object-id="base-document"><span>Base collections</span><strong>${stats.bases}</strong><small>Browse the Document branch</small></button>
    </div>
    <section class="section-card" style="margin-top:18px">
      <div class="section-heading"><h2>Recent records</h2><span class="section-hint">Workspace activity</span></div>
      <table class="record-table"><thead><tr><th>Name</th><th>Template</th><th>Prime type</th><th>Status</th><th>Modified</th></tr></thead><tbody>
        ${recentRecords.map((record) => {
          const instanceTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, record.id) ?? findCatalogObject(navigationCatalog, OBJECT_KINDS.INSTANCE, record.name);
          const templateTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, `${record.type} Template`);
          const baseTarget = findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, record.element);
          return `<tr><td class="record-name">${objectLink(instanceTarget, record.name, "table-object-link", "database")}</td><td>${objectLink(templateTarget, `${record.type} Template`, "table-object-link")}</td><td>${objectLink(baseTarget, `${record.element} Base`, "table-object-link")}</td><td><span class="badge ${record.status === "Complete" ? "success" : "warning"}">${escapeHtml(record.status)}</span></td><td>${escapeHtml(record.modified)}</td></tr>`;
        }).join("")}
      </tbody></table>
    </section>
    <div class="governance-checks">
      <div class="governance-check"><span class="check-icon">${icon("check")}</span><div><strong>Schema contract valid</strong><span>Every Instance matches its exact ordered Template Fields.</span></div></div>
      <div class="governance-check"><span class="check-icon">${icon("check")}</span><div><strong>Relationships resolve</strong><span>No broken links or orphaned records were found.</span></div></div>
    </div>`;
  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("timeline")} Today</h3><ul class="activity-list">
      <li><span class="activity-mark"></span><span class="activity-copy"><strong>Snapshot verified</strong><time>9:50 PM</time></span></li>
      <li><span class="activity-mark"></span><span class="activity-copy">${objectLink(findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, "Vehicle Template"), "Vehicle Template", "inline-object-link")} updated<time>8:27 PM</time></span></li>
      <li><span class="activity-mark"></span><span class="activity-copy">Permit dependency records created<time>7:58 PM</time></span></li>
    </ul></section>`;
  bindViewLinks();
}

function bindCollectionFilter() {
  const input = contentPanel.querySelector("[data-collection-filter]");
  if (!input) return;
  const items = [...contentPanel.querySelectorAll("[data-library-item]")];
  const count = contentPanel.querySelector("[data-collection-count]");
  const update = () => {
    const query = input.value.trim().toLowerCase();
    let visible = 0;
    for (const item of items) {
      const matches = !query || item.textContent.toLowerCase().includes(query);
      item.hidden = !matches;
      if (matches) visible += 1;
    }
    if (count) count.textContent = `Showing ${visible} of ${items.length}`;
  };
  input.addEventListener("input", update);
  update();
}

function renderTemplateLibrary() {
  const stats = catalogStats();
  const templates = [...navigationCatalog.templates].sort((left, right) => {
    const leftPath = templateLineage(navigationCatalog, left.id).map((entry) => entry.name).join(" / ");
    const rightPath = templateLineage(navigationCatalog, right.id).map((entry) => entry.name).join(" / ");
    return leftPath.localeCompare(rightPath);
  });
  const primeBases = navigationCatalog.templates
    .filter((entry) => entry.parent === "Base Template")
    .map((entry) => findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, entry.name.replace(/ Template$/, "")))
    .filter(Boolean);

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Templates</span>",
      title: "Templates",
      badges: `<span class="badge success">${stats.templates} definitions</span><span class="badge">${stats.loadedTemplates} exact contract loaded</span>`,
      actions: `<button class="button primary" data-object-kind="${OBJECT_KINDS.TEMPLATE}" data-object-id="${escapeHtml(activeTemplate.id)}">${icon("template")} Open loaded contract</button>`,
    })}
    <section class="definition-hero"><span class="definition-icon">${icon("template")}</span><div><span class="eyebrow">Schema library</span><p>Templates define what each kind of knowledge record means and which ordered content Fields it may contain. Select any definition to inspect its parentage, Base, children, known Fields, and Instances.</p></div></section>
    <section class="section-card">
      <div class="section-heading"><h2>Prime Base collections</h2><span class="section-hint">Working views generated from the schema</span></div>
      <div class="base-browser-grid">${primeBases.map((base) => {
        const scope = baseScope(navigationCatalog, base.id);
        return `<a class="base-browser-card" href="${escapeHtml(routeHash(base.kind, base.id))}" data-object-kind="${base.kind}" data-object-id="${escapeHtml(base.id)}"><span class="base-browser-icon">${icon("database")}</span><span><strong>${escapeHtml(base.name)}</strong><small>${scope?.instances.length ?? 0} Instances · ${Math.max(0, (scope?.templates.length ?? 1) - 1)} descendants</small></span>${icon("chevron")}</a>`;
      }).join("")}</div>
    </section>
    <section class="section-card library-card">
      <div class="collection-toolbar"><label class="collection-search">${icon("search")}<input data-collection-filter type="search" placeholder="Filter Templates, parents, or Bases" /></label><span data-collection-count></span></div>
      <div class="table-scroll"><table class="record-table library-table"><thead><tr><th>Template</th><th>Parent</th><th>Associated Base</th><th>Known Fields</th><th>Direct Instances</th><th>State</th></tr></thead><tbody>
        ${templates.map((template) => {
          const lineage = templateLineage(navigationCatalog, template.id);
          const depth = Math.max(0, lineage.length - 1);
          const parent = template.parent ? findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, template.parent) : null;
          const base = template.name === "Base Template" ? null : findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, template.name.replace(/ Template$/, ""));
          const knownFields = template.status === "loaded" ? navigationCatalog.fields : navigationCatalog.fields.filter((field) => field.origin === template.name);
          const instances = navigationCatalog.instances.filter((instance) => instance.templateName === template.name);
          return `<tr data-library-item><td class="record-name"><span class="hierarchy-indent" style="--depth:${depth}"></span>${objectLink(template, template.name, "table-object-link", "template")}</td><td>${parent ? objectLink(parent, parent.name, "table-object-link") : "Hierarchy root"}</td><td>${base ? objectLink(base, `${base.name} Base`, "table-object-link") : "Application root"}</td><td>${knownFields.length || "Awaiting import"}</td><td>${instances.length || "None"}</td><td><span class="badge ${template.status === "loaded" ? "success" : ""}">${template.status === "loaded" ? "Exact contract" : "Definition"}</span></td></tr>`;
        }).join("")}
      </tbody></table></div>
    </section>`;

  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("template")} Library scope</h3><div class="context-card integrity-summary"><div class="context-stat-list"><div><strong>${stats.templates}</strong><span>Template definitions</span></div><div><strong>${stats.primeTypes}</strong><span>Prime branches</span></div><div><strong>${stats.bases}</strong><span>Base collections</span></div></div></div></section>
    <section class="context-block"><h3>${icon("shield")} Content boundary</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">The library shows content contracts. ${stats.internalProperties} compatibility properties remain application-managed and do not clutter Template Field lists.</p></div></section>
    <section class="context-block"><h3>${icon("database")} Import depth</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Every current schema definition is browsable. One fictional Template has its exact ordered Field contract loaded for product testing; the schema importer will populate the remaining contracts.</p></div></section>`;
  bindCollectionFilter();
  bindViewLinks();
}

function renderInstanceLibrary() {
  const stats = catalogStats();
  const instances = [...navigationCatalog.instances].sort((left, right) => {
    if (left.status === "loaded" && right.status !== "loaded") return -1;
    if (right.status === "loaded" && left.status !== "loaded") return 1;
    return left.name.localeCompare(right.name);
  });

  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Instances</span>",
      title: "Instances",
      badges: `<span class="badge success">${stats.instances} visible</span><span class="badge">${stats.loadedInstances} full record loaded</span>`,
      actions: `<button class="button primary" data-object-kind="${OBJECT_KINDS.INSTANCE}" data-object-id="${escapeHtml(store.instance.id)}">${icon("database")} Open test Instance</button>`,
    })}
    <section class="definition-hero"><span class="definition-icon">${icon("database")}</span><div><span class="eyebrow">Knowledge records</span><p>Instances are the people, places, Projects, Documents, Equipment, Transactions, dates, and other concrete records in the system. Each name below opens its own governed page.</p></div></section>
    <section class="section-card library-card">
      <div class="collection-toolbar"><label class="collection-search">${icon("search")}<input data-collection-filter type="search" placeholder="Filter Instances, Templates, or Prime Types" /></label><span data-collection-count></span></div>
      <div class="table-scroll"><table class="record-table library-table"><thead><tr><th>Instance</th><th>Template</th><th>Prime Type</th><th>Completion</th><th>Record depth</th></tr></thead><tbody>
        ${instances.map((instance) => {
          const template = instance.templateName && instance.templateName !== "Referenced Instance" ? findCatalogObject(navigationCatalog, OBJECT_KINDS.TEMPLATE, instance.templateName) : null;
          const base = instance.element ? findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, instance.element) : template ? primeBaseForTemplate(navigationCatalog, template.id) : null;
          const stateLabel = instance.status === "loaded" ? "Full local record" : instance.status === "summary" ? "Catalogue summary" : "Known relationship target";
          return `<tr data-library-item><td class="record-name">${objectLink(instance, instance.name, "table-object-link", "database")}</td><td>${template ? objectLink(template, template.name, "table-object-link") : '<span class="muted-copy">Not yet classified</span>'}</td><td>${base ? objectLink(base, `${base.name} Base`, "table-object-link") : '<span class="muted-copy">Not yet classified</span>'}</td><td><span class="badge ${instance.completion === "Complete" ? "success" : instance.completion === "Incomplete" ? "warning" : ""}">${escapeHtml(instance.completion || "Unknown")}</span></td><td><span class="badge ${instance.status === "loaded" ? "success" : ""}">${stateLabel}</span></td></tr>`;
        }).join("")}
      </tbody></table></div>
    </section>`;

  contextPanel.innerHTML = `
    <section class="context-block"><h3>${icon("database")} Collection scope</h3><div class="context-card integrity-summary"><div class="context-stat-list"><div><strong>${stats.instances}</strong><span>Visible Instances</span></div><div><strong>${stats.loadedInstances}</strong><span>Full local records</span></div><div><strong>${stats.instances - stats.loadedInstances}</strong><span>Honest summaries</span></div></div></div></section>
    <section class="context-block"><h3>${icon("shield")} Governed identity</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">An Instance may edit its permitted content values and Notes. Its Field names, order, classification, completion state, and schema identity remain governed by the application.</p></div></section>
    <section class="context-block"><h3>${icon("alert")} Alpha boundary</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">The library lists every object currently known to this build. Summary targets become full records without changing their navigation identity when the importer is introduced.</p></div></section>`;
  bindCollectionFilter();
  bindViewLinks();
}

function openFieldPlan() {
  showModal(`
    <div class="modal-header"><div class="modal-heading"><h2>Plan Field addition</h2><p>Define the proposed Field. The application will calculate the affected branch before any write is authorised.</p></div><button class="modal-close" data-close-modal>×</button></div>
    <form id="field-plan-form">
      <div class="modal-body">
        <div class="field-identity-box"><span class="icon-wrap">${icon("template")}</span><div><strong>${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "inline-object-link")}</strong><span>New local Ordinary Field · Inserted before Temporary Trip Permit Type</span></div></div>
        <div class="form-group"><label for="new-field-name">Field name</label><input class="form-control" id="new-field-name" value="Issuing Office" required /></div>
        <div class="form-group"><label for="new-field-type">Field Type</label><select class="form-control" id="new-field-type"><option>Link</option><option>Text</option><option>Number</option><option>Checkbox</option><option>Date</option><option>Date &amp; Time</option><option>List of Links</option><option>List of Text</option></select></div>
        <div class="form-group"><label for="new-field-description">Definition</label><textarea class="form-control" id="new-field-description" required>Identifies the office that issued a credential.</textarea></div>
      </div>
      <div class="modal-footer"><button class="button" type="button" data-close-modal>Cancel</button><button class="button primary" type="submit">Review impact</button></div>
    </form>`);
  modalLayer.querySelector("#field-plan-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const plan = store.planFieldAddition({
        name: modalLayer.querySelector("#new-field-name").value,
        type: modalLayer.querySelector("#new-field-type").value,
        description: modalLayer.querySelector("#new-field-description").value,
      });
      openImpactReview(plan);
    } catch (error) {
      showToast(error.message);
    }
  });
}

function openImpactReview(plan) {
  showModal(`
    <div class="modal-header"><div class="modal-heading"><h2>Review structural impact</h2><p>This immutable plan is the complete write boundary for the proposed schema change.</p></div><button class="modal-close" data-close-modal>×</button></div>
    <div class="modal-body">
      <div class="field-identity-box"><span class="icon-wrap">${icon("fields")}</span><div><strong>${escapeHtml(plan.field.name)}</strong><span>${escapeHtml(plan.field.type)} · Ordinary Field · ${escapeHtml(plan.field.description)}</span></div></div>
      <div class="impact-grid">
        <div class="impact-item"><strong>${plan.impact.templates}</strong><span>Template</span></div>
        <div class="impact-item"><strong>${plan.impact.instances}</strong><span>Instance</span></div>
        <div class="impact-item"><strong>${plan.impact.bases}</strong><span>View</span></div>
        <div class="impact-item"><strong>${plan.impact.completionResets}</strong><span>Reset</span></div>
      </div>
      <div class="warning-box">${icon("alert")} Proceeding would add the Field to the Template, migrate its Instance, regenerate the associated view, reset Completed Note, create an audit entry, and validate the resulting workspace before commit.</div>
    </div>
    <div class="modal-footer"><button class="button" id="back-to-plan" type="button">Back</button><button class="button primary" id="authorise-plan" type="button">Authorise plan</button></div>`);
  modalLayer.querySelector("#back-to-plan")?.addEventListener("click", openFieldPlan);
  modalLayer.querySelector("#authorise-plan")?.addEventListener("click", () => {
    closeModal();
    showToast("Prototype plan authorised. No production data was written.");
  });
}

function renderFields() {
  const stats = catalogStats();
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Field Registry</span>",
      title: "Content Field Registry",
      badges: `<span class="badge success">${stats.fields} visible Fields</span><span class="badge">${stats.internalProperties} application properties hidden</span>`,
      actions: `<button class="button">${icon("filter")} Filter</button><button class="button primary" id="field-from-template">${icon("plus")} Define through Template</button>`,
    })}
    <div class="governance-banner"><span class="icon-wrap">${icon("lock")}</span><div><strong>Fields are governed content objects</strong><p>Definitions are browsed here. Creation, migration, promotion, removal, and reordering begin from the Template whose branch they affect. Application state is intentionally separate.</p></div><button class="button" id="browse-template">Browse Templates</button></div>
    <section class="section-card"><div class="section-heading"><h2>Fields used by ${objectLink({ kind: OBJECT_KINDS.TEMPLATE, id: activeTemplate.id, name: activeTemplate.name }, activeTemplate.name, "heading-object-link")}</h2><span class="section-hint">Showing ${navigationCatalog.fields.length} content Fields</span></div>
      ${renderFieldContract(navigationCatalog.fields)}
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("shield")} Registry integrity</h3><div class="context-card integrity-summary"><div class="integrity-score"><div class="score-ring" style="background:conic-gradient(var(--green) 0 100%, var(--border) 0)"><span style="color:var(--green)">100%</span></div><div class="integrity-copy"><strong>Registry valid</strong><span>Every visible Field has a stable identity, Type, Role, definition, and introducing Template.</span></div></div></div></section><section class="context-block"><h3>${icon("database")} Application state</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Template identity, version, parentage, Prime Type, authorship, and completion are no longer presented as Fields. The application governs them directly.</p></div></section>`;
  contentPanel.querySelector("#browse-template")?.addEventListener("click", () => setView("templates"));
  contentPanel.querySelector("#field-from-template")?.addEventListener("click", () => setView("templates"));
  bindViewLinks();
}

function renderSources() {
  const source = navigationCatalog.sources[0];
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Sources</span>",
      title: "Source Files",
      badges: '<span class="badge success">All sources accounted for</span>',
      actions: `<button class="button primary">${icon("plus")} Import source</button>`,
    })}
    <section class="section-card"><div class="section-heading"><h2>Recent source evidence</h2><span class="section-hint">Ordinary Files with stable identities</span></div>
      <table class="record-table"><thead><tr><th>File</th><th>Evidences</th><th>Format</th><th>Integrity</th></tr></thead><tbody>
        <tr><td class="record-name">${objectLink(source, source.name, "table-object-link", "file")}</td><td>${objectLink({ kind: OBJECT_KINDS.INSTANCE, id: store.instance.id, name: store.instance.name }, store.instance.name, "table-object-link")}</td><td>${escapeHtml(source.sourceKind)} · ${escapeHtml(source.size)}</td><td><span class="badge success">Verified</span></td></tr>
      </tbody></table>
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("file")} Storage policy</h3><div class="context-card integrity-summary"><p class="template-definition" style="margin:0">Files remain ordinary, accessible Files. Stable identifiers and checksums preserve their relationships when names or folders change.</p></div></section>`;
  bindViewLinks();
}

function renderGovernance() {
  const stats = catalogStats();
  contentPanel.innerHTML = `
    ${pageHeader({
      breadcrumb: "<span>Workspace</span><span>/</span><span>Governance</span>",
      title: "System Governance",
      badges: '<span class="badge success">Integrity contract satisfied</span><span class="badge">Snapshot current</span>',
      actions: `<button class="button primary" id="run-audit" ${auditRunning ? "disabled" : ""}>${icon("refresh")} ${auditRunning ? "Auditing..." : "Run integrity audit"}</button>`,
    })}
    <div class="metric-grid">
      <button class="metric-card metric-link" type="button" data-view-link="templates"><span>Templates</span><strong>${stats.templates}</strong><small>All parent relationships valid</small></button>
      <button class="metric-card metric-link" type="button" data-view-link="instances"><span>Instances</span><strong>${stats.instances}</strong><small>Browse all known records</small></button>
      <button class="metric-card metric-link" type="button" data-view-link="fields"><span>Content Fields</span><strong>${stats.fields}</strong><small>One valid introducer each</small></button>
      <button class="metric-card metric-link" type="button" data-object-kind="${OBJECT_KINDS.BASE}" data-object-id="base-document"><span>Prime types</span><strong>${stats.primeTypes}</strong><small>Browse the Document branch</small></button>
    </div>
    <div class="governance-checks" style="margin-top:18px">
      ${[
        ["Relational integrity", "SQLite reports no foreign-key violations."],
        ["Instance content contract", "The Instance has one value slot for every exact ordered content Field."],
        ["Governed edit boundary", "Instance commands expose only permitted values, Notes, and controlled completion."],
        ["Completion validation", "Every unresolved required Field is reported before completion."],
        ["Navigable Field metadata", "Every content Field has a name, Type, Role, introducing Template, definition, and stable route."],
        ["Application-managed metadata", `${stats.internalProperties} compatibility properties are governed internally and omitted from content views.`],
      ].map(([title, copy]) => `<div class="governance-check"><span class="check-icon">${icon("check")}</span><div><strong>${title}</strong><span>${copy}</span></div></div>`).join("")}
    </div>
    <section class="section-card" style="margin-top:18px"><div class="section-heading"><h2>Authority boundary</h2><span class="section-hint">Enforced by the application</span></div>
      ${[
        ["Instance workspace", "Content values, relationships, Notes, and controlled completion"],
        ["Template workspace", "Fields, inheritance, definitions, ordering, and schema migrations"],
        ["Transaction planner", "Impact calculation, confirmation, execution, rollback, and audit history"],
        ["Export service", "Human-readable Snapshot, Markdown, and JSON representations"],
      ].map(([name, copy]) => `<div class="field-row readonly"><div class="field-label"><span>${name}</span><span class="field-lock">${icon("lock")}</span></div><div class="field-value">${copy}</div></div>`).join("")}
    </section>`;
  contextPanel.innerHTML = `<section class="context-block"><h3>${icon("timeline")} Last audit</h3><div class="context-card integrity-summary"><div class="integrity-score"><div class="score-ring" style="background:conic-gradient(var(--green) 0 100%, var(--border) 0)"><span style="color:var(--green)">100%</span></div><div class="integrity-copy"><strong>Valid workspace</strong><span>${escapeHtml(activeWorkspaceSummary.generatedAt)}</span></div></div></div></section>`;
  contentPanel.querySelector("#run-audit")?.addEventListener("click", runAudit);
  bindViewLinks();
}

async function runAudit() {
  if (auditRunning) return;
  auditRunning = true;
  renderGovernance();
  try {
    const report = await requestIntegrityAudit();
    if (report && !report.valid) {
      throw new Error(report.checks.filter((check) => !check.valid).map((check) => check.name).join(", "));
    }
    if (!report) await new Promise((resolve) => setTimeout(resolve, 700));
    auditRunning = false;
    renderGovernance();
    showToast(report ? `Integrity audit complete. ${report.checks.length} governed checks passed.` : "Demonstration integrity audit complete.");
  } catch (error) {
    auditRunning = false;
    renderGovernance();
    showToast(`Integrity audit failed: ${error?.message || String(error)}`);
  }
}

function render() {
  if (currentRoute.kind === OBJECT_KINDS.FIELD) return renderFieldDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.TEMPLATE) return renderTemplateDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.BASE) return renderBaseDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.INSTANCE) return renderInstanceDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.SOURCE) return renderSourceDetail(currentRoute.id);
  if (currentRoute.kind === OBJECT_KINDS.CONCEPT) return renderConceptDetail(currentRoute.id);
  if (currentView === "home") renderHome();
  else if (currentView === "templates") renderTemplateLibrary();
  else if (currentView === "instances" || currentView === "record") renderInstanceLibrary();
  else if (currentView === "fields") renderFields();
  else if (currentView === "sources") renderSources();
  else if (currentView === "governance") renderGovernance();
  else renderInstanceLibrary();
}

function bindViewLinks() {
  document.querySelectorAll("[data-view-link]").forEach((node) => node.addEventListener("click", () => setView(node.dataset.viewLink)));
}

function showModal(content, extraClass = "") {
  modalLayer.hidden = false;
  modalLayer.innerHTML = `<section class="modal ${extraClass}" role="dialog" aria-modal="true">${content}</section>`;
  modalLayer.querySelectorAll("[data-close-modal]").forEach((button) => button.addEventListener("click", closeModal));
  modalLayer.addEventListener("mousedown", handleModalBackdrop, { once: true });
  requestAnimationFrame(() => modalLayer.querySelector("input, textarea, select, button")?.focus());
}

function handleModalBackdrop(event) {
  if (event.target === modalLayer) closeModal();
  else modalLayer.addEventListener("mousedown", handleModalBackdrop, { once: true });
}

function closeModal() {
  modalLayer.hidden = true;
  modalLayer.innerHTML = "";
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `<span class="toast-icon">${icon("check")}</span><span>${escapeHtml(message)}</span>`;
  toastStack.append(toast);
  setTimeout(() => toast.remove(), 3100);
}

function openSearch() {
  const items = [
    ...navigationCatalog.instances.map((entry) => ({ title: entry.name, subtitle: `${entry.templateName} · ${entry.status === "loaded" ? "Loaded" : "Referenced"}`, label: "Instance", kind: OBJECT_KINDS.INSTANCE, id: entry.id })),
    ...navigationCatalog.templates.map((entry) => ({ title: entry.name, subtitle: `${entry.parent || "Hierarchy root"} · Template`, label: "Template", kind: OBJECT_KINDS.TEMPLATE, id: entry.id })),
    ...navigationCatalog.fields.map((entry) => ({ title: entry.name, subtitle: `${entry.type} · ${entry.origin}`, label: "Field", kind: OBJECT_KINDS.FIELD, id: entry.id })),
    ...navigationCatalog.bases.map((entry) => ({ title: `${entry.name} Base`, subtitle: `${entry.templateName} · Classification`, label: "Base", kind: OBJECT_KINDS.BASE, id: entry.id })),
    ...navigationCatalog.sources.map((entry) => ({ title: entry.name, subtitle: `${entry.sourceKind} · Source evidence`, label: "Source", kind: OBJECT_KINDS.SOURCE, id: entry.id })),
    ...navigationCatalog.concepts.map((entry) => ({ title: entry.name, subtitle: `${entry.category} · Schema concept`, label: entry.category, kind: OBJECT_KINDS.CONCEPT, id: entry.id })),
  ];
  const resultsMarkup = (query = "") => items
    .filter((item) => `${item.title} ${item.subtitle}`.toLowerCase().includes(query.toLowerCase()))
    .map((item, index) => `<button class="search-result${index === 0 ? " selected" : ""}" type="button" data-object-kind="${escapeHtml(item.kind)}" data-object-id="${escapeHtml(item.id)}"><span class="search-result-icon">${icon(item.kind === OBJECT_KINDS.TEMPLATE ? "template" : item.kind === OBJECT_KINDS.FIELD ? "fields" : item.kind === OBJECT_KINDS.SOURCE ? "file" : "database")}</span><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subtitle)}</small></span><span>${escapeHtml(item.label)}</span></button>`).join("");
  showModal(`
    <div class="modal-body">
      <div class="search-input-wrap">${icon("search")}<input id="search-input" autocomplete="off" placeholder="Search the knowledge system" /><kbd>Esc</kbd></div>
      <div class="search-results" id="search-results">${resultsMarkup()}</div>
    </div>`, "search-modal");
  const input = modalLayer.querySelector("#search-input");
  const results = modalLayer.querySelector("#search-results");
  input.addEventListener("input", () => { results.innerHTML = resultsMarkup(input.value); });
  input.focus();
}

function updateRuntimeChrome() {
  const stats = catalogStats();
  const runtimeLabel = document.querySelector("#runtime-label");
  if (runtimeLabel) runtimeLabel.textContent = desktopSession.persistent ? "Windows alpha · local SQLite" : "Browser demonstration";
  const instanceCount = document.querySelector("#instance-count");
  const templateCount = document.querySelector("#template-count");
  const fieldCount = document.querySelector("#field-count");
  if (instanceCount) instanceCount.textContent = stats.instances;
  if (templateCount) templateCount.textContent = stats.templates;
  if (fieldCount) fieldCount.textContent = stats.fields;
  const primeTypeList = document.querySelector("#prime-type-list");
  if (primeTypeList) {
    const primeBases = navigationCatalog.templates
      .filter((entry) => entry.parent === "Base Template")
      .map((entry) => findCatalogObject(navigationCatalog, OBJECT_KINDS.BASE, entry.name.replace(/ Template$/, "")))
      .filter(Boolean);
    primeTypeList.innerHTML = primeBases.map((base) => {
      const scope = baseScope(navigationCatalog, base.id);
      const tone = {
        Document: "document",
        Entity: "entity",
        Equipment: "equipment",
        Location: "location",
        Person: "person",
        Project: "project",
      }[base.name] ?? "default";
      return `<a class="prime-item" href="${escapeHtml(routeHash(base.kind, base.id))}" data-object-kind="${base.kind}" data-object-id="${escapeHtml(base.id)}"><span class="prime-dot ${tone}"></span><span>${escapeHtml(base.name)}</span><span>${scope?.instances.length ?? 0}</span></a>`;
    }).join("");
  }
}

async function initialiseApplication() {
  if (isDesktopRuntime()) {
    contentPanel.innerHTML = `<div class="startup-state"><span class="health-pulse"></span><div><strong>Opening the governed workspace</strong><span>Initialising the local database and validating the Instance contract.</span></div></div>`;
    contextPanel.innerHTML = "";
    try {
      applyDesktopBootstrap(await loadDesktopWorkspace());
    } catch (error) {
      contentPanel.innerHTML = `<div class="startup-error"><span class="icon-wrap">${icon("alert")}</span><div><h1>The local workspace could not be opened</h1><p>${escapeHtml(error?.message || String(error))}</p><p>No editable demonstration state has been substituted.</p></div></div>`;
      return;
    }
  }
  updateRuntimeChrome();
  updateNavigationSelection();
  render();
}

document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-object-kind][data-object-id]");
  if (!target) return;
  event.preventDefault();
  closeModal();
  navigateTo(target.dataset.objectKind, target.dataset.objectId);
});
document.querySelector("#navigate-back")?.addEventListener("click", () => window.history.back());
document.querySelector("#navigate-forward")?.addEventListener("click", () => window.history.forward());
window.addEventListener("popstate", () => {
  currentRoute = parseRouteHash(window.location.hash);
  if (currentRoute.kind === OBJECT_KINDS.WORKSPACE) currentView = currentRoute.id;
  updateNavigationSelection();
  render();
});
document.querySelector("#global-search").addEventListener("click", openSearch);
document.querySelector("#theme-toggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("mks-prototype-theme", next);
});
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch();
  }
  if (event.key === "Escape" && !modalLayer.hidden) closeModal();
});

const savedTheme = localStorage.getItem("mks-prototype-theme");
if (savedTheme) document.documentElement.dataset.theme = savedTheme;
hydrateStaticIcons();
void initialiseApplication();
