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

export const templateCatalogSeed = Object.freeze([
  templateSummary(
    "Base Template",
    "",
    "Defines the universal System Fields and metadata structure inherited by every Template and Instance in the system.",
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
    "Carrier Confirmation Template",
    "Freight Document Template",
    "Represents a Freight Document through which a Carrier identifies itself and formally confirms its personnel and Equipment assignment for a Project.",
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

  const fields = template.fields.map((definition, position) => ({
    ...definition,
    kind: OBJECT_KINDS.FIELD,
    id: definition.key,
    position: position + 1,
    name: definition.name,
  }));

  const instances = new Map();
  instances.set(instance.name.toLowerCase(), {
    kind: OBJECT_KINDS.INSTANCE,
    id: instance.id,
    name: instance.name,
    templateId: instance.templateId,
    templateName: template.name,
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
    instances.set(key, {
      kind: OBJECT_KINDS.INSTANCE,
      id: `referenced-${slug(name)}`,
      name,
      templateId: "",
      templateName: "Referenced Instance",
      status: "referenced",
      referencedBy: [{ key: definition.key, name: definition.name }],
    });
  };

  for (const definition of template.fields) {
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
    instances: [...instances.values()],
    bases: [...bases.values()],
    sources: [source],
    concepts: [...schemaConcepts],
  };
}

export function findCatalogObject(catalog, kind, identifier) {
  const collection = catalog[`${kind}s`] ?? [];
  const sought = decodeURIComponent(String(identifier ?? "")).toLowerCase();
  return collection.find((entry) => entry.id.toLowerCase() === sought || entry.name.toLowerCase() === sought) ?? null;
}

export function resolveFieldValueReference(catalog, definition, value) {
  const name = displayValue(value);
  if (!name) return null;
  const kind = referenceKindForField(definition);
  const target = findCatalogObject(catalog, kind, name);
  return target ?? { kind, id: `${kind}-${slug(name)}`, name, status: "unresolved" };
}

export function routeHash(kind, id) {
  if (kind === OBJECT_KINDS.WORKSPACE) return `#/${encodeURIComponent(id)}`;
  return `#/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`;
}

export function parseRouteHash(hash) {
  const parts = String(hash ?? "").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length >= 2 && Object.values(OBJECT_KINDS).includes(parts[0])) return { kind: parts[0], id: parts.slice(1).join("/") };
  return { kind: OBJECT_KINDS.WORKSPACE, id: parts[0] || "record" };
}
