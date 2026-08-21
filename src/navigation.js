export const OBJECT_KINDS = Object.freeze({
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
  .normalize("NFKC")
  .replace(/[^\p{L}\p{N}]+/gu, "-")
  .replace(/^-|-$/g, "");

const shortHash = (value) => {
  let hash = 0x811c9dc5;
  for (const character of String(value ?? "").normalize("NFKC")) {
    hash ^= character.codePointAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
};

const provisionalId = (kind, name) => `${kind}-provisional-${slug(name) || "object"}-${shortHash(name)}`;

const templateSummary = (name, parent, definition) => Object.freeze({
  kind: OBJECT_KINDS.TEMPLATE,
  id: `tpl-${slug(name.replace(/ Template$/, ""))}`,
  name,
  parent,
  definition,
  status: "definition",
});

export const templateCatalogSeed = Object.freeze([
  templateSummary(
    "Base Template",
    "",
    "Defines the universal System Fields and metadata structure inherited by every Template and Instance in the system.",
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

export const schemaConcepts = Object.freeze([
  concept("field-type-link", "Link", "Field Type", "A Field Type used when a Field stores a single internal link to another Note."),
  concept("field-type-date", "Date", "Field Type", "A Field Type used when a Field stores a calendar date only."),
  concept("field-type-datetime", "Date & Time", "Field Type", "A Field Type used when a Field stores both a calendar date and a time."),
  concept("field-type-number", "Number", "Field Type", "A Field Type used when a Field stores a numeric value."),
  concept("field-type-text", "Text", "Field Type", "A Field Type used when a Field stores ordinary text."),
  concept("field-type-checkbox", "Checkbox", "Field Type", "A Field Type used when a Field stores a boolean value of true or false."),
  concept("field-type-text-list", "List of Text", "Field Type", "A Field Type used when a Field stores multiple text values."),
  concept("field-type-link-list", "List of Links", "Field Type", "A Field Type used when a Field stores multiple internal links to other Notes."),
  concept("field-role-system", "System Field", "Field Role", "A Field Role used for Fields that govern the structure and operation of the system itself."),
  concept("field-role-ordinary", "Ordinary Field", "Field Role", "A Field Role used for Fields that describe the content of a Note or Instance without controlling Template branching."),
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

export function fieldTypeConceptId(fieldType) {
  return typeConceptIds[fieldType] ?? "";
}

export function fieldRoleConceptId(fieldRole) {
  return roleConceptIds[fieldRole] ?? "";
}

export function referenceKindForField(definition) {
  if (["template", "parentTemplate"].includes(definition.key)) return OBJECT_KINDS.TEMPLATE;
  if (definition.key === "element" || definition.role === "Subtype Generating Field") return OBJECT_KINDS.BASE;
  return OBJECT_KINDS.INSTANCE;
}

export function isSystemField(definition) {
  return definition?.role === "System Field";
}

export function templateLineage(catalog, templateIdentifier) {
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

export function templatesInBranch(catalog, templateIdentifier) {
  const root = findCatalogObject(catalog, OBJECT_KINDS.TEMPLATE, templateIdentifier);
  if (!root) return [];
  return catalog.templates.filter((candidate) =>
    templateLineage(catalog, candidate.id).some((ancestor) => ancestor.id === root.id));
}

export function primeBaseForTemplate(catalog, templateIdentifier) {
  const lineage = templateLineage(catalog, templateIdentifier);
  const primeTemplate = lineage.find((entry) => entry.parent === "Base Template");
  if (!primeTemplate) return null;
  return findCatalogObject(catalog, OBJECT_KINDS.BASE, primeTemplate.name.replace(/ Template$/, ""));
}

export function baseScope(catalog, baseIdentifier) {
  const base = findCatalogObject(catalog, OBJECT_KINDS.BASE, baseIdentifier);
  if (!base) return null;
  const template = findCatalogObject(catalog, OBJECT_KINDS.TEMPLATE, base.templateName);
  const templates = template ? templatesInBranch(catalog, template.id) : [];
  const templateNames = new Set(templates.map((entry) => entry.name));
  const instances = catalog.instances.filter((entry) => templateNames.has(entry.templateName));
  const applicableOrigins = new Set(template ? templateLineage(catalog, template.id).map((entry) => entry.name) : []);
  const fields = template?.status === "loaded"
    ? catalog.fields
    : catalog.fields.filter((entry) => applicableOrigins.has(entry.origin));
  return { base, template, templates, instances, fields };
}

export function createNavigationCatalog(template, instance, knownInstances = []) {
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

  const systemFields = template.fields.filter(isSystemField).map((definition, position) => ({
    ...definition,
    kind: OBJECT_KINDS.FIELD,
    id: definition.id ?? `field-${definition.key}`,
    position: position + 1,
    storagePosition: template.fields.indexOf(definition) + 1,
    name: definition.name,
  }));
  const fields = template.fields.filter((definition) => !isSystemField(definition)).map((definition, position) => ({
    ...definition,
    kind: OBJECT_KINDS.FIELD,
    id: definition.id ?? `field-${definition.key}`,
    position: position + 1,
    storagePosition: template.fields.indexOf(definition) + 1,
    name: definition.name,
  }));

  const instances = new Map();
  const instancesByName = new Map();
  const indexInstance = (entry) => {
    instances.set(entry.id, entry);
    const key = entry.name.normalize("NFKC").toLowerCase();
    const matches = instancesByName.get(key) ?? [];
    matches.push(entry);
    instancesByName.set(key, matches);
  };
  indexInstance({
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
    indexInstance({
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
    const key = name.normalize("NFKC").toLowerCase();
    const referenceKey = `${definition.id}\u0000${key}`;
    const registeredTargetId = referenceTargets.get(referenceKey);
    if (registeredTargetId) return instances.get(registeredTargetId) ?? null;
    const matches = instancesByName.get(key) ?? [];
    const resolvedMatches = matches.filter((entry) => ["loaded", "summary"].includes(entry.status));
    const existing = resolvedMatches.length === 1 ? resolvedMatches[0] : null;
    if (existing) {
      if (!existing.referencedBy.some((item) => item.key === definition.key)) existing.referencedBy.push({ key: definition.key, name: definition.name });
      referenceTargets.set(referenceKey, existing.id);
      return existing;
    }
    const provisional = {
      kind: OBJECT_KINDS.INSTANCE,
      id: provisionalId(OBJECT_KINDS.INSTANCE, `${definition.id}:${name}`),
      name,
      templateId: "",
      templateName: "Unresolved reference",
      element: "",
      status: resolvedMatches.length > 1 ? "ambiguous" : "unresolved",
      referencedBy: [{ key: definition.key, name: definition.name }],
    };
    indexInstance(provisional);
    referenceTargets.set(referenceKey, provisional.id);
    return provisional;
  };

  const referenceTargets = new Map();
  for (const definition of [...systemFields, ...fields]) {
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
    systemFields,
    internalFields: systemFields,
    instances: [...instances.values()],
    bases: [...bases.values()],
    sources: [source],
    concepts: [...schemaConcepts],
    referenceTargets,
  };
}

export function findCatalogObject(catalog, kind, identifier) {
  const collection = kind === OBJECT_KINDS.FIELD
    ? [...(catalog.fields ?? []), ...(catalog.systemFields ?? [])]
    : catalog[`${kind}s`] ?? [];
  const sought = String(identifier ?? "").normalize("NFKC").toLowerCase();
  return collection.find((entry) => entry.id.toLowerCase() === sought || entry.key?.toLowerCase() === sought || entry.name.normalize("NFKC").toLowerCase() === sought) ?? null;
}

export function resolveFieldValueReference(catalog, definition, value) {
  const name = displayValue(value);
  if (!name) return null;
  const kind = referenceKindForField(definition);
  if (kind === OBJECT_KINDS.INSTANCE) {
    const referenceKey = `${definition.id ?? `field-${definition.key}`}\u0000${name.normalize("NFKC").toLowerCase()}`;
    const targetId = catalog.referenceTargets?.get(referenceKey);
    if (targetId) return findCatalogObject(catalog, kind, targetId);
  }
  const target = findCatalogObject(catalog, kind, name);
  return target ?? { kind, id: provisionalId(kind, name), name, status: "unresolved" };
}

export function routeHash(kind, id) {
  if (kind === OBJECT_KINDS.WORKSPACE) return `#/${encodeURIComponent(id)}`;
  return `#/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`;
}

export function parseRouteHash(hash) {
  const safeDecode = (value) => {
    try { return decodeURIComponent(value); } catch { return value; }
  };
  const parts = String(hash ?? "").replace(/^#\/?/, "").split("/").filter(Boolean).map(safeDecode);
  if (parts.length >= 2 && Object.values(OBJECT_KINDS).includes(parts[0])) return { kind: parts[0], id: parts.slice(1).join("/") };
  return { kind: OBJECT_KINDS.WORKSPACE, id: parts[0] || "instances" };
}
