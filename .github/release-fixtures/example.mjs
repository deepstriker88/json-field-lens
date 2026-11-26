import {compileProjection} from 'json-field-lens';const {fields,input}={
  "fields": {
    "id": {
      "path": [
        "id"
      ],
      "type": "string"
    }
  },
  "input": {
    "id": "001",
    "private": "not included"
  }
};console.log(JSON.stringify(compileProjection(fields)(input),null,2));