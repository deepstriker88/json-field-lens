# JSON Field Lens

Turn a nested API response into a flat object with just the fields your app needs. Define where each value comes from, what to call it, and which type to expect in a single map.

## What it does

Selects required scalar values from parsed JSON, checks their types, and returns a new object with your chosen field names. You can store the map as JSON and reuse it across calls.

## Quick start

From this package folder, create and install the local archive in a scratch project.

```sh
npm pack
archive="$PWD/json-field-lens-0.1.0.tgz"
demo_dir="$(mktemp -d)"
cd "$demo_dir"
npm init -y >/dev/null
npm install --offline --no-audit --no-fund "$archive"
cat > demo.mjs <<'JS'
import { compileProjection } from 'json-field-lens'

const project = compileProjection({
  trackingId: { path: ['id'], type: 'string' },
  destination: { path: ['delivery', 'city'], type: 'string' }
})

const input = JSON.parse('{"id":"A42","delivery":{"city":"Busan","street":"Private"}}')
console.log(JSON.stringify(project(input)))
JS
node demo.mjs
```

Expected output

```json
{"trackingId":"A42","destination":"Busan"}
```

## Common examples

Use separate path segments for nesting. A dot inside a segment is part of the field name.

```js
import { compileProjection } from 'json-field-lens'

const project = compileProjection({
  enabled: { path: ['flags', 'dispatch.enabled'], type: 'boolean' }
})
console.log(project({ flags: { 'dispatch.enabled': false } })) // { enabled: false }
```

The rule object can also come from a developer-owned JSON file parsed with `JSON.parse`.

## API

`compileProjection(fields)` accepts an object mapping each output name to `{ path, type }`. Paths have 1 to 8 string segments. Each map has 1 to 64 output fields. Output names and path segments have 1 to 128 JavaScript string code units.

The returned `project(input)` function expects a parsed JSON object and returns a fresh, flat object. Types are `string`, `number` (finite), `boolean`, and `null`. All selected values are required. Invalid rules, missing paths and wrong types throw. Fix the input or rule and call again.

## Requirements

Node.js 22 or later, npm for the local installation steps, and zero runtime dependencies. Import the package from an ES module.

## Security and limitations

Use trusted rules and input from `JSON.parse`. The library reads own enumerable data fields in both rule maps and input, rejecting selected accessors without invoking them. Paths must be dense ordinary arrays. It rejects `__proto__`, `constructor`, and `prototype` as rule keys or path segments. Selected values pass through unchanged. Review what each rule exposes and cap incoming JSON size before parsing.

This API handles scalar fields inside objects. Arrays, class instances, getters, optional fields, coercion and whole-record validation are outside its scope.

## Troubleshooting

- **Missing own data field** means a segment did not resolve inside an object. Check spelling, nesting and whether the field exists.
- **Expected string, number, boolean or null** means the selected value has a different type. Fix upstream data or change the rule to match the intended contract.
- **Cannot find package** means the demo may be running outside the scratch directory where you installed the archive.


## Installation and support

Install the included .tgz archive using `npm install --offline --ignore-scripts ./json-field-lens-0.1.0.tgz` from a fresh local project (Node.js 22+). Use the included archive and `npx --no-install` to avoid downloading a different version.

```sh
node --input-type=module -e "import {compileProjection} from 'json-field-lens'; console.log(compileProjection({id:{path:['id'],type:'string'}})({id:'001'}))"
```

Use synthetic or redacted inputs in bug reports. Optional support: https://buymeacoffee.com/eztoolgo (no entitlement or subscription).

## Local browser review

Browser review accepts JSON text only; the shared compiler receives parsed JSON, which cannot contain proxies or getters. Node API retains the actual node:util proxy guard. Browser input is capped at 256 KiB. No upload or account.

## Download and run

Use the versioned download ZIP attached to the corresponding release. Extract the complete archive and open index.html for the local interface and setup steps. No account or subscription is required.
