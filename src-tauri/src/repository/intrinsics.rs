use super::{DerivedRelationshipRecord, RepositoryError};
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};

pub const YEAR_TEMPLATE_ID: &str = "template_intrinsic_temporal_year";
pub const QUARTER_TEMPLATE_ID: &str = "template_intrinsic_temporal_quarter";
pub const MONTH_TEMPLATE_ID: &str = "template_intrinsic_temporal_month";
pub const DATE_TEMPLATE_ID: &str = "template_intrinsic_temporal_date";
pub const COUNTRY_TEMPLATE_ID: &str = "template_intrinsic_location_country";
pub const REGION_TEMPLATE_ID: &str = "template_intrinsic_location_region";
pub const CITY_TEMPLATE_ID: &str = "template_intrinsic_location_city";
pub const ADDRESS_TEMPLATE_ID: &str = "template_intrinsic_location_address";

struct TemplateSpec {
    id: &'static str,
    key: &'static str,
    name: &'static str,
    definition: &'static str,
}

const TEMPLATE_SPECS: [TemplateSpec; 8] = [
    TemplateSpec { id: YEAR_TEMPLATE_ID, key: "temporal.year", name: "Year", definition: "A canonical calendar year derived from Temporal Fields." },
    TemplateSpec { id: QUARTER_TEMPLATE_ID, key: "temporal.quarter", name: "Quarter", definition: "A canonical calendar quarter derived from Temporal Fields." },
    TemplateSpec { id: MONTH_TEMPLATE_ID, key: "temporal.month", name: "Month", definition: "A canonical calendar month derived from Temporal Fields." },
    TemplateSpec { id: DATE_TEMPLATE_ID, key: "temporal.date", name: "Date", definition: "A canonical calendar date derived from Temporal Fields." },
    TemplateSpec { id: COUNTRY_TEMPLATE_ID, key: "location.country", name: "Country", definition: "A canonical country derived from Location Fields." },
    TemplateSpec { id: REGION_TEMPLATE_ID, key: "location.region", name: "State / Province", definition: "A canonical first-level region derived from Location Fields." },
    TemplateSpec { id: CITY_TEMPLATE_ID, key: "location.city", name: "City", definition: "A canonical city derived from Location Fields." },
    TemplateSpec { id: ADDRESS_TEMPLATE_ID, key: "location.address", name: "Address", definition: "A canonical address or resolved place derived from Location Fields." },
];

pub fn seed_templates(connection: &Connection) -> Result<(), RepositoryError> {
    for spec in TEMPLATE_SPECS {
        let stored_name = format!("__clade_intrinsic_template__{}", spec.key);
        connection.execute(
            "INSERT INTO templates(
               id,name,definition,parent_template_id,naming_convention,version,
               template_kind,intrinsic_key,intrinsic_display_name
             ) VALUES(?1,?2,?3,NULL,'Unique',1,'intrinsic',?4,?5)
             ON CONFLICT(id) DO NOTHING",
            params![spec.id, stored_name, spec.definition, spec.key, spec.name],
        )?;
        let stored: Option<(String, Option<String>)> = connection.query_row(
            "SELECT template_kind,intrinsic_key FROM templates WHERE id=?1",
            [spec.id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        ).optional()?;
        if stored != Some(("intrinsic".to_string(), Some(spec.key.to_string()))) {
            return Err(RepositoryError::Governance(format!(
                "Reserved Intrinsic Template identity {} is occupied by unrelated data.", spec.id
            )));
        }
    }
    Ok(())
}

pub fn ensure_user_template(connection: &Connection, template_id: &str) -> Result<(), RepositoryError> {
    let kind: String = connection.query_row(
        "SELECT template_kind FROM templates WHERE id=?1",
        [template_id],
        |row| row.get(0),
    ).optional()?.ok_or_else(|| RepositoryError::Governance(format!("Unknown Template ID: {template_id}")))?;
    if kind != "user" {
        return Err(RepositoryError::Governance(
            "Intrinsic Templates are maintained by Clade and cannot be changed through ordinary Template operations.".to_string(),
        ));
    }
    Ok(())
}

pub fn ensure_user_instance(connection: &Connection, instance_id: &str) -> Result<(), RepositoryError> {
    let intrinsic: bool = connection.query_row(
        "SELECT canonical_key IS NOT NULL FROM instances WHERE id=?1",
        [instance_id],
        |row| row.get(0),
    ).optional()?.ok_or_else(|| RepositoryError::Governance(format!("Unknown Instance ID: {instance_id}")))?;
    if intrinsic {
        return Err(RepositoryError::Governance(
            "Intrinsic Instances are canonical records maintained by Clade and cannot be changed manually.".to_string(),
        ));
    }
    Ok(())
}

