import { createHash } from 'node:crypto';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

// Build once for immutable resources. Keep identity available for clients
// without compression and negotiate the same representation for HEAD.
export function prepareResponse(type, data) {
  const identity = Buffer.from(data);
  const variants = {
    identity,
    gzip: gzipSync(identity),
    br: brotliCompressSync(identity, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
    }),
  };
  const tags = {};
  for (const [name, body] of Object.entries(variants)) {
    tags[name] = `"${createHash('sha256').update(body).digest('base64')}"`;
  }
  return (req, res) => {
    res.vary('Accept-Encoding');
    const encoding = req.acceptsEncodings('br', 'gzip', 'identity');
    if (!encoding) return res.sendStatus(406);
    if (encoding !== 'identity') res.set('Content-Encoding', encoding);
    res.set('ETag', tags[encoding]).set('Content-Type', type).send(variants[encoding]);
  };
}
