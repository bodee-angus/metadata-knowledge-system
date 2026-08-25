use serde_json::{Number, Value};
use std::collections::HashSet;

pub const FUNCTION_RESULT_TYPES: &[&str] = &["text", "number", "checkbox", "date", "datetime", "duration"];

pub fn normalize_result_type(value: &str) -> Result<String, String> {
    let compact = value.trim().to_ascii_lowercase().replace([' ', '-', '_'], "");
    let result = match compact.as_str() {
        "text" => "text",
        "number" => "number",
        "checkbox" | "boolean" | "bool" => "checkbox",
        "date" => "date",
        "datetime" => "datetime",
        "duration" => "duration",
        _ => return Err(format!("Unsupported Function result type: {value}.")),
    };
    Ok(result.to_string())
}

fn expression<'a>(formula: &'a Value) -> Result<&'a Value, String> {
    if formula.get("version").and_then(Value::as_i64).unwrap_or(1) != 1 {
        return Err("Unsupported Function formula version.".to_string());
    }
    formula.get("expression").ok_or_else(|| "A Function formula requires an expression.".to_string())
}

fn collect_dependencies(node: &Value, result: &mut Vec<String>, seen: &mut HashSet<String>) -> Result<(), String> {
    let kind = node.get("kind").and_then(Value::as_str)
        .ok_or_else(|| "Every formula expression requires a kind.".to_string())?;
    match kind {
        "field" => {
            let id = node.get("fieldId").and_then(Value::as_str).unwrap_or("").trim();
            if id.is_empty() { return Err("A Field reference is missing its stable ID.".to_string()); }
            if seen.insert(id.to_string()) { result.push(id.to_string()); }
        }
        "literal" => {
            if !node.get("value").is_some() { return Err("A literal expression is missing its value.".to_string()); }
        }
        "call" => {
            let name = node.get("name").and_then(Value::as_str).unwrap_or("").trim();
            if !supported_call(name) { return Err(format!("Unsupported formula function: {name}.")); }
            let args = node.get("args").and_then(Value::as_array)
                .ok_or_else(|| format!("Function {name} requires an argument list."))?;
            validate_arity(name, args.len())?;
            for argument in args { collect_dependencies(argument, result, seen)?; }
        }
        _ => return Err(format!("Unsupported formula expression kind: {kind}.")),
    }
    Ok(())
}

pub fn dependencies(formula: &Value) -> Result<Vec<String>, String> {
    let mut result = Vec::new();
    collect_dependencies(expression(formula)?, &mut result, &mut HashSet::new())?;
    Ok(result)
}

fn supported_call(name: &str) -> bool {
    matches!(name,
        "duration_between" | "add" | "subtract" | "multiply" | "divide" |
        "average" | "min" | "max" | "concat" | "count" | "date_add" |
        "equals" | "greater_than" | "less_than" | "if" | "round" |
        "and" | "or" | "not"
    )
}

fn validate_arity(name: &str, count: usize) -> Result<(), String> {
    let valid = match name {
        "duration_between" | "subtract" | "divide" | "equals" | "greater_than" | "less_than" => count == 2,
        "date_add" => count == 3,
        "count" | "not" => count == 1,
        "if" => count == 3,
        "round" => (1..=2).contains(&count),
        "add" | "multiply" | "concat" | "and" | "or" => count >= 2,
        "average" | "min" | "max" => count >= 1,
        _ => false,
    };
    if valid { Ok(()) } else { Err(format!("Function {name} received {count} argument(s), which is not valid.")) }
}

pub fn inferred_result_type(formula: &Value) -> Result<Option<String>, String> {
    let node = expression(formula)?;
    let kind = node.get("kind").and_then(Value::as_str).unwrap_or("");
    if kind != "call" { return Ok(None); }
    let name = node.get("name").and_then(Value::as_str).unwrap_or("");
    Ok(Some(match name {
        "duration_between" => "duration",
        "add" | "subtract" | "multiply" | "divide" | "average" | "min" | "max" | "count" | "round" => "number",
        "concat" => "text",
        "date_add" => "datetime",
        "equals" | "greater_than" | "less_than" | "and" | "or" | "not" => "checkbox",
        "if" => return Ok(None),
        _ => return Err(format!("Unsupported formula function: {name}.")),
    }.to_string()))
}