pub fn validate_authoritative_value(field_type: &str, value: &Value) -> Result<(), RepositoryError> {
    match field_type {
        "temporal" => { parse_temporal(value)?; }
        "location" => { parse_location(value)?; }
        _ => {}
    }
    Ok(())
}

pub fn normalize_authoritative_value(field_type: &str, value: &Value) -> Result<Value, RepositoryError> {
    match field_type {
        "temporal" => Ok(parse_temporal(value)?.authoritative),
        "location" => Ok(parse_location(value)?.authoritative),
        _ => Ok(value.clone()),
    }
}

pub fn calculation_value(field_type: &str, value: Value) -> Value {
    if field_type == "temporal" {
        if let Value::Object(object) = &value {
            if let Some(Value::String(raw)) = object.get("value") {
                return Value::String(raw.clone());
            }
        }
    }
    value
}

pub fn clear_field_resolution(
    connection: &Connection,
    source_instance_id: &str,
    field_id: &str,
) -> Result<(), RepositoryError> {
    connection.execute(
        "DELETE FROM derived_relationships WHERE source_instance_id=?1 AND field_id=?2",
        params![source_instance_id, field_id],
    )?;
    Ok(())
}

pub fn clear_all_field_resolutions(connection: &Connection, field_id: &str) -> Result<(), RepositoryError> {
    connection.execute("DELETE FROM derived_relationships WHERE field_id=?1", [field_id])?;
    Ok(())
}

pub fn resolve_authoritative_value(
    connection: &Connection,
    source_instance_id: &str,
    field_id: &str,
    field_type: &str,
    value: &Value,
) -> Result<(), RepositoryError> {
    clear_field_resolution(connection, source_instance_id, field_id)?;
    match field_type {
        "temporal" => resolve_temporal(connection, source_instance_id, field_id, value),
        "location" => resolve_location(connection, source_instance_id, field_id, value),
        _ => Ok(()),
    }
}

pub fn load_relationships(connection: &Connection) -> Result<Vec<DerivedRelationshipRecord>, RepositoryError> {
    let mut statement = connection.prepare(
        "SELECT source_instance_id,target_instance_id,relation_kind,field_id,provenance_json
         FROM derived_relationships
         ORDER BY relation_kind,source_instance_id,target_instance_id,COALESCE(field_id,'')",
    )?;
    let rows = statement.query_map([], |row| Ok((
        row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, String>(2)?,
        row.get::<_, Option<String>>(3)?, row.get::<_, String>(4)?,
    )))?;
    rows.map(|row| -> Result<DerivedRelationshipRecord,RepositoryError> {
        let (source_instance_id,target_instance_id,relation_kind,field_id,provenance_json)=row?;
        Ok(DerivedRelationshipRecord {
            source_instance_id, target_instance_id, relation_kind, field_id,
            provenance: serde_json::from_str(&provenance_json)?,
        })
    }).collect()
}

pub fn integrity_errors(connection:&Connection)->Result<(i64,i64,i64),RepositoryError>{
    let mut reserved=0;
    for spec in TEMPLATE_SPECS{
        let valid:bool=connection.query_row(
            "SELECT EXISTS(SELECT 1 FROM templates
             WHERE id=?1 AND template_kind='intrinsic' AND intrinsic_key=?2
               AND intrinsic_display_name=?3 AND parent_template_id IS NULL)",
            params![spec.id,spec.key,spec.name],|row|row.get(0),
        )?;
        if !valid{reserved+=1;}
    }
    let canonical:i64=connection.query_row(
        "SELECT COUNT(*) FROM (
           SELECT templates.id FROM templates
           WHERE (template_kind='user' AND (intrinsic_key IS NOT NULL OR intrinsic_display_name IS NOT NULL))
              OR (template_kind='intrinsic' AND (intrinsic_key IS NULL OR intrinsic_display_name IS NULL OR parent_template_id IS NOT NULL))
           UNION ALL
           SELECT instances.id FROM instances
           JOIN templates ON templates.id=instances.template_id
           WHERE (templates.template_kind='user' AND (instances.canonical_key IS NOT NULL OR instances.intrinsic_display_name IS NOT NULL))
              OR (templates.template_kind='intrinsic' AND (instances.canonical_key IS NULL OR instances.intrinsic_display_name IS NULL))
           UNION ALL
           SELECT fields.id FROM fields
           WHERE (semantic_type='temporal' AND (field_type<>'datetime' OR formula_json IS NOT NULL))
              OR (semantic_type='location' AND (field_type<>'text' OR formula_json IS NOT NULL))
         )",[],|row|row.get(0),
    )?;
    let relationships:i64=connection.query_row(
        "SELECT COUNT(*) FROM derived_relationships relationship
         JOIN instances source ON source.id=relationship.source_instance_id
         JOIN instances target ON target.id=relationship.target_instance_id
         LEFT JOIN fields ON fields.id=relationship.field_id
         WHERE (relationship.field_id IS NULL AND (source.canonical_key IS NULL OR target.canonical_key IS NULL))
            OR (relationship.field_id IS NOT NULL AND (
                 COALESCE(fields.semantic_type,'')<>relationship.relation_kind OR
                 NOT EXISTS(SELECT 1 FROM instance_values value
                            WHERE value.instance_id=relationship.source_instance_id
                              AND value.field_id=relationship.field_id)
               ))",[],|row|row.get(0),
    )?;
    Ok((reserved,canonical,relationships))
}

