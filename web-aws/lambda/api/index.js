// Public REST API (api/v1.js) and the visitor-location helper (api/geo.js) on AWS, behind CloudFront.
// geo.js reads Vercel's x-vercel-ip-* headers; CloudFront's CloudFront-Viewer-* headers carry the same facts.
"use strict";
const { wrap } = require("./adapter");
const v1 = wrap(require("./api/v1.js"));
const geo = wrap(require("./api/geo.js"));

exports.handler = async (event) => {
  const h = event.headers || {};
  if ((event.rawPath || "") === "/api/geo") {
    const g = Object.assign({}, h, {
      "x-vercel-ip-country": h["cloudfront-viewer-country"] || "",
      "x-vercel-ip-city": h["cloudfront-viewer-city"] || "",
      "x-vercel-ip-country-region": h["cloudfront-viewer-country-region"] || "",
    });
    return geo(Object.assign({}, event, { headers: g }));
  }
  return v1(event);
};