pub fn validate_formula(formula: &Value, result_type: &str) -> Result<Vec<String>, String> {
    let dependencies = dependencies(formula)?;
    let normalized = normalize_result_type(result_type)?;
    if let Some(inferred) = inferred_result_type(formula)? {
        if inferred != normalized && !(inferred == "datetime" && normalized == "date") {
            return Err(format!("This formula returns {inferred}, but the Function Field is configured to return {normalized}."));
        }
    }
    Ok(dependencies)
}

fn number(value: &Value) -> Result<f64, String> {
    value.as_f64().ok_or_else(|| "This formula requires a numeric value.".to_string())
}

fn bool_value(value: &Value) -> Result<bool, String> {
    value.as_bool().ok_or_else(|| "This formula requires a checkbox value.".to_string())
}

fn to_text(value: &Value) -> String {
    match value {
        Value::Null => String::new(),
        Value::String(value) => value.clone(),
        Value::Bool(value) => if *value { "Yes".to_string() } else { "No".to_string() },
        Value::Number(value) => value.to_string(),
        Value::Array(values) => values.iter().map(to_text).collect::<Vec<_>>().join(", "),
        Value::Object(_) => value.to_string(),
    }
}

fn json_number(value: f64) -> Result<Value, String> {
    if !value.is_finite() { return Err("The calculation did not produce a finite number.".to_string()); }
    Number::from_f64(value).map(Value::Number).ok_or_else(|| "The calculation did not produce a valid number.".to_string())
}

fn duration_unit(value:&Value)->Result<f64,String>{
    match value.as_str().unwrap_or("").trim().to_ascii_lowercase().as_str(){
        "millisecond"|"milliseconds"=>Ok(1.0),
        "second"|"seconds"=>Ok(1_000.0),
        "minute"|"minutes"=>Ok(60_000.0),
        "hour"|"hours"=>Ok(3_600_000.0),
        "day"|"days"=>Ok(86_400_000.0),
        "week"|"weeks"=>Ok(604_800_000.0),
        _=>Err("date_add requires milliseconds, seconds, minutes, hours, days, or weeks.".to_string()),
    }
}

fn parse_date_part(value: &str) -> Result<(i64, i64, i64), String> {
    let date = value.get(0..10).ok_or_else(|| "A date value is malformed.".to_string())?;
    let mut parts = date.split('-');
    let year = parts.next().and_then(|part|part.parse::<i64>().ok()).ok_or_else(|| "A date year is malformed.".to_string())?;
    let month = parts.next().and_then(|part|part.parse::<i64>().ok()).ok_or_else(|| "A date month is malformed.".to_string())?;
    let day = parts.next().and_then(|part|part.parse::<i64>().ok()).ok_or_else(|| "A date day is malformed.".to_string())?;
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) { return Err("A date value is outside the supported calendar range.".to_string()); }
    Ok((year, month, day))
}

// Howard Hinnant's civil calendar conversion, adapted for whole UTC-like local days.
fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    let year = year - if month <= 2 { 1 } else { 0 };
    let era = if year >= 0 { year } else { year - 399 } / 400;
    let yoe = year - era * 400;
    let shifted_month = month + if month > 2 { -3 } else { 9 };
    let doy = (153 * shifted_month + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
}

fn civil_from_days(days: i64) -> (i64, i64, i64) {
    let z = days + 719468;
    let era = if z >= 0 { z } else { z - 146096 } / 146097;
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let mut year = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = mp + if mp < 10 { 3 } else { -9 };
    year += if month <= 2 { 1 } else { 0 };
    (year, month, day)
}