#[derive(Debug)]
struct TemporalValue {
    year: i32,
    quarter: Option<u8>,
    month: Option<u8>,
    day: Option<u8>,
    authoritative: Value,
}

fn parse_temporal(value: &Value) -> Result<TemporalValue, RepositoryError> {
    let (raw, requested_precision) = match value {
        Value::String(raw) => (raw.trim().to_string(), None),
        Value::Object(object) => {
            let raw = object.get("value").and_then(Value::as_str).unwrap_or("").trim().to_string();
            let precision = object.get("precision").and_then(Value::as_str).map(|item| item.trim().to_ascii_lowercase());
            (raw, precision)
        }
        _ => return Err(RepositoryError::Governance(
            "A Temporal Field value must be an ISO date/date-time string or an object containing value and precision.".to_string()
        )),
    };
    if raw.is_empty() {
        return Err(RepositoryError::Governance("A Temporal Field value cannot be blank.".to_string()));
    }
    // ISO notation is ASCII. Validate this before slicing fixed byte positions so
    // malformed user input returns a governed error instead of panicking on UTF-8.
    if !raw.is_ascii() { return Err(temporal_format_error()); }
    let (year, quarter, month, day, detected_precision) = if raw.len() == 4 && raw.bytes().all(|byte| byte.is_ascii_digit()) {
        (parse_year(&raw)?, None, None, None, "year")
    } else if raw.len() == 7 && raw.as_bytes().get(4) == Some(&b'-') && raw.as_bytes().get(5) == Some(&b'Q') {
        let year = parse_year(&raw[..4])?;
        let quarter = parse_component(&raw[6..], 1, 4)?;
        (year, Some(quarter), None, None, "quarter")
    } else if raw.len() == 7 && raw.as_bytes().get(4) == Some(&b'-') {
        let year = parse_year(&raw[..4])?;
        let month = parse_component(&raw[5..7], 1, 12)?;
        (year, Some(((month - 1) / 3) + 1), Some(month), None, "month")
    } else if raw.len() >= 10 && raw.as_bytes().get(4) == Some(&b'-') && raw.as_bytes().get(7) == Some(&b'-') {
        let year = parse_year(&raw[..4])?;
        let month = parse_component(&raw[5..7], 1, 12)?;
        let day = parse_component(&raw[8..10], 1, days_in_month(year, month))?;
        if raw.len() > 10 { validate_time_suffix(&raw[10..])?; }
        (year, Some(((month - 1) / 3) + 1), Some(month), Some(day), if raw.len() > 10 { "datetime" } else { "date" })
    } else {
        return Err(temporal_format_error());
    };
    if let Some(precision) = requested_precision.as_deref() {
        if !matches!(precision, "year"|"quarter"|"month"|"date"|"datetime") {
            return Err(RepositoryError::Governance("Temporal precision must be year, quarter, month, date, or datetime.".to_string()));
        }
        if precision != detected_precision
            && !matches!((precision,detected_precision),("datetime","date")|("date","datetime")) {
            return Err(RepositoryError::Governance("Temporal precision does not match the supplied value.".to_string()));
        }
    }
    let authoritative = if let Value::Object(original) = value {
        let mut normalized = original.clone();
        normalized.insert("value".to_string(), Value::String(raw));
        normalized.insert("precision".to_string(), Value::String(requested_precision.unwrap_or_else(|| detected_precision.to_string())));
        Value::Object(normalized)
    } else { Value::String(raw) };
    Ok(TemporalValue { year, quarter, month, day, authoritative })
}

