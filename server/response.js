import { createHash } from 'node:crypto';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import Negotiator from 'negotiator';

// Build once for immutable resources. Keep identity available for clients
// without compression and negotiate the same representation for HEAD.
export function prepareResponse(type, data) {
  const identity = Buffer.from(data);
  // Spend extra compression time once at startup on large payloads such
  // as the catalog and JS bundles. Keep per-route HTML inexpensive.
  const quality = identity.length >= 64 * 1024 ? 10 : identity.length > 32768 ? 8 : 5;
  const variants = {
    identity,
    gzip: gzipSync(identity),
    br: brotliCompressSync(identity, {
      params: { [constants.BROTLI_PARAM_QUALITY]: quality },
    }),
  };
  const tags = {};
  for (const [name, body] of Object.entries(variants)) {
    tags[name] = `"${createHash('sha256').update(body).digest('base64')}"`;
  }
  // Respect the client's q values. When tied, prefer the smallest
  // representation, regardless of the order of the Accept-Encoding list.
  const encodings = Object.keys(variants).sort((a, b) => variants[a].length - variants[b].length);
  return (req, res) => {
    res.vary('Accept-Encoding');
    const encoding = req.headers['accept-encoding']
      ? new Negotiator(req).encoding(encodings, { preferred: encodings })
      : 'identity';
    if (!encoding) return res.sendStatus(406);
    if (encoding !== 'identity') res.set('Content-Encoding', encoding);
    res.set('ETag', tags[encoding]).set('Content-Type', type).send(variants[encoding]);
  };
}