fn parse_datetime(value: &str) -> Result<i64, String> {
    let (year, month, day) = parse_date_part(value)?;
    let mut milliseconds = days_from_civil(year, month, day) * 86_400_000;
    if value.len() > 10 {
        let time = value.get(11..).unwrap_or("").trim_end_matches('Z');
        let mut parts = time.split(':');
        let hour = parts.next().and_then(|part|part.parse::<i64>().ok()).unwrap_or(0);
        let minute = parts.next().and_then(|part|part.parse::<i64>().ok()).unwrap_or(0);
        let second = parts.next().and_then(|part|part.split('.').next()).and_then(|part|part.parse::<i64>().ok()).unwrap_or(0);
        if hour > 23 || minute > 59 || second > 59 { return Err("A time value is outside the supported clock range.".to_string()); }
        milliseconds += hour * 3_600_000 + minute * 60_000 + second * 1_000;
    }
    Ok(milliseconds)
}

fn format_datetime(milliseconds: i64) -> String {
    let days = milliseconds.div_euclid(86_400_000);
    let remainder = milliseconds.rem_euclid(86_400_000);
    let (year, month, day) = civil_from_days(days);
    let hour = remainder / 3_600_000;
    let minute = (remainder % 3_600_000) / 60_000;
    let second = (remainder % 60_000) / 1_000;
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}")
}

fn compare_values(left: &Value, right: &Value) -> Result<std::cmp::Ordering, String> {
    if let (Some(left), Some(right)) = (left.as_f64(), right.as_f64()) {
        return left.partial_cmp(&right).ok_or_else(|| "Values could not be compared.".to_string());
    }
    if let (Some(left), Some(right)) = (left.as_str(), right.as_str()) { return Ok(left.cmp(right)); }
    Err("The compared values must share a compatible type.".to_string())
}

fn evaluate_node<F>(node: &Value, resolve: &mut F) -> Result<Option<Value>, String>
where F: FnMut(&str) -> Result<Option<Value>, String> {
    match node.get("kind").and_then(Value::as_str).unwrap_or("") {
        "field" => resolve(node.get("fieldId").and_then(Value::as_str).unwrap_or("")),
        "literal" => Ok(Some(node.get("value").cloned().unwrap_or(Value::Null))),
        "call" => {
            let name = node.get("name").and_then(Value::as_str).unwrap_or("");
            let nodes = node.get("args").and_then(Value::as_array).ok_or_else(|| "A formula call requires arguments.".to_string())?;
            validate_arity(name, nodes.len())?;
            let mut args = Vec::with_capacity(nodes.len());
            for argument in nodes {
                args.push(evaluate_node(argument, resolve)?.unwrap_or(Value::Null));
            }
            if name != "count" && args.iter().any(is_blank) {
                return Ok(None);
            }
            let result = match name {
                "duration_between" => json_number((parse_datetime(args[1].as_str().unwrap_or(""))? - parse_datetime(args[0].as_str().unwrap_or(""))?) as f64)?,
                "add" => json_number(args.iter().map(number).collect::<Result<Vec<_>,_>>()?.iter().sum())?,
                "subtract" => json_number(number(&args[0])? - number(&args[1])?)?,
                "multiply" => json_number(args.iter().map(number).collect::<Result<Vec<_>,_>>()?.iter().product())?,
                "divide" => { let divisor=number(&args[1])?; if divisor==0.0{return Err("Division by zero is undefined.".to_string());} json_number(number(&args[0])?/divisor)? },
                "average" => { let values=args.iter().map(number).collect::<Result<Vec<_>,_>>()?; json_number(values.iter().sum::<f64>()/values.len() as f64)? },
                "min" => json_number(args.iter().map(number).collect::<Result<Vec<_>,_>>()?.into_iter().fold(f64::INFINITY,f64::min))?,
                "max" => json_number(args.iter().map(number).collect::<Result<Vec<_>,_>>()?.into_iter().fold(f64::NEG_INFINITY,f64::max))?,
                "concat" => Value::String(args.iter().map(to_text).collect::<Vec<_>>().join("")),
                "count" => {
                    let count=args[0].as_array().map(Vec::len)
                        .unwrap_or_else(||if is_blank(&args[0]){0}else{1});
                    Value::Number(Number::from(count as u64))
                },
                "date_add" => {
                    let source=args[0].as_str().unwrap_or("");
                    let start=parse_datetime(source)?;
                    let offset=(number(&args[1])?*duration_unit(&args[2])?).round() as i64;
                    Value::String(format_datetime(start+offset))
                },
                "equals" => Value::Bool(args[0] == args[1]),
                "greater_than" => Value::Bool(compare_values(&args[0],&args[1])?.is_gt()),
                "less_than" => Value::Bool(compare_values(&args[0],&args[1])?.is_lt()),
                "if" => if bool_value(&args[0])? { args[1].clone() } else { args[2].clone() },
                "round" => {
                    let digits=args.get(1).map(number).transpose()?.unwrap_or(0.0)
                        .trunc().clamp(0.0,12.0) as i32;
                    let factor=10_f64.powi(digits);
                    json_number((number(&args[0])?*factor).round()/factor)?
                },
                "and" => Value::Bool(args.iter().map(bool_value).collect::<Result<Vec<_>,_>>()?.into_iter().all(|value|value)),
                "or" => Value::Bool(args.iter().map(bool_value).collect::<Result<Vec<_>,_>>()?.into_iter().any(|value|value)),
                "not" => Value::Bool(!bool_value(&args[0])?),
                _ => return Err(format!("Unsupported formula function: {name}.")),
            };
            Ok(Some(result))
        }
        kind => Err(format!("Unsupported formula expression kind: {kind}.")),
    }
}