fn parse_year(raw: &str) -> Result<i32, RepositoryError> {
    if raw.len() != 4 || !raw.bytes().all(|byte| byte.is_ascii_digit()) {
        return Err(temporal_format_error());
    }
    let year = raw.parse::<i32>().map_err(|_| temporal_format_error())?;
    if !(1..=9999).contains(&year) { return Err(temporal_format_error()); }
    Ok(year)
}

fn parse_component(raw: &str, minimum: u8, maximum: u8) -> Result<u8, RepositoryError> {
    if raw.is_empty() || !raw.bytes().all(|byte| byte.is_ascii_digit()) {
        return Err(temporal_format_error());
    }
    let value = raw.parse::<u8>().map_err(|_| temporal_format_error())?;
    if !(minimum..=maximum).contains(&value) { return Err(temporal_format_error()); }
    Ok(value)
}

fn validate_time_suffix(raw: &str) -> Result<(), RepositoryError> {
    if !raw.is_ascii() || raw.len() < 6
        || !matches!(raw.as_bytes().first().copied(), Some(b'T' | b' '))
        || raw.as_bytes().get(3) != Some(&b':') {
        return Err(temporal_format_error());
    }
    parse_component(&raw[1..3], 0, 23)?;
    parse_component(&raw[4..6], 0, 59)?;
    let mut remainder = &raw[6..];
    if remainder.starts_with(':') {
        if remainder.len() < 3 { return Err(temporal_format_error()); }
        parse_component(&remainder[1..3], 0, 59)?;
        remainder = &remainder[3..];
        if remainder.starts_with('.') || remainder.starts_with(',') {
            remainder = &remainder[1..];
            let digits = remainder.bytes().take_while(|byte| byte.is_ascii_digit()).count();
            if digits == 0 { return Err(temporal_format_error()); }
            remainder = &remainder[digits..];
        }
    }
    if remainder.is_empty() || remainder == "Z" { return Ok(()); }
    if !matches!(remainder.as_bytes().first().copied(), Some(b'+' | b'-')) {
        return Err(temporal_format_error());
    }
    // Preserve ISO offsets in extended, basic, and hour-only notation.
    match remainder.len() {
        3 => { parse_component(&remainder[1..3], 0, 23)?; }
        5 => {
            parse_component(&remainder[1..3], 0, 23)?;
            parse_component(&remainder[3..5], 0, 59)?;
        }
        6 if remainder.as_bytes().get(3) == Some(&b':') => {
            parse_component(&remainder[1..3], 0, 23)?;
            parse_component(&remainder[4..6], 0, 59)?;
        }
        _ => return Err(temporal_format_error()),
    }
    Ok(())
}

fn temporal_format_error() -> RepositoryError {
    RepositoryError::Governance(
        "Temporal values must use ISO year, quarter, month, date, or date-time notation.".to_string()
    )
}

fn days_in_month(year: i32, month: u8) -> u8 {
    match month {
        1|3|5|7|8|10|12 => 31,
        4|6|9|11 => 30,
        2 if year % 400 == 0 || (year % 4 == 0 && year % 100 != 0) => 29,
        2 => 28,
        _ => 0,
    }
}

fn resolve_temporal(
    connection: &Connection,
    source_instance_id: &str,
    field_id: &str,
    value: &Value,
) -> Result<(), RepositoryError> {
    let parsed = parse_temporal(value)?;
    let year_key = format!("{:04}", parsed.year);
    let year = upsert_intrinsic_instance(connection, YEAR_TEMPLATE_ID, &year_key, &year_key)?;
    let mut leaf = year.clone();
    let mut leaf_key = year_key.clone();
    let mut leaf_label = year_key.clone();
    if let Some(quarter) = parsed.quarter {
        let quarter_key = format!("{}-Q{}", year_key, quarter);
        let quarter_label = format!("Q{} {}", quarter, year_key);
        let quarter_id = upsert_intrinsic_instance(connection, QUARTER_TEMPLATE_ID, &quarter_key, &quarter_label)?;
        upsert_hierarchy(connection, &quarter_id, &year, "temporal", &quarter_key, &year_key)?;
        leaf = quarter_id; leaf_key = quarter_key; leaf_label = quarter_label;
    }
    if let Some(month) = parsed.month {
        let month_key = format!("{}-{:02}", year_key, month);
        let month_label = format!("{} {}", month_name(month), year_key);
        let month_id = upsert_intrinsic_instance(connection, MONTH_TEMPLATE_ID, &month_key, &month_label)?;
        upsert_hierarchy(connection, &month_id, &leaf, "temporal", &month_key, &leaf_key)?;
        leaf = month_id; leaf_key = month_key; leaf_label = month_label;
    }
    if let (Some(month), Some(day)) = (parsed.month, parsed.day) {
        let date_key = format!("{}-{:02}-{:02}", year_key, month, day);
        let date_label = format!("{} {}, {}", month_name(month), day, year_key);
        let date_id = upsert_intrinsic_instance(connection, DATE_TEMPLATE_ID, &date_key, &date_label)?;
        upsert_hierarchy(connection, &date_id, &leaf, "temporal", &date_key, &leaf_key)?;
        leaf = date_id; leaf_key = date_key; leaf_label = date_label;
    }
    upsert_relationship(
        connection, source_instance_id, &leaf, "temporal", Some(field_id),
        json!({"kind":"fieldResolution","intrinsicKey":leaf_key,"label":leaf_label}),
    )
}

fn month_name(month: u8) -> &'static str {
    const NAMES: [&str; 12] = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    NAMES[(month.saturating_sub(1)) as usize]
}

#[derive(Debug)]
struct LocationValue {
    authoritative: Value,
    label: Option<String>,
    address_line: Option<String>,
    city: Option<String>,
    region: Option<String>,
    postal_code: Option<String>,
    country: Option<String>,
    country_code: Option<String>,
    latitude: Option<f64>,
    longitude: Option<f64>,
    provider: Option<String>,
    provider_id: Option<String>,
}

fn parse_location(value: &Value) -> Result<LocationValue, RepositoryError> {
    let object = value.as_object().ok_or_else(|| RepositoryError::Governance(
        "A Location Field value must be a structured location object.".to_string()
    ))?;
    let string = |key: &str| object.get(key).and_then(Value::as_str).map(str::trim).filter(|item| !item.is_empty()).map(ToOwned::to_owned);
    let number = |key: &str| object.get(key).and_then(Value::as_f64);
    let parsed = LocationValue {
        authoritative: Value::Object(normalized_location_object(object)),
        label: string("label"), address_line: string("addressLine"), city: string("city"),
        region: string("region"), postal_code: string("postalCode"), country: string("country"),
        country_code: string("countryCode").map(|item| item.to_ascii_uppercase()),
        latitude: number("latitude"), longitude: number("longitude"), provider: string("provider"),
        provider_id: string("providerId"),
    };
    if parsed.latitude.is_some_and(|value| !(-90.0..=90.0).contains(&value))
        || parsed.longitude.is_some_and(|value| !(-180.0..=180.0).contains(&value)) {
        return Err(RepositoryError::Governance("Location coordinates are outside their valid range.".to_string()));
    }
    if parsed.latitude.is_some() != parsed.longitude.is_some() {
        return Err(RepositoryError::Governance("Latitude and longitude must be supplied together.".to_string()));
    }
    if parsed.label.is_none() && parsed.address_line.is_none() && parsed.city.is_none()
        && parsed.region.is_none() && parsed.country.is_none() && parsed.country_code.is_none()
        && parsed.provider_id.is_none() && parsed.latitude.is_none() {
        return Err(RepositoryError::Governance("A Location Field needs a place name, geographic component, provider identity, or coordinates.".to_string()));
    }
    Ok(parsed)
}

fn normalized_location_object(original: &Map<String, Value>) -> Map<String, Value> {
    let mut normalized = original.clone();
    for key in ["label","addressLine","city","region","postalCode","country","provider","providerId"] {
        if let Some(Value::String(value)) = normalized.get_mut(key) { *value = value.trim().to_string(); }
    }
    if let Some(Value::String(value)) = normalized.get_mut("countryCode") { *value = value.trim().to_ascii_uppercase(); }
    normalized
}