fn is_blank(value:&Value)->bool{
    value.is_null()
        || value.as_str().is_some_and(|text|text.trim().is_empty())
        || value.as_array().is_some_and(Vec::is_empty)
}

pub fn evaluate<F>(formula: &Value, mut resolve: F) -> Result<Option<Value>, String>
where F: FnMut(&str) -> Result<Option<Value>, String> {
    evaluate_node(expression(formula)?, &mut resolve)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn field(id:&str)->Value{json!({"kind":"field","fieldId":id})}
    fn literal(value:Value)->Value{json!({"kind":"literal","value":value})}
    fn formula(expression:Value)->Value{json!({"version":1,"expression":expression})}

    #[test]
    fn duration_between_returns_milliseconds(){
        let value=formula(json!({"kind":"call","name":"duration_between","args":[field("start"),field("end")]}));
        let result=evaluate(&value,|id|Ok(Some(match id{
            "start"=>json!("2026-08-24T09:00:00"),
            "end"=>json!("2026-08-24T10:30:00"),
            _=>Value::Null,
        }))).unwrap();
        assert_eq!(result,Some(json!(5_400_000.0)));
    }

    #[test]
    fn nested_arithmetic_is_deterministic(){
        let value=formula(json!({"kind":"call","name":"divide","args":[
            {"kind":"call","name":"multiply","args":[field("distance"),literal(json!(2))]},
            literal(json!(4))
        ]}));
        assert_eq!(evaluate(&value,|_|Ok(Some(json!(12)))).unwrap(),Some(json!(6.0)));
    }

    #[test]
    fn missing_required_inputs_produce_no_value(){
        let value=formula(json!({"kind":"call","name":"add","args":[field("present"),field("missing")]}));
        assert_eq!(evaluate(&value,|id|Ok((id=="present").then(||json!(3)))).unwrap(),None);
    }

    #[test]
    fn date_add_uses_amount_and_unit_arguments(){
        let value=formula(json!({"kind":"call","name":"date_add","args":[
            literal(json!("2026-08-24T08:00:00")),literal(json!(2)),literal(json!("hours"))
        ]}));
        assert_eq!(evaluate(&value,|_|Ok(None)).unwrap(),Some(json!("2026-08-24T10:00:00")));
    }
}