fn resolve_location(
    connection: &Connection,
    source_instance_id: &str,
    field_id: &str,
    value: &Value,
) -> Result<(), RepositoryError> {
    let parsed = parse_location(value)?;
    let mut leaf: Option<(String,String,String)> = None;
    if parsed.country.is_some() || parsed.country_code.is_some() {
        let label = parsed.country.clone().or_else(|| parsed.country_code.clone()).unwrap();
        let key = parsed.country_code.as_ref().map(|code| format!("code:{}", code))
            .unwrap_or_else(|| format!("name:{}", canonical_text(&label)));
        let id = upsert_intrinsic_instance(connection, COUNTRY_TEMPLATE_ID, &key, &label)?;
        leaf = Some((id,key,label));
    }
    if let Some(label) = parsed.region.clone() {
        let parent_key = leaf.as_ref().map(|item| item.1.as_str()).unwrap_or("world");
        let key = format!("{}/region:{}", parent_key, canonical_text(&label));
        let id = upsert_intrinsic_instance(connection, REGION_TEMPLATE_ID, &key, &label)?;
        if let Some((parent_id,parent_key,_)) = &leaf { upsert_hierarchy(connection,&id,parent_id,"location",&key,parent_key)?; }
        leaf = Some((id,key,label));
    }
    if let Some(label) = parsed.city.clone() {
        let parent_key = leaf.as_ref().map(|item| item.1.as_str()).unwrap_or("world");
        let key = format!("{}/city:{}", parent_key, canonical_text(&label));
        let id = upsert_intrinsic_instance(connection, CITY_TEMPLATE_ID, &key, &label)?;
        if let Some((parent_id,parent_key,_)) = &leaf { upsert_hierarchy(connection,&id,parent_id,"location",&key,parent_key)?; }
        leaf = Some((id,key,label));
    }
    let needs_place = parsed.address_line.is_some() || parsed.latitude.is_some()
        || (parsed.provider.is_some() && parsed.provider_id.is_some())
        || (leaf.is_none() && (parsed.label.is_some() || parsed.provider_id.is_some()));
    if needs_place {
        let label = parsed.label.clone().or_else(|| parsed.address_line.clone()).unwrap_or_else(|| "Pinned location".to_string());
        let key = if let (Some(provider),Some(provider_id)) = (&parsed.provider,&parsed.provider_id) {
            format!("provider:{}/{}",canonical_text(provider),canonical_text(provider_id))
        } else if let (Some(latitude),Some(longitude)) = (parsed.latitude,parsed.longitude) {
            format!("coordinates:{latitude:.6},{longitude:.6}")
        } else {
            let parent_key = leaf.as_ref().map(|item| item.1.as_str()).unwrap_or("world");
            format!("{}/address:{}|{}", parent_key, canonical_text(parsed.address_line.as_deref().unwrap_or(&label)), canonical_text(parsed.postal_code.as_deref().unwrap_or("")))
        };
        let id = upsert_intrinsic_instance(connection, ADDRESS_TEMPLATE_ID, &key, &label)?;
        if let Some((parent_id,parent_key,_)) = &leaf { upsert_hierarchy(connection,&id,parent_id,"location",&key,parent_key)?; }
        leaf = Some((id,key,label));
    }
    let (leaf_id,leaf_key,leaf_label) = leaf.ok_or_else(|| RepositoryError::Governance(
        "The location could not be resolved to an intrinsic geographic level.".to_string()
    ))?;
    upsert_relationship(
        connection, source_instance_id, &leaf_id, "location", Some(field_id),
        json!({"kind":"fieldResolution","intrinsicKey":leaf_key,"label":leaf_label,"location":parsed.authoritative}),
    )
}

fn canonical_text(value: &str) -> String {
    let mut result = String::new();
    let mut separator = false;
    for character in value.trim().to_lowercase().chars() {
        if character.is_alphanumeric() {
            if separator && !result.is_empty() { result.push('-'); }
            separator = false;
            result.push(character);
        } else { separator = true; }
    }
    result
}

fn upsert_intrinsic_instance(
    connection: &Connection,
    template_id: &str,
    canonical_key: &str,
    display_name: &str,
) -> Result<String, RepositoryError> {
    if let Some(id) = connection.query_row(
        "SELECT id FROM instances WHERE template_id=?1 AND canonical_key=?2",
        params![template_id,canonical_key],
        |row| row.get::<_,String>(0),
    ).optional()? {
        connection.execute(
            "UPDATE instances SET intrinsic_display_name=?1,updated_at=CURRENT_TIMESTAMP WHERE id=?2",
            params![display_name,id],
        )?;
        return Ok(id);
    }
    let id = stable_id("instance_intrinsic", &format!("{template_id}\0{canonical_key}"));
    let stored_name = format!("__clade_intrinsic_instance__{id}");
    connection.execute(
        "INSERT INTO instances(
           id,name,template_id,notes,completed,canonical_key,intrinsic_display_name
         ) VALUES(?1,?2,?3,'',1,?4,?5)",
        params![id,stored_name,template_id,canonical_key,display_name],
    )?;
    Ok(id)
}

fn upsert_hierarchy(
    connection: &Connection,
    child_id: &str,
    parent_id: &str,
    relation_kind: &str,
    child_key: &str,
    parent_key: &str,
) -> Result<(), RepositoryError> {
    upsert_relationship(
        connection, child_id, parent_id, relation_kind, None,
        json!({"kind":"intrinsicHierarchy","sourceIntrinsicKey":child_key,"targetIntrinsicKey":parent_key}),
    )
}

fn upsert_relationship(
    connection: &Connection,
    source_instance_id: &str,
    target_instance_id: &str,
    relation_kind: &str,
    field_id: Option<&str>,
    provenance: Value,
) -> Result<(), RepositoryError> {
    let id = stable_id("derived_relationship", &format!(
        "{source_instance_id}\0{target_instance_id}\0{relation_kind}\0{}", field_id.unwrap_or("")
    ));
    connection.execute(
        "INSERT INTO derived_relationships(
           id,source_instance_id,target_instance_id,relation_kind,field_id,provenance_json
         ) VALUES(?1,?2,?3,?4,?5,?6)
         ON CONFLICT(id) DO UPDATE SET provenance_json=excluded.provenance_json,updated_at=CURRENT_TIMESTAMP",
        params![id,source_instance_id,target_instance_id,relation_kind,field_id,serde_json::to_string(&provenance)?],
    )?;
    Ok(())
}

fn stable_id(prefix: &str, material: &str) -> String {
    let digest = Sha256::digest(material.as_bytes());
    let suffix=digest[..16].iter().map(|byte|format!("{byte:02x}")).collect::<Vec<_>>().join("");
    format!("{prefix}_{suffix}")
}

#[cfg(test)]
mod tests {
    use super::*;
    use super::super::{Operation, OperationResult, Repository};

    fn commit(repository: &mut Repository, operation: Operation) -> OperationResult {
        let revision = repository.get_workspace_state().unwrap().workspace.revision;
        repository.commit_operation(operation, revision).unwrap()
    }

    fn source_fixture(field_type: &str) -> (Repository, String, Vec<String>) {
        let mut repository = Repository::open_in_memory().unwrap();
        let result = commit(&mut repository, Operation::CreateTemplate {
            name: "Source".to_string(), definition: String::new(),
            parent_template_id: None, naming_convention: "unique".to_string(),
        });
        let template_id = result.state.templates.iter().find(|item| item.name == "Source").unwrap().id.clone();
        let result = commit(&mut repository, Operation::CreateField {
            name: "Authoritative Value".to_string(), field_type: field_type.to_string(),
            allowed_target_template_id: None, role: "ordinary".to_string(),
            definition: String::new(), required: false, template_id: Some(template_id.clone()), position: None,
        });
        let field_id = result.state.fields[0].id.clone();
        let mut sources = Vec::new();
        for name in ["First source", "Second source"] {
            let result = commit(&mut repository, Operation::CreateInstance {
                template_id: template_id.clone(), name: name.to_string(), notes: String::new(),
            });
            sources.push(result.state.instances.iter().find(|item| item.name == name).unwrap().id.clone());
        }
        (repository, field_id, sources)
    }

    #[test]
    fn temporal_validation_preserves_complete_valid_iso_values() {
        for raw in [
            "0001", "9999", "2026-Q3", "2026-08", "2024-02-29",
            "2026-08-25T09:30", "2026-08-25 09:30:00", "2026-08-25T09:30Z",
            "2026-08-25T09:30:59.123456789Z", "2026-08-25T09:30:59,25",
            "2026-08-25T09:30:00-06:00", "2026-08-25T09:30+0530", "2026-08-25T09:30+05",
        ] {
            let value = json!(raw);
            assert_eq!(normalize_authoritative_value("temporal", &value).unwrap(), value, "{raw}");
        }
        let value = json!({"value":"2026-08-25T09:30:59.125-06:00","precision":"datetime"});
        assert_eq!(normalize_authoritative_value("temporal", &value).unwrap(), value);
    }

    #[test]
    fn temporal_validation_rejects_malformed_clock_calendar_and_unicode_without_panicking() {
        for raw in [
            "2026-08-💀", "2026-08-é", "2026-08-25T09:💀", "2026-08-25T09:30é",
            "+026-08-25", "2026-+8-25", "2026-08-+2", "2026-08-25T+9:30",
            "0000", "2026-Q5", "2026-13", "2026-02-29", "2026-04-31",
            "2026-08-25T24:00", "2026-08-25T09:60", "2026-08-25T09:30:60",
            "2026-08-25T09:30garbage", "2026-08-25T09:30:0", "2026-08-25T09:30:",
            "2026-08-25T09:30:00.", "2026-08-25T09:30:00.Z", "2026-08-25T09:30.5",
            "2026-08-25T09:30Zjunk", "2026-08-25T09:30+24:00", "2026-08-25T09:30-06:60",
            "2026-08-25T09:30+6:00", "2026-08-25T09:30+060", "2026-08-25T09:30+06:00junk",
        ] {
            assert!(matches!(parse_temporal(&json!(raw)), Err(RepositoryError::Governance(_))), "{raw}");
        }
    }

    #[test]
    fn rejected_temporal_edit_preserves_value_resolution_history_and_revision() {
        let (mut repository, field_id, sources) = source_fixture("temporal");
        commit(&mut repository, Operation::SetInstanceValue {
            instance_id: sources[0].clone(), field_id: field_id.clone(),
            value: json!({"value":"2026-08-25T09:30:00","precision":"datetime"}),
        });
        let before = repository.export_workspace_json().unwrap();
        let revision = repository.get_workspace_state().unwrap().workspace.revision;
        for raw in ["2026-08-💀", "2026-08-25T09:30:99", "2026-08-25T09:30garbage"] {
            let operation = Operation::SetInstanceValue {
                instance_id: sources[0].clone(), field_id: field_id.clone(), value: json!(raw),
            };
            assert!(repository.commit_operation(operation, revision).is_err(), "{raw}");
            assert_eq!(repository.export_workspace_json().unwrap(), before, "{raw}");
        }
        assert!(repository.integrity_audit().unwrap().valid);
    }

    #[test]
    fn precise_locations_reuse_the_same_place_when_geographic_context_is_added() {
        for (precise, canonical_key) in [
            (json!({"label":"Depot","latitude":40.7608,"longitude":-111.8910}), "coordinates:40.760800,-111.891000"),
            (json!({"label":"Depot","provider":"test-map","providerId":"place-42"}), "provider:test-map/place-42"),
        ] {
            let (mut repository, field_id, sources) = source_fixture("location");
            let result = commit(&mut repository, Operation::SetInstanceValue {
                instance_id: sources[0].clone(), field_id: field_id.clone(), value: precise.clone(),
            });
            let original_place_id = result.state.instances.iter()
                .find(|item| item.canonical_key.as_deref() == Some(canonical_key)).unwrap().id.clone();
            let mut contextual = precise;
            let geography = json!({"city":"Salt Lake City","region":"Utah","country":"United States","countryCode":"US"});
            contextual.as_object_mut().unwrap().extend(geography.as_object().unwrap().clone());
            for source in &sources {
                commit(&mut repository, Operation::SetInstanceValue {
                    instance_id: source.clone(), field_id: field_id.clone(), value: contextual.clone(),
                });
            }
            let state = repository.get_workspace_state().unwrap();
            assert_eq!(state.summary.intrinsic_instances, 4);
            let place = state.instances.iter().find(|item| item.id == original_place_id).unwrap();
            assert_eq!(place.template_id, ADDRESS_TEMPLATE_ID);
            let city = state.instances.iter().find(|item| item.template_id == CITY_TEMPLATE_ID).unwrap();
            for source in &sources {
                let edge = state.derived_relationships.iter().find(|edge|
                    edge.source_instance_id == *source && edge.field_id.as_deref() == Some(field_id.as_str())
                ).unwrap();
                assert_eq!(edge.target_instance_id, place.id);
                assert_eq!(edge.provenance["location"], contextual);
            }
            assert!(state.derived_relationships.iter().any(|edge|
                edge.source_instance_id == place.id && edge.target_instance_id == city.id && edge.field_id.is_none()
            ));
            assert_eq!(state.derived_relationships.iter().filter(|edge| edge.field_id.is_none()).count(), 3);

            // Removing precise information changes only this source's resolution;
            // the shared place remains available to the other source.
            let result = commit(&mut repository, Operation::SetInstanceValue {
                instance_id: sources[0].clone(), field_id: field_id.clone(), value: geography,
            });
            assert_eq!(result.state.summary.intrinsic_instances, 4);
            assert!(result.state.derived_relationships.iter().any(|edge|
                edge.source_instance_id == sources[0] && edge.target_instance_id == city.id
                    && edge.field_id.as_deref() == Some(field_id.as_str())
            ));
            assert!(result.state.derived_relationships.iter().any(|edge|
                edge.source_instance_id == sources[1] && edge.target_instance_id == place.id
                    && edge.field_id.as_deref() == Some(field_id.as_str())
            ));
            assert!(repository.integrity_audit().unwrap().valid);
        }
    }
}
